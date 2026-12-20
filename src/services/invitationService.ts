import { CircleInvitation, MemberRole, UserAccount } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { mapDbRoleToUi, mapUiRoleToDb } from './supabaseDataService';

const PENDING_INVITE_TOKEN_KEY = 'kabaka_pending_invite_token_v1';

export function captureInviteFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const token = (params.get('invite') || params.get('token') || '').trim();
    if (!token) return null;
    localStorage.setItem(PENDING_INVITE_TOKEN_KEY, token);
    return token;
  } catch {
    return null;
  }
}

export function getPendingInviteToken(): string | null {
  try {
    return localStorage.getItem(PENDING_INVITE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearPendingInviteToken(): void {
  try {
    localStorage.removeItem(PENDING_INVITE_TOKEN_KEY);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      const hadInviteToken = url.searchParams.has('invite') || url.searchParams.has('token');
      url.searchParams.delete('invite');
      url.searchParams.delete('token');
      if (hadInviteToken) window.history.replaceState({}, '', url.pathname + url.search);
    }
  } catch {
    // ignore
  }
}

function mapDbInvitation(row: Record<string, unknown>): CircleInvitation {
  const circleObj = row.circles as { name?: string; invite_code?: string } | null | undefined;
  return {
    id: String(row.id),
    token: typeof row.token === 'string' ? row.token : undefined,
    circleId: typeof row.circle_id === 'string' ? row.circle_id : undefined,
    inviteCode: circleObj?.invite_code ?? '',
    circleName: circleObj?.name ?? 'Cercle Kabaka',
    senderId: String(row.sender_id ?? ''),
    senderName: String(row.sender_name ?? 'Un proche'),
    senderEmail: '',
    recipientName: String(row.recipient_name ?? ''),
    recipientEmail: String(row.recipient_email ?? ''),
    role: mapDbRoleToUi(String(row.role ?? 'editor')) === 'Lecteur' ? 'Lecteur' : 'Éditeur',
    status: (row.status as CircleInvitation['status']) || 'pending',
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function createInvitationRemote(input: {
  circleId: string;
  sender: UserAccount;
  recipientName: string;
  recipientEmail: string;
  role: Exclude<MemberRole, 'Propriétaire'>;
}): Promise<{ invitation?: CircleInvitation; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      error:
        'Supabase n’est pas configuré (variables VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY absentes).',
    };
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) {
    console.error('[Kabaka] Erreur getSession lors de l’invitation:', sessionErr);
  }
  const sessionUser = sessionData.session?.user;
  if (!sessionUser) {
    return { error: 'Votre session Supabase a expiré. Veuillez vous reconnecter.' };
  }
  if (sessionUser.id !== input.sender.id) {
    return { error: 'La session active ne correspond plus au compte qui envoie l’invitation.' };
  }

  const dbRole = mapUiRoleToDb(input.role) === 'viewer' ? 'viewer' : 'editor';
  const recipientEmail = input.recipientEmail.trim().toLowerCase();
  if (!recipientEmail || recipientEmail === (sessionUser.email ?? '').trim().toLowerCase()) {
    return { error: 'Saisissez l’adresse email d’un autre membre.' };
  }

  const { data, error } = await supabase
    .from('circle_invitations')
    .insert({
      circle_id: input.circleId,
      sender_id: sessionUser.id,
      sender_name: input.sender.name,
      recipient_name: input.recipientName.trim(),
      recipient_email: recipientEmail,
      role: dbRole,
      status: 'pending',
    })
    .select('*, circles(name, invite_code)')
    .single();

  if (error || !data) {
    console.error('[Kabaka] Erreur insertion circle_invitations:', error);
    if (error?.code === '42501') {
      return {
        error:
          'Permission refusée par Supabase (RLS 42501). Vérifiez que vous êtes bien Propriétaire ou Éditeur du cercle.',
      };
    }
    return {
      error: error?.message
        ? `Erreur Supabase (${error.code ?? 'DB'}) : ${error.message}`
        : 'Impossible d’envoyer l’invitation.',
    };
  }

  return { invitation: mapDbInvitation(data as Record<string, unknown>) };
}

export async function fetchIncomingInvitationsRemote(
  userEmail: string
): Promise<CircleInvitation[]> {
  if (!isSupabaseConfigured || !supabase || !userEmail) return [];

  const { data, error } = await supabase
    .from('circle_invitations')
    .select('*, circles(name, invite_code)')
    .ilike('recipient_email', userEmail.trim().toLowerCase())
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapDbInvitation(row as Record<string, unknown>));
}

export async function fetchOutgoingInvitationsRemote(
  circleId: string
): Promise<CircleInvitation[]> {
  if (!isSupabaseConfigured || !supabase || !circleId) return [];

  const { data, error } = await supabase
    .from('circle_invitations')
    .select('*, circles(name, invite_code)')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapDbInvitation(row as Record<string, unknown>));
}

export async function acceptInvitationByTokenRemote(token: string): Promise<{
  ok: boolean;
  circleId?: string;
  circleName?: string;
  joined?: boolean;
  code?: string;
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase non configuré.' };
  }

  const { data, error } = await supabase.rpc('accept_circle_invitation', {
    p_token: token.trim(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const res = (data ?? {}) as {
    ok?: boolean;
    joined?: boolean;
    circle_id?: string;
    circle_name?: string;
    error?: string;
  };

  if (!res.ok) {
    const errMap: Record<string, string> = {
      not_authenticated: 'Connectez-vous pour accepter cette invitation.',
      invitation_not_found: 'Invitation introuvable ou déjà utilisée.',
      invitation_expired: 'Cette invitation a expiré.',
      email_mismatch: 'Cette invitation est destinée à une autre adresse email.',
      recipient_email_missing: 'Cette invitation ne contient pas d’adresse email de destinataire.',
      sender_cannot_accept: 'Vous ne pouvez pas accepter une invitation que vous avez envoyée.',
      circle_not_found: 'Ce cercle n’existe plus.',
    };
    return {
      ok: false,
      code: res.error,
      error: (res.error && errMap[res.error]) || 'Impossible d’accepter cette invitation.',
    };
  }

  return {
    ok: true,
    circleId: res.circle_id,
    circleName: res.circle_name,
    joined: res.joined === true,
  };
}

export async function declineInvitationRemote(invitationId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('circle_invitations')
    .update({ status: 'declined', responded_at: new Date().toISOString() })
    .eq('id', invitationId);
  return !error;
}

export async function revokeInvitationRemote(invitationId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('circle_invitations')
    .update({ status: 'revoked', responded_at: new Date().toISOString() })
    .eq('id', invitationId);
  return !error;
}

export function subscribeInvitationsRealtime(
  userId: string,
  onSync: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel = supabase
    .channel(`kabaka-invites-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'circle_invitations' },
      onSync
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
