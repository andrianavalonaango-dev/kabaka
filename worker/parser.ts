export interface ExtractedRecipePayload {
  title: string;
  image?: string;
  description?: string;
  totalMinutes?: number;
  servings?: number;
  ingredients: string[];
  steps: string[];
  sourceUrl: string;
  sourceName: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  euml: 'ë',
  agrave: 'à',
  acirc: 'â',
  ccedil: 'ç',
  icirc: 'î',
  iuml: 'ï',
  ocirc: 'ô',
  oelig: 'œ',
  ugrave: 'ù',
  ucirc: 'û',
  uuml: 'ü',
  Eacute: 'É',
  Egrave: 'È',
  Agrave: 'À',
  Ccedil: 'Ç',
  deg: '°',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (full, entity: string) => {
      if (entity[0] === '#') {
        const isHex = entity[1]?.toLowerCase() === 'x';
        const code = parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
        if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
          return String.fromCodePoint(code);
        }
        return full;
      }
      return NAMED_ENTITIES[entity] ?? full;
    })
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanText(input: string): string {
  if (!input) return '';
  return decodeHtmlEntities(input.replace(/<[^>]{1,200}>/g, ' ')).replace(/\s+([.,;:!?])/g, '$1');
}

function isPrivateOrReservedIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return false;

  const [a, b] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function validateRemoteUrl(rawUrl: string, selfHost?: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!host || !host.includes('.')) return null;

  // Reject IPv6 literals or hosts with colons
  if (host.includes(':') || host.startsWith('[') || host.endsWith(']')) return null;

  // Reject localhost, .local, .internal, workers.dev and self host (anti-loop)
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'workers.dev' ||
    host.endsWith('.workers.dev')
  ) {
    return null;
  }

  if (selfHost) {
    const cleanSelf = selfHost.split(':')[0].toLowerCase().replace(/\.+$/, '');
    if (cleanSelf && host === cleanSelf) return null;
  }

  // Reject single-number / hex / octal IP tricks or private IPv4 ranges
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return null;
  if (isPrivateOrReservedIpv4(host)) return null;

  return parsed;
}

export function parseIsoDurationMinutes(duration: unknown): number | undefined {
  if (typeof duration !== 'string') return undefined;
  const match = duration.trim().match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return undefined;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  const total = days * 1440 + hours * 60 + minutes + (seconds >= 30 ? 1 : 0);
  return total > 0 ? total : undefined;
}

export function parseServings(value: unknown): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const m = raw.match(/\d+/);
    if (m) {
      const n = Number(m[0]);
      if (n > 0 && n <= 100) return n;
    }
  }
  return undefined;
}

function resolveImageUrl(raw: unknown, baseUrl: string): string | undefined {
  let candidate: string | undefined;
  if (typeof raw === 'string') {
    candidate = raw.trim();
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = resolveImageUrl(item, baseUrl);
      if (found) return found;
    }
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.url === 'string') candidate = obj.url.trim();
    else if (typeof obj.contentUrl === 'string') candidate = obj.contentUrl.trim();
  }
  if (!candidate) return undefined;
  try {
    const abs = new URL(candidate, baseUrl);
    if (abs.protocol === 'http:' || abs.protocol === 'https:') {
      return abs.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function extractInstructions(raw: unknown): string[] {
  const steps: string[] = [];

  const collect = (node: unknown) => {
    if (!node) return;
    if (typeof node === 'string') {
      const parts = node
        .split(/\r?\n+/)
        .map((line) =>
          cleanText(line).replace(/^(?:étape\s*\d+\s*[:.-]?|\d+[.)]\s*)/i, '').trim()
        )
        .filter((line) => line.length > 2);
      steps.push(...parts);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) collect(item);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === 'string') {
        collect(obj.text);
      } else if (obj.itemListElement) {
        collect(obj.itemListElement);
      } else if (typeof obj.description === 'string') {
        collect(obj.description);
      }
    }
  };

  collect(raw);
  return steps;
}

function hasRecipeType(node: Record<string, unknown>): boolean {
  const t = node['@type'];
  const matches = (val: unknown) =>
    typeof val === 'string' && /(^|\/)recipe$/i.test(val.trim());
  if (matches(t)) return true;
  if (Array.isArray(t)) return t.some(matches);
  return false;
}

function findRecipeNode(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (hasRecipeType(obj)) return obj;
    if (obj['@graph']) {
      const found = findRecipeNode(obj['@graph']);
      if (found) return found;
    }
  }
  return null;
}

export function detectSourceNameFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (/(^|\/\/|\.)(pin\.it|pinterest\.[a-z.]+)(\/|$)/i.test(lower)) return 'Pinterest';
  if (lower.includes('marmiton')) return 'Marmiton';
  if (lower.includes('750g')) return '750g';
  if (lower.includes('cuisineaz')) return 'CuisineAZ';
  if (lower.includes('journaldesfemmes')) return 'Journal des Femmes';
  if (lower.includes('elle.fr')) return 'ELLE à Table';
  if (lower.includes('hervecuisine')) return 'Hervé Cuisine';
  if (lower.includes('ricardocuisine')) return 'Ricardo';
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '');
    return host.charAt(0).toUpperCase() + host.slice(1);
  } catch {
    return 'Lien web';
  }
}

function extractSourceNameFromNode(
  node: Record<string, unknown>,
  sourceUrl: string
): string {
  const pickName = (val: unknown): string | undefined => {
    if (!val) return undefined;
    if (typeof val === 'string') return cleanText(val) || undefined;
    if (Array.isArray(val)) return pickName(val[0]);
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (typeof obj.name === 'string') return cleanText(obj.name) || undefined;
    }
    return undefined;
  };

  return (
    pickName(node.publisher) ??
    pickName(node.author) ??
    detectSourceNameFromUrl(sourceUrl)
  );
}

export function extractRecipeFromJsonLdBlocks(
  blocks: string[],
  sourceUrl: string
): ExtractedRecipePayload | null {
  for (const rawBlock of blocks) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      const recipeNode = findRecipeNode(parsed);
      if (!recipeNode) continue;

      const title =
        typeof recipeNode.name === 'string' ? cleanText(recipeNode.name) : '';
      if (!title) continue;

      const description =
        typeof recipeNode.description === 'string'
          ? cleanText(recipeNode.description)
          : undefined;
      const image = resolveImageUrl(recipeNode.image, sourceUrl);

      const total = parseIsoDurationMinutes(recipeNode.totalTime);
      const prep = parseIsoDurationMinutes(recipeNode.prepTime);
      const cook = parseIsoDurationMinutes(recipeNode.cookTime);
      const totalMinutes =
        total ?? (prep || cook ? (prep ?? 0) + (cook ?? 0) : undefined);

      const ingredients = Array.isArray(recipeNode.recipeIngredient)
        ? recipeNode.recipeIngredient
            .filter((v): v is string => typeof v === 'string')
            .map((line) => cleanText(line))
            .filter(Boolean)
        : [];

      const steps = extractInstructions(recipeNode.recipeInstructions);

      return {
        title,
        image,
        description,
        totalMinutes,
        servings: parseServings(recipeNode.recipeYield),
        ingredients,
        steps,
        sourceUrl,
        sourceName: extractSourceNameFromNode(recipeNode, sourceUrl),
      };
    } catch {
      // Malformed JSON-LD block: skip and try next block
    }
  }

  return null;
}
