import { ActivityItem, CircleMember, MemberRole } from '../types';
import { createId } from './recipeService';

const AVATAR_PALETTE = [
  'bg-coral-500 text-white',
  'bg-mint-500 text-white',
  'bg-[#7A6FD6] text-white',
  'bg-[#4C9AD2] text-white',
  'bg-[#E07A9B] text-white',
  'bg-[#D99B4E] text-white',
];

export function buildMember(name: string, email: string, role: MemberRole, index: number): CircleMember {
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.trim().slice(0, 2).toUpperCase();

  return {
    id: createId('mem'),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    avatarInitials: initials || 'KB',
    avatarColor: AVATAR_PALETTE[index % AVATAR_PALETTE.length],
    status: 'Invitation envoyée',
    joinedAt: new Date().toISOString().slice(0, 10),
  };
}

export function buildActivity(
  memberName: string,
  action: ActivityItem['action'],
  message: string,
  recipeId?: string
): ActivityItem {
  return {
    id: createId('act'),
    memberName,
    action,
    message,
    recipeId,
    timestamp: 'À l’instant',
  };
}

export function buildInviteLink(
  tokenOrCode: string,
  circleName?: string,
  senderName?: string
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kabaka.app';
  const params = new URLSearchParams({ invite: tokenOrCode });
  if (circleName) params.set('circle', circleName);
  if (senderName) params.set('from', senderName);
  return `${origin}/?${params.toString()}`;
}
