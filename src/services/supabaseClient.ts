/**
 * Couche de configuration Supabase (prête à être branchée).
 *
 * Pour connecter un vrai backend Supabase :
 * 1. Installer le SDK : `npm install @supabase/supabase-js`
 * 2. Définir `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local`
 * 3. Décommenter `createClient` ci-dessous et remplacer les appels localStorage
 *    dans `recipeService.ts`, `planningService.ts` et `circleService.ts`.
 *
 * Schéma SQL recommandé (PostgreSQL) :
 * - circles (id uuid pk, name text, invite_code text unique, created_at timestamptz)
 * - circle_members (id uuid pk, circle_id uuid fk, user_id uuid fk, name text, email text, role text, status text)
 * - recipes (id uuid pk, circle_id uuid fk, title text, description text, image_url text, category text,
 *            prep_time int, cook_time int, servings int, difficulty text, ingredients jsonb, steps jsonb,
 *            author_name text, source text, source_url text, is_favorite bool, is_shared bool, created_at timestamptz)
 * - meal_plans (id uuid pk, circle_id uuid fk, day_key text, slot text, recipe_id uuid fk, planned_by text)
 * - activities (id uuid pk, circle_id uuid fk, member_name text, action text, message text, recipe_id uuid fk, created_at timestamptz)
 */

export const SUPABASE_CONFIG = {
  url: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  isConfigured: Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  ),
};

export function getBackendMode(): 'supabase' | 'local' {
  return SUPABASE_CONFIG.isConfigured ? 'supabase' : 'local';
}
