import React, { useState, useMemo } from 'react';
import { DayKey, MealSlot, Recipe, TabRoute } from './types';
import { useKabakaStore } from './hooks/useKabaka';
import { generateShoppingList } from './services/planningService';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { ShoppingListModal } from './components/ShoppingListModal';
import { PickRecipeModal } from './components/PickRecipeModal';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { PlanningPage } from './pages/PlanningPage';
import { ImportPage } from './pages/ImportPage';
import { AddRecipePage } from './pages/AddRecipePage';
import { ProfilePage } from './pages/ProfilePage';

export default function App() {
  const store = useKabakaStore();
  const { state, currentUser } = store;

  const [activeTab, setActiveTab] = useState<TabRoute>('home');
  const [previousTab, setPreviousTab] = useState<TabRoute>('home');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [draftRecipe, setDraftRecipe] = useState<Recipe | null>(null);
  const [pickerTarget, setPickerTarget] = useState<{ day: DayKey; slot: MealSlot } | null>(null);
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
    const activeName = state.activeUser || currentUser.name;
    if (selectedRecipe.authorName === activeName) return true;
    const member = state.members.find((m) => m.name === activeName);
    if (!member) return true;
    return member.role === 'Propriétaire' || member.role === 'Éditeur';
  }, [selectedRecipe, currentUser, state.activeUser, state.members]);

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
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-gradient-to-b from-[#F5FBF9] to-[#EEF7F4]">
        <div className="flex flex-col items-center gap-3 animate-pop">
          <div className="w-12 h-12 rounded-2xl bg-coral-500/15 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-coral-500 border-t-transparent animate-spin" />
          </div>
          <p className="text-xs font-bold text-ink-500">Connexion à Kabaka...</p>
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
      <main className="relative w-full max-w-[460px] min-h-[100dvh] bg-gradient-to-b from-[#F5FBF9] via-[#F8FCFB] to-[#EEF7F4] sm:my-4 sm:min-h-[calc(100dvh-2rem)] sm:rounded-[38px] sm:shadow-[0_24px_60px_-15px_rgba(31,41,55,0.14)] sm:border sm:border-white/90 overflow-x-clip">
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

        {activeTab === 'planning' && (
          <PlanningPage
            recipes={state.recipes}
            plans={state.plans}
            onOpenRecipe={(r) => setSelectedRecipeId(r.id)}
            onOpenPicker={(day, slot) => setPickerTarget({ day, slot })}
            onRemoveMeal={store.removeMeal}
            onMoveMeal={store.moveMeal}
            onOpenShoppingList={() => setShoppingOpen(true)}
            onNavigate={navigate}
          />
        )}

        {activeTab === 'import' && (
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
        )}

        {activeTab === 'add' && (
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
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            currentUser={currentUser}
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
            store.assignMeal(pickerTarget.day, pickerTarget.slot, recipeId);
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
