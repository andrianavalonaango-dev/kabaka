import { UserAccount } from '../types';
import { createId } from './recipeService';

const USERS_KEY = 'kabaka_users_v1';
const SESSION_KEY = 'kabaka_session_v1';

/**
 * Service d'authentification local (prêt à être branché sur Supabase Auth).
 * Remplacer par `supabase.auth.signUp`, `supabase.auth.signInWithPassword`
 * et `supabase.auth.signOut` lors de la connexion au backend.
 */

function readUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(users: UserAccount[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

export function getCurrentUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserAccount;
  } catch {
    return null;
  }
}

function saveSession(user: UserAccount | null): void {
  try {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      const safeUser: UserAccount = {
        id: user.id,
        name: user.name,
        email: user.email,
        circleName: user.circleName,
        createdAt: user.createdAt,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
    }
  } catch {
    // ignore
  }
}

export function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  circleName?: string;
}): { user?: UserAccount; error?: string } {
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

  const users = readUsers();
  if (users.some((u) => u.email === email)) {
    return { error: 'Un compte existe déjà avec cette adresse email. Connectez-vous.' };
  }

  const newUser: UserAccount = {
    id: createId('usr'),
    name,
    email,
    password,
    circleName,
    createdAt: new Date().toISOString(),
  };

  writeUsers([...users, newUser]);
  saveSession(newUser);
  return {
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      circleName: newUser.circleName,
      createdAt: newUser.createdAt,
    },
  };
}

export function loginAccount(input: {
  email: string;
  password: string;
}): { user?: UserAccount; error?: string } {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  const users = readUsers();
  const found = users.find((u) => u.email === email);

  if (!found) {
    return { error: 'Aucun compte trouvé avec cet email. Créez votre compte ci-dessus.' };
  }
  if (found.password !== password) {
    return { error: 'Mot de passe incorrect. Veuillez réessayer.' };
  }

  const safeUser: UserAccount = {
    id: found.id,
    name: found.name,
    email: found.email,
    circleName: found.circleName,
    createdAt: found.createdAt,
  };
  saveSession(safeUser);
  return { user: safeUser };
}

export function updateSessionUser(patch: Partial<Pick<UserAccount, 'name' | 'circleName'>>): UserAccount | null {
  const current = getCurrentUser();
  if (!current) return null;
  const updated: UserAccount = { ...current, ...patch };
  saveSession(updated);

  const users = readUsers();
  writeUsers(users.map((u) => (u.id === updated.id ? { ...u, ...patch } : u)));
  return updated;
}

export function logoutAccount(): void {
  saveSession(null);
}

export function changeAccountPassword(input: {
  currentPassword: string;
  newPassword: string;
}): { ok?: boolean; error?: string } {
  const current = getCurrentUser();
  if (!current) {
    return { error: 'Aucune session active.' };
  }
  if (input.newPassword.length < 6) {
    return { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.id === current.id || u.email === current.email);
  if (idx === -1) {
    return { error: 'Compte introuvable.' };
  }
  if (users[idx].password !== input.currentPassword) {
    return { error: 'Le mot de passe actuel est incorrect.' };
  }

  users[idx] = { ...users[idx], password: input.newPassword };
  writeUsers(users);
  return { ok: true };
}

export function resetForgottenPassword(input: {
  email: string;
  newPassword: string;
}): { ok?: boolean; error?: string } {
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@') || !email.includes('.')) {
    return { error: 'Veuillez saisir une adresse email valide.' };
  }
  if (input.newPassword.length < 6) {
    return { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' };
  }

  const users = readUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    return { error: 'Aucun compte associé à cette adresse email.' };
  }

  users[idx] = { ...users[idx], password: input.newPassword };
  writeUsers(users);
  return { ok: true };
}
