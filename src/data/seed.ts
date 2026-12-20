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

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function getDayKeyForDate(dateKey: string): DayKey {
  const jsDay = parseDateKey(dateKey).getDay();
  return DAY_META.find((meta) => meta.jsDay === jsDay)?.key ?? 'mer';
}

export function getNextDateForDayKey(dayKey: DayKey, from = new Date()): string {
  const targetJsDay = DAY_META.find((meta) => meta.key === dayKey)?.jsDay ?? 3;
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const offset = (targetJsDay - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + offset);
  return formatDateKey(date);
}

export function getUpcomingDates(count = 7, from = new Date()): {
  key: DayKey;
  date: string;
  short: string;
  full: string;
  dateNum: number;
  isToday: boolean;
}[] {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const meta = DAY_META.find((day) => day.jsDay === date.getDay()) ?? DAY_META[2];
    return {
      key: meta.key,
      date: formatDateKey(date),
      short: meta.short,
      full: meta.full,
      dateNum: date.getDate(),
      isToday: index === 0,
    };
  });
}

export function getWeekDates(): { key: DayKey; date: string; short: string; full: string; dateNum: number; isToday: boolean }[] {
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
      date: formatDateKey(d),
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
