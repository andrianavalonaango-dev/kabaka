import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Clock,
  Users,
  ChefHat,
  Loader2,
  Check,
  Sparkles,
} from 'lucide-react';
import { Category, Difficulty, Ingredient, Recipe } from '../types';
import { CATEGORY_STYLES } from '../data/seed';
import { createId } from '../services/recipeService';
import { CategoryIcon } from './CategoryIcon';
import { RecipeCover } from './RecipeCover';

interface RecipeEditViewProps {
  recipe: Recipe;
  onCancel: () => void;
  onSave: (updated: Recipe) => Promise<{ ok: boolean; error?: string }>;
}

const CATEGORIES: Category[] = ['Entrées', 'Plats', 'Desserts', 'Rapide'];
const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'Facile', label: 'Facile' },
  { value: 'Moyen', label: 'Moyen' },
  { value: 'Élaboré', label: 'Difficile' },
];

function scaleQty(raw: string, factor: number): string {
  if (!raw || factor === 1) return raw;
  const num = parseFloat(raw.replace(',', '.'));
  if (!Number.isFinite(num)) return raw;
  const scaled = num * factor;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1).replace('.', ',');
}

export const RecipeEditView: React.FC<RecipeEditViewProps> = ({
  recipe,
  onCancel,
  onSave,
}) => {
  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description);
  const [image, setImage] = useState<string | undefined>(recipe.image);
  const [category, setCategory] = useState<Category>(recipe.category);
  const [source, setSource] = useState(recipe.source ?? 'Carnet familial');
  const [totalMinutes, setTotalMinutes] = useState<string>(
    String(recipe.prepTime + (recipe.cookTime ?? 0))
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(recipe.difficulty);
  const [servings, setServings] = useState<number>(recipe.servings);
  const [ingredients, setIngredients] = useState<Ingredient[]>(() =>
    recipe.ingredients.map((i) => ({ ...i }))
  );
  const [steps, setSteps] = useState<string[]>(() => [...recipe.steps]);

  const [newQty, setNewQty] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newStep, setNewStep] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScaleIngredients = () => {
    const base = Math.max(1, recipe.servings);
    if (servings === base) return;
    const factor = servings / base;
    setIngredients((prev) =>
      prev.map((ing) => ({
        ...ing,
        quantity: scaleQty(ing.quantity, factor),
      }))
    );
  };

  const handleAddIngredient = () => {
    const label = newLabel.trim();
    if (!label) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: createId('ing'),
        quantity: newQty.trim(),
        unit: newUnit.trim() || undefined,
        label,
        aisle: 'Épicerie',
      },
    ]);
    setNewQty('');
    setNewUnit('');
    setNewLabel('');
  };

  const moveIngredient = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ingredients.length) return;
    setIngredients((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleAddStep = () => {
    const text = newStep.trim();
    if (!text) return;
    setSteps((prev) => [...prev, text]);
    setNewStep('');
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Veuillez renseigner un titre pour cette recette.');
      return;
    }

    const parsedMinutes = Math.max(1, Number(totalMinutes) || 20);

    // Include any pending typed ingredient or step
    const finalIngredients = ingredients
      .map((ing) => ({
        ...ing,
        quantity: ing.quantity.trim(),
        unit: ing.unit?.trim() || undefined,
        label: ing.label.trim(),
      }))
      .filter((ing) => ing.label.length > 0);

    if (newLabel.trim()) {
      finalIngredients.push({
        id: createId('ing'),
        quantity: newQty.trim(),
        unit: newUnit.trim() || undefined,
        label: newLabel.trim(),
        aisle: 'Épicerie',
      });
    }

    const finalSteps = steps.map((s) => s.trim()).filter(Boolean);
    if (newStep.trim()) {
      finalSteps.push(newStep.trim());
    }

    setError(null);
    setSaving(true);
    try {
      const updated: Recipe = {
        ...recipe,
        title: cleanTitle,
        description: description.trim() || `Recette ${category.toLowerCase()} (${parsedMinutes} min).`,
        image,
        category,
        source: source.trim() || 'Carnet familial',
        prepTime: parsedMinutes,
        cookTime: undefined,
        difficulty,
        servings: Math.max(1, servings),
        ingredients: finalIngredients,
        steps: finalSteps,
      };
      const res = await onSave(updated);
      if (!res.ok) {
        setError(res.error ?? 'Une erreur est survenue lors de l’enregistrement.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col max-h-[92dvh] overflow-hidden">
      {/* Sticky Edit Header */}
      <div className="px-5 py-4 bg-white border-b border-mint-100 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="text-[13.5px] font-bold text-ink-500 hover:text-ink-900 disabled:opacity-50"
        >
          Annuler
        </button>
        <h2 className="text-[16px] font-extrabold text-ink-900">Modifier la recette</h2>
        <button
          type="submit"
          disabled={saving}
          className="px-3.5 py-1.5 rounded-full bg-coral-500 hover:bg-coral-600 disabled:opacity-60 text-white text-[12.5px] font-bold flex items-center gap-1.5 shadow-sm transition-colors"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          {saving ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>

      {/* Scrollable Edit Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[12.5px] font-semibold text-red-600">
            {error}
          </div>
        )}

        {/* Photo + Title + Source */}
        <section className="space-y-3">
          <div className="relative h-44 rounded-3xl overflow-hidden bg-mint-100 border border-mint-200/80">
            <RecipeCover
              image={image}
              title={title || recipe.title}
              category={category}
              className="w-full h-full object-cover"
              iconClassName="w-12 h-12 opacity-60"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              {image && (
                <button
                  type="button"
                  onClick={() => setImage(undefined)}
                  aria-label="Supprimer la photo"
                  className="px-3 py-1.5 rounded-full bg-ink-900/75 hover:bg-ink-900 text-white text-[11.5px] font-bold flex items-center gap-1 backdrop-blur-sm"
                >
                  <X className="w-3.5 h-3.5" />
                  Supprimer
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-full bg-white/95 hover:bg-white text-ink-900 text-[11.5px] font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Camera className="w-3.5 h-3.5 text-coral-500" />
                {image ? 'Changer la photo' : 'Ajouter une photo'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-mint-100 shadow-card px-3.5 py-2.5">
            <label htmlFor="edit-title" className="text-[11px] font-semibold text-ink-400 block">
              Titre
            </label>
            <input
              id="edit-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="w-full text-[15px] font-bold text-ink-900 focus:outline-none bg-transparent mt-0.5"
            />
          </div>

          <div className="bg-white rounded-2xl border border-mint-100 shadow-card px-3.5 py-2.5">
            <label htmlFor="edit-desc" className="text-[11px] font-semibold text-ink-400 block">
              Description courte
            </label>
            <textarea
              id="edit-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez brièvement ce plat..."
              className="w-full text-[13px] text-ink-900 focus:outline-none bg-transparent mt-0.5 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {CATEGORIES.map((cat) => {
                const style = CATEGORY_STYLES[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[12px] font-bold border transition-all shrink-0 ${
                      active
                        ? `${style.bg} ${style.text} border-coral-400 ring-2 ring-coral-400/20`
                        : 'bg-white text-ink-500 border-mint-100'
                    }`}
                  >
                    <CategoryIcon category={cat} className="w-3.5 h-3.5" strokeWidth={2.2} />
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-mint-100 shadow-card px-3.5 py-2.5">
              <label htmlFor="edit-source" className="text-[11px] font-semibold text-ink-400 block">
                Carnet / Source
              </label>
              <input
                id="edit-source"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Ex. Carnet familial"
                className="w-full text-[13.5px] font-semibold text-ink-900 focus:outline-none bg-transparent mt-0.5"
              />
            </div>
          </div>
        </section>

        {/* Metadata */}
        <section className="space-y-2.5">
          <h3 className="text-[14px] font-extrabold text-ink-900">Informations pratiques</h3>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-white rounded-2xl border border-mint-100 shadow-card p-2.5">
              <label className="text-[10px] font-semibold text-ink-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-coral-500" />
                Durée (min)
              </label>
              <input
                type="number"
                min={1}
                max={600}
                value={totalMinutes}
                onChange={(e) => setTotalMinutes(e.target.value)}
                className="w-full text-[14px] font-bold text-ink-900 focus:outline-none bg-transparent mt-1"
              />
            </div>

            <div className="bg-white rounded-2xl border border-mint-100 shadow-card p-2.5">
              <label className="text-[10px] font-semibold text-ink-400 flex items-center gap-1">
                <ChefHat className="w-3 h-3 text-mint-600" />
                Difficulté
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full text-[13px] font-bold text-ink-900 focus:outline-none bg-transparent mt-1"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-mint-100 shadow-card p-2.5">
              <label className="text-[10px] font-semibold text-ink-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-pastel-sky-text" />
                Personnes
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={servings}
                onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))}
                className="w-full text-[14px] font-bold text-ink-900 focus:outline-none bg-transparent mt-1"
              />
            </div>
          </div>

          {servings !== recipe.servings && ingredients.length > 0 && (
            <button
              type="button"
              onClick={handleScaleIngredients}
              className="w-full py-2 px-3 rounded-2xl bg-mint-50 hover:bg-mint-100 border border-mint-200 text-mint-600 text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ajuster les quantités pour {servings} {servings <= 1 ? 'personne' : 'personnes'}
            </button>
          )}
        </section>

        {/* Ingredients */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-extrabold text-ink-900">Ingrédients</h3>
            <span className="text-[11px] font-semibold text-mint-600 bg-mint-100 px-2.5 py-0.5 rounded-full">
              {ingredients.length} {ingredients.length <= 1 ? 'élément' : 'éléments'}
            </span>
          </div>

          <div className="space-y-2">
            {ingredients.map((ing, idx) => (
              <div
                key={ing.id}
                className="bg-white rounded-2xl p-2 border border-mint-100 shadow-card flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={ing.quantity}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, quantity: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Qté"
                  aria-label="Quantité"
                  className="w-14 px-2 py-1.5 rounded-xl bg-mint-50/70 text-[12.5px] font-bold text-ink-900 text-center focus:outline-none"
                />
                <input
                  type="text"
                  value={ing.unit ?? ''}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, unit: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Unité"
                  aria-label="Unité"
                  className="w-14 px-2 py-1.5 rounded-xl bg-mint-50/70 text-[12.5px] font-medium text-ink-600 text-center focus:outline-none"
                />
                <input
                  type="text"
                  value={ing.label}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Ingrédient"
                  aria-label="Nom de l'ingrédient"
                  className="flex-1 min-w-0 px-2 py-1.5 text-[13px] font-semibold text-ink-900 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => moveIngredient(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Monter"
                  className="p-1 text-ink-400 hover:text-ink-900 disabled:opacity-25"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveIngredient(idx, 1)}
                  disabled={idx === ingredients.length - 1}
                  aria-label="Descendre"
                  className="p-1 text-ink-400 hover:text-ink-900 disabled:opacity-25"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setIngredients((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Supprimer l'ingrédient"
                  className="p-1 text-ink-300 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {/* Add new ingredient row */}
            <div className="bg-white/85 rounded-2xl p-2 border border-dashed border-mint-200 flex items-center gap-1.5">
              <input
                type="text"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="Qté"
                className="w-12 px-2 py-1.5 rounded-xl bg-mint-50 text-[12px] font-bold text-center focus:outline-none"
              />
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="Unité"
                className="w-14 px-2 py-1.5 rounded-xl bg-mint-50 text-[12px] text-center focus:outline-none"
              />
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddIngredient();
                  }
                }}
                placeholder="Nouvel ingrédient..."
                className="flex-1 min-w-0 px-2 py-1.5 text-[12.5px] text-ink-900 placeholder:text-ink-400 focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={handleAddIngredient}
                aria-label="Ajouter l'ingrédient"
                className="w-8 h-8 rounded-xl bg-mint-100 hover:bg-mint-200 text-mint-600 flex items-center justify-center shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="space-y-2.5">
          <h3 className="text-[14px] font-extrabold text-ink-900">Étapes de préparation</h3>
          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-3 border border-mint-100 shadow-card flex items-start gap-2.5"
              >
                <span className="w-6 h-6 rounded-full bg-mint-100 text-mint-600 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <textarea
                  rows={2}
                  value={step}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((val, i) => (i === idx ? e.target.value : val))
                    )
                  }
                  className="flex-1 min-w-0 text-[13px] text-ink-900 focus:outline-none bg-transparent resize-none leading-snug"
                />
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveStep(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Monter l'étape"
                    className="p-1 text-ink-400 hover:text-ink-900 disabled:opacity-25"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStep(idx, 1)}
                    disabled={idx === steps.length - 1}
                    aria-label="Descendre l'étape"
                    className="p-1 text-ink-400 hover:text-ink-900 disabled:opacity-25"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Supprimer l'étape"
                    className="p-1 text-ink-300 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <div className="bg-white/85 rounded-2xl p-2.5 border border-dashed border-mint-200 flex items-center gap-2">
              <Plus className="w-4 h-4 text-coral-500 shrink-0" />
              <input
                type="text"
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStep();
                  }
                }}
                placeholder="Ajouter une étape de préparation..."
                className="flex-1 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none bg-transparent"
              />
              {newStep.trim() && (
                <button
                  type="button"
                  onClick={handleAddStep}
                  className="px-2.5 py-1 rounded-full bg-coral-50 text-coral-600 text-[11px] font-bold"
                >
                  Ajouter
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Sticky Actions */}
      <div className="px-5 py-4 bg-white border-t border-mint-100 grid grid-cols-2 gap-2.5 shrink-0 pb-safe">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-12 rounded-2xl border border-gray-200 text-ink-700 font-bold text-sm hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-12 rounded-2xl bg-coral-500 hover:bg-coral-600 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-coral transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {saving ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
};
