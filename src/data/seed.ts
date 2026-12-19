import { KabakaState, DayKey, Category, UserAccount, CircleMember } from '../types';

export const DAY_META: { key: DayKey; short: string; full: string; jsDay: number }[] = [
  { key: 'lun', short: 'Lun', full: 'Lundi', jsDay: 1 },
  { key: 'mar', short: 'Mar', full: 'Mardi', jsDay: 2 },
  { key: 'mer', short: 'Mer', full: 'Mercredi', jsDay: 3 },
  { key: 'jeu', short: 'Jeu', full: 'Jeudi', jsDay: 4 },
  { key: 'ven', short: 'Ven', full: 'Vendredi', jsDay: 5 },
  { key: 'sam', short: 'Sam', full: 'Samedi', jsDay: 6 },
  { key: 'dim', short: 'Dim', full: 'Dimanche', jsDay: 0 },
];

export const CATEGORY_STYLES: Record<
  Category,
  {
    bg: string;
    iconBg: string;
    text: string;
    border: string;
    subtitle: string;
  }
> = {
  Entrées: {
    bg: 'bg-[#FFF2E6]',
    iconBg: 'bg-white/90 text-[#8E0E0E]',
    text: 'text-[#8E0E0E]',
    border: 'border-[#F5DFCC]',
    subtitle: 'Frais & gourmand',
  },
  Plats: {
    bg: 'bg-[#FDEEE2]',
    iconBg: 'bg-white/90 text-[#8E0E0E]',
    text: 'text-[#8E0E0E]',
    border: 'border-[#F2D6C1]',
    subtitle: 'Cœur de table',
  },
  Desserts: {
    bg: 'bg-[#FDF0EE]',
    iconBg: 'bg-white/90 text-[#8E0E0E]',
    text: 'text-[#8E0E0E]',
    border: 'border-[#F0D6D2]',
    subtitle: 'Notes sucrées',
  },
  Rapide: {
    bg: 'bg-[#FCECE0]',
    iconBg: 'bg-white/90 text-[#8E0E0E]',
    text: 'text-[#8E0E0E]',
    border: 'border-[#F2D3BC]',
    subtitle: 'Moins de 25 min',
  },
};

export function getTodayDayKey(): DayKey {
  const jsDay = new Date().getDay();
  const found = DAY_META.find((d) => d.jsDay === jsDay);
  return found ? found.key : 'mer';
}

export function getWeekDates(): { key: DayKey; short: string; full: string; dateNum: number; isToday: boolean }[] {
  const today = new Date();
  const currentJsDay = today.getDay();
  const diffToMonday = currentJsDay === 0 ? -6 : 1 - currentJsDay;
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(today.getDate() + diffToMonday);

  return DAY_META.map((meta, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return {
      key: meta.key,
      short: meta.short,
      full: meta.full,
      dateNum: d.getDate(),
      isToday: d.toDateString() === today.toDateString(),
    };
  });
}

function generateInviteCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `KBK-${digits}`;
}

export function buildOwnerMember(user: UserAccount): CircleMember {
  const parts = user.name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : user.name.trim().slice(0, 2).toUpperCase();

  return {
    id: `mem-${user.id}`,
    name: user.name,
    email: user.email,
    role: 'Propriétaire',
    avatarInitials: initials || 'KB',
    avatarColor: 'bg-coral-500 text-white',
    status: 'Actif',
    joinedAt: user.createdAt.slice(0, 10),
  };
}

export const INITIAL_STATE: KabakaState = {
  circleName: 'Mon foyer',
  inviteCode: generateInviteCode(),
  activeUser: '',
  shoppingChecks: {},
  members: [],
  recipes: [],
  plans: [],
  activities: [],
};

export function createInitialStateForUser(user: UserAccount): KabakaState {
  return {
    circleName: user.circleName || `Foyer de ${user.name}`,
    inviteCode: generateInviteCode(),
    activeUser: user.name,
    shoppingChecks: {},
    members: [buildOwnerMember(user)],
    recipes: [],
    plans: [],
    activities: [],
  };
}
