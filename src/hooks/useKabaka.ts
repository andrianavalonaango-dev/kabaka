import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CircleInvitation,
  DayKey,
  KabakaState,
  MealIdea,
  MealIdeaInput,
  MealSlot,
  MemberRole,
  PlannedMeal,
  Recipe,
  UserAccount,
} from '../types';
import { getDayKeyForDate, INITIAL_STATE, createInitialStateForUser } from '../data/seed';
import { loadState, saveState, resetState } from '../services/storageService';
import { buildActivity } from '../services/circleService';
import {
  acceptInvitationByTokenRemote,
  captureInviteFromUrl,
  clearPendingInviteToken,
  createInvitationRemote,
  declineInvitationRemote,
  fetchIncomingInvitationsRemote,
  fetchOutgoingInvitationsRemote,
  getPendingInviteToken,
  revokeInvitationRemote,
  subscribeInvitationsRealtime,
} from '../services/invitationService';
import {
  AuthActionResult,
  getCurrentSessionUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  requestPasswordReset,
  subscribeToAuthChanges,
  uploadProfileAvatar,
  updateAccountPassword,
  updateProfile,
} from '../services/authService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import {
  createUuid,
  addMealIdea as addMealIdeaRemote,
  addMealIdeasBulk as addMealIdeasBulkRemote,
  deleteMealPlanRemote,
  deleteMealIdea as deleteMealIdeaRemote,
  deleteRecipeRemote,
  ensureUserActiveCircle,
  fetchMealIdeas,
  insertActivityRemote,
  insertRecipeRemote,
  loadCircleSnapshot,
  removeMemberRemote,
  resetMealIdeas as resetMealIdeasRemote,
  subscribeCircleRealtime,
  updateCircleNameRemote,
  updateMemberRoleRemote,
  updateMealIdea as updateMealIdeaRemote,
  updateRecipeRemote,
  upsertMealPlanRemote,
} from '../services/supabaseDataService';

export function useKabakaStore() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [state, setState] = useState<KabakaState>(INITIAL_STATE);
  const [mealIdeas, setMealIdeas] = useState<MealIdea[]>([]);
  const [mealIdeasLoading, setMealIdeasLoading] = useState(false);
  const [mealIdeasSaving, setMealIdeasSaving] = useState(false);
  const [mealIdeasError, setMealIdeasError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine
  );
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'coral' | 'mint' } | null>(null);
  const [incomingInvitations, setIncomingInvitations] = useState<CircleInvitation[]>(() => {
    captureInviteFromUrl();
    return [];
  });
  const [outgoingInvitations, setOutgoingInvitations] = useState<CircleInvitation[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const mealIdeasCircleRef = useRef<string | null>(null);
  const inviteAcceptancePromisesRef = useRef(
    new Map<string, ReturnType<typeof acceptInvitationByTokenRemote>>()
  );

  const showToast = useCallback((message: string, tone: 'coral' | 'mint' = 'mint') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const mealIdeasOfflineMode =
    !isSupabaseConfigured || !currentUser || !state.circleId || !isOnline;

  const refreshMealIdeas = useCallback(async () => {
    const circleId = state.circleId;
    if (!circleId || !currentUser || !isSupabaseConfigured || !isOnline) {
      setMealIdeas([]);
      setMealIdeasError(null);
      mealIdeasCircleRef.current = null;
      return;
    }

    if (mealIdeasCircleRef.current !== circleId) {
      mealIdeasCircleRef.current = circleId;
      setMealIdeas([]);
      setMealIdeasError(null);
    }
    setMealIdeasLoading(true);
    setMealIdeasError(null);
    try {
      const result = await fetchMealIdeas(circleId);
      if (result.error) {
        setMealIdeasError(result.error);
        return;
      }
      if (stateRef.current.circleId === circleId) setMealIdeas(result.ideas);
    } catch (error) {
      console.error('[Kabaka] Erreur de synchronisation des plats :', error);
      setMealIdeasError('Impossible de synchroniser les plats. Vérifiez votre connexion.');
    } finally {
      setMealIdeasLoading(false);
    }
  }, [currentUser, isOnline, state.circleId]);

  const addCircleMealIdea = useCallback(
    async (idea: MealIdeaInput): Promise<{ ok: boolean; error?: string }> => {
      const circleId = stateRef.current.circleId;
      if (!circleId || !currentUser || !isSupabaseConfigured || !isOnline) {
        return { ok: false, error: 'Le mode hors ligne est actif.' };
      }
      setMealIdeasSaving(true);
      setMealIdeasError(null);
      try {
        const result = await addMealIdeaRemote(circleId, idea, currentUser.id);
        const insertedIdea = result.idea;
        if (result.error || !insertedIdea) {
          const error = result.error ?? 'Impossible d’ajouter ce plat.';
          setMealIdeasError(error);
          return { ok: false, error };
        }
        setMealIdeas((previous) => [...previous, insertedIdea]);
        return { ok: true };
      } catch (error) {
        console.error('[Kabaka] Erreur d’ajout du plat :', error);
        const message = 'Impossible d’ajouter ce plat. Vérifiez votre connexion.';
        setMealIdeasError(message);
        return { ok: false, error: message };
      } finally {
        setMealIdeasSaving(false);
      }
    },
    [currentUser, isOnline]
  );

  const addCircleMealIdeasBulk = useCallback(
    async (ideas: MealIdeaInput[]): Promise<{ ok: boolean; error?: string }> => {
      const circleId = stateRef.current.circleId;
      if (!circleId || !currentUser || !isSupabaseConfigured || !isOnline) {
        return { ok: false, error: 'Le mode hors ligne est actif.' };
      }
      setMealIdeasSaving(true);
      setMealIdeasError(null);
      try {
        const result = await addMealIdeasBulkRemote(circleId, ideas, currentUser.id);
        if (result.error) {
          setMealIdeasError(result.error);
          return { ok: false, error: result.error };
        }
        setMealIdeas((previous) => [...previous, ...result.ideas]);
        return { ok: true };
      } catch (error) {
        console.error('[Kabaka] Erreur d’ajout groupé des plats :', error);
        const message = 'Impossible d’ajouter ces plats. Vérifiez votre connexion.';
        setMealIdeasError(message);
        return { ok: false, error: message };
      } finally {
        setMealIdeasSaving(false);
      }
    },
    [currentUser, isOnline]
  );

  const removeCircleMealIdea = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !isSupabaseConfigured || !isOnline) {
        return { ok: false, error: 'Le mode hors ligne est actif.' };
      }
      setMealIdeasSaving(true);
      setMealIdeasError(null);
      try {
        const result = await deleteMealIdeaRemote(id);
        if (!result.ok) {
          setMealIdeasError(result.error ?? 'Impossible de supprimer ce plat.');
          return { ok: false, error: result.error };
        }
        setMealIdeas((previous) => previous.filter((idea) => idea.id !== id));
        return { ok: true };
      } catch (error) {
        console.error('[Kabaka] Erreur de suppression du plat :', error);
        const message = 'Impossible de supprimer ce plat. Vérifiez votre connexion.';
        setMealIdeasError(message);
        return { ok: false, error: message };
      } finally {
        setMealIdeasSaving(false);
      }
    },
    [currentUser, isOnline]
  );

  const updateCircleMealIdea = useCallback(
    async (circleId: string, ideaId: string, patch: MealIdeaInput): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !isSupabaseConfigured || !isOnline || stateRef.current.circleId !== circleId) {
        return { ok: false, error: 'Le cercle actif a changé ou la connexion est indisponible.' };
      }
      setMealIdeasSaving(true);
      setMealIdeasError(null);
      try {
        const result = await updateMealIdeaRemote(circleId, ideaId, patch);
        if (!result.idea) {
          const error = result.error ?? 'Impossible de modifier ce plat.';
          setMealIdeasError(error);
          return { ok: false, error };
        }
        setMealIdeas((previous) => previous.map((idea) => idea.id === ideaId ? result.idea! : idea));
        return { ok: true };
      } catch (error) {
        console.error('[Kabaka] Erreur de modification du plat :', error);
        const message = 'Impossible de modifier ce plat. Vérifiez votre connexion.';
        setMealIdeasError(message);
        return { ok: false, error: message };
      } finally {
        setMealIdeasSaving(false);
      }
    },
    [currentUser, isOnline]
  );

  const restoreCircleMealIdeas = useCallback(
    async (): Promise<{ ok: boolean; error?: string }> => {
      const circleId = stateRef.current.circleId;
      if (!circleId || !currentUser || !isSupabaseConfigured || !isOnline) {
        return { ok: false, error: 'Le mode hors ligne est actif.' };
      }
      setMealIdeasSaving(true);
      setMealIdeasError(null);
      const previousIdeas = mealIdeas;
      setMealIdeas([]);
      try {
        const result = await resetMealIdeasRemote(circleId, []);
        if (result.error) {
          setMealIdeas(previousIdeas);
          setMealIdeasError(result.error);
          return { ok: false, error: result.error };
        }
        setMealIdeas(result.ideas);
        return { ok: true };
      } catch (error) {
        setMealIdeas(previousIdeas);
        console.error('[Kabaka] Erreur de réinitialisation des plats :', error);
        const message = 'Impossible de vider la liste. Vérifiez votre connexion.';
        setMealIdeasError(message);
        return { ok: false, error: message };
      } finally {
        setMealIdeasSaving(false);
      }
    },
    [currentUser, isOnline, mealIdeas]
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist lightweight per-user offline cache
  useEffect(() => {
    if (!currentUser) return;
    saveState(state, currentUser.id);
  }, [state, currentUser]);

  const syncFromRemote = useCallback(
    async (user: UserAccount, preferredCircleId?: string) => {
      if (!isSupabaseConfigured) return;

      // Consume any ?invite=<token> captured before login/signup
      let targetCircleId = preferredCircleId;
      let acceptedInviteAttemptKey: string | null = null;
      let clearInviteAfterSnapshot = false;
      const pendingToken = getPendingInviteToken();
      if (pendingToken) {
        const attemptKey = `${user.id}:${pendingToken}`;
        acceptedInviteAttemptKey = attemptKey;
        let acceptancePromise = inviteAcceptancePromisesRef.current.get(attemptKey);
        if (!acceptancePromise) {
          acceptancePromise = acceptInvitationByTokenRemote(pendingToken);
          inviteAcceptancePromisesRef.current.set(attemptKey, acceptancePromise);
        }
        const accepted = await acceptancePromise;
        if (accepted.ok) {
          clearInviteAfterSnapshot = true;
        }
        if (accepted.ok && accepted.joined && accepted.circleId) {
          targetCircleId = accepted.circleId;
          showToast(`Vous avez rejoint « ${accepted.circleName ?? 'le cercle'} » !`, 'coral');
        } else if (accepted.ok && accepted.circleId) {
          const activeCircle = await ensureUserActiveCircle(user);
          targetCircleId = activeCircle.circleId ?? targetCircleId ?? accepted.circleId;
        } else if (accepted.error) {
          showToast(accepted.error, 'mint');
          const keepInviteForAnotherSession =
            accepted.code === 'email_mismatch' || accepted.code === 'sender_cannot_accept';
          const mayRetryAfterSessionOrNetworkIssue =
            accepted.code === 'not_authenticated' || !accepted.code;
          if (!keepInviteForAnotherSession && !mayRetryAfterSessionOrNetworkIssue) {
            clearPendingInviteToken();
          }
          if (mayRetryAfterSessionOrNetworkIssue || !keepInviteForAnotherSession) {
            inviteAcceptancePromisesRef.current.delete(attemptKey);
          }
        }
      }

      let circleId: string | null | undefined = targetCircleId;
      if (!circleId) {
        const ensured = await ensureUserActiveCircle(user);
        if (ensured.error) showToast(ensured.error, 'coral');
        if (!ensured.circleId) {
          return;
        }
        circleId = ensured.circleId;
      }

      const cached = loadState(user.id);
      const [snapshot, incoming, outgoing] = await Promise.all([
        loadCircleSnapshot(circleId, user, cached.shoppingChecks),
        fetchIncomingInvitationsRemote(user.email),
        fetchOutgoingInvitationsRemote(circleId),
      ]);

      if (snapshot) {
        setState(snapshot);
        saveState(snapshot, user.id);
        if (clearInviteAfterSnapshot) {
          clearPendingInviteToken();
          if (acceptedInviteAttemptKey) {
            inviteAcceptancePromisesRef.current.delete(acceptedInviteAttemptKey);
          }
        }
      }
      setIncomingInvitations(incoming);
      setOutgoingInvitations(outgoing);
    },
    [showToast]
  );

  const hydrateUserState = useCallback(
    (user: UserAccount | null) => {
      setCurrentUser(user);
      if (!user) {
        setState(INITIAL_STATE);
        setIncomingInvitations([]);
        setOutgoingInvitations([]);
        return;
      }

      // 1. Immediate offline cache hydration
      const cached = loadState(user.id);
      const initial = cached.members.length > 0 ? cached : createInitialStateForUser(user);
      setState(initial);

      // 2. Background Supabase sync
      void syncFromRemote(user, cached.circleId);
    },
    [syncFromRemote]
  );

  // Restore Supabase Auth session on mount & subscribe to auth changes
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

  // Realtime subscriptions for active circle & instant invitations
  useEffect(() => {
    if (!isSupabaseConfigured || !currentUser || !state.circleId) return;

    const circleId = state.circleId;
    const unsubCircle = subscribeCircleRealtime(
      circleId,
      () => {
        void loadCircleSnapshot(circleId, currentUser, stateRef.current.shoppingChecks).then(
          (snapshot) => {
            if (snapshot) setState(snapshot);
          }
        );
      },
      () => {
        void refreshMealIdeas();
      }
    );

    const unsubInvites = subscribeInvitationsRealtime(currentUser.id, () => {
      void Promise.all([
        fetchIncomingInvitationsRemote(currentUser.email),
        fetchOutgoingInvitationsRemote(circleId),
      ]).then(([inc, out]) => {
        setIncomingInvitations(inc);
        setOutgoingInvitations(out);
      });
    });

    return () => {
      unsubCircle();
      unsubInvites();
    };
  }, [currentUser, refreshMealIdeas, state.circleId]);

  useEffect(() => {
    if (mealIdeasOfflineMode) {
      setMealIdeas([]);
      setMealIdeasLoading(false);
      return;
    }
    void refreshMealIdeas();
  }, [mealIdeasOfflineMode, refreshMealIdeas]);

  const currentUserRole: MemberRole = useMemo(() => {
    if (!currentUser) return 'Propriétaire';
    const me = state.members.find(
      (m) => m.email.toLowerCase() === currentUser.email.toLowerCase()
    );
    return me?.role ?? 'Propriétaire';
  }, [currentUser, state.members]);

  const canEditCircle = currentUserRole !== 'Lecteur';

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      circleName?: string;
    }): Promise<AuthActionResult> => {
      const result = await registerAccount(input);
      if (result.error) return { error: result.error };
      if (result.needsEmailConfirmation) {
        showToast('Vérifiez votre boîte mail pour confirmer votre compte.', 'mint');
        return result;
      }
      if (!result.user) return { error: 'Impossible de créer le compte.' };

      hydrateUserState(result.user);
      showToast(`Bienvenue sur Kabaka, ${result.user.name} !`, 'coral');
      return { user: result.user };
    },
    [hydrateUserState, showToast]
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
      schedule?: { date: string; slot: MealSlot } | null,
      activityVerb: 'added' | 'imported' = 'added'
    ): Recipe => {
      const previous = stateRef.current;
      const author = recipe.authorName ?? previous.activeUser ?? currentUser?.name ?? 'Vous';
      const created: Recipe = {
        ...recipe,
        id: createUuid(),
        authorName: author,
        createdAt: new Date().toISOString(),
      };

      const newPlan: PlannedMeal | null = schedule
        ? {
            id: createUuid(),
          date: schedule.date,
          day: getDayKeyForDate(schedule.date),
            slot: schedule.slot,
            recipeId: created.id,
            plannedBy: author,
          }
        : null;

      const verbText = activityVerb === 'imported' ? 'a importé' : 'a ajouté';
      const activity = buildActivity(
        author,
        activityVerb,
        `${verbText} : ${created.title}`,
        created.id
      );

      // Optimistic update
      setState((prev) => ({
        ...prev,
        recipes: [created, ...prev.recipes],
        plans: newPlan
          ? [
              ...prev.plans.filter((p) => !(p.date === newPlan.date && p.slot === newPlan.slot)),
              newPlan,
            ]
          : prev.plans,
        activities: [activity, ...prev.activities].slice(0, 30),
      }));

      showToast(
        schedule
          ? `« ${created.title} » ajouté & planifié !`
          : `« ${created.title} » ajouté au carnet !`,
        'coral'
      );

      // Sync to Supabase with rollback on error
      if (isSupabaseConfigured && currentUser && previous.circleId) {
        const circleId = previous.circleId;
        void (async () => {
          const res = await insertRecipeRemote(circleId, currentUser.id, created);
          if (!res.ok) {
            setState(previous);
            showToast('Erreur de sauvegarde sur le serveur. Modification annulée.', 'coral');
            return;
          }
          if (newPlan) {
            await upsertMealPlanRemote(circleId, currentUser.id, newPlan);
          }
          await insertActivityRemote(circleId, currentUser.id, {
            memberName: author,
            action: activityVerb,
            message: `${verbText} : ${created.title}`,
            recipeId: created.id,
          });
        })();
      }

      return created;
    },
    [currentUser, showToast]
  );

  const updateRecipe = useCallback(
    async (updated: Recipe): Promise<{ ok: boolean; error?: string }> => {
      if (!canEditCircle) {
        return { ok: false, error: 'Mode lecture seule : vous ne pouvez pas modifier cette recette.' };
      }
      if (!updated.title.trim()) {
        return { ok: false, error: 'Le titre de la recette est obligatoire.' };
      }

      const previous = stateRef.current;
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === updated.id ? updated : r)),
      }));

      if (isSupabaseConfigured && previous.circleId) {
        const res = await updateRecipeRemote(previous.circleId, updated);
        if (!res.ok) {
          setState(previous);
          return {
            ok: false,
            error: 'Impossible d’enregistrer sur le serveur. Vérifiez votre connexion.',
          };
        }
      }

      showToast('Recette mise à jour', 'mint');
      return { ok: true };
    },
    [canEditCircle, showToast]
  );

  const deleteRecipe = useCallback(
    (recipeId: string) => {
      if (!canEditCircle) {
        showToast('Mode lecture seule : suppression impossible.', 'mint');
        return;
      }
      const previous = stateRef.current;
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== recipeId),
        plans: prev.plans.filter((p) => p.recipeId !== recipeId),
      }));
      showToast('Recette supprimée du carnet', 'mint');

      if (isSupabaseConfigured && previous.circleId) {
        void deleteRecipeRemote(previous.circleId, recipeId).then((res) => {
          if (!res.ok) {
            setState(previous);
            showToast('Erreur serveur : suppression annulée.', 'coral');
          }
        });
      }
    },
    [canEditCircle, showToast]
  );

  const toggleFavorite = useCallback(
    (recipeId: string) => {
      const previous = stateRef.current;
      const target = previous.recipes.find((r) => r.id === recipeId);
      if (!target) return;
      const updated = { ...target, isFavorite: !target.isFavorite };

      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => (r.id === recipeId ? updated : r)),
      }));

      if (isSupabaseConfigured && previous.circleId && canEditCircle) {
        void updateRecipeRemote(previous.circleId, updated).then((res) => {
          if (!res.ok) setState(previous);
        });
      }
    },
    [canEditCircle]
  );

  const assignMeal = useCallback(
    (date: string, slot: MealSlot, recipeId: string) => {
      if (!canEditCircle) {
        showToast('Mode lecture seule : planning non modifiable.', 'mint');
        return;
      }
      const previous = stateRef.current;
      const recipe = previous.recipes.find((r) => r.id === recipeId);
      const actorName = previous.activeUser || currentUser?.name || 'Vous';
      const day = getDayKeyForDate(date);
      const newPlan: PlannedMeal = {
        id: createUuid(),
        date,
        day,
        slot,
        recipeId,
        plannedBy: actorName,
      };
      const dayLabel = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
        .format(new Date(`${date}T00:00:00`));
      const activity = recipe
        ? buildActivity(
            actorName,
            'planned',
            `a planifié ${recipe.title} (${dayLabel} ${slot})`,
            recipe.id
          )
        : null;

      setState((prev) => ({
        ...prev,
        plans: [...prev.plans.filter((p) => !(p.date === date && p.slot === slot)), newPlan],
        activities: activity ? [activity, ...prev.activities].slice(0, 30) : prev.activities,
      }));
      showToast('Repas ajouté au planning !', 'mint');

      if (isSupabaseConfigured && currentUser && previous.circleId) {
        const circleId = previous.circleId;
        void upsertMealPlanRemote(circleId, currentUser.id, newPlan).then((res) => {
          if (!res.ok) {
            setState(previous);
            showToast('Erreur serveur : planning non enregistré.', 'coral');
            return;
          }
          if (recipe) {
            void insertActivityRemote(circleId, currentUser.id, {
              memberName: actorName,
              action: 'planned',
              message: `a planifié ${recipe.title} (${dayLabel} ${slot})`,
              recipeId: recipe.id,
            });
          }
        });
      }
    },
    [canEditCircle, currentUser, showToast]
  );

  const moveMeal = useCallback(
    (planId: string, targetDate: string, targetSlot: MealSlot) => {
      if (!canEditCircle) {
        showToast('Mode lecture seule : planning non modifiable.', 'mint');
        return;
      }
      const previous = stateRef.current;
      const plan = previous.plans.find((p) => p.id === planId);
      if (!plan) return;
      const targetExisting = previous.plans.find(
        (p) => p.date === targetDate && p.slot === targetSlot && p.id !== planId
      );

      const movedPlan: PlannedMeal = {
        ...plan,
        date: targetDate,
        day: getDayKeyForDate(targetDate),
        slot: targetSlot,
      };
      const swappedPlan: PlannedMeal | null = targetExisting
        ? { ...targetExisting, date: plan.date, day: plan.day, slot: plan.slot }
        : null;

      setState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => {
          if (p.id === planId) return movedPlan;
          if (swappedPlan && p.id === swappedPlan.id) return swappedPlan;
          return p;
        }),
      }));
      showToast('Repas déplacé !', 'mint');

      if (isSupabaseConfigured && currentUser && previous.circleId) {
        const circleId = previous.circleId;
        void (async () => {
          if (!swappedPlan) {
            await deleteMealPlanRemote(circleId, plan.date, plan.slot);
          }
          const res1 = await upsertMealPlanRemote(circleId, currentUser.id, movedPlan);
          const res2 = swappedPlan
            ? await upsertMealPlanRemote(circleId, currentUser.id, swappedPlan)
            : { ok: true };
          if (!res1.ok || !res2.ok) {
            setState(previous);
            showToast('Erreur serveur : déplacement annulé.', 'coral');
          }
        })();
      }
    },
    [canEditCircle, currentUser, showToast]
  );

  const removeMeal = useCallback(
    (planId: string) => {
      if (!canEditCircle) {
        showToast('Mode lecture seule : planning non modifiable.', 'mint');
        return;
      }
      const previous = stateRef.current;
      const target = previous.plans.find((p) => p.id === planId);
      if (!target) return;

      setState((prev) => ({
        ...prev,
        plans: prev.plans.filter((p) => p.id !== planId),
      }));
      showToast('Créneau libéré', 'mint');

      if (isSupabaseConfigured && previous.circleId) {
        void deleteMealPlanRemote(previous.circleId, target.date, target.slot).then((res) => {
          if (!res.ok) {
            setState(previous);
            showToast('Erreur serveur : suppression annulée.', 'coral');
          }
        });
      }
    },
    [canEditCircle, showToast]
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
    async (
      name: string,
      email: string,
      role: MemberRole
    ): Promise<{ ok: boolean; error?: string }> => {
      const safeRole: Exclude<MemberRole, 'Propriétaire'> =
        role === 'Propriétaire' ? 'Éditeur' : role;

      if (!isSupabaseConfigured || !supabase) {
        const msg =
          'Supabase n’est pas configuré dans cet environnement (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).';
        showToast(msg, 'coral');
        return { ok: false, error: msg };
      }

      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr) {
        console.error('[Kabaka] Erreur session Supabase:', sessionErr);
      }

      const sessionUser = sessionData.session?.user;
      if (!sessionUser) {
        const msg = 'Aucune session active. Veuillez vous connecter à votre compte.';
        showToast(msg, 'coral');
        return { ok: false, error: msg };
      }

      const senderAccount: UserAccount = currentUser ?? {
        id: sessionUser.id,
        name:
          (sessionUser.user_metadata?.display_name as string | undefined) ||
          sessionUser.email?.split('@')[0] ||
          'Chef Kabaka',
        email: (sessionUser.email ?? '').toLowerCase(),
        circleName: stateRef.current.circleName,
        createdAt: sessionUser.created_at ?? new Date().toISOString(),
      };
      if (currentUser && currentUser.id !== sessionUser.id) {
        const msg = 'La session active a changé. Rechargez votre cercle avant d’inviter.';
        showToast(msg, 'coral');
        return { ok: false, error: msg };
      }

      let circleId = stateRef.current.circleId;
      if (!circleId) {
        const ensured = await ensureUserActiveCircle(senderAccount);
        if (!ensured.circleId) {
          const msg =
            ensured.error ??
            'Impossible de récupérer ou créer votre cercle familial sur Supabase.';
          console.error('[Kabaka] ensureUserActiveCircle échoué:', msg);
          showToast(msg, 'coral');
          return { ok: false, error: msg };
        }
        circleId = ensured.circleId;
        setState((prev) => ({ ...prev, circleId }));
      }

      const res = await createInvitationRemote({
        circleId,
        sender: senderAccount,
        recipientName: name,
        recipientEmail: email,
        role: safeRole,
      });

      if (res.error || !res.invitation) {
        const msg = res.error ?? 'Impossible d’envoyer l’invitation.';
        showToast(msg, 'coral');
        return { ok: false, error: msg };
      }

      setOutgoingInvitations((prev) => [
        res.invitation!,
        ...prev.filter((i) => i.id !== res.invitation!.id),
      ]);
      const activity = buildActivity(
        senderAccount.name,
        'joined',
        `a invité ${name.trim()} (${safeRole})`
      );
      setState((prev) => ({
        ...prev,
        activities: [activity, ...prev.activities].slice(0, 30),
      }));
      void insertActivityRemote(circleId, senderAccount.id, {
        memberName: senderAccount.name,
        action: 'joined',
        message: `a invité ${name.trim()} (${safeRole})`,
      });
      showToast(`Invitation envoyée à ${name} !`, 'coral');
      return { ok: true };
    },
    [currentUser, showToast]
  );

  const acceptInvitation = useCallback(
    async (invitation: CircleInvitation) => {
      if (!currentUser || !invitation.token) return;
      const res = await acceptInvitationByTokenRemote(invitation.token);
      if (!res.ok) {
        showToast(res.error ?? 'Impossible d’accepter cette invitation.', 'coral');
        return;
      }

      await syncFromRemote(currentUser, res.circleId);
      showToast(`Vous avez rejoint « ${res.circleName ?? invitation.circleName} » !`, 'coral');
    },
    [currentUser, showToast, syncFromRemote]
  );

  const declineInvitation = useCallback(
    async (invitationId: string) => {
      const ok = await declineInvitationRemote(invitationId);
      if (ok && currentUser) {
        setIncomingInvitations((prev) => prev.filter((i) => i.id !== invitationId));
        showToast('Invitation refusée', 'mint');
      }
    },
    [currentUser, showToast]
  );

  const cancelOutgoingInvitation = useCallback(
    async (invitationId: string) => {
      const ok = await revokeInvitationRemote(invitationId);
      if (ok) {
        setOutgoingInvitations((prev) =>
          prev.map((i) => (i.id === invitationId ? { ...i, status: 'revoked' } : i))
        );
        showToast('Invitation annulée', 'mint');
      }
    },
    [showToast]
  );

  const updateMemberRole = useCallback(
    (memberId: string, role: MemberRole) => {
      const previous = stateRef.current;
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      }));
      showToast('Rôle mis à jour', 'mint');

      if (isSupabaseConfigured && previous.circleId) {
        void updateMemberRoleRemote(previous.circleId, memberId, role).then((res) => {
          if (!res.ok) {
            setState(previous);
            showToast('Seul le propriétaire peut modifier les rôles.', 'coral');
          }
        });
      }
    },
    [showToast]
  );

  const removeMember = useCallback(
    (memberId: string) => {
      const previous = stateRef.current;
      setState((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== memberId),
      }));
      showToast('Membre retiré du cercle', 'mint');

      if (isSupabaseConfigured && previous.circleId) {
        void removeMemberRemote(previous.circleId, memberId).then((res) => {
          if (!res.ok) {
            setState(previous);
            showToast('Seul le propriétaire peut retirer un membre.', 'coral');
          }
        });
      }
    },
    [showToast]
  );

  const updateCircleName = useCallback(
    (circleName: string) => {
      const cleaned = circleName.trim();
      if (!cleaned) return;
      const previous = stateRef.current;
      setState((prev) => ({ ...prev, circleName: cleaned }));
      void updateProfile({ circleName: cleaned }).then((updatedUser) => {
        if (updatedUser) setCurrentUser(updatedUser);
      });
      if (isSupabaseConfigured && previous.circleId) {
        void updateCircleNameRemote(previous.circleId, cleaned).then((res) => {
          if (!res.ok) setState(previous);
        });
      }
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
    if (isSupabaseConfigured) {
      void syncFromRemote(currentUser, stateRef.current.circleId);
    } else {
      const fresh = createInitialStateForUser(currentUser);
      setState(fresh);
      saveState(fresh, currentUser.id);
    }
    showToast('Cache local vidé et resynchronisé', 'mint');
  }, [currentUser, showToast, syncFromRemote]);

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

  const updateAccountProfile = useCallback(async (name: string) => {
    const updatedUser = await updateProfile({ name });
    if (updatedUser) {
      setCurrentUser(updatedUser);
      setState((previous) => ({ ...previous, activeUser: updatedUser.name }));
    }
    return updatedUser;
  }, []);

  const uploadAvatar = useCallback(async (file: File) => {
    const result = await uploadProfileAvatar(file);
    if (result.user) setCurrentUser(result.user);
    return result;
  }, []);

  const refreshData = useCallback(async () => {
    if (!currentUser) return;
    await syncFromRemote(currentUser, stateRef.current.circleId);
  }, [currentUser, syncFromRemote]);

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
    currentUserRole,
    canEditCircle,
    authLoading,
    isPasswordRecovery,
    clearPasswordRecovery: () => setIsPasswordRecovery(false),
    state,
    mealIdeas,
    mealIdeasLoading,
    mealIdeasSaving,
    mealIdeasError,
    mealIdeasOfflineMode,
    refreshMealIdeas,
    addCircleMealIdea,
    addCircleMealIdeasBulk,
    updateCircleMealIdea,
    removeCircleMealIdea,
    restoreCircleMealIdeas,
    toast,
    incomingInvitations,
    outgoingInvitations,
    showToast,
    register,
    login,
    logout,
    changePassword,
    resetPassword,
    updateAccountProfile,
    uploadAvatar,
    refreshData,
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
