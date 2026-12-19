import React, { useState, useMemo } from 'react';
import {
  MapPin,
  UserCircle2,
  ShoppingBag,
  Plus,
  Trash2,
  ArrowRightLeft,
  CalendarDays,
} from 'lucide-react';
import { DayKey, MealSlot, PlannedMeal, Recipe, TabRoute } from '../types';
import { getWeekDates } from '../data/seed';
import { RecipeCover } from '../components/RecipeCover';

interface PlanningPageProps {
  recipes: Recipe[];
  plans: PlannedMeal[];
  canEdit?: boolean;
  onOpenRecipe: (recipe: Recipe) => void;
  onOpenPicker: (day: DayKey, slot: MealSlot) => void;
  onRemoveMeal: (planId: string) => void;
  onMoveMeal: (planId: string, targetDay: DayKey, targetSlot: MealSlot) => void;
  onOpenShoppingList: () => void;
  onNavigate: (tab: TabRoute) => void;
}

export const PlanningPage: React.FC<PlanningPageProps> = ({
  recipes,
  plans,
  canEdit = true,
  onOpenRecipe,
  onOpenPicker,
  onRemoveMeal,
  onMoveMeal,
  onOpenShoppingList,
  onNavigate,
}) => {
  const weekDates = useMemo(() => getWeekDates(), []);
  const todayObj = weekDates.find((w) => w.isToday) ?? weekDates[2];
  const [selectedDay, setSelectedDay] = useState<DayKey>(todayObj.key);
  const [movingPlan, setMovingPlan] = useState<PlannedMeal | null>(null);

  const recipeMap = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);

  const getPlan = (day: DayKey, slot: MealSlot) =>
    plans.find((p) => p.day === day && p.slot === slot);

  const handleDaySelect = (key: DayKey) => {
    setSelectedDay(key);
    const el = document.getElementById(`day-section-${key}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  return (
    <div className="px-5 pt-safe pb-36 space-y-5 animate-screen relative">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <span className="text-[26px] font-extrabold tracking-tight text-coral-500 leading-none">
          Kabaka
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDaySelect(todayObj.key)}
            aria-label="Aller à aujourd'hui"
            className="w-9 h-9 rounded-full bg-white shadow-card border border-mint-100/80 text-ink-600 hover:text-coral-500 flex items-center justify-center transition-colors"
          >
            <MapPin className="w-[17px] h-[17px]" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Profil et cercle"
            className="w-9 h-9 rounded-full bg-white shadow-card border border-mint-100/80 text-ink-600 hover:text-coral-500 flex items-center justify-center transition-colors"
          >
            <UserCircle2 className="w-[19px] h-[19px]" strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Title + horizontal week selector */}
      <section className="space-y-3.5">
        <h1 className="text-[21px] font-extrabold text-ink-900 tracking-tight">
          Planning de la semaine
        </h1>

        {/* Guide instruction card when no meals are planned yet */}
        {plans.length === 0 && (
          <div className="bg-white rounded-3xl p-4 border border-mint-200/80 shadow-card flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl bg-pastel-sky text-pastel-sky-text flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" strokeWidth={1.9} />
            </span>
            <div className="space-y-1">
              <p className="text-[13px] font-extrabold text-ink-900">
                Organisez vos repas Midi & Soir
              </p>
              <p className="text-[11.5px] text-ink-500 leading-relaxed">
                Touchez un créneau libre pour y associer une recette de votre carnet. Vous pourrez ensuite déplacer vos repas entre les jours et générer automatiquement la liste de courses.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((d) => {
            const active = selectedDay === d.key;
            const hasMeals = plans.some((p) => p.day === d.key);
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => {
                  if (movingPlan) {
                    onMoveMeal(movingPlan.id, d.key, movingPlan.slot);
                    setMovingPlan(null);
                    setSelectedDay(d.key);
                  } else {
                    handleDaySelect(d.key);
                  }
                }}
                className="flex flex-col items-center gap-1 py-1 rounded-2xl transition-all"
              >
                <span
                  className={`flex flex-col items-center justify-center w-full py-2 rounded-2xl transition-all duration-200 ${
                    active
                      ? 'bg-coral-500 text-white shadow-coral'
                      : d.isToday
                      ? 'bg-coral-50 text-coral-600'
                      : 'text-ink-600 hover:bg-white'
                  }`}
                >
                  <span className={`text-[11px] font-semibold ${active ? 'text-white/90' : 'text-ink-400'}`}>
                    {d.short}
                  </span>
                  <span className="text-[15px] font-extrabold leading-tight mt-0.5">
                    {d.dateNum}
                  </span>
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full transition-opacity ${
                    active
                      ? 'bg-coral-500 opacity-100'
                      : hasMeals
                      ? 'bg-mint-500/70 opacity-100'
                      : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {movingPlan && (
          <div className="bg-ink-900 text-white rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-semibold animate-pop">
            <span>Touchez un jour ci-dessus ou un créneau pour déplacer ce plat</span>
            <button
              type="button"
              onClick={() => setMovingPlan(null)}
              className="ml-3 text-coral-300 font-bold shrink-0"
            >
              Annuler
            </button>
          </div>
        )}
      </section>

      {/* Day rows */}
      <div className="space-y-4">
        {weekDates.map((dayObj) => {
          const isHighlighted = dayObj.key === selectedDay;
          const midiPlan = getPlan(dayObj.key, 'midi');
          const soirPlan = getPlan(dayObj.key, 'soir');
          const midiRecipe = midiPlan ? recipeMap.get(midiPlan.recipeId) : undefined;
          const soirRecipe = soirPlan ? recipeMap.get(soirPlan.recipeId) : undefined;

          if (isHighlighted) {
            return (
              <section
                key={dayObj.key}
                id={`day-section-${dayObj.key}`}
                className="space-y-2 scroll-mt-6"
              >
                <h2 className="text-[15px] font-extrabold text-ink-900 px-0.5">
                  {dayObj.full} {dayObj.dateNum}{' '}
                  {dayObj.isToday && (
                    <span className="text-coral-500 font-bold">(Aujourd’hui)</span>
                  )}
                </h2>

                <div className="rounded-[24px] border-[1.5px] border-coral-400/70 bg-gradient-to-br from-[#FFF6F3] to-[#FFECE6] p-3 space-y-2.5 shadow-sm">
                  {(['midi', 'soir'] as MealSlot[]).map((slot) => {
                    const plan = slot === 'midi' ? midiPlan : soirPlan;
                    const recipe = slot === 'midi' ? midiRecipe : soirRecipe;

                    if (plan && recipe) {
                      const total = recipe.prepTime + (recipe.cookTime ?? 0);
                      return (
                        <div
                          key={slot}
                          className="bg-white/95 rounded-2xl p-2.5 flex items-center gap-3 shadow-card border border-white"
                        >
                          <div
                            onClick={() => onOpenRecipe(recipe)}
                            className="w-12 h-12 rounded-full overflow-hidden shrink-0 cursor-pointer ring-2 ring-coral-100"
                          >
                            <RecipeCover
                              image={recipe.image}
                              title={recipe.title}
                              category={recipe.category}
                              className="w-full h-full object-cover"
                              iconClassName="w-5 h-5"
                            />
                          </div>
                          <div
                            onClick={() => onOpenRecipe(recipe)}
                            className="flex-1 min-w-0 cursor-pointer"
                          >
                            <p className="text-[13.5px] font-bold text-ink-900 truncate">
                              {recipe.title}
                            </p>
                            <p className="text-[11px] text-ink-500 truncate">
                              Planifié par {plan.plannedBy} · {total} min
                            </p>
                            {canEdit && (
                              <div className="flex items-center gap-3 mt-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenPicker(dayObj.key, slot);
                                  }}
                                  className="text-[10.5px] font-bold text-coral-500 hover:underline"
                                >
                                  Changer
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMovingPlan(plan);
                                  }}
                                  className="text-[10.5px] font-semibold text-ink-400 hover:text-ink-600 inline-flex items-center gap-0.5"
                                >
                                  <ArrowRightLeft className="w-2.5 h-2.5" />
                                  Déplacer
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRemoveMeal(plan.id);
                                  }}
                                  aria-label="Supprimer du créneau"
                                  className="text-[10.5px] font-semibold text-ink-400 hover:text-red-500 inline-flex items-center gap-0.5"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            )}
                          </div>
                          <span className="text-[11.5px] font-semibold text-ink-500 capitalize pr-1 shrink-0">
                            {slot}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => {
                          if (!canEdit) return;
                          if (movingPlan) {
                            onMoveMeal(movingPlan.id, dayObj.key, slot);
                            setMovingPlan(null);
                          } else {
                            onOpenPicker(dayObj.key, slot);
                          }
                        }}
                        className={`w-full rounded-2xl border border-dashed p-3 flex items-center justify-between text-left transition-colors ${
                          !canEdit
                            ? 'border-gray-200 bg-white/50 opacity-70 cursor-default'
                            : movingPlan
                            ? 'border-coral-500 bg-coral-100/70'
                            : 'border-coral-300/80 bg-white/75 hover:bg-white'
                        }`}
                      >
                        <span className="text-[13px] font-semibold text-coral-600 flex items-center gap-1.5">
                          {canEdit && <Plus className="w-4 h-4" />}
                          {!canEdit
                            ? 'Aucun repas'
                            : movingPlan
                            ? 'Déposer ici'
                            : 'Ajouter un plat'}
                        </span>
                        <span className="text-[11.5px] font-semibold text-ink-500 capitalize">
                          {slot}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          }

          return (
            <section
              key={dayObj.key}
              id={`day-section-${dayObj.key}`}
              className="space-y-2 scroll-mt-6"
            >
              <button
                type="button"
                onClick={() => setSelectedDay(dayObj.key)}
                className="text-[14.5px] font-extrabold text-ink-900 px-0.5 hover:text-coral-500 transition-colors flex items-center gap-1.5"
              >
                <span>
                  {dayObj.full} {dayObj.dateNum}
                </span>
                {dayObj.isToday && (
                  <span className="text-xs font-bold text-coral-500">(Aujourd’hui)</span>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                {(['midi', 'soir'] as MealSlot[]).map((slot) => {
                  const plan = slot === 'midi' ? midiPlan : soirPlan;
                  const recipe = slot === 'midi' ? midiRecipe : soirRecipe;

                  if (plan && recipe) {
                    return (
                      <div
                        key={slot}
                        onClick={() => {
                          if (movingPlan) {
                            onMoveMeal(movingPlan.id, dayObj.key, slot);
                            setMovingPlan(null);
                          } else {
                            onOpenRecipe(recipe);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && onOpenRecipe(recipe)}
                        className={`bg-white rounded-2xl p-2.5 shadow-card border flex items-center gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                          movingPlan
                            ? 'border-coral-300 ring-1 ring-coral-200'
                            : 'border-white hover:border-mint-200'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
                          <RecipeCover
                            image={recipe.image}
                            title={recipe.title}
                            category={recipe.category}
                            className="w-full h-full object-cover"
                            iconClassName="w-5 h-5"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-bold text-ink-900 leading-tight line-clamp-2">
                            {recipe.title}
                          </p>
                          <p className="text-[10.5px] text-ink-400 capitalize mt-0.5">
                            {slot} · {plan.plannedBy}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        if (!canEdit) return;
                        if (movingPlan) {
                          onMoveMeal(movingPlan.id, dayObj.key, slot);
                          setMovingPlan(null);
                        } else {
                          onOpenPicker(dayObj.key, slot);
                        }
                      }}
                      className={`rounded-2xl border border-dashed px-3 py-3.5 flex items-center justify-between text-left transition-colors ${
                        !canEdit
                          ? 'border-gray-200 bg-white/40 opacity-65 cursor-default'
                          : movingPlan
                          ? 'border-coral-400 bg-coral-50'
                          : 'border-mint-200 bg-white/60 hover:bg-white'
                      }`}
                    >
                      <span className="text-[12px] font-medium text-ink-400">
                        {!canEdit ? 'Libre' : movingPlan ? 'Déposer ici' : 'Ajouter...'}
                      </span>
                      <span className="text-[10px] font-bold text-ink-400 capitalize shrink-0 ml-1">
                        {slot}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Floating pill button */}
      <div className="fixed bottom-[86px] inset-x-0 z-30 flex justify-center sm:justify-end sm:pr-6 pointer-events-none px-4">
        <div className="w-full max-w-[440px] flex justify-end">
          <button
            type="button"
            onClick={onOpenShoppingList}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-ink-900 shadow-nav border border-coral-100 hover:border-coral-300 text-[12.5px] font-bold active:scale-95 transition-all"
          >
            <ShoppingBag className="w-4 h-4 text-coral-500" />
            <span>Générer la liste de courses</span>
          </button>
        </div>
      </div>
    </div>
  );
};
