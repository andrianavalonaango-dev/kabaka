import { Ingredient, PlannedMeal, Recipe, ShoppingItem } from '../types';

function parseNumericQuantity(raw: string): number | null {
  if (!raw) return null;
  const normalized = raw.replace(',', '.').trim();
  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : null;
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

function normalizeKey(label: string, unit?: string): string {
  const cleanLabel = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  const cleanUnit = (unit ?? '').toLowerCase().trim();
  return `${cleanLabel}::${cleanUnit}`;
}

export function generateShoppingList(
  plans: PlannedMeal[],
  recipes: Recipe[],
  checks: Record<string, boolean>
): ShoppingItem[] {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const grouped = new Map<
    string,
    {
      key: string;
      name: string;
      unit?: string;
      totalNum: number | null;
      rawQuantities: string[];
      aisle: NonNullable<Ingredient['aisle']>;
      fromRecipes: Set<string>;
    }
  >();

  for (const plan of plans) {
    const recipe = recipeMap.get(plan.recipeId);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      const key = normalizeKey(ing.label, ing.unit);
      const aisle = ing.aisle ?? 'Épicerie';
      const parsed = parseNumericQuantity(ing.quantity);
      const existing = grouped.get(key);

      if (!existing) {
        grouped.set(key, {
          key,
          name: ing.label,
          unit: ing.unit,
          totalNum: parsed,
          rawQuantities: parsed === null && ing.quantity ? [ing.quantity] : [],
          aisle,
          fromRecipes: new Set([recipe.title]),
        });
      } else {
        existing.fromRecipes.add(recipe.title);
        if (parsed !== null && existing.totalNum !== null) {
          existing.totalNum += parsed;
        } else if (ing.quantity) {
          existing.totalNum = null;
          existing.rawQuantities.push(ing.quantity);
        }
      }
    }
  }

  const aisleOrder: Record<NonNullable<Ingredient['aisle']>, number> = {
    'Fruits & Légumes': 1,
    'Viandes & Poissons': 2,
    Crèmerie: 3,
    Boulangerie: 4,
    Épicerie: 5,
  };

  return Array.from(grouped.values())
    .map((entry) => {
      const qtyPart =
        entry.totalNum !== null
          ? `${formatNumber(entry.totalNum)}${entry.unit ? ` ${entry.unit}` : ''}`
          : entry.rawQuantities.join(' + ');
      return {
        id: entry.key,
        key: entry.key,
        name: entry.name,
        displayText: qtyPart ? `${qtyPart} ${entry.name}` : entry.name,
        aisle: entry.aisle,
        checked: Boolean(checks[entry.key]),
        fromRecipes: Array.from(entry.fromRecipes),
      };
    })
    .sort((a, b) => {
      const orderDiff = aisleOrder[a.aisle] - aisleOrder[b.aisle];
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name, 'fr');
    });
}
