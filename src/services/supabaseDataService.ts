import { RealtimeChannel } from '@supabase/supabase-js';
import {
  ActivityItem,
  Category,
  CircleMember,
  DayKey,
  Difficulty,
  Ingredient,
  KabakaState,
  MealIdea,
  MealIdeaInput,
  MealSlot,
  MemberRole,
  PlannedMeal,
  Recipe,
  UserAccount,
} from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getDayKeyForDate, getNextDateForDayKey } from '../data/seed';

const AVATAR_PALETTE = [
  'bg-coral-500 text-white',
  'bg-mint-500 text-white',
  'bg-[#7A6FD6] text-white',
  'bg-[#4C9AD2] text-white',
  'bg-[#E07A9B] text-white',
  'bg-[#D99B4E] text-white',
];

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function mapDbRoleToUi(role: string): MemberRole {
  if (role === 'owner') return 'Propriétaire';
  if (role === 'viewer') return 'Lecteur';
  return 'Éditeur';
}

export function mapUiRoleToDb(role: MemberRole): 'owner' | 'editor' | 'viewer' {
  if (role === 'Propriétaire') return 'owner';
  if (role === 'Lecteur') return 'viewer';
  return 'editor';
}

function mapDbSlotToUi(slot: string): MealSlot {
  return slot === 'lunch' ? 'midi' : 'soir';
}

function mapUiSlotToDb(slot: MealSlot): 'lunch' | 'dinner' {
  return slot === 'midi' ? 'lunch' : 'dinner';
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'À l’instant';
  if (min < 60) return `Il y a ${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Hier';
  return `Il y a ${days} j`;
}

function mapDbRecipe(row: Record<string, unknown>): Recipe {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    image: typeof row.image_url === 'string' && row.image_url ? row.image_url : undefined,
    category: (row.category as Category) || 'Plats',
    tags: Array.isArray(row.tags) ? (row.tags as Category[]) : undefined,
    prepTime: Number(row.prep_time ?? 20),
    cookTime: row.cook_time != null ? Number(row.cook_time) : undefined,
    servings: Number(row.servings ?? 4),
    difficulty: (row.difficulty as Difficulty) || 'Moyen',
    ingredients: Array.isArray(row.ingredients) ? (row.ingredients as Ingredient[]) : [],
    steps: Array.isArray(row.steps) ? (row.steps as string[]) : [],
    authorName: String(row.author_name ?? 'Membre'),
    source: typeof row.source === 'string' ? row.source : undefined,
    sourceUrl: typeof row.source_url === 'string' ? row.source_url : undefined,
    isFavorite: Boolean(row.is_favorite),
    isShared: row.is_shared !== false,
    isRecipeOfDay: Boolean(row.is_recipe_of_day),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapDbPlan(row: Record<string, unknown>): PlannedMeal {
  const date = typeof row.meal_date === 'string'
    ? row.meal_date
    : getNextDateForDayKey(row.day_key as DayKey);
  return {
    id: String(row.id),
    date,
    day: getDayKeyForDate(date),
    slot: mapDbSlotToUi(String(row.slot)),
    recipeId: String(row.recipe_id),
    plannedBy: String(row.planned_by ?? 'Membre'),
    notes: typeof row.notes === 'string' ? row.notes : undefined,
  };
}
function mapDbMealIdea(row: Record<string, unknown>): MealIdea {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    emoji: String(row.emoji ?? '🍽️'),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapDbMember(row: Record<string, unknown>, index: number): CircleMember {
  const name = String(row.display_name ?? 'Membre');
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.trim().slice(0, 2).toUpperCase();

  return {
    id: String(row.id),
    name,
    email: String(row.email ?? ''),
    role: mapDbRoleToUi(String(row.role ?? 'editor')),
    avatarInitials: initials || 'KB',
    avatarColor: AVATAR_PALETTE[index % AVATAR_PALETTE.length],
    status: 'Actif',
    joinedAt: String(row.joined_at ?? new Date().toISOString()).slice(0, 10),
  };
}

function mapDbActivity(row: Record<string, unknown>): ActivityItem {
  return {
    id: String(row.id),
    memberName: String(row.member_name ?? 'Membre'),
    action: (row.action as ActivityItem['action']) || 'added',
    message: String(row.message ?? ''),
    recipeId: typeof row.recipe_id === 'string' ? row.recipe_id : undefined,
    timestamp: formatRelativeTime(String(row.created_at ?? new Date().toISOString())),
  };
}

function generateInviteCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `KBK-${digits}`;
}

export async function ensureUserActiveCircle(
  user: UserAccount
): Promise<{ circleId: string | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { circleId: null, error: 'Supabase non configuré.' };
  }

  // Ensure profile row exists (covers accounts created before schema.sql trigger)
  const { error: profileUpsertErr } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      email: user.email.toLowerCase(),
      display_name: user.name,
      default_circle_name: user.circleName,
    },
    { onConflict: 'id' }
  );
  if (profileUpsertErr) {
    console.error('[Kabaka] Erreur synchronisation profil:', profileUpsertErr);
  }

  // 1. Check profile's active_circle_id and confirm membership
  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('active_circle_id')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr) {
    console.error('[Kabaka] Erreur lecture profil:', profileErr);
  }

  if (profile?.active_circle_id) {
    const { data: mem } = await supabase
      .from('circle_members')
      .select('circle_id')
      .eq('circle_id', profile.active_circle_id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (mem?.circle_id) return { circleId: String(mem.circle_id) };
  }

  // 2. Otherwise pick any existing membership
  const { data: memberships, error: memListErr } = await supabase
    .from('circle_members')
    .select('circle_id')
    .eq('user_id', user.id)
    .limit(1);

  if (memListErr) {
    console.error('[Kabaka] Erreur lecture circle_members:', memListErr);
  }

  if (memberships && memberships.length > 0) {
    const circleId = String(memberships[0].circle_id);
    await supabase
      .from('profiles')
      .update({ active_circle_id: circleId })
      .eq('id', user.id);
    return { circleId };
  }

  // 3. Create a personal/family circle for this new user
  const circleId = createUuid();
  const circleName = user.circleName || `Foyer de ${user.name}`;
  const inviteCode = generateInviteCode();

  const { error: circleErr } = await supabase.from('circles').insert({
    id: circleId,
    name: circleName,
    invite_code: inviteCode,
    owner_id: user.id,
  });

  if (circleErr) {
    console.error('[Kabaka] Erreur création cercle:', circleErr);
    return { circleId: null, error: `Impossible de créer le cercle (${circleErr.message}).` };
  }

  const { error: memErr } = await supabase.from('circle_members').insert({
    circle_id: circleId,
    user_id: user.id,
    role: 'owner',
    display_name: user.name,
    email: user.email.toLowerCase(),
  });

  if (memErr) {
    console.error('[Kabaka] Erreur ajout propriétaire dans circle_members:', memErr);
    return { circleId: null, error: `Impossible de rejoindre le cercle créé (${memErr.message}).` };
  }

  await supabase
    .from('profiles')
    .update({ active_circle_id: circleId })
    .eq('id', user.id);

  return { circleId };
}

export async function loadCircleSnapshot(
  circleId: string,
  user: UserAccount,
  existingChecks: Record<string, boolean> = {}
): Promise<KabakaState | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const [circleRes, membersRes, recipesRes, plansRes, activitiesRes] = await Promise.all([
    supabase.from('circles').select('id, name, invite_code').eq('id', circleId).single(),
    supabase
      .from('circle_members')
      .select('id, circle_id, user_id, role, display_name, email, joined_at')
      .eq('circle_id', circleId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('recipes')
      .select('*')
      .eq('circle_id', circleId)
      .order('created_at', { ascending: false }),
    supabase.from('meal_plans').select('*').eq('circle_id', circleId),
    supabase
      .from('activities')
      .select('*')
      .eq('circle_id', circleId)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (circleRes.error || !circleRes.data) {
    return null;
  }

  const members = (membersRes.data ?? []).map((row, idx) =>
    mapDbMember(row as Record<string, unknown>, idx)
  );
  const recipes = (recipesRes.data ?? []).map((row) =>
    mapDbRecipe(row as Record<string, unknown>)
  );
  const plans = (plansRes.data ?? []).map((row) =>
    mapDbPlan(row as Record<string, unknown>)
  );
  const activities = (activitiesRes.data ?? []).map((row) =>
    mapDbActivity(row as Record<string, unknown>)
  );

  return {
    circleId,
    circleName: String(circleRes.data.name),
    inviteCode: String(circleRes.data.invite_code),
    activeUser: user.name,
    shoppingChecks: existingChecks,
    members,
    recipes,
    plans,
    activities,
  };
}

export async function insertRecipeRemote(
  circleId: string,
  userId: string,
  recipe: Recipe
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase.from('recipes').insert({
    id: recipe.id,
    circle_id: circleId,
    created_by: userId,
    title: recipe.title,
    description: recipe.description,
    image_url: recipe.image ?? null,
    category: recipe.category,
    tags: recipe.tags ?? [],
    prep_time: recipe.prepTime,
    cook_time: recipe.cookTime ?? null,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    author_name: recipe.authorName,
    source: recipe.source ?? null,
    source_url: recipe.sourceUrl ?? null,
    is_favorite: Boolean(recipe.isFavorite),
    is_shared: recipe.isShared !== false,
    is_recipe_of_day: Boolean(recipe.isRecipeOfDay),
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updateRecipeRemote(
  circleId: string,
  recipe: Recipe
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase
    .from('recipes')
    .update({
      title: recipe.title,
      description: recipe.description,
      image_url: recipe.image ?? null,
      category: recipe.category,
      tags: recipe.tags ?? [],
      prep_time: recipe.prepTime,
      cook_time: recipe.cookTime ?? null,
      servings: recipe.servings,
      difficulty: recipe.difficulty,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      source: recipe.source ?? null,
      source_url: recipe.sourceUrl ?? null,
      is_favorite: Boolean(recipe.isFavorite),
      is_shared: recipe.isShared !== false,
    })
    .eq('id', recipe.id)
    .eq('circle_id', circleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteRecipeRemote(
  circleId: string,
  recipeId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase
    .from('recipes')
    .delete()
    .eq('id', recipeId)
    .eq('circle_id', circleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function upsertMealPlanRemote(
  circleId: string,
  userId: string,
  plan: PlannedMeal
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase.from('meal_plans').upsert(
    {
      id: plan.id,
      circle_id: circleId,
      meal_date: plan.date,
      day_key: plan.day,
      slot: mapUiSlotToDb(plan.slot),
      recipe_id: plan.recipeId,
      planned_by: plan.plannedBy,
      planned_by_user_id: userId,
      notes: plan.notes ?? null,
    },
    { onConflict: 'circle_id,meal_date,slot' }
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteMealPlanRemote(
  circleId: string,
  date: string,
  slot: MealSlot
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await supabase
    .from('meal_plans')
    .delete()
    .eq('circle_id', circleId)
    .eq('meal_date', date)
    .eq('slot', mapUiSlotToDb(slot));
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function fetchMealIdeas(
  circleId: string
): Promise<{ ideas: MealIdea[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ideas: [], error: 'Supabase non configuré.' };
  }
  const { data, error } = await supabase
    .from('meal_ideas')
    .select('id, name, description, emoji, created_at')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: true });
  if (error) {
    console.error('[Kabaka] Erreur de chargement des plats :', error);
    return { ideas: [], error: error.message };
  }
  return {
    ideas: (data ?? []).map((row) => mapDbMealIdea(row as Record<string, unknown>)),
  };
}

export async function addMealIdea(
  circleId: string,
  idea: MealIdeaInput,
  createdBy?: string
): Promise<{ idea: MealIdea | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { idea: null, error: 'Supabase non configuré.' };
  }
  const name = idea.name.trim();
  if (!name) return { idea: null, error: 'Le nom du plat est obligatoire.' };
  const { data, error } = await supabase
    .from('meal_ideas')
    .insert({
      circle_id: circleId,
      created_by: createdBy ?? null,
      name,
      description: idea.description?.trim() || null,
      emoji: idea.emoji?.trim() || '🍽️',
    })
    .select('id, name, description, emoji, created_at')
    .single();
  if (error) {
    console.error('[Kabaka] Erreur d’ajout du plat :', error);
    return { idea: null, error: error.message };
  }
  return { idea: mapDbMealIdea(data as Record<string, unknown>) };
}

export async function updateMealIdea(
  circleId: string,
  ideaId: string,
  patch: MealIdeaInput
): Promise<{ idea: MealIdea | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { idea: null, error: 'Supabase non configuré.' };
  }
  const name = patch.name.trim();
  if (!name) return { idea: null, error: 'Le nom du plat est obligatoire.' };
  const { data, error } = await supabase
    .from('meal_ideas')
    .update({
      name,
      description: patch.description?.trim() || null,
      emoji: patch.emoji?.trim() || '🍽️',
    })
    .eq('circle_id', circleId)
    .eq('id', ideaId)
    .select('id, name, description, emoji, created_at')
    .maybeSingle();
  if (error) {
    console.error('[Kabaka] Erreur de modification du plat :', error);
    return { idea: null, error: error.message };
  }
  if (!data) return { idea: null, error: 'Plat introuvable ou accès refusé.' };
  return { idea: mapDbMealIdea(data as Record<string, unknown>) };
}

export async function addMealIdeasBulk(
  circleId: string,
  ideas: MealIdeaInput[],
  createdBy?: string
): Promise<{ ideas: MealIdea[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ideas: [], error: 'Supabase non configuré.' };
  }
  const rows = ideas
    .map((idea) => ({
      circle_id: circleId,
      created_by: createdBy ?? null,
      name: idea.name.trim(),
      description: idea.description?.trim() || null,
      emoji: idea.emoji?.trim() || '🍽️',
    }))
    .filter((idea) => idea.name.length > 0);
  if (rows.length === 0) return { ideas: [] };
  const { data, error } = await supabase
    .from('meal_ideas')
    .insert(rows)
    .select('id, name, description, emoji, created_at');
  if (error) {
    console.error('[Kabaka] Erreur d’ajout groupé des plats :', error);
    return { ideas: [], error: error.message };
  }
  return {
    ideas: (data ?? []).map((row) => mapDbMealIdea(row as Record<string, unknown>)),
  };
}

export async function deleteMealIdea(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase non configuré.' };
  }
  const { data, error } = await supabase
    .from('meal_ideas')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) {
    console.error('[Kabaka] Erreur de suppression du plat :', error);
    return { ok: false, error: error.message };
  }
  if (!data) return { ok: false, error: 'Plat introuvable ou accès refusé.' };
  return { ok: true };
}

export async function resetMealIdeas(
  circleId: string,
  ideas: MealIdeaInput[]
): Promise<{ ideas: MealIdea[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ideas: [], error: 'Supabase non configuré.' };
  }
  const { error } = await supabase.rpc('reset_meal_ideas', {
    p_circle_id: circleId,
    p_ideas: ideas.map((idea) => ({
      name: idea.name.trim(),
      description: idea.description?.trim() || null,
      emoji: idea.emoji?.trim() || '🍽️',
    })),
  });
  if (error) {
    console.error('[Kabaka] Erreur de réinitialisation des plats :', error);
    return { ideas: [], error: error.message };
  }
  return fetchMealIdeas(circleId);
}

export async function insertActivityRemote(
  circleId: string,
  actorId: string,
  activity: {
    memberName: string;
    action: ActivityItem['action'];
    message: string;
    recipeId?: string;
  }
): Promise<void> {
  if (!supabase) return;
  await supabase.from('activities').insert({
    circle_id: circleId,
    actor_id: actorId,
    member_name: activity.memberName,
    action: activity.action,
    message: activity.message,
    recipe_id: activity.recipeId ?? null,
  });
}

export async function updateCircleNameRemote(
  circleId: string,
  name: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false };
  const { error } = await supabase.from('circles').update({ name }).eq('id', circleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updateMemberRoleRemote(
  circleId: string,
  memberId: string,
  role: MemberRole
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false };
  const { error } = await supabase
    .from('circle_members')
    .update({ role: mapUiRoleToDb(role) })
    .eq('id', memberId)
    .eq('circle_id', circleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function removeMemberRemote(
  circleId: string,
  memberId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false };
  const { error } = await supabase
    .from('circle_members')
    .delete()
    .eq('id', memberId)
    .eq('circle_id', circleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export function subscribeCircleRealtime(
  circleId: string,
  onSyncNeeded: () => void,
  onMealIdeasSyncNeeded: () => void = onSyncNeeded
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel: RealtimeChannel = supabase
    .channel(`kabaka-circle-${circleId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'recipes', filter: `circle_id=eq.${circleId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'meal_plans', filter: `circle_id=eq.${circleId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'meal_ideas', filter: `circle_id=eq.${circleId}` },
      onMealIdeasSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'activities', filter: `circle_id=eq.${circleId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'circle_members', filter: `circle_id=eq.${circleId}` },
      onSyncNeeded
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
