import { Category, Recipe } from '../types';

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

function detectSourceName(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('marmiton')) return 'Marmiton';
  if (lower.includes('750g')) return '750g';
  if (lower.includes('cuisineaz')) return 'CuisineAZ';
  if (lower.includes('journaldesfemmes')) return 'Journal des Femmes';
  if (lower.includes('elle.fr')) return 'ELLE à Table';
  try {
    const host = new URL(url).hostname.replace('www.', '');
    return host.charAt(0).toUpperCase() + host.slice(1);
  } catch {
    return 'Lien web';
  }
}

/**
 * Simulation réaliste d'extraction IA depuis un lien web (Marmiton, 750g, blog...).
 * Prête à être remplacée par une Edge Function Supabase / scraper serveur.
 */
export async function simulateImportFromUrl(url: string, authorName: string): Promise<Recipe> {
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const source = detectSourceName(url);
  const lower = url.toLowerCase();

  if (lower.includes('gratin')) {
    return {
      id: createId('imp'),
      title: 'Gratin Dauphinois fondant',
      description: 'Recette importée avec pommes de terre fondantes, crème infusée à l’ail et muscade.',
      image: '/images/gratin-dauphinois.jpg',
      category: 'Plats',
      prepTime: 20,
      cookTime: 55,
      servings: 6,
      difficulty: 'Facile',
      authorName,
      source,
      sourceUrl: url,
      isShared: true,
      createdAt: new Date().toISOString(),
      ingredients: [
        { id: createId('ing'), quantity: '1,2', unit: 'kg', label: 'Pommes de terre Charlotte', aisle: 'Fruits & Légumes' },
        { id: createId('ing'), quantity: '400', unit: 'ml', label: 'Crème liquide entière', aisle: 'Crèmerie' },
        { id: createId('ing'), quantity: '300', unit: 'ml', label: 'Lait entier', aisle: 'Crèmerie' },
        { id: createId('ing'), quantity: '2', label: 'Gousses d’ail', aisle: 'Fruits & Légumes' },
        { id: createId('ing'), quantity: '1', unit: 'pincée', label: 'Noix de muscade', aisle: 'Épicerie' },
      ],
      steps: [
        'Frotter le plat à gratin à l’ail et le beurrer.',
        'Couper les pommes de terre en fines tranches.',
        'Faire frémir lait, crème et muscade puis verser sur les pommes de terre.',
        'Enfourner 55 min à 180°C jusqu’à obtenir une croûte dorée.',
      ],
    };
  }

  if (lower.includes('saumon') || lower.includes('poisson')) {
    return {
      id: createId('imp'),
      title: 'Saumon grillé au citron & aneth',
      description: 'Pavé de saumon croustillant accompagné d’asperges vertes et tomates cerises.',
      image: '/images/saumon-grille.jpg',
      category: 'Rapide',
      prepTime: 10,
      cookTime: 15,
      servings: 2,
      difficulty: 'Facile',
      authorName,
      source,
      sourceUrl: url,
      isShared: true,
      createdAt: new Date().toISOString(),
      ingredients: [
        { id: createId('ing'), quantity: '2', label: 'Pavés de saumon', aisle: 'Viandes & Poissons' },
        { id: createId('ing'), quantity: '1', label: 'Botte d’asperges vertes', aisle: 'Fruits & Légumes' },
        { id: createId('ing'), quantity: '1', label: 'Citron jaune', aisle: 'Fruits & Légumes' },
        { id: createId('ing'), quantity: '12', label: 'Tomates cerises', aisle: 'Fruits & Légumes' },
      ],
      steps: [
        'Faire revenir les asperges et tomates cerises 6 minutes à l’huile d’olive.',
        'Snacker le saumon 4 minutes côté peau puis 2 minutes côté chair.',
        'Arroser de citron frais et parsemer d’aneth.',
      ],
    };
  }

  // Default faithful preview matching the design mockup
  return {
    id: createId('imp'),
    title: 'Tarte tatin aux pommes',
    description: 'Pommes fondantes caramélisées au beurre demi-sel sous une pâte feuilletée dorée.',
    image: '/images/tarte-tatin.jpg',
    category: 'Desserts',
    prepTime: 45,
    cookTime: 30,
    servings: 6,
    difficulty: 'Facile',
    authorName,
    source,
    sourceUrl: url || 'https://www.marmiton.org/recettes/tarte-tatin',
    isShared: true,
    createdAt: new Date().toISOString(),
    ingredients: [
      { id: createId('ing'), quantity: '5', label: 'Pommes Golden', aisle: 'Fruits & Légumes' },
      { id: createId('ing'), quantity: '1', label: 'Pâte feuilletée', aisle: 'Crèmerie' },
      { id: createId('ing'), quantity: '100', unit: 'g', label: 'Beurre demi-sel', aisle: 'Crèmerie' },
      { id: createId('ing'), quantity: '80', unit: 'g', label: 'Sucre roux', aisle: 'Épicerie' },
      { id: createId('ing'), quantity: '1', label: 'Gousse de vanille', aisle: 'Épicerie' },
      { id: createId('ing'), quantity: '1', unit: 'pincée', label: 'Cannelle', aisle: 'Épicerie' },
    ],
    steps: [
      'Caraméliser le sucre et le beurre directement dans le moule.',
      'Disposer les pommes épluchées et coupées en quartiers bien serrés.',
      'Recouvrir de la pâte feuilletée en rentrant les bords.',
      'Enfourner 25 minutes à 190°C puis démouler encore tiède.',
    ],
  };
}

/**
 * Simulation réaliste d'extraction OCR/Vision depuis une photo scannée.
 */
export async function simulateImportFromPhoto(
  imageDataUrl: string,
  fileName: string,
  authorName: string
): Promise<Recipe> {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  const title =
    cleanName && cleanName.length > 3 && !cleanName.toLowerCase().startsWith('img')
      ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1)
      : 'Soupe à l’oignon maison';

  return {
    id: createId('scan'),
    title,
    description: 'Recette extraite automatiquement depuis votre photo grâce à l’IA Kabaka.',
    image: imageDataUrl || '/images/soupe-oignon.jpg',
    category: 'Entrées',
    prepTime: 15,
    cookTime: 35,
    servings: 4,
    difficulty: 'Facile',
    authorName,
    source: 'Photo scannée',
    isShared: true,
    createdAt: new Date().toISOString(),
    ingredients: [
      { id: createId('ing'), quantity: '5', label: 'Oignons jaunes', aisle: 'Fruits & Légumes' },
      { id: createId('ing'), quantity: '1', unit: 'L', label: 'Bouillon de légumes', aisle: 'Épicerie' },
      { id: createId('ing'), quantity: '120', unit: 'g', label: 'Gruyère râpé', aisle: 'Crèmerie' },
      { id: createId('ing'), quantity: '6', label: 'Tranches de pain de campagne', aisle: 'Boulangerie' },
      { id: createId('ing'), quantity: '30', unit: 'g', label: 'Beurre demi-sel', aisle: 'Crèmerie' },
    ],
    steps: [
      'Émincer les oignons et les faire caraméliser lentement dans le beurre.',
      'Mouiller avec le bouillon chaud et laisser mijoter 20 minutes.',
      'Répartir en bols avec le pain grillé et le gruyère râpé.',
      'Gratiner 6 minutes sous le gril avant de servir chaud.',
    ],
  };
}
