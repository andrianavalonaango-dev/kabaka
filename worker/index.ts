import {
  cleanText,
  detectSourceNameFromUrl,
  extractRecipeFromJsonLdBlocks,
  validateRemoteUrl,
} from './parser';

export interface Env {
  ASSETS: Fetcher;
}

type ErrorCode =
  | 'invalid_url'
  | 'blocked'
  | 'timeout'
  | 'not_html'
  | 'too_large'
  | 'upstream_error';

const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // ~2 Mo
const BOT_USER_AGENT = 'Mozilla/5.0 (compatible; KabakaBot/1.0)';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function errorResponse(error: ErrorCode, status: number): Response {
  return jsonResponse({ ok: false, error }, status);
}

function isSameSiteRequest(request: Request, requestUrl: URL): boolean {
  const secFetchSite = request.headers.get('Sec-Fetch-Site');
  if (secFetchSite) {
    const val = secFetchSite.toLowerCase().trim();
    if (val !== 'same-origin' && val !== 'same-site' && val !== 'none') {
      return false;
    }
  }

  const origin = request.headers.get('Origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== requestUrl.host.toLowerCase()) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

function isPinterestHost(hostname: string): boolean {
  return /(^|\.)(pin\.it|pinterest\.[a-z.]+)$/i.test(hostname);
}

interface HtmlFetchSuccess {
  ok: true;
  finalUrl: string;
  body: ArrayBuffer;
  contentType: string;
}

interface HtmlFetchFailure {
  ok: false;
  error: ErrorCode;
  status: number;
}

async function fetchHtmlSafely(
  initialUrl: URL,
  selfHost: string
): Promise<HtmlFetchSuccess | HtmlFetchFailure> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let currentUrl = initialUrl;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': BOT_USER_AGENT,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.5',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('Location');
        if (!location || hop === MAX_REDIRECTS) {
          return { ok: false, error: 'upstream_error', status: 502 };
        }
        let nextRaw: string;
        try {
          nextRaw = new URL(location, currentUrl).toString();
        } catch {
          return { ok: false, error: 'invalid_url', status: 400 };
        }
        const validatedNext = validateRemoteUrl(nextRaw, selfHost);
        if (!validatedNext) {
          return { ok: false, error: 'invalid_url', status: 400 };
        }
        currentUrl = validatedNext;
        continue;
      }

      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 451) {
        return { ok: false, error: 'blocked', status: 403 };
      }

      if (!res.ok) {
        return { ok: false, error: 'upstream_error', status: 502 };
      }

      const contentType = res.headers.get('Content-Type') ?? '';
      if (!contentType.toLowerCase().includes('text/html')) {
        return { ok: false, error: 'not_html', status: 415 };
      }

      const contentLengthHeader = res.headers.get('Content-Length');
      if (contentLengthHeader) {
        const declaredSize = Number(contentLengthHeader);
        if (Number.isFinite(declaredSize) && declaredSize > MAX_HTML_BYTES) {
          return { ok: false, error: 'too_large', status: 413 };
        }
      }

      if (!res.body) {
        return { ok: false, error: 'upstream_error', status: 502 };
      }

      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_HTML_BYTES) {
            await reader.cancel().catch(() => undefined);
            return { ok: false, error: 'too_large', status: 413 };
          }
          chunks.push(value);
        }
      }

      const merged = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }

      return {
        ok: true,
        finalUrl: currentUrl.toString(),
        body: merged.buffer,
        contentType,
      };
    }

    return { ok: false, error: 'upstream_error', status: 502 };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, error: 'timeout', status: 504 };
    }
    return { ok: false, error: 'upstream_error', status: 502 };
  } finally {
    clearTimeout(timeout);
  }
}

interface ParsedHtmlData {
  jsonLdBlocks: string[];
  ogTitle: string;
  ogImage: string;
  ogDescription: string;
  ogSiteName: string;
  metaDescription: string;
  pageTitle: string;
  pinterestSource: string;
}

async function parseHtmlWithRewriter(
  body: ArrayBuffer,
  contentType: string
): Promise<ParsedHtmlData> {
  const jsonLdBlocks: string[] = [];
  let currentLdBuffer = '';
  let insideLdScript = false;
  let insideTitle = false;
  let pageTitleBuffer = '';

  const state: ParsedHtmlData = {
    jsonLdBlocks,
    ogTitle: '',
    ogImage: '',
    ogDescription: '',
    ogSiteName: '',
    metaDescription: '',
    pageTitle: '',
    pinterestSource: '',
  };

  const sourceResponse = new Response(body, {
    headers: { 'Content-Type': contentType || 'text/html; charset=utf-8' },
  });

  const transformed = new HTMLRewriter()
    .on('script[type="application/ld+json"]', {
      element(el) {
        insideLdScript = true;
        currentLdBuffer = '';
        el.onEndTag(() => {
          insideLdScript = false;
          if (currentLdBuffer.trim()) {
            jsonLdBlocks.push(currentLdBuffer);
          }
          currentLdBuffer = '';
        });
      },
      text(chunk) {
        if (insideLdScript && currentLdBuffer.length < 300_000) {
          currentLdBuffer += chunk.text;
        }
      },
    })
    .on('title', {
      element(el) {
        insideTitle = true;
        pageTitleBuffer = '';
        el.onEndTag(() => {
          insideTitle = false;
          if (!state.pageTitle && pageTitleBuffer.trim()) {
            state.pageTitle = pageTitleBuffer;
          }
        });
      },
      text(chunk) {
        if (insideTitle && pageTitleBuffer.length < 512) {
          pageTitleBuffer += chunk.text;
        }
      },
    })
    .on('meta', {
      element(el) {
        const prop = (el.getAttribute('property') ?? '').toLowerCase().trim();
        const name = (el.getAttribute('name') ?? '').toLowerCase().trim();
        const content = el.getAttribute('content') ?? '';
        if (!content) return;

        if (prop === 'og:title' && !state.ogTitle) state.ogTitle = content;
        else if (prop === 'og:image' && !state.ogImage) state.ogImage = content;
        else if (prop === 'og:description' && !state.ogDescription) state.ogDescription = content;
        else if (prop === 'og:site_name' && !state.ogSiteName) state.ogSiteName = content;
        else if (name === 'description' && !state.metaDescription) state.metaDescription = content;
        else if (name === 'pinterestapp:source' && !state.pinterestSource) {
          state.pinterestSource = content;
        }
      },
    })
    .transform(sourceResponse);

  await transformed.arrayBuffer();
  return state;
}

function resolveAbsUrl(candidate: string, baseUrl: string): string | undefined {
  if (!candidate) return undefined;
  try {
    const abs = new URL(candidate, baseUrl);
    return abs.protocol === 'http:' || abs.protocol === 'https:' ? abs.toString() : undefined;
  } catch {
    return undefined;
  }
}

function cleanPinterestMetadata(
  rawTitle: string,
  rawDesc: string
): { title: string; description: string } {
  const cleanedDesc = cleanText(rawDesc).replace(
    /^\d{1,2}\s+[a-zéûîà.]+\s+\d{4}\s*[—–\-|:]\s*/i,
    ''
  );
  const plainDesc = cleanedDesc
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedDesc) {
    const firstChunk =
      cleanedDesc.split(/[\n.!?;]|(?:ingr[ée]dients|pr[ée]paration)/i)[0] ?? '';
    const beforeEmoji =
      firstChunk
        .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '')
        .split(/[\p{Extended_Pictographic}]/u)[0] ?? '';
    const candidate = beforeEmoji
      .replace(
        /\b(un grand classique|une recette|facile à préparer|parfait pour|rapide et facile).*$/i,
        ''
      )
      .trim();
    if (candidate.length >= 4 && candidate.length <= 72) {
      return {
        title: candidate.charAt(0).toUpperCase() + candidate.slice(1),
        description: plainDesc,
      };
    }
  }

  const firstPart = cleanText(rawTitle).split(/\s*\|\s*/)[0]?.trim();
  return {
    title: firstPart || 'Recette Pinterest',
    description: plainDesc,
  };
}

async function handleImport(request: Request, requestUrl: URL): Promise<Response> {
  if (!isSameSiteRequest(request, requestUrl)) {
    return errorResponse('blocked', 403);
  }

  const rawTarget = requestUrl.searchParams.get('url') ?? '';
  const targetUrl = validateRemoteUrl(rawTarget, requestUrl.host);
  if (!targetUrl) {
    return errorResponse('invalid_url', 400);
  }

  const fetched = await fetchHtmlSafely(targetUrl, requestUrl.host);
  if (!fetched.ok) {
    return errorResponse(fetched.error, fetched.status);
  }

  let parsed = await parseHtmlWithRewriter(fetched.body, fetched.contentType);
  let effectiveUrl = fetched.finalUrl;

  // 1. Try JSON-LD Recipe directly
  let extracted = extractRecipeFromJsonLdBlocks(parsed.jsonLdBlocks, effectiveUrl);

  // 2. If Pinterest pin has an external source link, follow it once
  const finalHost = new URL(effectiveUrl).hostname.toLowerCase();
  if (!extracted && isPinterestHost(finalHost) && parsed.pinterestSource) {
    const originUrl = validateRemoteUrl(parsed.pinterestSource, requestUrl.host);
    if (originUrl && !isPinterestHost(originUrl.hostname.toLowerCase())) {
      const originFetch = await fetchHtmlSafely(originUrl, requestUrl.host);
      if (originFetch.ok) {
        const originParsed = await parseHtmlWithRewriter(
          originFetch.body,
          originFetch.contentType
        );
        const originExtracted = extractRecipeFromJsonLdBlocks(
          originParsed.jsonLdBlocks,
          originFetch.finalUrl
        );
        if (originExtracted) {
          extracted = originExtracted;
        } else if (originParsed.ogTitle || originParsed.pageTitle) {
          parsed = originParsed;
          effectiveUrl = originFetch.finalUrl;
        }
      }
    }
  }

  if (extracted) {
    return jsonResponse({
      ok: true,
      mode: 'extracted',
      title: extracted.title,
      image: extracted.image,
      description: extracted.description,
      totalMinutes: extracted.totalMinutes,
      servings: extracted.servings,
      ingredients: extracted.ingredients,
      steps: extracted.steps,
      sourceUrl: extracted.sourceUrl,
      sourceName: extracted.sourceName,
    });
  }

  // 3. Fallback: Open Graph / <title> metadata
  const rawTitle = cleanText(parsed.ogTitle || parsed.pageTitle);
  const rawDesc = cleanText(parsed.ogDescription || parsed.metaDescription);
  const image = resolveAbsUrl(parsed.ogImage, effectiveUrl);
  const effectiveHost = new URL(effectiveUrl).hostname.toLowerCase();

  let title = rawTitle.split(/\s+[|\-–—]\s+/)[0]?.trim() || rawTitle;
  let description = rawDesc;

  if (isPinterestHost(effectiveHost)) {
    const cleanedPin = cleanPinterestMetadata(rawTitle, parsed.ogDescription || parsed.metaDescription);
    title = cleanedPin.title;
    description = cleanedPin.description || rawDesc;
  }

  const sourceName =
    cleanText(parsed.ogSiteName) || detectSourceNameFromUrl(effectiveUrl);

  return jsonResponse({
    ok: true,
    mode: 'metadata',
    title: title || 'Recette importée',
    image,
    description: description || undefined,
    totalMinutes: undefined,
    servings: undefined,
    ingredients: [],
    steps: [],
    sourceUrl: effectiveUrl,
    sourceName,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/api/import') {
      if (request.method !== 'GET') {
        return jsonResponse({ ok: false, error: 'invalid_url' }, 405);
      }
      return handleImport(request, requestUrl);
    }

    return env.ASSETS.fetch(request);
  },
};
