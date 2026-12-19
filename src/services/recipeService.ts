import { Category, Ingredient, Recipe } from '../types';

export interface ImportUrlResult {
  recipe: Recipe;
  mode: 'extracted' | 'metadata' | 'slug';
  notice: string;
}

interface ServerImportSuccess {
  ok: true;
  mode: 'extracted' | 'metadata';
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

interface ServerImportError {
  ok: false;
  error: 'invalid_url' | 'blocked' | 'timeout' | 'not_html' | 'too_large' | 'upstream_error';
}

type ServerImportResponse = ServerImportSuccess | ServerImportError;

const SERVER_TIMEOUT_MS = 12000;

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

function isPinterestUrl(url: string): boolean {
  return /(^|\/\/|\.)(pin\.it|pinterest\.[a-z.]+)(\/|$)/i.test(url);
}

function looksLikeRandomCode(segment: string): boolean {
  const clean = segment.replace(/\.(html?|aspx?|php)$/i, '');
  if (!clean || /[-_\s]/.test(clean)) return false;
  const hasUpper = /[A-Z]/.test(clean);
  const hasLower = /[a-z]/.test(clean);
  const hasDigit = /\d/.test(clean);
  return (
    (clean.length <= 16 && ((hasUpper && hasLower && hasDigit) || (hasUpper && hasDigit))) ||
    /^[a-f0-9]{12,}$/i.test(clean)
  );
}

function detectSourceName(url: string): string {
  const lower = url.toLowerCase();
  if (isPinterestUrl(lower)) return 'Pinterest';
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

function extractTitleFromUrl(url: string): string {
  if (isPinterestUrl(url)) {
    return 'Recette importée';
  }

  try {
    const parsed = new URL(url);
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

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
      'pin',
      'sent',
      'fr',
      'en',
      'blog',
    ]);

    const meaningful = [...segments].reverse().find((seg) => {
      const cleaned = seg
        .replace(/\.(html?|aspx?|php)$/i, '')
        .replace(/[-_]\d+$/g, '')
        .toLowerCase();
      return (
        cleaned.length > 2 &&
        !/^\d+$/.test(cleaned) &&
        !ignored.has(cleaned) &&
        !looksLikeRandomCode(seg)
      );
    });

    if (!meaningful) return 'Recette importée';

    const slug = decodeURIComponent(meaningful)
      .replace(/\.(html?|aspx?|php)$/i, '')
      .replace(/^recette[_-]/i, '')
      .replace(/[_-]r?\d{3,}$/i, '')
      .replace(/^\d+[_-]/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!slug || looksLikeRandomCode(slug)) return 'Recette importée';
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  } catch {
    return 'Recette importée';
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

export function parseIngredientLine(rawLine: string): Ingredient {
  const cleaned = rawLine.replace(/^[-•*]\s*/, '').replace(/\s+/g, ' ').trim();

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
    if (label) {
      const formattedLabel = label.charAt(0).toUpperCase() + label.slice(1);
      return {
        id: createId('ing'),
        quantity: qty,
        unit,
        label: formattedLabel,
        aisle: inferAisle(formattedLabel),
      };
    }
  }

  return {
    id: createId('ing'),
    quantity: '',
    label: cleaned,
    aisle: inferAisle(cleaned),
  };
}

function mapServerErrorToFrench(error?: ServerImportError['error']): string {
  switch (error) {
    case 'invalid_url':
      return 'Ce lien ne semble pas valide ou n’est pas autorisé.';
    case 'blocked':
      return 'Ce site bloque la lecture automatique. Le lien a été conservé — touchez Modifier pour compléter la recette.';
    case 'timeout':
      return 'Le site a mis trop de temps à répondre. Le lien a été conservé — vous pouvez compléter la recette manuellement.';
    case 'not_html':
      return 'Ce lien ne pointe pas vers une page web de recette.';
    case 'too_large':
      return 'La page est trop volumineuse pour être analysée automatiquement.';
    default:
      return 'Extraction automatique indisponible pour ce lien. Touchez Modifier pour compléter la recette.';
  }
}

export async function fetchRecipeFromServer(
  normalizedUrl: string,
  authorName: string
): Promise<{ result?: ImportUrlResult; errorNotice?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVER_TIMEOUT_MS);

  try {
    const endpoint = `/api/import?url=${encodeURIComponent(normalizedUrl)}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    const contentType = res.headers.get('Content-Type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return {};
    }

    const payload = (await res.json()) as ServerImportResponse;
    if (!payload.ok) {
      return { errorNotice: mapServerErrorToFrench(payload.error) };
    }

    const totalMinutes = payload.totalMinutes ?? 25;
    const title =
      payload.title && !looksLikeRandomCode(payload.title)
        ? payload.title
        : extractTitleFromUrl(payload.sourceUrl || normalizedUrl);
    const category = inferCategoryFromText(
      `${title} ${payload.description ?? ''} ${payload.sourceUrl}`
    );

    const ingredients = (payload.ingredients ?? [])
      .map((line) => parseIngredientLine(line))
      .filter((i) => i.label.length > 0);

    const steps = (payload.steps ?? []).map((s) => s.trim()).filter(Boolean);
    const sourceName = payload.sourceName || detectSourceName(payload.sourceUrl || normalizedUrl);

    const recipe: Recipe = {
      id: createId('imp'),
      title,
      description:
        payload.description || `Recette importée depuis ${sourceName}.`,
      image: payload.image,
      category,
      tags: totalMinutes <= 25 && category !== 'Rapide' ? ['Rapide'] : undefined,
      prepTime: totalMinutes,
      servings: payload.servings ?? 4,
      difficulty: totalMinutes <= 25 ? 'Facile' : totalMinutes <= 60 ? 'Moyen' : 'Élaboré',
      ingredients,
      steps,
      authorName,
      source: sourceName,
      sourceUrl: payload.sourceUrl || normalizedUrl,
      isShared: true,
      createdAt: new Date().toISOString(),
    };

    const notice =
      payload.mode === 'extracted'
        ? 'Recette importée : vérifiez les quantités avant d’ajouter au carnet.'
        : `Titre et aperçu récupérés depuis ${sourceName}. Touchez Modifier pour compléter les ingrédients et étapes.`;

    return {
      result: {
        recipe,
        mode: payload.mode,
        notice,
      },
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Importe une recette depuis son URL :
 * 1. Vérifie la connexion réseau (`navigator.onLine`).
 * 2. Appelle `/api/import` sur le Worker Cloudflare (modes `extracted` ou `metadata`).
 * 3. Repli local (`mode: 'slug'`) si le serveur échoue ou est indisponible.
 */
export async function importRecipeFromUrl(
  rawUrl: string,
  authorName: string
): Promise<ImportUrlResult> {
  const normalizedUrl = normalizeRecipeUrl(rawUrl);
  if (!normalizedUrl) {
    throw new Error('Veuillez saisir un lien web valide (ex. https://www.marmiton.org/...).');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Vous êtes actuellement hors ligne. Reconnectez-vous à Internet pour importer un lien.'
    );
  }

  const serverOutcome = await fetchRecipeFromServer(normalizedUrl, authorName);
  if (serverOutcome.result) {
    return serverOutcome.result;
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
    notice:
      serverOutcome.errorNotice ??
      `Impossible de lire automatiquement ce lien depuis ${source}. Touchez Modifier pour compléter les ingrédients et étapes.`,
  };
}

/**
 * Prépare une fiche recette à partir d'une photo.
 */
export async function importRecipeFromPhoto(
  imageDataUrl: string,
  fileName: string,
  authorName: string
): Promise<ImportUrlResult> {
  await new Promise((resolve) => setTimeout(resolve, 400));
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
      'Votre photo a été chargée. Touchez Modifier pour saisir les ingrédients et étapes.',
  };
}
