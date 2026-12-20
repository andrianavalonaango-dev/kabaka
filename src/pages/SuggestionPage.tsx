import React from 'react';
import { MealIdea, MealIdeaInput, Recipe, TabRoute } from '../types';
import { MealSuggestionSection } from '../components/MealSuggestionSection';

interface SuggestionPageProps {
  recipes: Recipe[];
  mealIdeas: MealIdea[];
  mealIdeasLoading: boolean;
  mealIdeasSaving: boolean;
  mealIdeasError: string | null;
  offlineMode: boolean;
  circleId?: string;
  userId?: string;
  onAddMealIdea: (idea: MealIdeaInput) => Promise<{ ok: boolean; error?: string }>;
  onAddMealIdeasBulk: (ideas: MealIdeaInput[]) => Promise<{ ok: boolean; error?: string }>;
  onUpdateMealIdea: (circleId: string, ideaId: string, patch: MealIdeaInput) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMealIdea: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onResetMealIdeas: () => Promise<{ ok: boolean; error?: string }>;
  onCookToday: (recipe: Recipe) => { scheduled: boolean; message: string };
  onOpenRecipe: (recipe: Recipe) => void;
  onNavigate: (tab: TabRoute) => void;
}

export const SuggestionPage: React.FC<SuggestionPageProps> = (props) => (
  <div className="px-5 pt-safe pb-28 space-y-5 animate-screen">
    <MealSuggestionSection {...props} />
  </div>
);
