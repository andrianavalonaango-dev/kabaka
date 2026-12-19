import { useState, useEffect, useCallback } from 'react';
import {
  CircleInvitation,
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
  acceptInvitationRecord,
  cancelOutgoingInvitationRecord,
  captureInviteFromUrl,
  consumeUrlInviteForUser,
  createInvitationRecord,
  declineInvitationRecord,
  getIncomingInvitations,
  getOutgoingInvitations,
} from '../services/invitationService';
import {
  AuthActionResult,
  getCurrentSessionUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  requestPasswordReset,
  subscribeToAuthChanges,
  updateAccountPassword,
  updateProfile,
} from '../services/authService';
import { isSupabaseConfigured } from '../services/supabaseClient';

export function useKabakaStore() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [state, setState] = useState<KabakaState>(INITIAL_STATE);
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'coral' | 'mint' } | null>(null);
  const [incomingInvitations, setIncomingInvitations] = useState<CircleInvitation[]>(() => {
    captureInviteFromUrl();
    return [];
  });
  const [outgoingInvitations, setOutgoingInvitations] = useState<CircleInvitation[]>([]);

  const refreshInvitations = useCallback((user: UserAccount | null) => {
    if (!user) {
      setIncomingInvitations([]);
      setOutgoingInvitations([]);
      return;
    }
    consumeUrlInviteForUser(user);
    setIncomingInvitations(getIncomingInvitations(user.email));
    setOutgoingInvitations(getOutgoingInvitations(user.id));
  }, []);

  const hydrateUserState = useCallback(
    (user: UserAccount | null) => {
      setCurrentUser(user);
      if (!user) {
        setState(INITIAL_STATE);
        refreshInvitations(null);
        return;
      }
      const loaded = loadState(user.id);
      const nextState = loaded.members.length > 0 ? loaded : createInitialStateForUser(user);
      setState(nextState);
      refreshInvitations(user);
    },
    [refreshInvitations]
  );

  // Restore Supabase Auth session on mount & subscribe to auth state changes
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    void getCurrentSessionUser().then((user) => {
      if (!mounted) return;
      hydrateUserState(user);
      setAuthLoading(false);
    });

    const unsubscribe = subscribeToAuthChanges((event, user) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      hydrateUserState(user);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [hydrateUserState]);

  useEffect(() => {
    if (!currentUser) return;
    saveState(state, currentUser.id);
  }, [state, currentUser]);

  // Listen for cross-tab or focus updates so invitations appear immediately
  useEffect(() => {
    if (!currentUser) return;
    const sync = () => {
      refreshInvitations(currentUser);
      const latest = loadState(currentUser.id);
      if (latest.members.length > 0) {
        setState((prev) => ({
          ...prev,
          members: latest.members,
        }));
      }
    };
    window.addEventListener('focus', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener('storage', sync);
    };
  }, [currentUser, refreshInvitations]);

  const showToast = useCallback((message: string, tone: 'coral' | 'mint' = 'mint') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      circleName?: string;
    }): Promise<AuthActionResult> => {
      const result = await registerAccount(input);
      if (result.error) {
        return { error: result.error };
      }
      if (result.needsEmailConfirmation) {
        showToast('Vérifiez votre boîte mail pour confirmer votre compte.', 'mint');
        return result;
      }
      if (!result.user) {
        return { error: 'Impossible de créer le compte.' };
      }
      const user = result.user;
      const freshState = createInitialStateForUser(user);
      setCurrentUser(user);
      setState(freshState);
      saveState(freshState, user.id);
      refreshInvitations(user);
      showToast(`Bienvenue sur Kabaka, ${user.name} !`, 'coral');
      return { user };
    },
    [refreshInvitations, showToast]
  );

  const login = useCallback(
    async (input: { email: string; password: string }): Promise<AuthActionResult> => {
      const result = await loginAccount(input);
      if (result.error || !result.user) {
        return { error: result.error ?? 'Connexion impossible.' };
      }
      hydrateUserState(result.user);
      showToast(`Ravi de vous revoir, ${result.user.name} !`, 'mint');
      return { user: result.user };
    },
    [hydrateUserState, showToast]
  );

  const logout = useCallback(async () => {
    await logoutAccount();
    setCurrentUser(null);
    setIsPasswordRecovery(false);
    setState(INITIAL_STATE);
    setIncomingInvitations([]);
    setOutgoingInvitations([]);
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
    async (updated: Recipe): Promise<{ ok: boolean; error?: string }> => {
      try {
        if (!updated.title.trim()) {
          return { ok: false, error: 'Le titre de la recette est obligatoire.' };
        }
        setState((prev) => {
          const nextState: KabakaState = {
            ...prev,
            recipes: prev.recipes.map((r) => (r.id === updated.id ? updated : r)),
          };
          if (currentUser) {
            saveState(nextState, currentUser.id);
          }
          return nextState;
        });
        showToast('Recette mise à jour', 'mint');
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Impossible d’enregistrer les modifications pour le moment. Réessayez.',
        };
      }
    },
    [currentUser, showToast]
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
      const safeRole: Exclude<MemberRole, 'Propriétaire'> =
        role === 'Propriétaire' ? 'Éditeur' : role;

      if (currentUser) {
        createInvitationRecord({
          inviteCode: state.inviteCode,
          circleName: state.circleName,
          sender: currentUser,
          recipientName: name,
          recipientEmail: email,
          role: safeRole,
        });
        setOutgoingInvitations(getOutgoingInvitations(currentUser.id));
      }

      setState((prev) => {
        const newMember: CircleMember = buildMember(name, email, safeRole, prev.members.length);
        const activity = buildActivity(
          prev.activeUser || currentUser?.name || 'Vous',
          'joined',
          `a invité ${newMember.name} (${safeRole})`
        );
        return {
          ...prev,
          members: [...prev.members, newMember],
          activities: [activity, ...prev.activities].slice(0, 30),
        };
      });
      showToast(`Invitation envoyée à ${name} !`, 'coral');
    },
    [currentUser, state.inviteCode, state.circleName, showToast]
  );

  const acceptInvitation = useCallback(
    (invitationId: string) => {
      if (!currentUser) return;
      const { invitation, senderMembers } = acceptInvitationRecord(invitationId, currentUser);
      if (!invitation) return;

      setState((prev) => {
        const nextMembers = senderMembers ?? [
          ...prev.members,
          {
            ...buildMember(
              invitation.senderName,
              invitation.senderEmail || 'cercle@kabaka.fr',
              'Propriétaire',
              prev.members.length
            ),
            status: 'Actif' as const,
          },
        ];
        const activity = buildActivity(
          currentUser.name,
          'joined',
          `a rejoint le cercle ${invitation.circleName}`
        );
        return {
          ...prev,
          circleName: invitation.circleName,
          inviteCode: invitation.inviteCode,
          members: nextMembers,
          activities: [activity, ...prev.activities].slice(0, 30),
        };
      });

      void updateProfile({ circleName: invitation.circleName }).then((updatedUser) => {
        if (updatedUser) setCurrentUser(updatedUser);
      });
      refreshInvitations(currentUser);
      showToast(`Vous avez rejoint « ${invitation.circleName} » !`, 'coral');
    },
    [currentUser, refreshInvitations, showToast]
  );

  const declineInvitation = useCallback(
    (invitationId: string) => {
      declineInvitationRecord(invitationId);
      if (currentUser) {
        refreshInvitations(currentUser);
      }
      showToast('Invitation refusée', 'mint');
    },
    [currentUser, refreshInvitations, showToast]
  );

  const cancelOutgoingInvitation = useCallback(
    (invitationId: string) => {
      cancelOutgoingInvitationRecord(invitationId);
      if (currentUser) {
        setOutgoingInvitations(getOutgoingInvitations(currentUser.id));
      }
      showToast('Invitation annulée', 'mint');
    },
    [currentUser, showToast]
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
      void updateProfile({ circleName: cleaned }).then((updatedUser) => {
        if (updatedUser) setCurrentUser(updatedUser);
      });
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

  const changePassword = useCallback(
    async (newPassword: string) => {
      const res = await updateAccountPassword(newPassword);
      if (res.ok) {
        setIsPasswordRecovery(false);
        showToast('Mot de passe mis à jour', 'mint');
      }
      return res;
    },
    [showToast]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      const res = await requestPasswordReset(email);
      if (res.ok) {
        showToast('Email de réinitialisation envoyé', 'mint');
      }
      return res;
    },
    [showToast]
  );

  return {
    currentUser,
    authLoading,
    isPasswordRecovery,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    state,
    toast,
    incomingInvitations,
    outgoingInvitations,
    showToast,
    register,
    login,
    logout,
    changePassword,
    resetPassword,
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
    acceptInvitation,
    declineInvitation,
    cancelOutgoingInvitation,
    updateMemberRole,
    removeMember,
    updateCircleName,
    setActiveUser,
    clearSpaceData,
  };
}
