import React, { useState } from 'react';
import {
  X,
  Clock,
  Users,
  Heart,
  Share2,
  CalendarPlus,
  Check,
  ChefHat,
  Trash2,
  ExternalLink,
  Minus,
  Plus,
  Pencil,
} from 'lucide-react';
import { MealSlot, Recipe } from '../types';
import { CATEGORY_STYLES, formatDateKey, getUpcomingDates } from '../data/seed';
import { CategoryIcon } from './CategoryIcon';
import { RecipeCover } from './RecipeCover';
import { RecipeEditView } from './RecipeEditView';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  canEdit?: boolean;
  onClose: () => void;
  onToggleFavorite: (recipeId: string) => void;
  onAssignMeal: (date: string, slot: MealSlot, recipeId: string) => void;
  onUpdate: (updated: Recipe) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (recipeId: string) => void;
  onNotify: (msg: string, tone?: 'coral' | 'mint') => void;
}

function scaleQuantity(raw: string, factor: number): string {
  if (!raw || factor === 1) return raw;
  const num = parseFloat(raw.replace(',', '.'));
  if (!Number.isFinite(num)) return raw;
  const scaled = num * factor;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1).replace('.', ',');
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  canEdit = true,
  onClose,
  onToggleFavorite,
  onAssignMeal,
  onUpdate,
  onDelete,
  onNotify,
}) => {
  const [servings, setServings] = useState<number>(recipe?.servings ?? 4);
  const [checkedIngs, setCheckedIngs] = useState<Record<string, boolean>>({});
  const [showPlanner, setShowPlanner] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('soir');
  const upcomingDates = getUpcomingDates();

  React.useEffect(() => {
    if (recipe) {
      setServings(recipe.servings);
      setCheckedIngs({});
      setShowPlanner(false);
      setSelectedDate(formatDateKey(new Date()));
    } else {
      setIsEditing(false);
    }
  }, [recipe]);

  if (!recipe) return null;

  const catStyle = CATEGORY_STYLES[recipe.category];
  const factor = servings / Math.max(1, recipe.servings);
  const totalTime = recipe.prepTime + (recipe.cookTime ?? 0);

  const handleShare = async () => {
    const shareText = `${recipe.title} (${totalTime} min) — Recette partagée depuis Kabaka`;
    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, text: shareText });
        return;
      } catch {
        // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      onNotify('Recette copiée pour partage !', 'mint');
    } catch {
      onNotify('Prêt à partager avec le cercle', 'mint');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/45 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full max-w-[460px] max-h-[92dvh] bg-[#FAF6F0] rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col animate-pop">
        {isEditing ? (
          <RecipeEditView
            recipe={recipe}
            onCancel={() => setIsEditing(false)}
            onSave={async (updated) => {
              const res = await onUpdate(updated);
              if (res.ok) {
                setIsEditing(false);
              }
              return res;
            }}
          />
        ) : (
          <>
        {/* Hero photo */}
        <div className="relative h-60 sm:h-64 shrink-0 bg-mint-100">
          <RecipeCover
            image={recipe.image}
            title={recipe.title}
            category={recipe.category}
            className="w-full h-full object-cover"
            iconClassName="w-16 h-16 opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-900/55 via-transparent to-ink-900/20" />

          {/* Top action pills */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-md text-ink-900 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (canEdit) {
                    setIsEditing(true);
                  } else {
                    onNotify('Seul le créateur ou un Éditeur peut modifier cette recette.', 'mint');
                  }
                }}
                aria-label="Modifier la recette"
                title={
                  canEdit
                    ? 'Modifier la recette'
                    : 'Modification réservée au créateur ou aux Éditeurs'
                }
                className={`w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-white/70 flex items-center justify-center shadow-sm transition-transform ${
                  canEdit
                    ? 'text-ink-900 active:scale-95 hover:text-coral-500'
                    : 'text-ink-400 opacity-60 cursor-not-allowed'
                }`}
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Partager"
                className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-white/70 text-ink-900 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(recipe.id)}
                aria-label="Favori"
                className={`w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-white/70 flex items-center justify-center shadow-sm active:scale-95 transition-transform ${
                  recipe.isFavorite ? 'text-coral-500' : 'text-ink-600'
                }`}
              >
                <Heart className="w-4 h-4" fill={recipe.isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          {/* Bottom title overlay */}
          <div className="absolute bottom-4 inset-x-5">
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${catStyle.bg} ${catStyle.text}`}>
                <CategoryIcon category={recipe.category} className="w-3 h-3" strokeWidth={2.2} />
                {recipe.category}
              </span>
              {recipe.source && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/85 text-ink-900">
                  {recipe.source}
                </span>
              )}
            </div>
            <h2 className="text-[22px] font-extrabold text-white leading-tight drop-shadow-sm">
              {recipe.title}
            </h2>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div className="space-y-1.5">
            <p className="text-[13.5px] text-ink-600 leading-relaxed">{recipe.description}</p>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold text-coral-500 hover:text-coral-600 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Modifier la recette
              </button>
            ) : (
              <p className="text-[11px] font-medium text-ink-400">
                Mode lecture seule · Seul le créateur ou un Éditeur peut modifier ce plat.
              </p>
            )}
          </div>

          {/* Meta stats strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white rounded-2xl p-3 border border-mint-100 shadow-card flex flex-col items-center text-center">
              <Clock className="w-4 h-4 text-coral-500 mb-1" />
              <span className="text-[13px] font-bold text-ink-900">{totalTime} min</span>
              <span className="text-[10.5px] text-ink-500">Total</span>
            </div>
            <div className="bg-white rounded-2xl p-3 border border-mint-100 shadow-card flex flex-col items-center text-center">
              <ChefHat className="w-4 h-4 text-mint-600 mb-1" />
              <span className="text-[13px] font-bold text-ink-900">
                {recipe.difficulty === 'Élaboré' ? 'Difficile' : recipe.difficulty}
              </span>
              <span className="text-[10.5px] text-ink-500">Par {recipe.authorName}</span>
            </div>
            <div className="bg-white rounded-2xl p-3 border border-mint-100 shadow-card flex flex-col items-center text-center">
              <Users className="w-4 h-4 text-pastel-sky-text mb-1" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-5 h-5 rounded-full bg-mint-50 text-ink-600 flex items-center justify-center hover:bg-mint-100"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-[13px] font-bold text-ink-900">{servings}</span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.min(16, s + 1))}
                  className="w-5 h-5 rounded-full bg-mint-50 text-ink-600 flex items-center justify-center hover:bg-mint-100"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[10.5px] text-ink-500">Personnes</span>
            </div>
          </div>

          {/* Inline quick planner */}
          {showPlanner && (
            <div className="bg-coral-50 border border-coral-200/70 rounded-2xl p-4 space-y-3 animate-screen">
              <p className="text-xs font-bold text-coral-600">Planifier sur une date</p>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {upcomingDates.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                      selectedDate === d.date
                        ? 'bg-coral-500 text-white'
                        : 'bg-white text-ink-600'
                    }`}
                  >
                    {d.isToday ? 'Auj.' : d.short} {d.dateNum}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                {(['midi', 'soir'] as MealSlot[]).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold capitalize transition-colors ${
                      selectedSlot === slot
                        ? 'bg-ink-900 text-white'
                        : 'bg-white text-ink-600'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onAssignMeal(selectedDate, selectedSlot, recipe.id);
                  setShowPlanner(false);
                }}
                className="w-full py-2.5 rounded-xl bg-coral-500 text-white font-bold text-xs shadow-coral"
              >
                Confirmer ce créneau
              </button>
            </div>
          )}

          {/* Ingredients */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-ink-900">Ingrédients</h3>
              <span className="text-[11.5px] font-semibold text-mint-600 bg-mint-100 px-2.5 py-0.5 rounded-full">
                {recipe.ingredients.length} {recipe.ingredients.length <= 1 ? 'élément' : 'éléments'}
              </span>
            </div>
            {recipe.ingredients.length === 0 ? (
              <div className="bg-white rounded-3xl p-4 border border-dashed border-mint-200 text-[12.5px] text-ink-500">
                Aucun ingrédient renseigné pour le moment.
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-2 border border-mint-100/80 shadow-card divide-y divide-gray-100">
                {recipe.ingredients.map((ing) => {
                  const checked = Boolean(checkedIngs[ing.id]);
                  const qty = scaleQuantity(ing.quantity, factor);
                  return (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() =>
                        setCheckedIngs((prev) => ({ ...prev, [ing.id]: !prev[ing.id] }))
                      }
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-mint-50/40 rounded-xl transition-colors"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                          checked
                            ? 'bg-mint-500 border-mint-500 text-white'
                            : 'border-gray-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-[13.5px] flex-1 ${
                          checked ? 'line-through text-ink-400' : 'text-ink-900'
                        }`}
                      >
                        <span className="font-semibold">
                          {qty}
                          {ing.unit ? ` ${ing.unit}` : ''}
                        </span>{' '}
                        {ing.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Steps */}
          <section className="space-y-2.5">
            <h3 className="text-[15px] font-bold text-ink-900">Étapes de préparation</h3>
            {recipe.steps.length === 0 ? (
              <div className="bg-white rounded-2xl p-4 border border-dashed border-mint-200 text-[12.5px] text-ink-500">
                Aucune étape renseignée pour le moment.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recipe.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl p-4 border border-mint-100/80 shadow-card flex gap-3.5"
                  >
                    <span className="w-6 h-6 rounded-full bg-mint-100 text-mint-600 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-semibold text-ink-400 uppercase tracking-wide">
                        Étape {idx + 1}
                      </p>
                      <p className="text-[13.5px] text-ink-900 leading-relaxed">{step}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {recipe.sourceUrl && (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-600 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Source{recipe.source ? ` : ${recipe.source}` : ''}
            </a>
          )}
        </div>

        {/* Bottom sticky actions */}
        <div className="px-5 py-4 bg-white border-t border-mint-100 flex items-center gap-2.5 shrink-0 pb-safe">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                onDelete(recipe.id);
                onClose();
              }}
              aria-label="Supprimer la recette"
              className="w-12 h-12 rounded-2xl border border-gray-200 text-ink-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setShowPlanner((v) => !v)}
            className="flex-1 h-12 rounded-2xl bg-coral-500 hover:bg-coral-600 disabled:bg-gray-200 disabled:text-ink-400 disabled:shadow-none text-white font-bold text-sm flex items-center justify-center gap-2 shadow-coral transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            {!canEdit
              ? 'Lecture seule (Lecteur)'
              : showPlanner
              ? 'Masquer le planning'
              : 'Planifier cette recette'}
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
