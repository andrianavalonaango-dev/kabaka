import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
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
  Settings,
  RefreshCw,
  SlidersHorizontal,
  Bell,
  Moon,
  Info,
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
  onUpdateProfile: (name: string) => Promise<UserAccount | null>;
  onUploadAvatar: (file: File) => Promise<{ user?: UserAccount; error?: string }>;
  onResync: () => Promise<void>;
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
  onUpdateProfile,
  onUploadAvatar,
  onResync,
  onNotify,
}) => {
  const [activePanel, setActivePanel] = useState<'circle' | 'account' | 'settings'>('circle');
  const [profileName, setProfileName] = useState(currentUser.name);
  const [editingProfile, setEditingProfile] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [preferences, setPreferences] = useState(() => {
    try {
      return {
        mealReminders: localStorage.getItem('kabaka_pref_mealReminders') !== 'false',
        circleActivity: localStorage.getItem('kabaka_pref_circleActivity') !== 'false',
        theme: localStorage.getItem('kabaka_pref_theme') === 'dark' ? 'dark' : 'light',
        diet: localStorage.getItem('kabaka_pref_diet') || 'Aucun',
      };
    } catch {
      return { mealReminders: true, circleActivity: true, theme: 'light', diet: 'Aucun' };
    }
  });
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
  const pendingInvitationCount =
    incomingInvitations.filter((invitation) => invitation.status === 'pending').length +
    outgoingInvitations.filter((invitation) => invitation.status === 'pending').length;

  React.useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme === 'dark' ? 'dark' : 'light';
  }, [preferences.theme]);

  const persistPreference = (key: string, value: string | boolean) => {
    setPreferences((previous) => ({ ...previous, [key]: value }));
    if (key === 'theme') {
      document.documentElement.dataset.theme = value === 'dark' ? 'dark' : 'light';
    }
    try {
      localStorage.setItem(`kabaka_pref_${key}`, String(value));
    } catch {
      onNotify('Préférence non enregistrée sur cet appareil.', 'coral');
    }
  };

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
      <header className="flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0 space-y-2">
          <h1 className="text-[24px] font-extrabold text-ink-900 tracking-tight leading-none">
            {activePanel === 'circle' ? 'Cercle Familial' : activePanel === 'account' ? 'Mon compte' : 'Paramètres'}
          </h1>
          {activePanel === 'circle' ? (
            editingCircle ? (
              <form onSubmit={(event) => { event.preventDefault(); onUpdateCircleName(circleDraft); setEditingCircle(false); }} className="flex items-center gap-2">
                <input value={circleDraft} onChange={(event) => setCircleDraft(event.target.value)} aria-label="Nom du cercle" className="h-9 min-w-0 rounded-full border border-[#F5DFCC] bg-white px-3 text-xs font-bold text-ink-900" />
                <button type="submit" className="rounded-full bg-[#8E0E0E] px-3 py-2 text-[11px] font-bold text-white">OK</button>
              </form>
            ) : (
              <button type="button" onClick={() => { setCircleDraft(circleName); setEditingCircle(true); }} className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-[#FFF2E6] px-3 py-1.5 text-[11px] font-bold text-[#8E0E0E]">
                <Users className="h-3.5 w-3.5 shrink-0" />{circleName}
              </button>
            )
          ) : <p className="text-[12px] text-ink-500">{currentUser.email}</p>}
        </div>
      </header>

      <InstallPromptBanner />

      <nav aria-label="Espace personnel" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F2E9DF] p-1">
        {([
          ['circle', 'Cercle'],
          ['account', 'Mon compte'],
          ['settings', 'Paramètres'],
        ] as const).map(([panel, label]) => (
          <button key={panel} type="button" onClick={() => setActivePanel(panel)} aria-current={activePanel === panel ? 'page' : undefined} className={`rounded-xl py-2 text-[11px] font-bold transition-colors ${activePanel === panel ? 'bg-white text-[#8E0E0E] shadow-sm' : 'text-[#7A6F6A]'}`}>
            {label}
          </button>
        ))}
      </nav>

      {activePanel === 'circle' && <>
      {/* Espace Invitations (reçues & envoyées) */}
      <details open className="space-y-3 rounded-2xl border border-[#F5DFCC]/80 bg-white p-3.5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between px-0.5 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[13px] font-extrabold text-ink-900 flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-coral-500" />
            Invitations ({pendingInvitationCount} en attente)
          </h2>
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" />
        </summary>

        <div className="space-y-3.5 border-t border-[#F5DFCC]/70 pt-3">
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
                    <div key={inv.id} className="flex items-center gap-2.5 rounded-xl border border-[#F5DFCC]/70 bg-[#FFFDFB] p-2.5 animate-pop">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF2E6] text-[11px] font-extrabold text-[#8E0E0E]">
                        {inv.senderName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-extrabold text-ink-900">{inv.circleName}</p>
                        <p className="truncate text-[10.5px] text-ink-500">{inv.senderName} · {inv.role} · {inv.inviteCode}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDeclineInvitation(inv.id)}
                          className="h-8 rounded-lg border border-[#E8C9B6] bg-white px-2.5 text-[10.5px] font-bold text-[#8E0E0E] transition-colors hover:bg-[#FFF2E6]"
                        >
                          Refuser
                        </button>
                        <button
                          type="button"
                          onClick={() => void onAcceptInvitation(inv)}
                          className="h-8 rounded-lg bg-[#8E0E0E] px-2.5 text-[10.5px] font-bold text-white transition-colors hover:bg-[#730B0B]"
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
                Aucune invitation envoyée pour le moment.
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
          <div className="flex items-center justify-between gap-3 border-t border-[#F5DFCC]/70 pt-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-ink-400">Code du cercle</p>
              <p className="truncate text-[12px] font-extrabold tracking-wide text-ink-900">{inviteCode}</p>
            </div>
            <button type="button" onClick={handleCopyInviteLink} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E8C9B6] px-3 py-2 text-[10.5px] font-bold text-[#8E0E0E] hover:bg-[#FFF2E6]">
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'Copié' : 'Copier le lien'}
            </button>
          </div>
        </div>
      </details>

      {/* Members list */}
      <details open className="space-y-3 rounded-2xl border border-[#F5DFCC]/80 bg-white p-3.5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between px-0.5 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[13px] font-extrabold text-ink-900">Membres du cercle ({members.length})</h2>
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" />
        </summary>

        <div className="divide-y divide-[#F5DFCC]/70 border-t border-[#F5DFCC]/70 pt-1">
          {members.map((member) => {
            const isActive = member.name === activeUser;
            return (
              <div key={member.id} className="flex items-center gap-2.5 py-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${member.avatarColor}`}
                >
                  {member.avatarInitials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-ink-900 truncate">{member.name}</p>
                    {isActive && (
                      <span className="rounded-full bg-[#FFF2E6] px-1.5 py-0.5 text-[9px] font-bold text-[#8E0E0E]">
                        Vous
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-[10.5px] text-ink-400">{member.email}</p>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${member.status === 'Actif' ? 'bg-green-50 text-green-700' : 'bg-[#FFF2E6] text-[#8E0E0E]'}`}>
                      {member.status === 'Actif' ? 'Actif' : 'Invitation'}
                    </span>
                  </div>
                </div>

                {member.role === 'Propriétaire' ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF2E6] px-2 py-1 text-[10px] font-bold text-[#8E0E0E]">
                    <Shield className="w-3 h-3" />
                    Propriétaire
                  </span>
                ) : currentUserRole === 'Propriétaire' ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <select
                      aria-label={`Rôle de ${member.name}`}
                      value={member.role}
                      onChange={(e) =>
                        onUpdateMemberRole(member.id, e.target.value as MemberRole)
                      }
                      className="max-w-[94px] rounded-lg border border-[#F5DFCC] bg-[#FAF6F0] px-2 py-1.5 text-[10px] font-bold text-ink-700 focus:outline-none"
                    >
                      <option value="Éditeur">Éditeur</option>
                      <option value="Lecteur">Membre</option>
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
                  <span className="shrink-0 rounded-full bg-[#FFF2E6] px-2 py-1 text-[10px] font-bold text-[#8E0E0E]">
                    {member.role === 'Lecteur' ? 'Membre' : member.role}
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
      </details>

      {/* Activity Feed */}
      <details className="space-y-3 rounded-2xl border border-[#F5DFCC]/80 bg-white p-3.5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between px-0.5 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[13px] font-extrabold text-ink-900">Fil d’actualité ({activities.length})</h2>
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" />
        </summary>

        {activities.length === 0 ? (
          <div className="flex items-start gap-3 border-t border-[#F5DFCC]/70 pt-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF2E6] text-[#8E0E0E]">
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
                  className="flex items-center gap-3 rounded-xl border border-[#F5DFCC]/70 bg-[#FFFDFB] p-3"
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
      </details>
      {canEditCircle && (
        <div className="space-y-3 pt-1">
          {showInviteForm && (
            <form onSubmit={handleInviteSubmit} className="animate-pop space-y-3 rounded-2xl border border-[#F5DFCC]/80 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-extrabold text-ink-900">Inviter un proche dans {circleName}</h3>
                <span className="rounded-full bg-[#FFF2E6] px-2.5 py-1 text-[10px] font-bold text-[#8E0E0E]">{currentUserRole}</span>
              </div>
              <input type="text" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Prénom ou surnom" aria-label="Prénom ou surnom" className="h-11 w-full rounded-xl border border-[#F5DFCC] bg-[#FAF6F0] px-3.5 text-[12px] focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/20" />
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Adresse email" aria-label="Adresse email" className="h-11 w-full rounded-xl border border-[#F5DFCC] bg-[#FAF6F0] px-3.5 text-[12px] focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/20" />
              <div className="grid grid-cols-2 gap-2">
                {(['Éditeur', 'Lecteur'] as MemberRole[]).map((memberRole) => (
                  <button key={memberRole} type="button" onClick={() => setRole(memberRole)} aria-pressed={role === memberRole} className={`rounded-xl border px-2 py-2 text-[10.5px] font-bold ${role === memberRole ? 'border-[#8E0E0E] bg-[#FFF2E6] text-[#8E0E0E]' : 'border-[#F5DFCC] bg-white text-ink-500'}`}>
                    {memberRole === 'Lecteur' ? 'Membre (lecture)' : 'Éditeur'}
                  </button>
                ))}
              </div>
              {inviteError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-600">{inviteError}</p>}
              <button type="submit" disabled={inviteLoading} className="flex h-11 w-full items-center justify-center rounded-xl bg-[#8E0E0E] text-[12px] font-bold text-white hover:bg-[#730B0B] disabled:opacity-60">
                {inviteLoading ? 'Envoi en cours…' : 'Envoyer l’invitation'}
              </button>
            </form>
          )}
          <button type="button" onClick={() => { setShowInviteForm((open) => !open); setInviteError(null); }} aria-expanded={showInviteForm} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#8E0E0E] bg-white px-4 py-3 text-[13px] font-bold text-[#8E0E0E] transition-colors hover:bg-[#FFF2E6]">
            {showInviteForm ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {showInviteForm ? 'Fermer le formulaire' : 'Inviter un membre'}
          </button>
        </div>
      )}
      </>}

      {/* Security & Password Settings */}
      {activePanel === 'account' && <>
      <section className="rounded-3xl border border-[#F5DFCC]/80 bg-white p-4 shadow-card space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative h-[72px] w-[72px] shrink-0">
            {(avatarPreview || currentUser.avatarUrl) ? <img src={avatarPreview || currentUser.avatarUrl} alt="Aperçu de la photo de profil" className="h-full w-full rounded-full object-cover" /> : <div className="flex h-full w-full items-center justify-center rounded-full bg-[#FFF2E6] text-xl font-extrabold text-[#8E0E0E]">{currentUser.name.slice(0, 2).toUpperCase()}</div>}
            <button type="button" title="Modifier la photo de profil" aria-label="Modifier la photo de profil" onClick={() => avatarInput.current?.click()} className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#8E0E0E] text-white shadow-sm"><Camera className="h-4 w-4" /></button>
            <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setAvatarError(null);
              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
                setAvatarError(file.size > 5 * 1024 * 1024 ? 'L’image ne doit pas dépasser 5 Mo.' : 'Choisissez une image JPG, PNG ou WebP.');
                event.target.value = '';
                return;
              }
              const preview = URL.createObjectURL(file);
              setAvatarPreview(preview);
              setAvatarLoading(true);
              const result = await onUploadAvatar(file);
              setAvatarLoading(false);
              URL.revokeObjectURL(preview);
              setAvatarPreview(null);
              event.target.value = '';
              if (result.error) setAvatarError(result.error);
              else onNotify('Photo de profil mise à jour', 'mint');
            }} />
          </div>
          <div className="min-w-0 flex-1">
            {editingProfile ? <input value={profileName} onChange={(event) => setProfileName(event.target.value)} aria-label="Nom affiché" className="h-10 w-full rounded-xl border border-[#F5DFCC] px-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#8E0E0E]/20" /> : <p className="truncate text-lg font-extrabold text-ink-900">{currentUser.name}</p>}
            <p className="truncate text-xs text-ink-500">{currentUser.email}</p>
            <p className="mt-1 text-[11px] font-semibold text-[#8E0E0E]">Cercle actif · {circleName}</p>
          </div>
        </div>
        {avatarLoading && <p className="text-xs font-semibold text-[#8E0E0E]">Envoi de la photo…</p>}
        {avatarError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{avatarError}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={async () => {
            if (editingProfile) {
              const updated = await onUpdateProfile(profileName);
              if (updated) { setProfileName(updated.name); setEditingProfile(false); onNotify('Profil mis à jour', 'mint'); }
              else onNotify('Impossible de mettre à jour le profil', 'coral');
            } else setEditingProfile(true);
          }} className="rounded-xl border border-[#F5DFCC] px-3 py-2.5 text-xs font-bold text-[#8E0E0E]">{editingProfile ? 'Enregistrer mon profil' : 'Modifier mon profil'}</button>
          <button type="button" onClick={() => setShowPasswordPanel(true)} className="rounded-xl bg-[#FFF2E6] px-3 py-2.5 text-xs font-bold text-[#8E0E0E]">Changer le mot de passe</button>
        </div>
      </section>
      </>}
      {activePanel === 'account' && <section className="bg-white rounded-3xl p-4 shadow-card border border-mint-100/80 space-y-3">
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
      </section>}

      {/* Account, Offline status & Clear space */}
      {activePanel === 'account' && <section className="bg-white rounded-3xl p-4 shadow-card border border-mint-100/80 space-y-3">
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
      </section>}

      {activePanel === 'settings' && <>
        <section className="rounded-3xl border border-[#F5DFCC]/80 bg-white p-4 shadow-card space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900"><Bell className="h-4 w-4 text-[#8E0E0E]" />Notifications</h2>
          {([
            ['mealReminders', 'Rappels des repas'],
            ['circleActivity', 'Activité du cercle'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-700">
              {label}
              <input type="checkbox" role="switch" checked={Boolean(preferences[key])} onChange={(event) => persistPreference(key, event.target.checked)} className="h-4 w-4 accent-[#8E0E0E]" />
            </label>
          ))}
        </section>

        <section className="rounded-3xl border border-[#F5DFCC]/80 bg-white p-4 shadow-card space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900"><SlidersHorizontal className="h-4 w-4 text-[#8E0E0E]" />Préférences</h2>
          <label className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-700"><span className="flex items-center gap-2"><Moon className="h-4 w-4 text-[#8E0E0E]" />Thème</span><select value={String(preferences.theme)} onChange={(event) => persistPreference('theme', event.target.value)} className="rounded-xl border border-[#F5DFCC] bg-[#FAF6F0] px-2.5 py-2 text-xs"><option value="light">Clair</option><option value="dark">Sombre</option></select></label>
          <label className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-700"><span>Régime par défaut</span><select value={String(preferences.diet)} onChange={(event) => persistPreference('diet', event.target.value)} className="max-w-[170px] rounded-xl border border-[#F5DFCC] bg-[#FAF6F0] px-2.5 py-2 text-xs"><option>Aucun</option><option>Végétarien</option><option>Végétalien</option><option>Sans gluten</option><option>Sans lactose</option></select></label>
        </section>

        <section className="rounded-3xl border border-[#F5DFCC]/80 bg-white p-4 shadow-card space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900"><Database className="h-4 w-4 text-[#8E0E0E]" />Données & synchronisation</h2>
          <div className="flex items-center justify-between text-xs"><span className="font-semibold text-ink-600">Stockage actif</span><span className="rounded-full bg-[#FFF2E6] px-2.5 py-1 font-bold text-[#8E0E0E]">{backendMode === 'supabase' ? 'Supabase' : 'Local'}</span></div>
          <div className="flex items-center justify-between text-xs"><span className="font-semibold text-ink-600">Connexion</span><span className={`rounded-full px-2.5 py-1 font-bold ${navigator.onLine ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{navigator.onLine ? 'En ligne' : 'Hors ligne'}</span></div>
          <button type="button" onClick={async () => { await onResync(); onNotify('Synchronisation terminée', 'mint'); }} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#F5DFCC] text-xs font-bold text-[#8E0E0E]"><RefreshCw className="h-4 w-4" />Resynchroniser</button>
        </section>

        <section className="rounded-3xl border border-[#F5DFCC]/80 bg-white p-4 shadow-card space-y-2 text-xs text-ink-600">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900"><Info className="h-4 w-4 text-[#8E0E0E]" />À propos</h2>
          <p>Kabaka · Version 1.0.0</p>
          <details className="border-t border-[#F5DFCC] pt-2">
            <summary className="cursor-pointer font-bold text-[#8E0E0E]">Mentions légales</summary>
            <p className="pt-2 leading-relaxed">Les coordonnées de l’éditeur et de l’hébergeur doivent être renseignées par le responsable du service avant sa diffusion publique.</p>
          </details>
        </section>
      </>}
    </div>
  );
};
