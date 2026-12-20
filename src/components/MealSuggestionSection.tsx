import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { MealIdea, MealIdeaInput, Recipe, TabRoute } from '../types';

interface MealSuggestionSectionProps {
  recipes: Recipe[];
  mealIdeas: MealIdea[];
  mealIdeasLoading: boolean;
  mealIdeasSaving: boolean;
  mealIdeasError: string | null;
  offlineMode: boolean;
  circleId?: string;
  userId?: string;
  onAddMealIdea: (idea: MealIdeaInput) => Promise<{ ok: boolean; error?: string }>;
  onAddMealIdeasBulk: (ideas: MealIdeaInput[]) => Promise<{ ok: boolean; error?: string }>;
  onUpdateMealIdea: (circleId: string, ideaId: string, patch: MealIdeaInput) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMealIdea: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onResetMealIdeas: () => Promise<{ ok: boolean; error?: string }>;
  onCookToday: (recipe: Recipe) => { scheduled: boolean; message: string };
  onOpenRecipe: (recipe: Recipe) => void;
  onNavigate: (tab: TabRoute) => void;
}

function todayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
}

function readLocalDishes(storageKey: string): MealIdea[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('La liste locale des plats est invalide.');
    return parsed.filter(
      (dish): dish is MealIdea =>
        typeof dish === 'object' &&
        dish !== null &&
        'id' in dish &&
        typeof dish.id === 'string' &&
        'name' in dish &&
        typeof dish.name === 'string' &&
        'description' in dish &&
        typeof dish.description === 'string' &&
        'emoji' in dish &&
        typeof dish.emoji === 'string'
    );
  } catch (error) {
    console.error('[Kabaka] Impossible de lire la liste locale des plats :', error);
    return [];
  }
}

function readExcludedIds(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch (error) {
    console.error('[Kabaka] Impossible de lire les exclusions du jour :', error);
    return [];
  }
}

function pickRandom(dishes: MealIdea[], excludedIds: string[] = []): string | null {
  const available = dishes.filter((dish) => !excludedIds.includes(dish.id));
  if (available.length === 0) return null;
  return available[Math.floor(Math.random() * available.length)].id;
}

function getDishEmoji(name: string): string {
  const normalized = normalizeName(name);
  if (normalized.includes('poulet') || normalized.includes('akoho')) return '🍗';
  if (normalized.includes('poisson') || normalized.includes('poza')) return '🐟';
  if (normalized.includes('riz') || normalized.includes('vary')) return '🍚';
  if (normalized.includes('soupe') || normalized.includes('lasopy') || normalized.includes('rony')) return '🥣';
  if (normalized.includes('legume') || normalized.includes('anana')) return '🥬';
  if (normalized.includes('nouille') || normalized.includes('sao')) return '🍜';
  if (normalized.includes('porc') || normalized.includes('henakisoa')) return '🥘';
  return '🍲';
}

function getRecipeMatch(dish: MealIdea, recipes: Recipe[]): Recipe | undefined {
  const dishName = normalizeName(dish.name);
  return recipes.find((recipe) => normalizeName(recipe.title) === dishName);
}

export const MealSuggestionSection: React.FC<MealSuggestionSectionProps> = ({
  recipes,
  mealIdeas,
  mealIdeasLoading,
  mealIdeasSaving,
  mealIdeasError,
  offlineMode,
  circleId,
  userId,
  onAddMealIdea,
  onAddMealIdeasBulk,
  onUpdateMealIdea,
  onDeleteMealIdea,
  onResetMealIdeas,
  onCookToday,
  onOpenRecipe,
  onNavigate,
}) => {
  const storageScope = circleId ?? userId ?? 'local';
  const dishesCacheKey = `kabaka-meal-ideas-cache:${storageScope}`;
  const exclusionStorageKey = `kabaka-meal-exclusions:${storageScope}:${todayKey()}`;
  const [offlineDishes, setOfflineDishes] = useState<MealIdea[]>(() =>
    readLocalDishes(dishesCacheKey)
  );
  const [excludedIds, setExcludedIds] = useState<string[]>(() =>
    readExcludedIds(exclusionStorageKey)
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmedDish, setConfirmedDish] = useState<MealIdea | null>(null);
  const [confirmedMessage, setConfirmedMessage] = useState('');
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [dishPage, setDishPage] = useState(1);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [editDishName, setEditDishName] = useState('');
  const [editDishDescription, setEditDishDescription] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishDescription, setDishDescription] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState<string | null>(null);

  const dishes = offlineMode ? offlineDishes : mealIdeas;
  const dishPageCount = Math.max(1, Math.ceil(dishes.length / 3));
  const visibleDishes = dishes.slice((dishPage - 1) * 3, dishPage * 3);
  const firstVisibleDish = dishes.length === 0 ? 0 : (dishPage - 1) * 3 + 1;
  const lastVisibleDish = Math.min(dishPage * 3, dishes.length);
  const selectedDish = useMemo(
    () => dishes.find((dish) => dish.id === selectedId) ?? null,
    [dishes, selectedId]
  );
  const selectedRecipe = selectedDish ? getRecipeMatch(selectedDish, recipes) : undefined;
  const confirmedRecipe = confirmedDish ? getRecipeMatch(confirmedDish, recipes) : undefined;
  const validExcludedIds = excludedIds.filter((id) => dishes.some((dish) => dish.id === id));
  const formattedDate = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  const dateLabel = formattedDate.charAt(0).toLocaleUpperCase('fr') + formattedDate.slice(1);
  const busy = mealIdeasSaving;

  useEffect(() => {
    setOfflineDishes(readLocalDishes(dishesCacheKey));
    setExcludedIds(readExcludedIds(exclusionStorageKey));
    setSelectedId(null);
    setConfirmedDish(null);
    setDishPage(1);
    setEditingDishId(null);
  }, [dishesCacheKey, exclusionStorageKey]);

  useEffect(() => {
    setDishPage(1);
  }, [dishes]);

  useEffect(() => {
    if (offlineMode) {
      try {
        window.localStorage.setItem(dishesCacheKey, JSON.stringify(offlineDishes));
        setStorageError(null);
      } catch (error) {
        console.error('[Kabaka] Impossible d’enregistrer la liste locale des plats :', error);
        setStorageError('La sauvegarde locale est indisponible sur cet appareil.');
      }
      return;
    }

    if (mealIdeasLoading || mealIdeasError) return;
    try {
      window.localStorage.setItem(dishesCacheKey, JSON.stringify(mealIdeas));
      setStorageError(null);
    } catch (error) {
      console.error('[Kabaka] Impossible de mettre en cache la liste des plats :', error);
      setStorageError('Le cache hors ligne est indisponible sur cet appareil.');
    }
  }, [dishesCacheKey, mealIdeas, mealIdeasError, mealIdeasLoading, offlineDishes, offlineMode]);

  useEffect(() => {
    if (selectedId && !dishes.some((dish) => dish.id === selectedId)) setSelectedId(null);
  }, [dishes, selectedId]);

  const saveExcludedIds = (ids: string[]) => {
    setExcludedIds(ids);
    try {
      window.localStorage.setItem(exclusionStorageKey, JSON.stringify(ids));
    } catch (error) {
      console.error('[Kabaka] Impossible d’enregistrer les exclusions du jour :', error);
      setStorageError('Les exclusions du jour ne peuvent pas être sauvegardées localement.');
    }
  };

  const addDishes = async (input: MealIdeaInput[]): Promise<boolean> => {
    const uniqueIdeas = input.filter(
      (idea, index) =>
        !dishes.some((dish) => normalizeName(dish.name) === normalizeName(idea.name)) &&
        input.findIndex((other) => normalizeName(other.name) === normalizeName(idea.name)) === index
    );
    if (uniqueIdeas.length === 0) {
      setNotice('Aucun nouveau plat à ajouter : ces noms sont déjà dans votre liste.');
      return false;
    }
    const ideasWithEmoji = uniqueIdeas.map((idea) => ({
      ...idea,
      emoji: idea.emoji ?? getDishEmoji(idea.name),
    }));

    if (offlineMode) {
      const additions = ideasWithEmoji.map((idea) => ({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: idea.name.trim(),
        description: idea.description?.trim() ?? '',
        emoji: idea.emoji,
      }));
      setOfflineDishes((previous) => [...previous, ...additions]);
    } else {
      const result =
        ideasWithEmoji.length === 1
          ? await onAddMealIdea(ideasWithEmoji[0])
          : await onAddMealIdeasBulk(ideasWithEmoji);
      if (!result.ok) {
        setNotice(result.error ?? 'Impossible d’ajouter ces plats.');
        return false;
      }
    }
    setConfirmedDish(null);
    setNotice(`${ideasWithEmoji.length} plat${ideasWithEmoji.length > 1 ? 's ajoutés' : ' ajouté'} à votre liste.`);
    return true;
  };

  const handleAddOne = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = dishName.trim();
    if (!name) {
      setNotice('Saisissez le nom du plat à ajouter.');
      return;
    }
    const added = await addDishes([{ name, description: dishDescription.trim() }]);
    if (added) {
      setDishName('');
      setDishDescription('');
    }
  };

  const handleAddMany = async () => {
    const ideas = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf(' - ');
        return {
          name: (separator === -1 ? line : line.slice(0, separator)).trim(),
          description: separator === -1 ? '' : line.slice(separator + 3).trim(),
        };
      })
      .filter((idea) => idea.name);
    if (ideas.length === 0) {
      setNotice('Collez au moins un nom de plat.');
      return;
    }
    if (await addDishes(ideas)) setBulkText('');
  };

  const suggestMeal = () => {
    const nextExcluded = selectedDish
      ? [...new Set([...validExcludedIds, selectedDish.id])]
      : validExcludedIds;
    const nextId = pickRandom(dishes, nextExcluded);
    if (!nextId && dishes.length > 0) {
      saveExcludedIds([]);
      setSelectedId(pickRandom(dishes));
    } else {
      saveExcludedIds(nextExcluded);
      setSelectedId(nextId);
    }
    setConfirmedDish(null);
    setNotice('');
  };

  const startEditingDish = (dish: MealIdea) => {
    setEditingDishId(dish.id);
    setEditDishName(dish.name);
    setEditDishDescription(dish.description ?? '');
    setNotice('');
  };

  const cancelEditingDish = () => {
    setEditingDishId(null);
    setEditDishName('');
    setEditDishDescription('');
  };

  const saveEditedDish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = editDishName.trim();
    if (!name || !editingDishId) {
      setNotice('Saisissez le nom du plat à modifier.');
      return;
    }
    const patch = { name, description: editDishDescription.trim() };
    if (offlineMode) {
      setOfflineDishes((previous) => previous.map((dish) =>
        dish.id === editingDishId ? { ...dish, ...patch } : dish
      ));
    } else {
      if (!circleId) {
        setNotice('Aucun cercle actif pour enregistrer cette modification.');
        return;
      }
      const result = await onUpdateMealIdea(circleId, editingDishId, patch);
      if (!result.ok) {
        setNotice(result.error ?? 'Impossible de modifier ce plat.');
        return;
      }
    }
    cancelEditingDish();
    setNotice('Plat modifié. Les membres du cercle verront la mise à jour.');
  };


  const removeDish = async (id: string) => {
    if (offlineMode) {
      setOfflineDishes((previous) => previous.filter((dish) => dish.id !== id));
    } else {
      const result = await onDeleteMealIdea(id);
      if (!result.ok) {
        setNotice(result.error ?? 'Impossible de supprimer ce plat.');
        return;
      }
    }
    const nextExcluded = validExcludedIds.filter((excludedId) => excludedId !== id);
    saveExcludedIds(nextExcluded);
    if (selectedId === id) setSelectedId(null);
    if (confirmedDish?.id === id) setConfirmedDish(null);
    setNotice('Plat supprimé de votre liste.');
  };

  const clearList = async () => {
    if (!window.confirm('Vider votre liste ? Tous les plats du cercle actif seront supprimés.')) return;
    if (offlineMode) {
      setOfflineDishes([]);
    } else {
      const result = await onResetMealIdeas();
      if (!result.ok) {
        setNotice(result.error ?? 'Impossible de vider la liste.');
        return;
      }
    }
    saveExcludedIds([]);
    setSelectedId(null);
    setConfirmedDish(null);
    setNotice('Votre liste est vide.');
  };

  const confirmDish = () => {
    if (!selectedDish) return;
    const result = selectedRecipe
      ? onCookToday(selectedRecipe)
      : {
          scheduled: false,
          message: 'Aucune recette correspondante n’est enregistrée ; le planning n’a pas été modifié.',
        };
    setConfirmedDish(selectedDish);
    setConfirmedMessage(result.message);
    setNotice('');
  };

  return (
    <section className="space-y-5" aria-labelledby="meal-suggestion-title">
      <header className="space-y-1 px-0.5">
        <h1 className="text-[24px] font-extrabold leading-tight text-[#1F1815]">Idées repas</h1>
        <p className="text-[12px] font-medium text-[#7A6F6A]">Qu’est-ce qu’on cuisine aujourd’hui ? · {dateLabel}</p>
      </header>

      <section className="space-y-4 rounded-2xl bg-[#FFF2E6] p-5 text-center sm:p-6">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-[#8E0E0E]">
          <CalendarDays className="h-5 w-5" />
        </span>
        <div className="space-y-1.5">
          <h2 id="meal-suggestion-title" className="text-[18px] font-extrabold text-[#1F1815]">Des idées pour ce soir ?</h2>
          <p className="mx-auto max-w-[330px] text-[12px] leading-relaxed text-[#7A6F6A]">
            Aucun repas prévu ? Tirez au sort un plat dans la liste de votre cercle et choisissez quoi cuisiner.
          </p>
        </div>

        {mealIdeasLoading && !offlineMode ? (
          <p className="py-2 text-[12px] font-medium text-[#7A6F6A]" role="status">Chargement des plats du cercle…</p>
        ) : selectedDish ? (
          <div className="rounded-2xl border border-[#F5DFCC]/80 bg-white p-3.5 text-left">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF2E6] text-2xl" aria-hidden="true">
                {selectedDish.emoji || getDishEmoji(selectedDish.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#8E0E0E]">Suggestion du jour</p>
                <h3 className="truncate text-[15px] font-extrabold text-[#1F1815]">{selectedDish.name}</h3>
                {selectedDish.description && <p className="mt-0.5 truncate text-[11px] text-[#7A6F6A]">{selectedDish.description}</p>}
              </div>
              <button type="button" onClick={confirmDish} disabled={busy} aria-label="Je cuisine ce plat" title="Je cuisine ce plat" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF2E6] text-[#8E0E0E]"><CheckCircle2 className="h-4 w-4" /></button>
            </div>
            {confirmedDish && (
              <div className="mt-3 border-t border-[#F5DFCC]/70 pt-3" role="status">
                <p className="text-[11px] font-bold text-[#1F1815]">C’est noté pour aujourd’hui : {confirmedDish.name} !</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-[#7A6F6A]">{confirmedMessage}</p>
                <div className="mt-2 flex gap-2">
                  {confirmedRecipe && <button type="button" onClick={() => onOpenRecipe(confirmedRecipe)} className="inline-flex items-center gap-1 rounded-full bg-[#FFF2E6] px-3 py-1.5 text-[10.5px] font-bold text-[#8E0E0E]"><BookOpen className="h-3 w-3" />Recette</button>}
                  <button type="button" onClick={() => onNavigate('planning')} className="inline-flex items-center gap-1 rounded-full bg-[#FFF2E6] px-3 py-1.5 text-[10.5px] font-bold text-[#8E0E0E]"><CalendarDays className="h-3 w-3" />Planning</button>
                </div>
              </div>
            )}
          </div>
        ) : dishes.length === 0 ? (
          <p className="rounded-xl bg-white/70 px-3 py-2.5 text-[11.5px] text-[#7A6F6A]">
            {mealIdeasError ? 'La liste du cercle est momentanément indisponible.' : 'La liste est vide pour le moment. Ajoutez quelques plats pour lancer le tirage.'}
          </p>
        ) : null}

        {mealIdeasError && !offlineMode && <p className="text-[10.5px] text-[#8E0E0E]" role="status">Synchronisation indisponible : {mealIdeasError}</p>}
        {offlineMode && <p className="text-[10.5px] text-[#7A6F6A]">Mode hors ligne : les modifications resteront sur cet appareil.</p>}
        {notice && <p className="text-[11px] text-[#7A6F6A]" role="status">{notice}</p>}

        <div className="space-y-2">
          <button type="button" onClick={suggestMeal} disabled={busy || mealIdeasLoading || dishes.length === 0} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#8E0E0E] px-4 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#730B0B] disabled:cursor-not-allowed disabled:opacity-50">
            <Lightbulb className="h-4 w-4" />
            Suggérer un repas
          </button>
          <button type="button" onClick={() => { setAddFormOpen((open) => !open); setNotice(''); }} aria-expanded={addFormOpen} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#E8C9B6] bg-white px-4 py-3 text-[13px] font-bold text-[#8E0E0E] transition-colors hover:bg-[#FFFCF9]">
            {addFormOpen ? <ChevronDown className="h-4 w-4 rotate-180" /> : <Plus className="h-4 w-4" />}
            Ajouter un plat
          </button>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="meal-ideas-list-title">
        <div className="flex items-center justify-between px-0.5">
          <h2 id="meal-ideas-list-title" className="text-[15px] font-extrabold text-[#1F1815]">Mes plats ({dishes.length})</h2>
          {dishes.length > 0 && <span className="text-[10.5px] font-medium text-[#7A6F6A]">{offlineMode ? 'Sur cet appareil' : 'Cercle actif'}</span>}
        </div>
        {dishes.length > 0 ? (
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {visibleDishes.map((dish) => (
              <article key={dish.id} className="relative w-[138px] shrink-0 overflow-hidden rounded-2xl border border-[#F5DFCC]/80 bg-white shadow-sm">
                <button type="button" onClick={() => { setSelectedId(dish.id); setConfirmedDish(null); }} className="flex w-full flex-col items-start p-3 text-left">
                  <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2E6] text-xl" aria-hidden="true">{dish.emoji || getDishEmoji(dish.name)}</span>
                  <span className="w-full truncate pr-14 text-[11.5px] font-bold text-[#1F1815]">{dish.name}</span>
                  {dish.description && <span className="mt-0.5 w-full truncate text-[10px] text-[#7A6F6A]">{dish.description}</span>}
                </button>
                <button type="button" onClick={() => startEditingDish(dish)} disabled={busy} aria-label={`Modifier ${dish.name}`} title={`Modifier ${dish.name}`} className="absolute right-9 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-[#8C837E] hover:bg-[#FFF2E6] hover:text-[#8E0E0E] disabled:opacity-50"><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => void removeDish(dish.id)} disabled={busy} aria-label={`Supprimer ${dish.name}`} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-[#8C837E] hover:bg-[#FFF2E6] hover:text-[#8E0E0E] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /></button>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#E8C9B6] bg-white px-4 py-5 text-center">
            <UtensilsCrossed className="mx-auto h-5 w-5 text-[#8E0E0E]" />
            <p className="mt-2 text-[12px] font-bold text-[#1F1815]">Aucun plat dans la liste</p>
            <p className="mt-1 text-[11px] text-[#7A6F6A]">Ajoutez le premier plat du cercle pour commencer.</p>
          </div>
        )}
        {editingDishId && (
          <form onSubmit={(event) => void saveEditedDish(event)} className="space-y-2 rounded-2xl border border-[#F5DFCC]/80 bg-white p-3.5" aria-label="Modifier un plat">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12px] font-extrabold text-[#1F1815]">Modifier le plat</h3>
              <button type="button" onClick={cancelEditingDish} className="text-[10.5px] font-semibold text-[#7A6F6A]">Annuler</button>
            </div>
            <input value={editDishName} onChange={(event) => setEditDishName(event.target.value)} aria-label="Nom modifié du plat" className="h-10 w-full rounded-xl border border-[#F5DFCC] bg-[#FFFCF9] px-3 text-[12px] text-[#1F1815] focus:border-[#8E0E0E]/50 focus:outline-none" />
            <input value={editDishDescription} onChange={(event) => setEditDishDescription(event.target.value)} aria-label="Description modifiée du plat" placeholder="Description facultative" className="h-10 w-full rounded-xl border border-[#F5DFCC] bg-[#FFFCF9] px-3 text-[12px] text-[#1F1815] placeholder:text-[#7A6F6A] focus:border-[#8E0E0E]/50 focus:outline-none" />
            <button type="submit" disabled={busy} className="h-10 w-full rounded-xl bg-[#8E0E0E] text-[11px] font-bold text-white disabled:opacity-60">{busy ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
          </form>
        )}
        {dishes.length > 3 && (
          <div className="space-y-1.5 pt-1">
            <nav aria-label="Pagination des plats" className="flex items-center justify-center gap-1">
              <button
                type="button"
                disabled={dishPage === 1}
                onClick={() => setDishPage((page) => Math.max(1, page - 1))}
                className="rounded-full px-2.5 py-1.5 text-[10.5px] font-semibold text-[#7A6F6A] disabled:cursor-not-allowed disabled:opacity-40"
              >
                &lt; Précédent
              </button>
              {Array.from({ length: dishPageCount }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  aria-current={page === dishPage ? 'page' : undefined}
                  aria-label={`Page ${page}`}
                  onClick={() => setDishPage(page)}
                  className={`flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[10.5px] font-bold ${page === dishPage ? 'bg-[#8E0E0E] text-white' : 'text-[#7A6F6A]'}`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={dishPage === dishPageCount}
                onClick={() => setDishPage((page) => Math.min(dishPageCount, page + 1))}
                className="rounded-full px-2.5 py-1.5 text-[10.5px] font-semibold text-[#7A6F6A] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Suivant &gt;
              </button>
            </nav>
            <p className="text-center text-[10px] text-[#7A6F6A]">
              Affichage {firstVisibleDish}–{lastVisibleDish} sur {dishes.length} plats
            </p>
          </div>
        )}
      </section>

      {addFormOpen && (
        <section className="space-y-3 rounded-2xl border border-[#F5DFCC]/80 bg-white p-4 shadow-sm" aria-label="Formulaire d’ajout de plat">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-extrabold text-[#1F1815]">Ajouter à la liste du cercle</h2>
            {dishes.length > 0 && <button type="button" onClick={() => void clearList()} disabled={busy} className="text-[10.5px] font-bold text-[#8C837E] hover:text-[#8E0E0E] disabled:opacity-50"><RotateCcw className="mr-1 inline h-3 w-3" />Vider</button>}
          </div>
          <form onSubmit={(event) => void handleAddOne(event)} className="space-y-2">
            <input value={dishName} onChange={(event) => setDishName(event.target.value)} placeholder="Nom, par exemple Romazava" aria-label="Nom du plat" className="h-11 w-full rounded-xl border border-[#F5DFCC] bg-[#FFFCF9] px-3.5 text-[12px] text-[#1F1815] placeholder:text-[#7A6F6A] focus:border-[#8E0E0E]/50 focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/10" />
            <input value={dishDescription} onChange={(event) => setDishDescription(event.target.value)} placeholder="Une phrase pour vous rappeler le plat" aria-label="Description facultative" className="h-11 w-full rounded-xl border border-[#F5DFCC] bg-[#FFFCF9] px-3.5 text-[12px] text-[#1F1815] placeholder:text-[#7A6F6A] focus:border-[#8E0E0E]/50 focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/10" />
            <button type="submit" disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8E0E0E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#730B0B] disabled:opacity-60"><Plus className="h-4 w-4" />Ajouter</button>
          </form>
          <div className="space-y-2 border-t border-[#F5DFCC]/70 pt-3">
            <label htmlFor="bulk-meals" className="block text-[11px] font-bold text-[#1F1815]">Ou coller plusieurs plats, un par ligne</label>
            <textarea id="bulk-meals" value={bulkText} onChange={(event) => setBulkText(event.target.value)} placeholder={'Vary amin’anana - Soupe de riz aux brèdes\nMokary'} rows={3} className="w-full resize-y rounded-xl border border-[#F5DFCC] bg-[#FFFCF9] px-3.5 py-3 text-[12px] leading-relaxed text-[#1F1815] placeholder:text-[#7A6F6A] focus:border-[#8E0E0E]/50 focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/10" />
            <button type="button" onClick={() => void handleAddMany()} disabled={busy} className="flex min-h-10 w-full items-center justify-center rounded-xl border border-[#8E0E0E] px-4 py-2 text-[11px] font-bold text-[#8E0E0E] hover:bg-[#FFF2E6] disabled:opacity-60">Ajouter ces plats</button>
          </div>
          {storageError && <p className="text-center text-[11px] text-[#8E0E0E]" role="status">{storageError}</p>}
        </section>
      )}
    </section>
  );
};
