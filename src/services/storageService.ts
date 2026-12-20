import { DayKey, KabakaState } from '../types';
import { getDayKeyForDate, getNextDateForDayKey, INITIAL_STATE } from '../data/seed';

const STORAGE_KEY = 'kabaka_pwa_state_v2';

export function getStorageKeyForUser(userId?: string): string {
  return userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
}

export function loadState(userId?: string): KabakaState {
  try {
    const raw = localStorage.getItem(getStorageKeyForUser(userId));
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<KabakaState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      plans: Array.isArray(parsed.plans)
        ? parsed.plans.map((plan) => {
            const date = typeof plan.date === 'string'
              ? plan.date
              : getNextDateForDayKey(plan.day as DayKey);
            return { ...plan, date, day: getDayKeyForDate(date) };
          })
        : [],
      members: Array.isArray(parsed.members) ? parsed.members : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      shoppingChecks:
        parsed.shoppingChecks && typeof parsed.shoppingChecks === 'object'
          ? parsed.shoppingChecks
          : {},
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveState(state: KabakaState, userId?: string): void {
  try {
    localStorage.setItem(getStorageKeyForUser(userId), JSON.stringify(state));
  } catch {
    // Quota exceeded or private mode fallback
  }
}

export function resetState(userId?: string): void {
  try {
    localStorage.removeItem(getStorageKeyForUser(userId));
  } catch {
    // ignore
  }
}
