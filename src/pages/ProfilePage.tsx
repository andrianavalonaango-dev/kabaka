import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Copy,
  Check,
  Shield,
  ChevronRight,
  RotateCcw,
  WifiOff,
  X,
  Database,
  LogOut,
  Activity,
} from 'lucide-react';
import { ActivityItem, CircleMember, MemberRole, Recipe, UserAccount } from '../types';
import { buildInviteLink } from '../services/circleService';
import { getBackendMode } from '../services/supabaseClient';
import { InstallPromptBanner } from '../components/InstallPrompt';

interface ProfilePageProps {
  currentUser: UserAccount;
  circleName: string;
  inviteCode: string;
  activeUser: string;
  members: CircleMember[];
  activities: ActivityItem[];
  recipes: Recipe[];
  onInviteMember: (name: string, email: string, role: MemberRole) => void;
  onUpdateMemberRole: (memberId: string, role: MemberRole) => void;
  onRemoveMember: (memberId: string) => void;
  onUpdateCircleName: (name: string) => void;
  onSetActiveUser: (name: string) => void;
  onOpenRecipe: (recipe: Recipe) => void;
  onClearSpace: () => void;
  onLogout: () => void;
  onNotify: (msg: string, tone?: 'coral' | 'mint') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  circleName,
  inviteCode,
  activeUser,
  members,
  activities,
  recipes,
  onInviteMember,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdateCircleName,
  onSetActiveUser,
  onOpenRecipe,
  onClearSpace,
  onLogout,
  onNotify,
}) => {
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('Éditeur');
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingCircle, setEditingCircle] = useState(false);
  const [circleDraft, setCircleDraft] = useState(circleName);

  const backendMode = getBackendMode();

  const handleCopyInviteLink = async () => {
    const link = buildInviteLink(inviteCode);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      onNotify('Lien d’invitation copié !', 'mint');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify(`Code du cercle : ${inviteCode}`, 'mint');
    }
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onInviteMember(name, email, role);
    setName('');
    setEmail('');
    setRole('Éditeur');
    setShowInviteForm(false);
  };

  return (
    <div className="px-5 pt-safe pb-28 space-y-5 animate-screen">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-[24px] font-extrabold text-ink-900 tracking-tight leading-none">
            Cercle & Compte
          </h1>
          <p className="text-[12px] text-ink-500 mt-1">
            {currentUser.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInviteForm((v) => !v)}
          className="px-3.5 py-2 rounded-full bg-coral-500 hover:bg-coral-600 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-coral transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Inviter
        </button>
      </header>

      <InstallPromptBanner />

      {/* Circle identity card */}
      <section className="bg-gradient-to-br from-[#FFF6F3] to-white rounded-[28px] p-4 shadow-soft border border-coral-100 space-y-3.5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-coral-500 text-white flex items-center justify-center shadow-coral shrink-0">
            <Users className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            {editingCircle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={circleDraft}
                  onChange={(e) => setCircleDraft(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-xl border border-coral-300 text-sm font-bold text-ink-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCircleName(circleDraft);
                    setEditingCircle(false);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-coral-500 text-white text-xs font-bold"
                >
                  OK
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCircleDraft(circleName);
                  setEditingCircle(true);
                }}
                className="text-left group"
              >
                <h2 className="text-[18px] font-extrabold text-ink-900 leading-tight group-hover:text-coral-500 transition-colors">
                  {circleName}
                </h2>
              </button>
            )}
            <p className="text-[12px] text-ink-500 mt-0.5">
              {members.length} {members.length <= 1 ? 'membre' : 'membres'} · {recipes.length}{' '}
              {recipes.length <= 1 ? 'recette' : 'recettes'}
            </p>
          </div>
        </div>

        {/* Invite link box */}
        <div className="flex items-center gap-2 bg-white rounded-2xl px-3.5 py-2.5 border border-mint-100">
          <div className="flex-1 min-w-0">
            <p className="text-[10.5px] font-semibold text-ink-400">Code d’invitation</p>
            <p className="text-[13.5px] font-extrabold text-ink-900 tracking-wide">
              {inviteCode}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="px-3 py-1.5 rounded-xl bg-mint-100 hover:bg-mint-200 text-mint-600 text-[11.5px] font-bold flex items-center gap-1.5 transition-colors shrink-0"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Copié' : 'Copier le lien'}
          </button>
        </div>
      </section>

      {/* Invite form */}
      {showInviteForm && (
        <form
          onSubmit={handleInviteSubmit}
          className="bg-white rounded-[26px] p-4 shadow-soft border border-coral-200/70 space-y-3 animate-pop"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[14.5px] font-extrabold text-ink-900">Inviter un proche</h3>
            <button
              type="button"
              onClick={() => setShowInviteForm(false)}
              className="p-1 text-ink-400 hover:text-ink-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Prénom ou surnom"
            className="w-full h-11 px-3.5 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Adresse email"
            className="w-full h-11 px-3.5 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
          />

          <div className="flex items-center gap-2">
            {(['Éditeur', 'Lecteur'] as MemberRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  role === r
                    ? 'bg-coral-50 text-coral-600 border-coral-300'
                    : 'bg-white text-ink-500 border-gray-200'
                }`}
              >
                {r === 'Éditeur' ? 'Éditeur (ajoute & planifie)' : 'Lecteur (consulte)'}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold shadow-coral transition-colors"
          >
            Envoyer l’invitation
          </button>
        </form>
      )}

      {/* Members list */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15.5px] font-extrabold text-ink-900">Membres du cercle</h2>
          <span className="text-[11px] font-semibold text-ink-400">
            Actif : {activeUser || currentUser.name}
          </span>
        </div>

        <div className="bg-white rounded-[26px] p-2 shadow-card border border-mint-100/80 divide-y divide-gray-100">
          {members.map((member) => {
            const isActive = member.name === activeUser;
            return (
              <div key={member.id} className="flex items-center gap-3 p-2.5">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${member.avatarColor}`}
                >
                  {member.avatarInitials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-ink-900 truncate">{member.name}</p>
                    {isActive && (
                      <span className="px-1.5 py-0.5 rounded-full bg-mint-100 text-mint-600 text-[9.5px] font-bold">
                        Vous
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-400 truncate">
                    {member.status === 'Invitation envoyée' ? 'Invitation en attente · ' : ''}
                    {member.email}
                  </p>
                </div>

                {member.role === 'Propriétaire' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-coral-50 text-coral-600 text-[10.5px] font-bold shrink-0">
                    <Shield className="w-3 h-3" />
                    Admin
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      aria-label={`Rôle de ${member.name}`}
                      value={member.role}
                      onChange={(e) =>
                        onUpdateMemberRole(member.id, e.target.value as MemberRole)
                      }
                      className="text-[11px] font-bold bg-mint-50 text-ink-700 rounded-lg px-2 py-1 border border-mint-200 focus:outline-none"
                    >
                      <option value="Éditeur">Éditeur</option>
                      <option value="Lecteur">Lecteur</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member.id)}
                      aria-label={`Retirer ${member.name}`}
                      className="p-1 text-ink-300 hover:text-red-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {members.length === 1 && (
          <p className="text-[11.5px] text-ink-500 px-1 leading-relaxed">
            Ajoutez votre famille ou vos colocataires avec le bouton <span className="font-semibold text-ink-900">Inviter</span> pour partager votre carnet et planifier vos repas ensemble.
          </p>
        )}

        {members.filter((m) => m.status === 'Actif').length > 1 && (
          <div className="flex items-center gap-1.5 flex-wrap px-1">
            <span className="text-[10.5px] text-ink-400 font-semibold">Tester en tant que :</span>
            {members
              .filter((m) => m.status === 'Actif')
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSetActiveUser(m.name);
                    onNotify(`Profil actif : ${m.name}`, 'mint');
                  }}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold transition-colors ${
                    m.name === activeUser
                      ? 'bg-coral-500 text-white'
                      : 'bg-white text-ink-500 border border-mint-200 hover:border-coral-300'
                  }`}
                >
                  {m.name}
                </button>
              ))}
          </div>
        )}
      </section>

      {/* Activity Feed */}
      <section className="space-y-2.5">
        <h2 className="text-[15.5px] font-extrabold text-ink-900 px-0.5">Fil d’activité</h2>

        {activities.length === 0 ? (
          <div className="bg-white rounded-3xl p-4 border border-dashed border-mint-200 shadow-card flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl bg-pastel-lavender text-pastel-lavender-text flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" strokeWidth={1.9} />
            </span>
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-ink-900">
                Aucune activité pour le moment
              </p>
              <p className="text-[11.5px] text-ink-500 leading-relaxed">
                Cette section affiche en temps réel les recettes ajoutées, importées ou planifiées par vous et les membres de votre cercle.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {activities.slice(0, 8).map((act) => {
              const linkedRecipe = act.recipeId
                ? recipes.find((r) => r.id === act.recipeId)
                : undefined;
              return (
                <div
                  key={act.id}
                  className="bg-white rounded-2xl p-3.5 shadow-card border border-mint-100/80 flex items-center gap-3"
                >
                  <div className="w-9 h-9 rounded-full bg-pastel-lavender text-pastel-lavender-text text-xs font-extrabold flex items-center justify-center shrink-0">
                    {act.memberName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] text-ink-900 leading-snug">
                      <span className="font-bold">{act.memberName}</span> {act.message}
                    </p>
                    <p className="text-[11px] text-ink-400 mt-0.5">{act.timestamp}</p>
                  </div>
                  {linkedRecipe && (
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(linkedRecipe)}
                      className="px-2.5 py-1.5 rounded-full bg-coral-50 hover:bg-coral-100 text-coral-600 text-[11px] font-bold inline-flex items-center gap-0.5 shrink-0 transition-colors"
                    >
                      Voir
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Account, Offline status & Clear space */}
      <section className="bg-white rounded-3xl p-4 shadow-card border border-mint-100/80 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 font-semibold text-ink-600">
            <WifiOff className="w-4 h-4 text-mint-600" />
            Mode hors ligne (Service Worker)
          </span>
          <span className="px-2 py-0.5 rounded-full bg-pastel-mint text-pastel-mint-text font-bold">
            Actif
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 font-semibold text-ink-600">
            <Database className="w-4 h-4 text-pastel-sky-text" />
            Stockage
          </span>
          <span className="px-2 py-0.5 rounded-full bg-pastel-sky text-pastel-sky-text font-bold">
            {backendMode === 'supabase' ? 'Supabase' : 'Local (prêt Supabase)'}
          </span>
        </div>

        <div className="pt-2 border-t border-gray-100 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClearSpace}
            className="h-10 rounded-xl border border-gray-200 text-xs font-bold text-ink-500 hover:text-ink-900 hover:bg-gray-50 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Vider l’espace
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="h-10 rounded-xl bg-coral-50 hover:bg-coral-100 text-xs font-bold text-coral-600 flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Se déconnecter
          </button>
        </div>
      </section>
    </div>
  );
};
