import { useState, useEffect, useCallback } from 'react';
import {
  CircleMember,
  DayKey,
  KabakaState,
  MealSlot,
  MemberRole,
  PlannedMeal,
  Recipe,
  UserAccount,
} from '../types';
import { INITIAL_STATE, createInitialStateForUser } from '../data/seed';
import { loadState, saveState, resetState } from '../services/storageService';
import { createId } from '../services/recipeService';
import { buildActivity, buildMember } from '../services/circleService';
import {
  getCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateSessionUser,
} from '../services/authService';

export function useKabakaStore() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getCurrentUser());
  const [state, setState] = useState<KabakaState>(() => {
    const user = getCurrentUser();
    if (!user) return INITIAL_STATE;
    const loaded = loadState(user.id);
    return loaded.members.length > 0 ? loaded : createInitialStateForUser(user);
  });
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'coral' | 'mint' } | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    saveState(state, currentUser.id);
  }, [state, currentUser]);

  const showToast = useCallback((message: string, tone: 'coral' | 'mint' = 'mint') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const register = useCallback(
    (input: { name: string; email: string; password: string; circleName?: string }) => {
      const result = registerAccount(input);
      if (result.error || !result.user) {
        return { error: result.error ?? 'Impossible de créer le compte.' };
      }
      const user = result.user;
      const freshState = createInitialStateForUser(user);
      setCurrentUser(user);
      setState(freshState);
      saveState(freshState, user.id);
      showToast(`Bienvenue sur Kabaka, ${user.name} !`, 'coral');
      return { user };
    },
    [showToast]
  );

  const login = useCallback(
    (input: { email: string; password: string }) => {
      const result = loginAccount(input);
      if (result.error || !result.user) {
        return { error: result.error ?? 'Connexion impossible.' };
      }
      const user = result.user;
      const loaded = loadState(user.id);
      const nextState = loaded.members.length > 0 ? loaded : createInitialStateForUser(user);
      setCurrentUser(user);
      setState(nextState);
      showToast(`Ravi de vous revoir, ${user.name} !`, 'mint');
      return { user };
    },
    [showToast]
  );

  const logout = useCallback(() => {
    logoutAccount();
    setCurrentUser(null);
    setState(INITIAL_STATE);
    showToast('Vous êtes déconnecté', 'mint');
  }, [showToast]);

  const addRecipe = useCallback(
    (
      recipe: Omit<Recipe, 'id' | 'createdAt' | 'authorName'> & { id?: string; authorName?: string },
      schedule?: { day: DayKey; slot: MealSlot } | null,
      activityVerb: 'added' | 'imported' = 'added'
    ): Recipe => {
      const created: Recipe = {
        ...recipe,
        id: recipe.id ?? createId('rec'),
        authorName: recipe.authorName ?? state.activeUser ?? currentUser?.name ?? 'Vous',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => {
        const nextPlans = schedule
          ? [
              ...prev.plans.filter((p) => !(p.day === schedule.day && p.slot === schedule.slot)),
              {
                id: createId('plan'),
                day: schedule.day,
                slot: schedule.slot,
                recipeId: created.id,
                plannedBy: prev.activeUser,
              },
            ]
          : prev.plans;

        const verbText = activityVerb === 'imported' ? 'a importé' : 'a ajouté';
        const activity = buildActivity(
          prev.activeUser || currentUser?.name || 'Vous',
          activityVerb,
          `${verbText} : ${created.title}`,
          created.id
        );

        return {
          ...prev,
          recipes: [created, ...prev.recipes],
          plans: nextPlans,
          activities: [activity, ...prev.activities].slice(0, 30),
        };
      });

      showToast(
        schedule
          ? `« ${created.title} » ajouté & planifié !`
          : `« ${created.title} » ajouté au carnet !`,
        'coral'
      );
      return created;
    },
    [state.activeUser, currentUser?.name, showToast]
  );

  const updateRecipe = useCallback(
    (updated: Recipe) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === updated.id ? updated : r)),
      }));
      showToast(`« ${updated.title} » mis à jour`, 'mint');
    },
    [showToast]
  );

  const deleteRecipe = useCallback(
    (recipeId: string) => {
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== recipeId),
        plans: prev.plans.filter((p) => p.recipeId !== recipeId),
      }));
      showToast('Recette supprimée du carnet', 'mint');
    },
    [showToast]
  );

  const toggleFavorite = useCallback((recipeId: string) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) =>
        r.id === recipeId ? { ...r, isFavorite: !r.isFavorite } : r
      ),
    }));
  }, []);

  const assignMeal = useCallback(
    (day: DayKey, slot: MealSlot, recipeId: string) => {
      setState((prev) => {
        const recipe = prev.recipes.find((r) => r.id === recipeId);
        const filtered = prev.plans.filter((p) => !(p.day === day && p.slot === slot));
        const newPlan: PlannedMeal = {
          id: createId('plan'),
          day,
          slot,
          recipeId,
          plannedBy: prev.activeUser || currentUser?.name || 'Vous',
        };
        const dayLabels: Record<DayKey, string> = {
          lun: 'lundi',
          mar: 'mardi',
          mer: 'mercredi',
          jeu: 'jeudi',
          ven: 'vendredi',
          sam: 'samedi',
          dim: 'dimanche',
        };
        const activity = recipe
          ? buildActivity(
              prev.activeUser || currentUser?.name || 'Vous',
              'planned',
              `a planifié ${recipe.title} (${dayLabels[day]} ${slot})`,
              recipe.id
            )
          : null;

        return {
          ...prev,
          plans: [...filtered, newPlan],
          activities: activity ? [activity, ...prev.activities].slice(0, 30) : prev.activities,
        };
      });
      showToast('Repas ajouté au planning !', 'mint');
    },
    [currentUser?.name, showToast]
  );

  const moveMeal = useCallback(
    (planId: string, targetDay: DayKey, targetSlot: MealSlot) => {
      setState((prev) => {
        const plan = prev.plans.find((p) => p.id === planId);
        if (!plan) return prev;
        const targetExisting = prev.plans.find(
          (p) => p.day === targetDay && p.slot === targetSlot && p.id !== planId
        );
        const nextPlans = prev.plans.map((p) => {
          if (p.id === planId) {
            return { ...p, day: targetDay, slot: targetSlot };
          }
          if (targetExisting && p.id === targetExisting.id) {
            return { ...p, day: plan.day, slot: plan.slot };
          }
          return p;
        });
        return { ...prev, plans: nextPlans };
      });
      showToast('Repas déplacé !', 'mint');
    },
    [showToast]
  );

  const removeMeal = useCallback(
    (planId: string) => {
      setState((prev) => ({
        ...prev,
        plans: prev.plans.filter((p) => p.id !== planId),
      }));
      showToast('Créneau libéré', 'mint');
    },
    [showToast]
  );

  const toggleShoppingCheck = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      shoppingChecks: {
        ...prev.shoppingChecks,
        [key]: !prev.shoppingChecks[key],
      },
    }));
  }, []);

  const clearShoppingChecks = useCallback(() => {
    setState((prev) => ({ ...prev, shoppingChecks: {} }));
    showToast('Liste de courses réinitialisée', 'mint');
  }, [showToast]);

  const inviteMember = useCallback(
    (name: string, email: string, role: MemberRole) => {
      setState((prev) => {
        const newMember: CircleMember = buildMember(name, email, role, prev.members.length);
        const activity = buildActivity(
          prev.activeUser || currentUser?.name || 'Vous',
          'joined',
          `a invité ${newMember.name} (${role})`
        );
        return {
          ...prev,
          members: [...prev.members, newMember],
          activities: [activity, ...prev.activities].slice(0, 30),
        };
      });
      showToast(`Invitation envoyée à ${name} !`, 'coral');
    },
    [currentUser?.name, showToast]
  );

  const updateMemberRole = useCallback(
    (memberId: string, role: MemberRole) => {
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      }));
      showToast('Rôle mis à jour', 'mint');
    },
    [showToast]
  );

  const removeMember = useCallback(
    (memberId: string) => {
      setState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== memberId),
      }));
      showToast('Membre retiré du cercle', 'mint');
    },
    [showToast]
  );

  const updateCircleName = useCallback(
    (circleName: string) => {
      const cleaned = circleName.trim();
      if (!cleaned) return;
      setState((prev) => ({ ...prev, circleName: cleaned }));
      const updatedUser = updateSessionUser({ circleName: cleaned });
      if (updatedUser) setCurrentUser(updatedUser);
      showToast('Nom du foyer enregistré', 'mint');
    },
    [showToast]
  );

  const setActiveUser = useCallback((name: string) => {
    setState((prev) => ({ ...prev, activeUser: name }));
  }, []);

  const clearSpaceData = useCallback(() => {
    if (!currentUser) return;
    resetState(currentUser.id);
    const fresh = createInitialStateForUser(currentUser);
    setState(fresh);
    saveState(fresh, currentUser.id);
    showToast('Espace vidé et réinitialisé', 'mint');
  }, [currentUser, showToast]);

  return {
    currentUser,
    state,
    toast,
    showToast,
    register,
    login,
    logout,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    toggleFavorite,
    assignMeal,
    moveMeal,
    removeMeal,
    toggleShoppingCheck,
    clearShoppingChecks,
    inviteMember,
    updateMemberRole,
    removeMember,
    updateCircleName,
    setActiveUser,
    clearSpaceData,
  };
}
