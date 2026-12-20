export type Category = 'Entrées' | 'Plats' | 'Desserts' | 'Rapide';

export type DayKey = 'lun' | 'mar' | 'mer' | 'jeu' | 'ven' | 'sam' | 'dim';

export type MealSlot = 'midi' | 'soir';

export type MemberRole = 'Propriétaire' | 'Éditeur' | 'Lecteur';

export type Difficulty = 'Facile' | 'Moyen' | 'Élaboré';

export type TabRoute = 'home' | 'planning' | 'suggestion' | 'import' | 'add' | 'profile';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  circleName: string;
  createdAt: string;
  avatarUrl?: string;
}

export interface Ingredient {
  id: string;
  label: string;        // e.g. "Pommes"
  quantity: string;     // e.g. "5"
  unit?: string;        // e.g. "g", "ml", "c.à.s"
  aisle?: 'Fruits & Légumes' | 'Viandes & Poissons' | 'Crèmerie' | 'Épicerie' | 'Boulangerie';
  checked?: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  image?: string;
  category: Category;
  tags?: Category[];
  prepTime: number;     // minutes
  cookTime?: number;    // minutes
  servings: number;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  steps: string[];
  authorName: string;
  source?: string;      // e.g. "Marmiton", "Carnet familial", "Photo scannée"
  sourceUrl?: string;
  isFavorite?: boolean;
  isShared?: boolean;
  isRecipeOfDay?: boolean;
  createdAt: string;    // ISO date
}

export interface PlannedMeal {
  id: string;
  date: string;
  day: DayKey;
  slot: MealSlot;
  recipeId: string;
  plannedBy: string;
  notes?: string;
}

export interface MealIdea {
  id: string;
  name: string;
  description: string;
  emoji: string;
  createdAt?: string;
}

export interface MealIdeaInput {
  name: string;
  description?: string;
  emoji?: string;
}

export interface CircleMember {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  avatarInitials: string;
  avatarColor: string;
  status: 'Actif' | 'Invitation envoyée';
  joinedAt: string;
}

export interface CircleInvitation {
  id: string;
  token?: string;
  circleId?: string;
  inviteCode: string;
  circleName: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  recipientName: string;
  recipientEmail: string;
  role: Exclude<MemberRole, 'Propriétaire'>;
  status: 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  memberName: string;
  action: 'added' | 'planned' | 'cooked' | 'joined' | 'imported';
  message: string;
  recipeId?: string;
  timestamp: string;    // ISO or readable relative label
}

export interface ShoppingItem {
  id: string;
  key: string;
  name: string;
  displayText: string;
  aisle: NonNullable<Ingredient['aisle']>;
  checked: boolean;
  fromRecipes: string[];
}

export interface KabakaState {
  circleId?: string;
  recipes: Recipe[];
  plans: PlannedMeal[];
  members: CircleMember[];
  activities: ActivityItem[];
  shoppingChecks: Record<string, boolean>;
  circleName: string;
  inviteCode: string;
  activeUser: string;
}
