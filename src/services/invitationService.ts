import { CircleInvitation, CircleMember, MemberRole, UserAccount } from '../types';
import { createId } from './recipeService';
import { buildActivity, buildMember } from './circleService';
import { loadState, saveState } from './storageService';

const INVITATIONS_KEY = 'kabaka_invitations_v1';
const PENDING_LINK_INVITE_KEY = 'kabaka_pending_link_invite_v1';

function readAllInvitations(): CircleInvitation[] {
  try {
    const raw = localStorage.getItem(INVITATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAllInvitations(list: CircleInvitation[]): void {
  try {
    localStorage.setItem(INVITATIONS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function captureInviteFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('invite')?.trim();
    if (!code) return;
    const payload = {
      inviteCode: code,
      circleName: params.get('circle')?.trim() || 'Cercle Kabaka',
      senderName: params.get('from')?.trim() || 'Un proche',
    };
    localStorage.setItem(PENDING_LINK_INVITE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function consumeUrlInviteForUser(user: UserAccount): void {
  try {
    const raw = localStorage.getItem(PENDING_LINK_INVITE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as {
      inviteCode: string;
      circleName: string;
      senderName: string;
    };
    localStorage.removeItem(PENDING_LINK_INVITE_KEY);
    if (!data.inviteCode) return;

    const all = readAllInvitations();
    const alreadyExists = all.some(
      (inv) =>
        inv.inviteCode === data.inviteCode &&
        inv.recipientEmail.toLowerCase() === user.email.toLowerCase()
    );
    if (alreadyExists) return;

    const inv: CircleInvitation = {
      id: createId('inv'),
      inviteCode: data.inviteCode,
      circleName: data.circleName,
      senderId: 'external-link',
      senderName: data.senderName,
      senderEmail: '',
      recipientName: user.name,
      recipientEmail: user.email.toLowerCase(),
      role: 'Éditeur',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    writeAllInvitations([inv, ...all]);
  } catch {
    // ignore
  }
}

export function createInvitationRecord(input: {
  inviteCode: string;
  circleName: string;
  sender: UserAccount;
  recipientName: string;
  recipientEmail: string;
  role: Exclude<MemberRole, 'Propriétaire'>;
}): CircleInvitation {
  const email = input.recipientEmail.trim().toLowerCase();
  const all = readAllInvitations();

  const existingIdx = all.findIndex(
    (inv) =>
      inv.senderId === input.sender.id &&
      inv.recipientEmail.toLowerCase() === email &&
      inv.status === 'pending'
  );

  const record: CircleInvitation = {
    id: existingIdx >= 0 ? all[existingIdx].id : createId('inv'),
    inviteCode: input.inviteCode,
    circleName: input.circleName,
    senderId: input.sender.id,
    senderName: input.sender.name,
    senderEmail: input.sender.email,
    recipientName: input.recipientName.trim(),
    recipientEmail: email,
    role: input.role,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    all[existingIdx] = record;
    writeAllInvitations(all);
  } else {
    writeAllInvitations([record, ...all]);
  }

  return record;
}

export function getIncomingInvitations(userEmail: string): CircleInvitation[] {
  const email = userEmail.trim().toLowerCase();
  if (!email) return [];
  return readAllInvitations().filter(
    (inv) => inv.recipientEmail.toLowerCase() === email
  );
}

export function getOutgoingInvitations(senderId: string): CircleInvitation[] {
  if (!senderId) return [];
  return readAllInvitations().filter((inv) => inv.senderId === senderId);
}

export function acceptInvitationRecord(
  invitationId: string,
  recipient: UserAccount
): { invitation?: CircleInvitation; senderMembers?: CircleMember[] } {
  const all = readAllInvitations();
  const idx = all.findIndex((inv) => inv.id === invitationId);
  if (idx === -1) return {};

  const updated: CircleInvitation = { ...all[idx], status: 'accepted' };
  all[idx] = updated;
  writeAllInvitations(all);

  // Sync sender's circle state if stored on the same browser
  let senderMembers: CircleMember[] | undefined;
  if (updated.senderId && updated.senderId !== 'external-link') {
    const senderState = loadState(updated.senderId);
    if (senderState.members.length > 0) {
      const emailLower = recipient.email.toLowerCase();
      const exists = senderState.members.some(
        (m) => m.email.toLowerCase() === emailLower
      );
      const nextMembers = exists
        ? senderState.members.map((m) =>
            m.email.toLowerCase() === emailLower
              ? { ...m, name: recipient.name, status: 'Actif' as const }
              : m
          )
        : [
            ...senderState.members,
            {
              ...buildMember(
                recipient.name,
                recipient.email,
                updated.role,
                senderState.members.length
              ),
              status: 'Actif' as const,
            },
          ];

      const activity = buildActivity(
        recipient.name,
        'joined',
        `a accepté l’invitation et rejoint ${updated.circleName}`
      );
      saveState(
        {
          ...senderState,
          members: nextMembers,
          activities: [activity, ...senderState.activities].slice(0, 30),
        },
        updated.senderId
      );
      senderMembers = nextMembers;
    }
  }

  return { invitation: updated, senderMembers };
}

export function declineInvitationRecord(invitationId: string): CircleInvitation | null {
  const all = readAllInvitations();
  const idx = all.findIndex((inv) => inv.id === invitationId);
  if (idx === -1) return null;

  const updated: CircleInvitation = { ...all[idx], status: 'declined' };
  all[idx] = updated;
  writeAllInvitations(all);
  return updated;
}

export function cancelOutgoingInvitationRecord(invitationId: string): void {
  const all = readAllInvitations();
  writeAllInvitations(all.filter((inv) => inv.id !== invitationId));
}
