import React, { useState } from 'react';
import { X, Search, Clock, Plus } from 'lucide-react';
import { MealSlot, Recipe } from '../types';
import { CATEGORY_STYLES, parseDateKey } from '../data/seed';
import { CategoryIcon } from './CategoryIcon';
import { RecipeCover } from './RecipeCover';

interface PickRecipeModalProps {
  target: { date: string; slot: MealSlot } | null;
  recipes: Recipe[];
  onClose: () => void;
  onPick: (recipeId: string) => void;
  onCreateNew: () => void;
}

export const PickRecipeModal: React.FC<PickRecipeModalProps> = ({
  target,
  recipes,
  onClose,
  onPick,
  onCreateNew,
}) => {
  const [query, setQuery] = useState('');

  if (!target) return null;

  const dayLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseDateKey(target.date));
  const filtered = recipes.filter(
    (r) =>
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/45 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full max-w-[440px] max-h-[82dvh] bg-[#FAF6F0] rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col animate-pop">
        <div className="px-5 pt-5 pb-3 bg-white border-b border-mint-100 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-ink-900">Choisir un plat</h3>
              <p className="text-xs text-coral-500 font-semibold capitalize">
                {dayLabel} · {target.slot}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-mint-50 text-ink-600 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher dans le carnet..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-mint-50 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onCreateNew();
            }}
            className="w-full p-3 rounded-2xl border border-dashed border-coral-300 bg-coral-50/60 text-coral-600 text-xs font-bold flex items-center justify-center gap-2 hover:bg-coral-50 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Créer une nouvelle recette
          </button>

          {filtered.map((recipe) => {
            const cat = CATEGORY_STYLES[recipe.category];
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => {
                  onPick(recipe.id);
                  onClose();
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-mint-100/80 shadow-card hover:border-coral-300 transition-all text-left"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                  <RecipeCover
                    image={recipe.image}
                    title={recipe.title}
                    category={recipe.category}
                    className="w-full h-full object-cover"
                    iconClassName="w-6 h-6"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-bold text-ink-900 truncate">{recipe.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${cat.bg} ${cat.text}`}>
                      <CategoryIcon category={recipe.category} className="w-3 h-3" strokeWidth={2.2} />
                      {recipe.category}
                    </span>
                    <span className="text-[11px] text-ink-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {recipe.prepTime + (recipe.cookTime ?? 0)} min
                    </span>
                  </div>
                </div>
                <span className="w-8 h-8 rounded-full bg-coral-50 text-coral-500 flex items-center justify-center shrink-0">
                  <Plus className="w-4 h-4" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
