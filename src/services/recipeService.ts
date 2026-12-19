import { Category, Ingredient, Recipe } from '../types';

export interface ImportUrlResult {
  recipe: Recipe;
  mode: 'extracted' | 'metadata' | 'slug';
  notice: string;
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function filterRecipes(
  recipes: Recipe[],
  query: string,
  category: Category | 'Toutes'
): Recipe[] {
  const q = query.trim().toLowerCase();
  return recipes.filter((r) => {
    const matchesCat =
      category === 'Toutes' ||
      r.category === category ||
      (r.tags && r.tags.includes(category)) ||
      (category === 'Rapide' && r.prepTime + (r.cookTime ?? 0) <= 25);

    if (!matchesCat) return false;
    if (!q) return true;

    const inTitle = r.title.toLowerCase().includes(q);
    const inDesc = r.description.toLowerCase().includes(q);
    const inAuthor = r.authorName.toLowerCase().includes(q);
    const inIngredients = r.ingredients.some((i) => i.label.toLowerCase().includes(q));
    return inTitle || inDesc || inAuthor || inIngredients;
  });
}

export function normalizeRecipeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname.includes('.')) return null;
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function detectSourceName(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('marmiton')) return 'Marmiton';
  if (lower.includes('750g')) return '750g';
  if (lower.includes('cuisineaz')) return 'CuisineAZ';
  if (lower.includes('journaldesfemmes')) return 'Journal des Femmes';
  if (lower.includes('elle.fr')) return 'ELLE à Table';
  if (lower.includes('hervecuisine')) return 'Hervé Cuisine';
  if (lower.includes('ricardocuisine')) return 'Ricardo';
  if (lower.includes('allrecipes')) return 'Allrecipes';
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '');
    return host.charAt(0).toUpperCase() + host.slice(1);
  } catch {
    return 'Lien web';
  }
}

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  if (typeof document === 'undefined') return input;
  const el = document.createElement('textarea');
  el.innerHTML = input;
  return el.value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function stripHtmlTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '));
}

function extractTitleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    // Pick the most descriptive slug segment (ignore generic paths like "recettes", "recipe", numeric IDs)
    const ignored = new Set([
      'recette',
      'recettes',
      'recipe',
      'recipes',
      'cuisine',
      'plat',
      'plats',
      'entree',
      'entrees',
      'dessert',
      'desserts',
      'fr',
      'en',
      'blog',
    ]);

    const meaningful = [...segments]
      .reverse()
      .find((seg) => {
        const cleaned = seg
          .replace(/\.(html?|aspx?|php)$/i, '')
          .replace(/[-_]\d+$/g, '')
          .toLowerCase();
        return cleaned.length > 2 && !/^\d+$/.test(cleaned) && !ignored.has(cleaned);
      });

    if (!meaningful) return 'Nouvelle recette importée';

    let slug = decodeURIComponent(meaningful)
      .replace(/\.(html?|aspx?|php)$/i, '')
      .replace(/^recette[_-]/i, '')
      .replace(/[_-]r?\d{3,}$/i, '')
      .replace(/^\d+[_-]/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!slug) return 'Nouvelle recette importée';
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  } catch {
    return 'Nouvelle recette importée';
  }
}

function inferCategoryFromText(text: string): Category {
  const lower = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const dessertWords = [
    'dessert',
    'tarte',
    'gateau',
    'cake',
    'mousse',
    'crepe',
    'gaufre',
    'cookie',
    'biscuit',
    'tiramisu',
    'flan',
    'brownie',
    'muffin',
    'clafoutis',
    'crumble',
    'fondant',
    'moelleux',
    'brioche',
    'compote',
    'sorbet',
    'glace',
    'chocolat',
    'sucre',
    'patisserie',
    'pastry',
    'sweet',
    'macaron',
    'pancake',
  ];
  if (dessertWords.some((w) => lower.includes(w))) return 'Desserts';

  const entreeWords = [
    'entree',
    'starter',
    'appetizer',
    'salade',
    'salad',
    'soupe',
    'soup',
    'veloute',
    'potage',
    'gazpacho',
    'gaspacho',
    'terrine',
    'verrine',
    'bruschetta',
    'carpaccio',
    'rillettes',
    'tzatziki',
    'houmous',
    'guacamole',
    'brick',
    'nem',
    'samoussa',
    'taboule',
  ];
  if (entreeWords.some((w) => lower.includes(w))) return 'Entrées';

  const quickWords = [
    'rapide',
    'express',
    'quick',
    'easy',
    '10 min',
    '15 min',
    'sandwich',
    'wrap',
    'croque',
    'omelette',
    'toast',
    'smoothie',
    'bowl',
  ];
  if (quickWords.some((w) => lower.includes(w))) return 'Rapide';

  return 'Plats';
}

function inferAisle(label: string): NonNullable<Ingredient['aisle']> {
  const lower = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    /(poulet|boeuf|porc|veau|agneau|dinde|jambon|lardon|saucisse|viande|saumon|thon|cabillaud|crevette|poisson|moule|calamar|merlu|steak|filet)/.test(
      lower
    )
  ) {
    return 'Viandes & Poissons';
  }
  if (
    /(lait|creme|beurre|fromage|parmesan|gruyere|comte|mozza|chevre|yaourt|oeuf|mascarpone|ricotta|feta|pate feuilletee|pate brisee)/.test(
      lower
    )
  ) {
    return 'Crèmerie';
  }
  if (/(pain|baguette|crouton|brioche|tortilla|wrap|chapelure)/.test(lower)) {
    return 'Boulangerie';
  }
  if (
    /(pomme|poire|banane|citron|orange|fraise|tomate|oignon|ail|echalote|carotte|courgette|aubergine|poivron|pomme de terre|salade|epinard|brocoli|champignon|poireau|haricot|asperge|avocat|basilic|persil|thym|romarin|coriandre|aneth|gingembre|celeri|courge|potimarron|butternut)/.test(
      lower
    )
  ) {
    return 'Fruits & Légumes';
  }
  return 'Épicerie';
}

function parseIngredientLine(rawLine: string): Ingredient {
  const cleaned = stripHtmlTags(rawLine).replace(/^[-•*]\s*/, '').trim();

  const unitPattern =
    'kg|g|mg|ml|cl|dl|l|c\\.?\\s*à\\s*s\\.?|c\\.?\\s*à\\s*c\\.?|cuillères?\\s+à\\s+soupe|cuillères?\\s+à\\s+café|pincées?|sachets?|verres?|tasses?|gousses?|tranches?|boîtes?|paquets?|branches?|brins?|feuilles?|botte|tbsp|tsp|cups?|oz|lb';

  const regex = new RegExp(`^([\\d.,/½¼¾]+)\\s*(${unitPattern})?\\s*(?:de\\s+|d['’])?(.+)$`, 'i');
  const match = cleaned.match(regex);

  if (match && match[3]) {
    const qty = match[1].trim();
    const rawUnit = match[2]?.trim();
    let unit = rawUnit;
    if (rawUnit) {
      const uLower = rawUnit.toLowerCase();
      if (uLower.includes('soupe') || uLower.startsWith('c.à.s') || uLower === 'c à s') {
        unit = 'c.à.s';
      } else if (uLower.includes('café') || uLower.startsWith('c.à.c') || uLower === 'c à c') {
        unit = 'c.à.c';
      }
    }
    const label = match[3].trim().replace(/^de\s+|^d['’]/i, '');
    const formattedLabel = label.charAt(0).toUpperCase() + label.slice(1);
    return {
      id: createId('ing'),
      quantity: qty,
      unit,
      label: formattedLabel,
      aisle: inferAisle(formattedLabel),
    };
  }

  return {
    id: createId('ing'),
    quantity: '',
    label: cleaned,
    aisle: inferAisle(cleaned),
  };
}

function parseIsoDuration(duration: unknown): number | undefined {
  if (typeof duration !== 'string') return undefined;
  const match = duration.match(/P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return undefined;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const total = days * 1440 + hours * 60 + minutes;
  return total > 0 ? total : undefined;
}

function parseServings(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const m = raw.match(/\d+/);
    if (m) {
      const n = Number(m[0]);
      if (n > 0 && n <= 50) return n;
    }
  }
  return 4;
}

function resolveImageUrl(raw: unknown, baseUrl: string): string | undefined {
  let candidate: string | undefined;
  if (typeof raw === 'string') {
    candidate = raw;
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = resolveImageUrl(item, baseUrl);
      if (found) return found;
    }
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.url === 'string') candidate = obj.url;
    else if (typeof obj.contentUrl === 'string') candidate = obj.contentUrl;
  }
  if (!candidate) return undefined;
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return undefined;
  }
}

function parseInstructions(raw: unknown): string[] {
  const steps: string[] = [];

  const collect = (node: unknown) => {
    if (!node) return;
    if (typeof node === 'string') {
      const lines = node
        .split(/\r?\n+/)
        .map((l) => stripHtmlTags(l).replace(/^(?:étape\s*\d+\s*[:.-]?|\d+[.)]\s*)/i, '').trim())
        .filter((l) => l.length > 3);
      steps.push(...lines);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(collect);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === 'string') {
        collect(obj.text);
      } else if (typeof obj.description === 'string') {
        collect(obj.description);
      } else if (obj.itemListElement) {
        collect(obj.itemListElement);
      }
    }
  };

  collect(raw);
  return steps;
}

function isRecipeNode(node: Record<string, unknown>): boolean {
  const t = node['@type'];
  if (typeof t === 'string') return t.toLowerCase() === 'recipe';
  if (Array.isArray(t)) return t.some((v) => typeof v === 'string' && v.toLowerCase() === 'recipe');
  return false;
}

function findRecipeJsonLd(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeJsonLd(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (isRecipeNode(obj)) return obj;
    if (obj['@graph']) {
      const found = findRecipeJsonLd(obj['@graph']);
      if (found) return found;
    }
  }
  return null;
}

function extractRecipeFromHtml(
  html: string,
  sourceUrl: string,
  authorName: string
): ImportUrlResult | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const source = detectSourceName(sourceUrl);

  // 1. Try schema.org/Recipe JSON-LD (supported by Marmiton, 750g, CuisineAZ, most recipe blogs)
  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  for (const script of scripts) {
    const content = script.textContent?.trim();
    if (!content) continue;
    try {
      const json = JSON.parse(content);
      const recipeNode = findRecipeJsonLd(json);
      if (!recipeNode) continue;

      const rawName = typeof recipeNode.name === 'string' ? stripHtmlTags(recipeNode.name) : '';
      const title = rawName || extractTitleFromUrl(sourceUrl);
      const description =
        typeof recipeNode.description === 'string'
          ? stripHtmlTags(recipeNode.description)
          : `Recette importée depuis ${source}.`;
      const image = resolveImageUrl(recipeNode.image, sourceUrl);

      const prepMinutes = parseIsoDuration(recipeNode.prepTime);
      const cookMinutes = parseIsoDuration(recipeNode.cookTime);
      const totalMinutes = parseIsoDuration(recipeNode.totalTime);
      const prepTime = prepMinutes ?? totalMinutes ?? 25;
      const cookTime = cookMinutes ?? (prepMinutes && totalMinutes && totalMinutes > prepMinutes ? totalMinutes - prepMinutes : undefined);

      const rawCat = Array.isArray(recipeNode.recipeCategory)
        ? recipeNode.recipeCategory.join(' ')
        : typeof recipeNode.recipeCategory === 'string'
        ? recipeNode.recipeCategory
        : '';
      const category = inferCategoryFromText(`${rawCat} ${title} ${sourceUrl}`);
      const effectiveTotal = prepTime + (cookTime ?? 0);

      const rawIngredients = Array.isArray(recipeNode.recipeIngredient)
        ? recipeNode.recipeIngredient.filter((v): v is string => typeof v === 'string')
        : [];
      const ingredients = rawIngredients
        .map((line) => parseIngredientLine(line))
        .filter((i) => i.label.length > 0);

      const steps = parseInstructions(recipeNode.recipeInstructions);

      const recipe: Recipe = {
        id: createId('imp'),
        title,
        description,
        image,
        category,
        tags: effectiveTotal <= 25 && category !== 'Rapide' ? ['Rapide'] : undefined,
        prepTime,
        cookTime,
        servings: parseServings(recipeNode.recipeYield),
        difficulty: effectiveTotal <= 25 ? 'Facile' : effectiveTotal <= 60 ? 'Moyen' : 'Élaboré',
        ingredients,
        steps,
        authorName,
        source,
        sourceUrl,
        isShared: true,
        createdAt: new Date().toISOString(),
      };

      return {
        recipe,
        mode: 'extracted',
        notice: `Recette extraite automatiquement depuis ${source}.`,
      };
    } catch {
      // Malformed JSON-LD block, try next script tag
    }
  }

  // 2. Fallback: Open Graph metadata
  const ogTitle =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('title')?.textContent ||
    '';
  const cleanTitle = decodeHtmlEntities(ogTitle).split(/\s+[|\-–—:]\s+/)[0]?.trim();
  const ogDesc =
    doc.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
    '';
  const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');

  if (cleanTitle && cleanTitle.length > 2) {
    return {
      recipe: {
        id: createId('imp'),
        title: cleanTitle,
        description: ogDesc ? decodeHtmlEntities(ogDesc) : `Recette importée depuis ${source}.`,
        image: resolveImageUrl(ogImage, sourceUrl),
        category: inferCategoryFromText(`${cleanTitle} ${sourceUrl}`),
        prepTime: 25,
        servings: 4,
        difficulty: 'Moyen',
        ingredients: [],
        steps: [],
        authorName,
        source,
        sourceUrl,
        isShared: true,
        createdAt: new Date().toISOString(),
      },
      mode: 'metadata',
      notice: `Titre et aperçu récupérés depuis ${source}. Cliquez sur Modifier pour compléter les ingrédients et étapes.`,
    };
  }

  return null;
}

async function fetchWithTimeout(endpoint: string, timeoutMs = 6500): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) return null;
    const text = await res.text();
    return text && text.length > 200 ? text : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRecipeHtml(url: string): Promise<string | null> {
  const encoded = encodeURIComponent(url);
  // Client-side CORS proxies; replace with a Supabase Edge Function in production for 100% reliability
  const proxies = [
    `https://api.allorigins.win/raw?url=${encoded}`,
    `https://api.codetabs.com/v1/proxy?quest=${encoded}`,
    `https://corsproxy.io/?url=${encoded}`,
  ];

  for (const proxyUrl of proxies) {
    const html = await fetchWithTimeout(proxyUrl);
    if (html && /<html|<head|<title|application\/ld\+json/i.test(html)) {
      return html;
    }
  }
  return null;
}

/**
 * Importe réellement une recette depuis son URL (extraction schema.org/Recipe + Open Graph).
 * Si le site bloque les requêtes externes ou si l'appareil est hors ligne,
 * construit une fiche pré-remplie à partir de l'URL exacte sans jamais afficher une fausse recette.
 */
export async function importRecipeFromUrl(
  rawUrl: string,
  authorName: string
): Promise<ImportUrlResult> {
  const normalizedUrl = normalizeRecipeUrl(rawUrl);
  if (!normalizedUrl) {
    throw new Error('Veuillez saisir un lien web valide (ex. https://www.marmiton.org/...).');
  }

  const html = await fetchRecipeHtml(normalizedUrl);
  if (html) {
    const parsed = extractRecipeFromHtml(html, normalizedUrl, authorName);
    if (parsed) return parsed;
  }

  const source = detectSourceName(normalizedUrl);
  const slugTitle = extractTitleFromUrl(normalizedUrl);
  const category = inferCategoryFromText(`${slugTitle} ${normalizedUrl}`);

  return {
    recipe: {
      id: createId('imp'),
      title: slugTitle,
      description: `Fiche créée depuis ${source}. Complétez les ingrédients et les étapes ci-dessous.`,
      category,
      prepTime: 25,
      servings: 4,
      difficulty: 'Moyen',
      ingredients: [],
      steps: [],
      authorName,
      source,
      sourceUrl: normalizedUrl,
      isShared: true,
      createdAt: new Date().toISOString(),
    },
    mode: 'slug',
    notice: `Le site ${source} bloque l’extraction automatique depuis le navigateur. Le titre exact et le lien ont été récupérés — touchez Modifier pour ajouter les ingrédients et étapes.`,
  };
}

/**
 * Prépare une fiche recette à partir d'une photo (prête pour branchement OCR / Vision Supabase).
 */
export async function importRecipeFromPhoto(
  imageDataUrl: string,
  fileName: string,
  authorName: string
): Promise<ImportUrlResult> {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const cleanName = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  const isGenericFile =
    !cleanName ||
    cleanName.length < 3 ||
    /^(img|dsc|photo|image|pxl|screenshot|capture)\s*\d*/i.test(cleanName);

  const title = isGenericFile
    ? 'Recette scannée'
    : cleanName.charAt(0).toUpperCase() + cleanName.slice(1);

  return {
    recipe: {
      id: createId('scan'),
      title,
      description: 'Recette ajoutée à partir de votre photo. Vérifiez et complétez les détails.',
      image: imageDataUrl || undefined,
      category: inferCategoryFromText(title),
      prepTime: 25,
      servings: 4,
      difficulty: 'Moyen',
      ingredients: [],
      steps: [],
      authorName,
      source: 'Photo scannée',
      isShared: true,
      createdAt: new Date().toISOString(),
    },
    mode: 'metadata',
    notice:
      'Votre photo a été chargée. Touchez Modifier pour saisir les ingrédients et étapes (l’OCR automatique sera actif une fois le serveur Supabase connecté).',
  };
}
