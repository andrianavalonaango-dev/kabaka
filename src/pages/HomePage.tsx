import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Clock,
  Heart,
  ChevronRight,
  Users,
  MapPin,
  UserCircle2,
  X,
  Sparkles,
  Plus,
  ScanLine,
  BookOpen,
  CalendarClock,
  Mail,
} from 'lucide-react';
import { Category, CircleInvitation, PlannedMeal, Recipe, TabRoute } from '../types';
import { CATEGORY_STYLES } from '../data/seed';
import { filterRecipes } from '../services/recipeService';
import { InstallPromptBanner } from '../components/InstallPrompt';
import { CategoryIcon } from '../components/CategoryIcon';
import { RecipeCover } from '../components/RecipeCover';

interface HomePageProps {
  recipes: Recipe[];
  plans: PlannedMeal[];
  circleName: string;
  activeUser: string;
  pendingInvitations?: CircleInvitation[];
  onOpenRecipe: (recipe: Recipe) => void;
  onToggleFavorite: (recipeId: string) => void;
  onNavigate: (tab: TabRoute) => void;
}

const CATEGORIES: Category[] = ['Entrées', 'Plats', 'Desserts', 'Rapide'];

export const HomePage: React.FC<HomePageProps> = ({
  recipes,
  plans,
  circleName,
  activeUser,
  pendingInvitations = [],
  onOpenRecipe,
  onToggleFavorite,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category | 'Toutes'>('Toutes');
  const [recipePage, setRecipePage] = useState(1);

  const recipeOfDay = useMemo(
    () => recipes.find((r) => r.isRecipeOfDay) ?? recipes[0] ?? null,
    [recipes]
  );

  const nextToCook = useMemo(() => {
    const latestPlan = plans[plans.length - 1];
    if (latestPlan) {
      const r = recipes.find((rec) => rec.id === latestPlan.recipeId);
      if (r) {
        const dateLabel = new Intl.DateTimeFormat('fr-FR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }).format(new Date(`${latestPlan.date}T00:00:00`));
        return { recipe: r, label: `${dateLabel} · ${latestPlan.slot}`, by: latestPlan.plannedBy };
      }
    }
    if (recipes[0]) {
      return { recipe: recipes[0], label: 'Ajouté récemment', by: recipes[0].authorName };
    }
    return null;
  }, [plans, recipes]);

  const filteredRecipes = useMemo(
    () => filterRecipes(recipes, query, activeCategory),
    [recipes, query, activeCategory]
  );
  const pageCount = Math.max(1, Math.ceil(filteredRecipes.length / 4));
  const pagedRecipes = filteredRecipes.slice((recipePage - 1) * 4, recipePage * 4);

  useEffect(() => {
    setRecipePage(1);
  }, [query, activeCategory]);

  useEffect(() => {
    setRecipePage((page) => Math.min(page, pageCount));
  }, [pageCount]);

  const isFiltering = query.trim().length > 0 || activeCategory !== 'Toutes';

  return (
    <div className="px-5 pt-safe pb-28 space-y-5 animate-screen">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[#8E0E0E] leading-none">
            Kabaka
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#7A6F6A] hover:text-[#8E0E0E] transition-colors"
          >
            <Users className="w-3 h-3 text-[#8E0E0E]" />
            <span>{circleName || `Bonjour ${activeUser}`}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('planning')}
            aria-label="Planning de la semaine"
            className="w-10 h-10 rounded-full bg-white shadow-sm border border-[#F5DFCC]/70 text-[#8E0E0E] hover:bg-[#FBEAE6]/60 flex items-center justify-center transition-colors"
          >
            <MapPin className="w-[18px] h-[18px]" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Profil et cercle familial"
            className="w-10 h-10 rounded-full bg-white shadow-sm border border-[#F5DFCC]/70 text-[#8E0E0E] hover:bg-[#FBEAE6]/60 flex items-center justify-center transition-colors"
          >
            <UserCircle2 className="w-[20px] h-[20px]" strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Discreet PWA Install Banner */}
      <InstallPromptBanner />

      {/* Pending Circle Invitation Banner */}
      {pendingInvitations.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-full bg-white rounded-2xl px-4 py-3 border border-[#F0D6D2] shadow-sm flex items-center gap-3 text-left hover:border-[#8E0E0E]/30 transition-all"
        >
          <span className="w-9 h-9 rounded-xl bg-[#8E0E0E] text-white flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-extrabold text-[#1F1815] truncate">
              {pendingInvitations.length === 1
                ? `${pendingInvitations[0].senderName} vous invite dans « ${pendingInvitations[0].circleName} »`
                : `${pendingInvitations.length} invitations en attente`}
            </p>
            <p className="text-[11px] font-semibold text-[#8E0E0E]">
              Touchez pour ouvrir l’espace Invitations
            </p>
          </div>
          <span className="w-7 h-7 rounded-full bg-[#FBECEE] text-[#8E0E0E] flex items-center justify-center shrink-0">
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-[18px] h-[18px] text-[#8C837E] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un plat ou un ingrédient..."
          className="w-full h-12 pl-11 pr-10 rounded-full bg-white border border-[#F5DFCC]/70 shadow-sm text-[14px] text-[#1F1815] placeholder:text-[#8C837E] focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/20 focus:border-[#8E0E0E]/50 transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Effacer la recherche"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FDECE0] text-[#8E0E0E] flex items-center justify-center hover:bg-[#FBEAE6]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Section 1: Plat du Jour (populated or clean instruction card) */}
      {!isFiltering && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[16px] font-extrabold text-[#1F1815] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#8E0E0E]" />
              Plat du jour
            </h2>
            <span className="text-[11.5px] font-bold text-[#8E0E0E]">
              {recipeOfDay ? 'À la une' : 'Mise en avant'}
            </span>
          </div>

          {recipeOfDay ? (
            <div
              onClick={() => onOpenRecipe(recipeOfDay)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onOpenRecipe(recipeOfDay)}
              className="group relative bg-white rounded-3xl overflow-hidden shadow-soft border border-[#F5DFCC]/60 cursor-pointer transition-transform active:scale-[0.99]"
            >
              <div
                className="relative h-52 overflow-hidden"
                style={{
                  background:
                    'linear-gradient(180deg, #FCE3C8 0%, #F4B886 35%, #C4492E 75%, #9E2A20 100%)',
                }}
              >
                {recipeOfDay.image && (
                  <RecipeCover
                    image={recipeOfDay.image}
                    title={recipeOfDay.title}
                    category={recipeOfDay.category}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    iconClassName="w-16 h-16 opacity-60"
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background: recipeOfDay.image
                      ? 'linear-gradient(180deg, rgba(252,227,200,0.12) 0%, rgba(196,73,46,0.35) 55%, rgba(158,42,32,0.88) 100%)'
                      : 'linear-gradient(180deg, rgba(252,227,200,0.15) 0%, rgba(196,73,46,0.55) 60%, rgba(158,42,32,0.92) 100%)',
                  }}
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(recipeOfDay.id);
                  }}
                  aria-label="Ajouter aux favoris"
                  className={`absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#FFFDFB]/90 backdrop-blur-md flex items-center justify-center shadow-sm transition-transform active:scale-90 ${
                    recipeOfDay.isFavorite ? 'text-[#8E0E0E]' : 'text-[#8E0E0E]/80'
                  }`}
                >
                  <Heart
                    className="w-4 h-4"
                    fill={recipeOfDay.isFavorite ? 'currentColor' : 'none'}
                  />
                </button>

                <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#FFFDFB]/90 backdrop-blur-md text-[11.5px] font-bold text-[#1F1815] flex items-center gap-1.5 shadow-sm">
                  <Clock className="w-3.5 h-3.5 text-[#8E0E0E]" />
                  {recipeOfDay.prepTime + (recipeOfDay.cookTime ?? 0)} min
                </div>

                <div className="absolute bottom-4 inset-x-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/90 mb-0.5 drop-shadow-sm">
                      {recipeOfDay.category} · {recipeOfDay.servings} pers.
                    </p>
                    <h3 className="text-[20px] font-extrabold text-white leading-tight truncate drop-shadow-sm">
                      {recipeOfDay.title}
                    </h3>
                  </div>
                  <span className="px-4 py-2 rounded-full bg-[#8E0E0E] hover:bg-[#730B0B] text-white text-[12.5px] font-bold shadow-bordeaux shrink-0 transition-colors">
                    Découvrir
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-3xl p-5 shadow-soft border border-[#F5DFCC] space-y-4 text-white"
              style={{
                background:
                  'linear-gradient(170deg, #FCE3C8 0%, #F4B886 32%, #C4492E 75%, #9E2A20 100%)',
              }}
            >
              <div className="flex items-start gap-3.5">
                <span className="w-12 h-12 rounded-2xl bg-[#FFFDFB]/90 text-[#8E0E0E] flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="w-6 h-6" strokeWidth={1.9} />
                </span>
                <div className="space-y-1">
                  <h3 className="text-[15.5px] font-extrabold text-[#1F1815]">
                    À quoi sert cette section ?
                  </h3>
                  <p className="text-[12.5px] text-white/95 leading-relaxed font-medium drop-shadow-sm">
                    Le <span className="font-bold">Plat du jour</span> met automatiquement en avant une recette phare de votre carnet avec son temps de préparation et un accès rapide aux étapes.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('add')}
                  className="h-10 rounded-full bg-[#8E0E0E] hover:bg-[#730B0B] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 shadow-bordeaux transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter un plat
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('import')}
                  className="h-10 rounded-full bg-[#FFFDFB]/95 hover:bg-white text-[#1F1815] text-[12.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <ScanLine className="w-3.5 h-3.5 text-[#8E0E0E]" />
                  Importer
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Horizontal Categories Carousel with Pro Vector Icons */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[16px] font-extrabold text-ink-900">Catégories</h2>
          {activeCategory !== 'Toutes' ? (
            <button
              type="button"
              onClick={() => setActiveCategory('Toutes')}
              className="text-xs font-bold text-coral-500 hover:underline"
            >
              Tout voir
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-ink-400">Filtrer par type</span>
          )}
        </div>

        <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
          {CATEGORIES.map((cat) => {
            const style = CATEGORY_STYLES[cat];
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(active ? 'Toutes' : cat)}
                className={`shrink-0 min-w-[122px] p-3.5 rounded-2xl border text-left transition-all duration-200 active:scale-95 ${
                  style.bg
                } ${
                  active
                    ? 'border-coral-500 ring-2 ring-coral-400/30 shadow-sm'
                    : `${style.border} hover:brightness-[0.98]`
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm mb-2.5 ${style.iconBg}`}
                >
                  <CategoryIcon category={cat} className="w-5 h-5" strokeWidth={2} />
                </span>
                <p className={`text-[13.5px] font-extrabold leading-tight ${style.text}`}>
                  {cat}
                </p>
                <p className={`text-[10.5px] opacity-80 mt-0.5 ${style.text}`}>
                  {style.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section "À cuisiner" */}
      {!isFiltering && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[16px] font-extrabold text-[#1F1815]">À cuisiner</h2>
            <button
              type="button"
              onClick={() => onNavigate('planning')}
              className="text-xs font-bold text-[#8E0E0E] hover:text-[#730B0B] inline-flex items-center gap-0.5 transition-colors"
            >
              Planning <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {nextToCook ? (
            <button
              type="button"
              onClick={() => onOpenRecipe(nextToCook.recipe)}
              className="w-full bg-white rounded-3xl p-3 border border-[#F5DFCC]/70 shadow-sm flex items-center gap-3.5 text-left hover:border-[#8E0E0E]/30 transition-all active:scale-[0.99]"
            >
              <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden bg-[#FDECE0] shrink-0">
                <RecipeCover
                  image={nextToCook.recipe.image}
                  title={nextToCook.recipe.title}
                  category={nextToCook.recipe.category}
                  className="w-full h-full object-cover"
                  iconClassName="w-7 h-7"
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FBEAE6] text-[#8E0E0E] text-[10.5px] font-bold capitalize mb-1">
                  {nextToCook.label}
                </span>
                <h3 className="text-[15px] font-bold text-[#1F1815] truncate">
                  {nextToCook.recipe.title}
                </h3>
                <p className="text-[12px] text-[#7A6F6A] mt-0.5">
                  Par {nextToCook.by} · {nextToCook.recipe.prepTime + (nextToCook.recipe.cookTime ?? 0)} min
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-[#FBECEE] text-[#8E0E0E] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          ) : (
            <div className="bg-white rounded-3xl p-4 border border-[#F5DFCC]/80 shadow-sm flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-2xl bg-[#FDECE0] text-[#8E0E0E] flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" strokeWidth={1.9} />
              </span>
              <div className="space-y-1">
                <p className="text-[13.5px] font-bold text-[#1F1815]">
                  Votre prochain repas s’affiche ici
                </p>
                <p className="text-[12px] text-[#7A6F6A] leading-relaxed">
                  Planifiez un plat dans l’onglet <span className="font-semibold text-[#1F1815]">Planning</span> ou créez une recette pour savoir immédiatement quoi cuisiner.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Carnet grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[16px] font-extrabold text-ink-900">
            {isFiltering ? `Résultats (${filteredRecipes.length})` : 'Dans le carnet familial'}
          </h2>
          <span className="text-xs font-semibold text-ink-400">
            {recipes.length} {recipes.length <= 1 ? 'recette' : 'recettes'}
          </span>
        </div>

        {filteredRecipes.length === 0 ? (
          <div className="bg-white rounded-3xl p-6 border border-mint-100 shadow-card text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-mint-50 text-mint-600 flex items-center justify-center mx-auto">
              {isFiltering ? (
                <Search className="w-5 h-5" strokeWidth={1.9} />
              ) : (
                <BookOpen className="w-5 h-5" strokeWidth={1.9} />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-[14.5px] font-extrabold text-ink-900">
                {isFiltering ? 'Aucune recette correspondante' : 'Votre carnet est encore vide'}
              </p>
              <p className="text-[12px] text-ink-500 leading-relaxed max-w-[290px] mx-auto">
                {isFiltering
                  ? 'Essayez un autre mot-clé ou changez de catégorie pour afficher vos plats.'
                  : 'Cette section regroupe toutes les recettes de votre foyer. Utilisez le bouton central (+) pour rédiger un plat ou l’onglet Importer pour extraire une recette depuis un lien ou une photo.'}
              </p>
            </div>
            {!isFiltering && (
              <button
                type="button"
                onClick={() => onNavigate('add')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-coral-50 hover:bg-coral-100 text-coral-600 text-[12px] font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Créer ma première recette
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {pagedRecipes.map((recipe) => {
              const cat = CATEGORY_STYLES[recipe.category];
              return (
                <div
                  key={recipe.id}
                  onClick={() => onOpenRecipe(recipe)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onOpenRecipe(recipe)}
                  className="bg-white rounded-3xl overflow-hidden shadow-card border border-white hover:border-mint-200 transition-all cursor-pointer active:scale-[0.98] flex flex-col"
                >
                  <div className="relative h-28 bg-mint-100">
                    <RecipeCover
                      image={recipe.image}
                      title={recipe.title}
                      category={recipe.category}
                      className="w-full h-full object-cover"
                      iconClassName="w-9 h-9"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(recipe.id);
                      }}
                      aria-label="Favori"
                      className={`absolute top-2 right-2 w-7 h-7 rounded-full bg-[#FFFDFB]/90 backdrop-blur-sm flex items-center justify-center shadow-sm ${
                        recipe.isFavorite ? 'text-[#8E0E0E]' : 'text-[#8E0E0E]/60'
                      }`}
                    >
                      <Heart
                        className="w-3.5 h-3.5"
                        fill={recipe.isFavorite ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <h3 className="text-[13.5px] font-bold text-ink-900 leading-snug line-clamp-2">
                      {recipe.title}
                    </h3>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${cat.bg} ${cat.text}`}
                      >
                        <CategoryIcon category={recipe.category} className="w-3 h-3" strokeWidth={2.2} />
                        {recipe.category}
                      </span>
                      <span className="text-[11px] font-medium text-ink-500">
                        {recipe.prepTime + (recipe.cookTime ?? 0)} min
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {pageCount > 1 && (
          <nav aria-label="Pagination des recettes" className="flex items-center justify-center gap-1.5 pt-2">
            {recipePage > 1 && <button type="button" onClick={() => setRecipePage((page) => page - 1)} className="rounded-full px-3 py-2 text-[11px] font-bold text-[#8E0E0E]">← Précédent</button>}
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
              <button key={page} type="button" aria-current={page === recipePage ? 'page' : undefined} onClick={() => setRecipePage(page)} className={`h-8 min-w-8 rounded-full px-2 text-xs font-bold ${page === recipePage ? 'bg-[#8E0E0E] text-white' : 'bg-white text-[#8E0E0E]'}`}>{page}</button>
            ))}
            <button type="button" disabled={recipePage === pageCount} onClick={() => setRecipePage((page) => page + 1)} className="rounded-full px-3 py-2 text-[11px] font-bold text-[#8E0E0E] disabled:opacity-35">Suivant →</button>
          </nav>
        )}
      </section>
    </div>
  );
};
