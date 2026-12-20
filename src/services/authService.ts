import { User } from '@supabase/supabase-js';
import { UserAccount } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const LEGACY_USERS_KEY = 'kabaka_users_v1';
const LEGACY_SESSION_KEY = 'kabaka_session_v1';

// Purge legacy local password storage if present from pre-Supabase versions
function purgeLegacyPasswordStorage(): void {
  try {
    localStorage.removeItem(LEGACY_USERS_KEY);
    localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

purgeLegacyPasswordStorage();

export type AuthEventType = 'SIGNED_IN' | 'SIGNED_OUT' | 'PASSWORD_RECOVERY' | 'USER_UPDATED';

export interface AuthActionResult {
  user?: UserAccount;
  needsEmailConfirmation?: boolean;
  message?: string;
  error?: string;
}

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email ou mot de passe incorrect.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Veuillez confirmer votre adresse email avant de vous connecter (vérifiez vos spams).';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Un compte existe déjà avec cette adresse email. Connectez-vous.';
  }
  if (lower.includes('password should be at least')) {
    return 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
  }
  if (lower.includes('unable to validate email')) {
    return 'Adresse email invalide.';
  }
  if (lower.includes('new password should be different')) {
    return 'Le nouveau mot de passe doit être différent de l’ancien.';
  }
  return message || 'Une erreur d’authentification est survenue.';
}

function mapUserFromAuth(authUser: User, profile?: {
  display_name?: string | null;
  default_circle_name?: string | null;
  avatar_url?: string | null;
} | null): UserAccount {
  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof meta.display_name === 'string' ? meta.display_name : '';
  const metaCircle = typeof meta.circle_name === 'string' ? meta.circle_name : '';
  const email = (authUser.email ?? '').toLowerCase();
  const fallbackName = email.split('@')[0] || 'Chef Kabaka';
  const name = profile?.display_name?.trim() || metaName.trim() || fallbackName;
  const circleName =
    profile?.default_circle_name?.trim() || metaCircle.trim() || `Foyer de ${name}`;

  return {
    id: authUser.id,
    name,
    email,
    circleName,
    createdAt: authUser.created_at ?? new Date().toISOString(),
    avatarUrl: profile?.avatar_url ?? undefined,
  };
}

async function fetchOrSyncProfile(authUser: User): Promise<UserAccount> {
  if (!supabase) return mapUserFromAuth(authUser);

  try {
    const { data: existing } = await supabase
      .from('profiles')
      .select('display_name, default_circle_name, avatar_url')
      .eq('id', authUser.id)
      .maybeSingle();

    if (existing) {
      return mapUserFromAuth(authUser, existing);
    }

    const mapped = mapUserFromAuth(authUser);
    await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        email: mapped.email,
        display_name: mapped.name,
        default_circle_name: mapped.circleName,
      },
      { onConflict: 'id' }
    );
    return mapped;
  } catch {
    return mapUserFromAuth(authUser);
  }
}

export async function getCurrentSessionUser(): Promise<UserAccount | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;
    return await fetchOrSyncProfile(data.session.user);
  } catch {
    return null;
  }
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  circleName?: string;
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      error:
        'Supabase n’est pas encore configuré (variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes).',
    };
  }

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const circleName = input.circleName?.trim() || `Foyer de ${name}`;

  if (name.length < 2) {
    return { error: 'Veuillez saisir un prénom ou nom valide (min. 2 caractères).' };
  }
  if (!email.includes('@') || !email.includes('.')) {
    return { error: 'Veuillez saisir une adresse email valide.' };
  }
  if (password.length < 6) {
    return { error: 'Le mot de passe doit contenir au moins 6 caractères.' };
  }

  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        display_name: name,
        circle_name: circleName,
      },
    },
  });

  if (error) {
    return { error: mapSupabaseAuthError(error.message) };
  }

  if (!data.user) {
    return { error: 'Impossible de créer le compte pour le moment.' };
  }

  // Email confirmation enabled in Supabase Dashboard: session is null until user clicks link
  if (!data.session) {
    return {
      needsEmailConfirmation: true,
      message:
        'Compte créé ! Un email de confirmation vient de vous être envoyé. Cliquez sur le lien reçu pour activer votre espace.',
    };
  }

  const user = await fetchOrSyncProfile(data.user);
  return { user };
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      error:
        'Supabase n’est pas encore configuré (variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes).',
    };
  }

  const email = input.email.trim().toLowerCase();
  const password = input.password;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: mapSupabaseAuthError(error.message) };
  }

  if (!data.user) {
    return { error: 'Connexion impossible. Veuillez réessayer.' };
  }

  const user = await fetchOrSyncProfile(data.user);
  return { user };
}

export async function updateProfile(
  patch: Partial<Pick<UserAccount, 'name' | 'circleName'>>
): Promise<UserAccount | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: userRes } = await supabase.auth.getUser();
  const authUser = userRes.user;
  if (!authUser) return null;

  const updates: Record<string, string> = {};
  if (patch.name?.trim()) updates.display_name = patch.name.trim();
  if (patch.circleName?.trim()) updates.default_circle_name = patch.circleName.trim();

  if (Object.keys(updates).length > 0) {
    await supabase.from('profiles').update(updates).eq('id', authUser.id);
    await supabase.auth.updateUser({
      data: {
        ...(patch.name?.trim() ? { display_name: patch.name.trim() } : {}),
        ...(patch.circleName?.trim() ? { circle_name: patch.circleName.trim() } : {}),
      },
    });
  }

  return fetchOrSyncProfile(authUser);
}

export async function uploadProfileAvatar(file: File): Promise<{ user?: UserAccount; error?: string }> {
  if (!supabase) return { error: 'Supabase n’est pas configuré.' };
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return { error: 'Choisissez une image JPG, PNG ou WebP.' };
  }
  if (file.size > 5 * 1024 * 1024) return { error: 'L’image ne doit pas dépasser 5 Mo.' };

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { error: 'Votre session a expiré. Reconnectez-vous.' };

  let uploadFile = file;
  if (typeof createImageBitmap !== 'undefined' && file.size > 500 * 1024) {
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d');
      context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
      if (compressed) uploadFile = new File([compressed], 'avatar.webp', { type: 'image/webp' });
    } catch {
      uploadFile = file;
    }
  }

  const path = `${authData.user.id}/avatar.${uploadFile.type === 'image/webp' ? 'webp' : uploadFile.type === 'image/png' ? 'png' : 'jpg'}`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, uploadFile, {
    upsert: true,
    contentType: uploadFile.type,
    cacheControl: '3600',
  });
  if (uploadError) return { error: 'Envoi impossible. Vérifiez le bucket avatars et ses politiques Supabase.' };

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
  const { error: profileError } = await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', authData.user.id);
  if (profileError) return { error: 'Photo envoyée, mais impossible de mettre à jour le profil.' };
  return { user: await fetchOrSyncProfile(authData.user) };
}

export async function requestPasswordReset(
  email: string
): Promise<{ ok?: boolean; message?: string; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      error:
        'Supabase n’est pas encore configuré (variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes).',
    };
  }

  const cleaned = email.trim().toLowerCase();
  if (!cleaned.includes('@') || !cleaned.includes('.')) {
    return { error: 'Veuillez saisir une adresse email valide.' };
  }

  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
    redirectTo,
  });

  if (error) {
    return { error: mapSupabaseAuthError(error.message) };
  }

  return {
    ok: true,
    message:
      'Si un compte existe pour cette adresse, un lien de réinitialisation vient de vous être envoyé par email.',
  };
}

export async function updateAccountPassword(
  newPassword: string
): Promise<{ ok?: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      error:
        'Supabase n’est pas encore configuré (variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes).',
    };
  }

  if (newPassword.length < 6) {
    return { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { error: mapSupabaseAuthError(error.message) };
  }
  return { ok: true };
}

export async function logoutAccount(): Promise<void> {
  purgeLegacyPasswordStorage();
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

export function subscribeToAuthChanges(
  callback: (event: AuthEventType, user: UserAccount | null) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session?.user) {
      const user = await fetchOrSyncProfile(session.user);
      callback('PASSWORD_RECOVERY', user);
      return;
    }

    if (event === 'SIGNED_OUT' || !session?.user) {
      callback('SIGNED_OUT', null);
      return;
    }

    if (event === 'USER_UPDATED') {
      const user = await fetchOrSyncProfile(session.user);
      callback('USER_UPDATED', user);
      return;
    }

    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
      const user = await fetchOrSyncProfile(session.user);
      callback('SIGNED_IN', user);
    }
  });

  return () => subscription.unsubscribe();
}
