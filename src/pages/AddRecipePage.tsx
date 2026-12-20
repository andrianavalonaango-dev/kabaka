import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Plus,
  Trash2,
  ChevronDown,
  Clock,
  Users,
} from 'lucide-react';
import { Category, Ingredient, MealSlot, Recipe } from '../types';
import { CATEGORY_STYLES, getUpcomingDates } from '../data/seed';
import { createId } from '../services/recipeService';
import { CategoryIcon } from '../components/CategoryIcon';

interface AddRecipePageProps {
  draft?: Recipe | null;
  activeUser: string;
  onBack: () => void;
  onSave: (
    recipe: Omit<Recipe, 'id' | 'createdAt' | 'authorName'>,
    schedule: { date: string; slot: MealSlot } | null
  ) => void;
}

const CATEGORIES: Category[] = ['Entrées', 'Plats', 'Desserts', 'Rapide'];

export const AddRecipePage: React.FC<AddRecipePageProps> = ({
  draft,
  onBack,
  onSave,
}) => {
  const [title, setTitle] = useState(draft?.title ?? '');
  const [image, setImage] = useState<string | undefined>(draft?.image);
  const [category, setCategory] = useState<Category>(draft?.category ?? 'Plats');
  const [prepTime, setPrepTime] = useState<string>(draft ? String(draft.prepTime) : '');
  const [servings, setServings] = useState<string>(draft ? String(draft.servings) : '4');
  const [ingredients, setIngredients] = useState<Ingredient[]>(draft?.ingredients ?? []);
  const [newIngText, setNewIngText] = useState('');
  const [steps, setSteps] = useState<string[]>(draft?.steps ?? []);
  const [newStepText, setNewStepText] = useState('');
  const [shareWithCircle, setShareWithCircle] = useState(true);
  const [scheduleValue, setScheduleValue] = useState<string>('none');
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const step1Done = title.trim().length > 1;
  const step2Done = ingredients.length > 0 && steps.length > 0;
  const step3Done = shareWithCircle || scheduleValue !== 'none';

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddIngredient = () => {
    const trimmed = newIngText.trim();
    if (!trimmed) return;
    const match = trimmed.match(/^([\d.,]+)\s*(g|kg|ml|cl|l|L|c\.à\.s|c\.à\.c)?\s+(.+)$/);
    const ing: Ingredient = match
      ? {
          id: createId('ing'),
          quantity: match[1],
          unit: match[2],
          label: match[3],
          aisle: 'Épicerie',
          checked: false,
        }
      : {
          id: createId('ing'),
          quantity: '',
          label: trimmed,
          aisle: 'Épicerie',
          checked: false,
        };
    setIngredients((prev) => [...prev, ing]);
    setNewIngText('');
  };

  const handleAddStep = () => {
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    setSteps((prev) => [...prev, trimmed]);
    setNewStepText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Veuillez donner un titre à votre recette.');
      return;
    }
    setError(null);

    // Capture any pending typed ingredient or step so nothing is lost
    const finalIngredients = [...ingredients];
    if (newIngText.trim()) {
      const trimmed = newIngText.trim();
      const match = trimmed.match(/^([\d.,]+)\s*(g|kg|ml|cl|l|L|c\.à\.s|c\.à\.c)?\s+(.+)$/);
      finalIngredients.push(
        match
          ? { id: createId('ing'), quantity: match[1], unit: match[2], label: match[3], aisle: 'Épicerie' }
          : { id: createId('ing'), quantity: '', label: trimmed, aisle: 'Épicerie' }
      );
    }

    const finalSteps = [...steps];
    if (newStepText.trim()) {
      finalSteps.push(newStepText.trim());
    }

    const parsedTime = Math.max(1, Number(prepTime) || 20);
    const parsedServings = Math.max(1, Number(servings) || 4);

    let schedule: { date: string; slot: MealSlot } | null = null;
    if (scheduleValue !== 'none') {
      const [date, slot] = scheduleValue.split('|') as [string, MealSlot];
      schedule = { date, slot };
    }

    onSave(
      {
        title: title.trim(),
        description:
          draft?.description && draft.description.trim().length > 0
            ? draft.description
            : `Recette maison ajoutée au carnet (${category}, ${parsedTime} min).`,
        image,
        category,
        tags: draft?.tags,
        prepTime: parsedTime,
        cookTime: draft?.cookTime,
        servings: parsedServings,
        difficulty: parsedTime <= 20 ? 'Facile' : parsedTime <= 45 ? 'Moyen' : 'Élaboré',
        ingredients: finalIngredients,
        steps: finalSteps,
        source: draft?.source ?? 'Carnet familial',
        sourceUrl: draft?.sourceUrl,
        isShared: shareWithCircle,
      },
      schedule
    );
  };

  return (
    <form onSubmit={handleSubmit} className="px-5 pt-safe pb-28 space-y-5 animate-screen">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour"
          className="w-9 h-9 rounded-full hover:bg-white flex items-center justify-center text-ink-900 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[18px] font-extrabold text-ink-900 tracking-tight">
          Ajouter un plat
        </h1>
        <div className="w-9" />
      </header>

      {/* Progress stepper */}
      <div className="flex items-center justify-center gap-0 py-1">
        {[
          { done: step1Done, label: 'Détails' },
          { done: step2Done, label: 'Recette' },
          { done: step3Done, label: 'Partage' },
        ].map((st, idx, arr) => (
          <React.Fragment key={st.label}>
            <div className="flex flex-col items-center">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 ${
                  st.done
                    ? 'bg-mint-500 text-white shadow-sm'
                    : 'bg-white border-2 border-mint-200 text-transparent'
                }`}
              >
                <Check className="w-4 h-4" strokeWidth={3} />
              </span>
            </div>
            {idx < arr.length - 1 && (
              <div
                className={`w-12 h-[2.5px] rounded-full transition-colors duration-300 ${
                  st.done ? 'bg-mint-500' : 'bg-mint-200'
                }`}
              />
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Section 1: Détails de la recette */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink-900">Détails de la recette</h2>
          <p className="text-[11.5px] text-ink-500">
            Renseignez le nom du plat, ajoutez une photo et choisissez sa catégorie.
          </p>
        </div>

        <div className="flex items-stretch gap-3">
          <div className="flex-1 bg-white rounded-2xl border border-mint-100/80 shadow-card px-3.5 py-2.5 flex flex-col justify-center">
            <label htmlFor="recipe-title" className="text-[11px] font-semibold text-ink-400">
              Titre
            </label>
            <input
              id="recipe-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Nom de votre plat..."
              className="mt-0.5 text-[14.5px] font-bold text-ink-900 placeholder:text-ink-400/70 focus:outline-none bg-transparent"
            />
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Choisir une photo"
            className="relative w-[78px] h-[72px] rounded-2xl overflow-hidden shadow-card shrink-0 group ring-1 ring-mint-200 bg-mint-50 flex flex-col items-center justify-center text-ink-500 hover:text-coral-500 transition-colors"
          >
            {image ? (
              <>
                <img src={image} alt="Aperçu du plat" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-ink-900/35 group-hover:bg-ink-900/45 flex items-center justify-center transition-colors">
                  <Camera className="w-5 h-5 text-white" strokeWidth={2} />
                </div>
              </>
            ) : (
              <>
                <Camera className="w-5 h-5" strokeWidth={1.9} />
                <span className="text-[9.5px] font-bold mt-1">Photo</span>
              </>
            )}
          </button>
        </div>

        {error && <p className="text-xs font-semibold text-red-500 px-1">{error}</p>}

        {/* Professional Categories chips */}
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
                    : 'bg-white text-ink-500 border-mint-100 hover:border-mint-200'
                }`}
              >
                <CategoryIcon category={cat} className="w-3.5 h-3.5" strokeWidth={2.2} />
                {cat}
              </button>
            );
          })}
        </div>

        {/* Time & servings */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white rounded-2xl border border-mint-100/80 shadow-card px-3.5 py-2.5 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-coral-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[10.5px] font-semibold text-ink-400 block">
                Préparation (min)
              </label>
              <input
                type="number"
                min={1}
                max={300}
                value={prepTime}
                placeholder="Ex. 25"
                onChange={(e) => setPrepTime(e.target.value)}
                className="w-full text-[14px] font-bold text-ink-900 placeholder:text-ink-300 focus:outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-mint-100/80 shadow-card px-3.5 py-2.5 flex items-center gap-2.5">
            <Users className="w-4 h-4 text-mint-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[10.5px] font-semibold text-ink-400 block">
                Personnes
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={servings}
                placeholder="Ex. 4"
                onChange={(e) => setServings(e.target.value)}
                className="w-full text-[14px] font-bold text-ink-900 placeholder:text-ink-300 focus:outline-none bg-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Ingrédients requis */}
      <section className="space-y-2.5">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink-900">Ingrédients requis</h2>
          <p className="text-[11.5px] text-ink-500">
            Ajoutez vos ingrédients avec leur quantité : ils alimenteront automatiquement votre liste de courses.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-2 shadow-card border border-mint-100/80 divide-y divide-gray-100">
          {ingredients.map((ing) => (
            <div key={ing.id} className="flex items-center gap-2.5 px-3 py-2.5 group">
              <Check className="w-4 h-4 text-mint-500 shrink-0" strokeWidth={2.5} />
              <span
                className={`flex-1 text-[13.5px] ${
                  ing.checked ? 'line-through text-ink-400' : 'text-ink-900 font-medium'
                }`}
              >
                {ing.quantity}
                {ing.unit ? ` ${ing.unit}` : ''} {ing.label}
              </span>
              <button
                type="button"
                onClick={() =>
                  setIngredients((prev) => prev.filter((item) => item.id !== ing.id))
                }
                aria-label="Supprimer l'ingrédient"
                className="text-ink-300 hover:text-red-400 p-1 opacity-70 hover:opacity-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setIngredients((prev) =>
                    prev.map((item) =>
                      item.id === ing.id ? { ...item, checked: !item.checked } : item
                    )
                  )
                }
                aria-label="Cocher l'ingrédient"
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                  ing.checked
                    ? 'bg-mint-500 border-mint-500 text-white'
                    : 'border-gray-300 bg-white'
                }`}
              >
                {ing.checked && <Check className="w-3 h-3" strokeWidth={3} />}
              </button>
            </div>
          ))}

          {/* Add ingredient input */}
          <div className="flex items-center gap-2 px-3 py-2.5">
            <Plus className="w-4 h-4 text-mint-600 shrink-0" />
            <input
              type="text"
              value={newIngText}
              onChange={(e) => setNewIngText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddIngredient();
                }
              }}
              placeholder="Ajouter un ingrédient (ex. 200g Farine)"
              className="flex-1 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none bg-transparent"
            />
            {newIngText.trim() && (
              <button
                type="button"
                onClick={handleAddIngredient}
                className="px-2.5 py-1 rounded-full bg-mint-100 text-mint-600 text-[11px] font-bold"
              >
                Ajouter
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Section 3: Étapes de préparation */}
      <section className="space-y-2.5">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink-900">Étapes de préparation</h2>
          <p className="text-[11.5px] text-ink-500">
            Découpez la préparation en étapes simples pour cuisiner facilement.
          </p>
        </div>

        <div className="space-y-2.5">
          {steps.map((st, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl px-4 py-3 shadow-card border border-mint-100/80 flex items-start gap-2.5"
            >
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-ink-400">Étape {idx + 1}</p>
                <input
                  type="text"
                  value={st}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((val, i) => (i === idx ? e.target.value : val))
                    )
                  }
                  className="w-full text-[13.5px] font-medium text-ink-900 focus:outline-none bg-transparent mt-0.5"
                />
              </div>
              <button
                type="button"
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Supprimer l'étape"
                className="text-ink-300 hover:text-red-400 p-1 mt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-2 bg-white/85 rounded-2xl px-4 py-3 border border-dashed border-mint-200">
            <Plus className="w-4 h-4 text-mint-600 shrink-0" />
            <input
              type="text"
              value={newStepText}
              onChange={(e) => setNewStepText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddStep();
                }
              }}
              placeholder="Ajouter une étape (ex. Préchauffer le four à 180°C)..."
              className="flex-1 text-[13px] text-ink-900 placeholder:text-ink-400 focus:outline-none bg-transparent"
            />
            {newStepText.trim() && (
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

      {/* Section 4: Partager & Planifier */}
      <section className="space-y-2.5">
        <div>
          <h2 className="text-[15px] font-extrabold text-ink-900">Partager & Planifier</h2>
          <p className="text-[11.5px] text-ink-500">
            Partagez ce plat avec votre cercle Kabaka et placez-le directement dans la semaine.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-4 shadow-card border border-mint-100/80 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-medium text-ink-900">
              Partager avec un proche
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={shareWithCircle}
              onClick={() => setShareWithCircle((v) => !v)}
              className={`relative w-12 h-7 rounded-full transition-colors duration-200 ${
                shareWithCircle ? 'bg-mint-500' : 'bg-gray-200'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  shareWithCircle ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-100">
            <span className="text-[13.5px] font-medium text-ink-900 shrink-0">
              Planifier sur une date
            </span>
            <div className="relative">
              <select
                value={scheduleValue}
                onChange={(e) => setScheduleValue(e.target.value)}
                className="appearance-none bg-mint-50 border border-mint-200 text-ink-900 text-[12.5px] font-bold pl-3 pr-8 py-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-400/40 cursor-pointer"
              >
                <option value="none">Plus tard</option>
                {getUpcomingDates().flatMap((date) => [
                  <option key={`${date.date}-midi`} value={`${date.date}|midi`}>
                    {date.isToday ? 'Aujourd’hui' : `${date.full} ${date.dateNum}`} · midi
                  </option>,
                  <option key={`${date.date}-soir`} value={`${date.date}|soir`}>
                    {date.isToday ? 'Aujourd’hui' : `${date.full} ${date.dateNum}`} · soir
                  </option>,
                ])}
              </select>
              <ChevronDown className="w-4 h-4 text-ink-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </section>

      <button
        type="submit"
        className="w-full h-[52px] rounded-2xl bg-coral-500 hover:bg-coral-600 text-white font-extrabold text-[15px] shadow-coral transition-all active:scale-[0.99]"
      >
        Enregistrer dans Kabaka
      </button>
    </form>
  );
};
