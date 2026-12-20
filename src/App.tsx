import React, { useState, useMemo, useEffect } from 'react';
import { MealSlot, Recipe, TabRoute } from './types';
import { formatDateKey } from './data/seed';
import { useKabakaStore } from './hooks/useKabaka';
import { generateShoppingList } from './services/planningService';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { ShoppingListModal } from './components/ShoppingListModal';
import { PickRecipeModal } from './components/PickRecipeModal';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { SuggestionPage } from './pages/SuggestionPage';
import { PlanningPage } from './pages/PlanningPage';
import { ImportPage } from './pages/ImportPage';
import { AddRecipePage } from './pages/AddRecipePage';
import { ProfilePage } from './pages/ProfilePage';

export default function App() {
  const store = useKabakaStore();
  const { state, currentUser } = store;

  useEffect(() => {
    document.documentElement.removeAttribute('data-theme');
    try {
      localStorage.removeItem('kabaka_pref_theme');
    } catch {
      // Ignore unavailable local storage.
    }
  }, []);

  const [activeTab, setActiveTab] = useState<TabRoute>('home');
  const [previousTab, setPreviousTab] = useState<TabRoute>('home');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [draftRecipe, setDraftRecipe] = useState<Recipe | null>(null);
  const [pickerTarget, setPickerTarget] = useState<{ date: string; slot: MealSlot } | null>(null);
  const [shoppingOpen, setShoppingOpen] = useState(false);

  const pendingInvitations = useMemo(
    () => store.incomingInvitations.filter((inv) => inv.status === 'pending'),
    [store.incomingInvitations]
  );

  const selectedRecipe = useMemo(
    () => state.recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [state.recipes, selectedRecipeId]
  );

  const canEditSelectedRecipe = useMemo(() => {
    if (!selectedRecipe || !currentUser) return false;
    return store.canEditCircle;
  }, [selectedRecipe, currentUser, store.canEditCircle]);

  const shoppingItems = useMemo(
    () => generateShoppingList(state.plans, state.recipes, state.shoppingChecks),
    [state.plans, state.recipes, state.shoppingChecks]
  );

  const navigate = (tab: TabRoute) => {
    if (tab !== activeTab) {
      setPreviousTab(activeTab);
      if (tab !== 'add') setDraftRecipe(null);
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoBack = () => {
    setDraftRecipe(null);
    setActiveTab(previousTab === activeTab ? 'home' : previousTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Chargement initial de la session Supabase Auth
  if (store.authLoading) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#FAF6F0]">
        <div className="flex flex-col items-center gap-3 animate-pop">
          <div className="w-12 h-12 rounded-2xl bg-[#FBEAE6] flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#8E0E0E] border-t-transparent animate-spin" />
          </div>
          <p className="text-xs font-bold text-[#7A6F6A]">Connexion à Kabaka...</p>
        </div>
      </div>
    );
  }

  // Espace de création de compte / connexion / récupération mot de passe
  if (!currentUser || store.isPasswordRecovery) {
    return (
      <>
        <AuthPage
          isPasswordRecovery={store.isPasswordRecovery}
          onRegister={async (input) => {
            const res = await store.register(input);
            if (!res.error && res.user) setActiveTab('home');
            return res;
          }}
          onLogin={async (input) => {
            const res = await store.login(input);
            if (!res.error && res.user) setActiveTab('home');
            return res;
          }}
          onResetPassword={store.resetPassword}
          onUpdateRecoveryPassword={store.changePassword}
        />
        <Toast toast={store.toast} />
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full flex justify-center">
      <main className="relative w-full max-w-[460px] min-h-[100dvh] bg-[#FAF6F0] sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:rounded-[38px] sm:shadow-[0_24px_60px_-15px_rgba(31,24,21,0.12)] sm:border sm:border-[#F5DFCC]/80 overflow-x-clip">
        {activeTab === 'home' && (
          <HomePage
            recipes={state.recipes}
            plans={state.plans}
            circleName={state.circleName}
            activeUser={state.activeUser || currentUser.name}
            pendingInvitations={pendingInvitations}
            onOpenRecipe={(r) => setSelectedRecipeId(r.id)}
            onToggleFavorite={store.toggleFavorite}
            onNavigate={navigate}
          />
        )}

        {activeTab === 'suggestion' && (
          <SuggestionPage
            recipes={state.recipes}
            mealIdeas={store.mealIdeas}
            mealIdeasLoading={store.mealIdeasLoading}
            mealIdeasSaving={store.mealIdeasSaving}
            mealIdeasError={store.mealIdeasError}
            offlineMode={store.mealIdeasOfflineMode}
            circleId={state.circleId}
            userId={currentUser.id}
            onAddMealIdea={store.addCircleMealIdea}
            onAddMealIdeasBulk={store.addCircleMealIdeasBulk}
            onUpdateMealIdea={store.updateCircleMealIdea}
            onDeleteMealIdea={store.removeCircleMealIdea}
            onResetMealIdeas={store.restoreCircleMealIdeas}
            onCookToday={(recipe) => {
              if (!store.canEditCircle) {
                return {
                  scheduled: false,
                  message: 'Votre rôle dans ce cercle ne permet pas de modifier le planning.',
                };
              }
              const date = formatDateKey(new Date());
              const preferredSlot: MealSlot = new Date().getHours() < 15 ? 'midi' : 'soir';
              const slots: MealSlot[] =
                preferredSlot === 'midi' ? ['midi', 'soir'] : ['soir', 'midi'];
              const availableSlot = slots.find(
                (slot) => !state.plans.some((plan) => plan.date === date && plan.slot === slot)
              );
              if (!availableSlot) {
                return {
                  scheduled: false,
                  message: 'Les deux créneaux du jour sont déjà occupés ; le planning n’a pas été modifié.',
                };
              }
              store.assignMeal(date, availableSlot, recipe.id);
              return {
                scheduled: true,
                message: `La recette a été ajoutée au planning pour ${availableSlot === 'midi' ? 'ce midi' : 'ce soir'}.`,
              };
            }}
            onOpenRecipe={(recipe) => setSelectedRecipeId(recipe.id)}
            onNavigate={navigate}
          />
        )}

        {activeTab === 'planning' && (
          <PlanningPage
            recipes={state.recipes}
            plans={state.plans}
            canEdit={store.canEditCircle}
            onOpenRecipe={(r) => setSelectedRecipeId(r.id)}
            onOpenPicker={(date, slot) => setPickerTarget({ date, slot })}
            onRemoveMeal={store.removeMeal}
            onMoveMeal={store.moveMeal}
            onOpenShoppingList={() => setShoppingOpen(true)}
            onNavigate={navigate}
          />
        )}

        {activeTab === 'import' && (
          store.canEditCircle ? (
            <ImportPage
              activeUser={state.activeUser || currentUser.name}
              onBack={handleGoBack}
              onAddRecipe={(rec) => {
                store.addRecipe(rec, null, 'imported');
                navigate('home');
              }}
              onEditDraft={(rec) => {
                setDraftRecipe(rec);
                setPreviousTab('import');
                setActiveTab('add');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : (
            <div className="px-5 pt-safe pb-28 space-y-4 animate-screen">
              <div className="bg-white rounded-3xl p-6 shadow-card border border-mint-100 text-center space-y-2 mt-6">
                <p className="text-base font-extrabold text-ink-900">Mode lecture seule</p>
                <p className="text-xs text-ink-500">
                  Votre rôle actuel dans ce cercle est <strong>Lecteur</strong>. Demandez au propriétaire de passer votre rôle en Éditeur pour importer des recettes.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="mt-2 px-4 py-2 rounded-full bg-coral-500 text-white text-xs font-bold"
                >
                  Retour à l’accueil
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'add' && (
          store.canEditCircle ? (
            <AddRecipePage
              key={draftRecipe?.id ?? 'new-recipe'}
              draft={draftRecipe}
              activeUser={state.activeUser || currentUser.name}
              onBack={handleGoBack}
              onSave={(recipeData, schedule) => {
                store.addRecipe(recipeData, schedule, 'added');
                setDraftRecipe(null);
                navigate(schedule ? 'planning' : 'home');
              }}
            />
          ) : (
            <div className="px-5 pt-safe pb-28 space-y-4 animate-screen">
              <div className="bg-white rounded-3xl p-6 shadow-card border border-mint-100 text-center space-y-2 mt-6">
                <p className="text-base font-extrabold text-ink-900">Mode lecture seule</p>
                <p className="text-xs text-ink-500">
                  Votre rôle actuel dans ce cercle est <strong>Lecteur</strong>. Vous pouvez consulter les recettes et la liste de courses, mais pas en créer.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="mt-2 px-4 py-2 rounded-full bg-coral-500 text-white text-xs font-bold"
                >
                  Retour à l’accueil
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            currentUser={currentUser}
            currentUserRole={store.currentUserRole}
            canEditCircle={store.canEditCircle}
            circleName={state.circleName}
            inviteCode={state.inviteCode}
            activeUser={state.activeUser || currentUser.name}
            members={state.members}
            activities={state.activities}
            recipes={state.recipes}
            incomingInvitations={store.incomingInvitations}
            outgoingInvitations={store.outgoingInvitations}
            onInviteMember={store.inviteMember}
            onAcceptInvitation={store.acceptInvitation}
            onDeclineInvitation={store.declineInvitation}
            onCancelOutgoingInvitation={store.cancelOutgoingInvitation}
            onUpdateMemberRole={store.updateMemberRole}
            onRemoveMember={store.removeMember}
            onUpdateCircleName={store.updateCircleName}
            onSetActiveUser={store.setActiveUser}
            onOpenRecipe={(r) => setSelectedRecipeId(r.id)}
            onClearSpace={store.clearSpaceData}
            onChangePassword={store.changePassword}
            onResetPassword={store.resetPassword}
            onUpdateProfile={store.updateAccountProfile}
            onUploadAvatar={store.uploadAvatar}
            onResync={store.refreshData}
            onLogout={async () => {
              await store.logout();
              setSelectedRecipeId(null);
              setShoppingOpen(false);
              setPickerTarget(null);
              setDraftRecipe(null);
            }}
            onNotify={store.showToast}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          pendingInvitesCount={pendingInvitations.length}
          onSelect={navigate}
        />
      </main>

      <RecipeDetailModal
        recipe={selectedRecipe}
        canEdit={canEditSelectedRecipe}
        onClose={() => setSelectedRecipeId(null)}
        onToggleFavorite={store.toggleFavorite}
        onAssignMeal={store.assignMeal}
        onUpdate={store.updateRecipe}
        onDelete={store.deleteRecipe}
        onNotify={store.showToast}
      />

      <ShoppingListModal
        open={shoppingOpen}
        items={shoppingItems}
        onClose={() => setShoppingOpen(false)}
        onToggleCheck={store.toggleShoppingCheck}
        onClearChecks={store.clearShoppingChecks}
        onNotify={store.showToast}
      />

      <PickRecipeModal
        target={pickerTarget}
        recipes={state.recipes}
        onClose={() => setPickerTarget(null)}
        onPick={(recipeId) => {
          if (pickerTarget) {
            store.assignMeal(pickerTarget.date, pickerTarget.slot, recipeId);
          }
        }}
        onCreateNew={() => {
          setDraftRecipe(null);
          setPreviousTab('planning');
          setActiveTab('add');
        }}
      />

      <Toast toast={store.toast} />
    </div>
  );
}
