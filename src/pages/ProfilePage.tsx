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
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Send,
  Inbox,
} from 'lucide-react';
import {
  ActivityItem,
  CircleInvitation,
  CircleMember,
  MemberRole,
  Recipe,
  UserAccount,
} from '../types';
import { buildInviteLink } from '../services/circleService';
import { getBackendMode } from '../services/supabaseClient';
import { InstallPromptBanner } from '../components/InstallPrompt';

interface ProfilePageProps {
  currentUser: UserAccount;
  currentUserRole?: MemberRole;
  canEditCircle?: boolean;
  circleName: string;
  inviteCode: string;
  activeUser: string;
  members: CircleMember[];
  activities: ActivityItem[];
  recipes: Recipe[];
  incomingInvitations: CircleInvitation[];
  outgoingInvitations: CircleInvitation[];
  onInviteMember: (
    name: string,
    email: string,
    role: MemberRole
  ) => Promise<{ ok: boolean; error?: string }> | void;
  onAcceptInvitation: (invitation: CircleInvitation) => Promise<void> | void;
  onDeclineInvitation: (invitationId: string) => Promise<void> | void;
  onCancelOutgoingInvitation: (invitationId: string) => Promise<void> | void;
  onUpdateMemberRole: (memberId: string, role: MemberRole) => void;
  onRemoveMember: (memberId: string) => void;
  onUpdateCircleName: (name: string) => void;
  onSetActiveUser: (name: string) => void;
  onOpenRecipe: (recipe: Recipe) => void;
  onClearSpace: () => void;
  onLogout: () => Promise<void> | void;
  onChangePassword: (newPassword: string) => Promise<{ ok?: boolean; error?: string }>;
  onResetPassword: (email: string) => Promise<{ ok?: boolean; message?: string; error?: string }>;
  onNotify: (msg: string, tone?: 'coral' | 'mint') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  currentUserRole = 'Propriétaire',
  canEditCircle = true,
  circleName,
  inviteCode,
  activeUser,
  members,
  activities,
  recipes,
  incomingInvitations,
  outgoingInvitations,
  onInviteMember,
  onAcceptInvitation,
  onDeclineInvitation,
  onCancelOutgoingInvitation,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdateCircleName,
  onSetActiveUser,
  onOpenRecipe,
  onClearSpace,
  onLogout,
  onChangePassword,
  onResetPassword,
  onNotify,
}) => {
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('Éditeur');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingCircle, setEditingCircle] = useState(false);
  const [circleDraft, setCircleDraft] = useState(circleName);

  // Password settings state
  const [showPasswordPanel, setShowPasswordPanel] = useState(false);
  const [passwordMode, setPasswordMode] = useState<'change' | 'forgot'>('change');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [resetEmail, setResetEmail] = useState(currentUser.email);
  const [showPwdChars, setShowPwdChars] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  const backendMode = getBackendMode();

  const handleCopyInviteLink = async () => {
    const link = buildInviteLink(inviteCode, circleName, currentUser.name);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      onNotify('Lien d’invitation copié !', 'mint');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify(`Code du cercle : ${inviteCode}`, 'mint');
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || inviteLoading) return;
    setInviteError(null);
    setInviteLoading(true);
    try {
      const res = await onInviteMember(name, email, role);
      if (res && !res.ok) {
        setInviteError(res.error ?? 'Impossible d’envoyer l’invitation.');
        return;
      }
      setName('');
      setEmail('');
      setRole('Éditeur');
      setShowInviteForm(false);
    } finally {
      setInviteLoading(false);
    }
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
        {canEditCircle && (
          <button
            type="button"
            onClick={() => setShowInviteForm((v) => !v)}
            className="px-3.5 py-2 rounded-full bg-coral-500 hover:bg-coral-600 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-coral transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Inviter
          </button>
        )}
      </header>

      <InstallPromptBanner />

      {/* Circle identity card */}
      <section className="bg-gradient-to-br from-[#FFF2E6] to-white rounded-[28px] p-4 shadow-soft border border-coral-100 space-y-3.5">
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
            className="w-full h-11 px-3.5 rounded-2xl border border-gray-200 bg-[#FAF6F0] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Adresse email"
            className="w-full h-11 px-3.5 rounded-2xl border border-gray-200 bg-[#FAF6F0] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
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

          {inviteError && (
            <p className="text-[12px] font-semibold text-red-600 bg-red-50 border border-red-200/70 rounded-xl px-3 py-2">
              {inviteError}
            </p>
          )}

          <button
            type="submit"
            disabled={inviteLoading}
            className="w-full h-11 rounded-2xl bg-coral-500 hover:bg-coral-600 disabled:opacity-65 text-white text-sm font-bold shadow-coral transition-colors"
          >
            {inviteLoading ? 'Envoi en cours...' : 'Envoyer l’invitation'}
          </button>
        </form>
      )}

      {/* Espace Invitations (reçues & envoyées) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15.5px] font-extrabold text-ink-900 flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-coral-500" />
            Espace Invitations
          </h2>
          {incomingInvitations.filter((i) => i.status === 'pending').length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-coral-500 text-white text-[10.5px] font-bold">
              {incomingInvitations.filter((i) => i.status === 'pending').length} nouvelle
              {incomingInvitations.filter((i) => i.status === 'pending').length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="bg-white rounded-[26px] p-3.5 shadow-card border border-mint-100/80 space-y-3.5">
          {/* Invitations reçues */}
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-mint-600 flex items-center gap-1.5 px-0.5">
              <Inbox className="w-3.5 h-3.5" />
              Invitations reçues
            </p>

            {incomingInvitations.filter((i) => i.status === 'pending').length === 0 ? (
              <p className="text-[12px] text-ink-400 bg-mint-50/50 rounded-2xl px-3 py-2.5">
                Aucune invitation en attente pour <span className="font-semibold text-ink-600">{currentUser.email}</span>.
              </p>
            ) : (
              <div className="space-y-2">
                {incomingInvitations
                  .filter((i) => i.status === 'pending')
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-2xl p-3 bg-gradient-to-br from-[#FFF2E6] to-white border border-coral-200/80 space-y-2.5 animate-pop"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-extrabold text-ink-900 truncate">
                            {inv.circleName}
                          </p>
                          <p className="text-[11.5px] text-ink-500">
                            Invité par <span className="font-bold text-ink-700">{inv.senderName}</span> · Rôle{' '}
                            <span className="font-semibold text-coral-600">{inv.role}</span>
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-coral-100 text-coral-600 text-[10px] font-bold shrink-0">
                          {inv.inviteCode}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onDeclineInvitation(inv.id)}
                          className="h-9 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-ink-600 text-[12px] font-bold transition-colors"
                        >
                          Refuser
                        </button>
                        <button
                          type="button"
                          onClick={() => void onAcceptInvitation(inv)}
                          className="h-9 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-[12px] font-bold shadow-sm transition-colors"
                        >
                          Accepter
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Invitations envoyées */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400 flex items-center gap-1.5 px-0.5">
              <Send className="w-3.5 h-3.5" />
              Invitations envoyées
            </p>

            {outgoingInvitations.length === 0 ? (
              <p className="text-[12px] text-ink-400 bg-gray-50 rounded-2xl px-3 py-2.5">
                Utilisez le bouton <span className="font-semibold text-ink-600">Inviter</span> en haut à droite pour envoyer une invitation par email.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {outgoingInvitations.map((inv) => {
                  const statusLabel =
                    inv.status === 'accepted'
                      ? 'Acceptée'
                      : inv.status === 'declined'
                      ? 'Refusée'
                      : inv.status === 'revoked'
                      ? 'Annulée'
                      : inv.status === 'expired'
                      ? 'Expirée'
                      : 'En attente';
                  const statusClass =
                    inv.status === 'accepted'
                      ? 'bg-pastel-mint text-pastel-mint-text'
                      : inv.status === 'declined' || inv.status === 'revoked' || inv.status === 'expired'
                      ? 'bg-red-50 text-red-500'
                      : 'bg-amber-50 text-amber-700';
                  return (
                    <div key={inv.id} className="py-2 flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold text-ink-900 truncate">
                          {inv.recipientName}{' '}
                          <span className="font-normal text-ink-400 text-[11.5px]">
                            ({inv.role})
                          </span>
                        </p>
                        <p className="text-[11px] text-ink-400 truncate">{inv.recipientEmail}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${statusClass}`}>
                        {statusLabel}
                      </span>
                      {inv.status === 'pending' && inv.token && (
                        <button
                          type="button"
                          onClick={async () => {
                            const url = buildInviteLink(inv.token!, inv.circleName, currentUser.name);
                            try {
                              await navigator.clipboard.writeText(url);
                              onNotify('Lien d’invitation personnel copié !', 'mint');
                            } catch {
                              onNotify('Copie impossible automatiquement', 'coral');
                            }
                          }}
                          title="Copier le lien d’invitation"
                          aria-label={`Copier le lien de ${inv.recipientName}`}
                          className="p-1 text-mint-600 hover:text-coral-500 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {inv.status === 'pending' && canEditCircle && (
                        <button
                          type="button"
                          onClick={() => void onCancelOutgoingInvitation(inv.id)}
                          aria-label={`Annuler l’invitation de ${inv.recipientName}`}
                          className="p-1 text-ink-300 hover:text-red-500 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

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
                ) : currentUserRole === 'Propriétaire' ? (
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
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-mint-50 text-ink-600 text-[10.5px] font-bold shrink-0">
                    {member.role}
                  </span>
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

      {/* Security & Password Settings */}
      <section className="bg-white rounded-3xl p-4 shadow-card border border-mint-100/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-coral-50 text-coral-500 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-[14.5px] font-extrabold text-ink-900 leading-tight">
                Paramètres & Mot de passe
              </h2>
              <p className="text-[11px] text-ink-500">
                Modifiez ou réinitialisez votre mot de passe
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowPasswordPanel((v) => !v);
              setPwdError(null);
            }}
            className="px-3 py-1.5 rounded-full bg-mint-50 hover:bg-mint-100 text-mint-600 text-[11.5px] font-bold transition-colors"
          >
            {showPasswordPanel ? 'Fermer' : 'Gérer'}
          </button>
        </div>

        {showPasswordPanel && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwdError(null);
              setPwdSuccess(null);
              setPwdLoading(true);
              try {
                if (passwordMode === 'change') {
                  if (newPwd.length < 6) {
                    setPwdError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
                    return;
                  }
                  if (newPwd !== confirmPwd) {
                    setPwdError('Les deux mots de passe ne correspondent pas.');
                    return;
                  }
                  const res = await onChangePassword(newPwd);
                  if (res.error) {
                    setPwdError(res.error);
                  } else {
                    setNewPwd('');
                    setConfirmPwd('');
                    setShowPasswordPanel(false);
                  }
                } else {
                  const res = await onResetPassword(resetEmail);
                  if (res.error) {
                    setPwdError(res.error);
                  } else {
                    setPwdSuccess(
                      res.message ??
                        'Un lien de réinitialisation vient de vous être envoyé par email.'
                    );
                  }
                }
              } finally {
                setPwdLoading(false);
              }
            }}
            className="pt-3 border-t border-gray-100 space-y-2.5 animate-screen"
          >
            <div className="grid grid-cols-2 p-1 rounded-xl bg-mint-50">
              <button
                type="button"
                onClick={() => {
                  setPasswordMode('change');
                  setPwdError(null);
                  setPwdSuccess(null);
                }}
                className={`py-1.5 rounded-lg text-[11.5px] font-bold transition-colors ${
                  passwordMode === 'change'
                    ? 'bg-white text-ink-900 shadow-sm'
                    : 'text-ink-500'
                }`}
              >
                Changer le mot de passe
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasswordMode('forgot');
                  setResetEmail(currentUser.email);
                  setPwdError(null);
                  setPwdSuccess(null);
                }}
                className={`py-1.5 rounded-lg text-[11.5px] font-bold transition-colors ${
                  passwordMode === 'forgot'
                    ? 'bg-white text-coral-600 shadow-sm'
                    : 'text-ink-500'
                }`}
              >
                Mot de passe oublié ?
              </button>
            </div>

            {passwordMode === 'change' ? (
              <>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwdChars ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="Nouveau mot de passe (min. 6 caractères)"
                    className="w-full h-10 pl-9 pr-10 rounded-xl border border-gray-200 bg-[#FAF6F0] text-[13px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwdChars((v) => !v)}
                    aria-label="Afficher ou masquer"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400"
                  >
                    {showPwdChars ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <input
                  type={showPwdChars ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="Confirmer le nouveau mot de passe"
                  className="w-full h-10 px-3.5 rounded-xl border border-gray-200 bg-[#FAF6F0] text-[13px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
                />
              </>
            ) : (
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Email du compte"
                className="w-full h-10 px-3.5 rounded-xl border border-gray-200 bg-[#FAF6F0] text-[13px] focus:outline-none focus:ring-2 focus:ring-coral-400/40"
              />
            )}

            {pwdSuccess && (
              <p className="text-[11.5px] font-semibold text-pastel-mint-text bg-pastel-mint rounded-xl px-3 py-2">
                {pwdSuccess}
              </p>
            )}

            {pwdError && (
              <p className="text-[11.5px] font-semibold text-red-500 px-1">{pwdError}</p>
            )}

            <button
              type="submit"
              disabled={pwdLoading}
              className="w-full h-10 rounded-xl bg-coral-500 hover:bg-coral-600 disabled:opacity-65 text-white text-[13px] font-bold shadow-coral transition-colors"
            >
              {pwdLoading
                ? 'Envoi en cours...'
                : passwordMode === 'change'
                ? 'Mettre à jour le mot de passe'
                : 'Envoyer le lien par email'}
            </button>
          </form>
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
