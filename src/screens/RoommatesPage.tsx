import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import EmptyState from '../components/EmptyState';
import PaymentMethodPills from '../components/PaymentMethodPills';
import type { AuthUser } from '../types';

type GroupOption = { id: string; name: string; inviteCode: string; memberCount: number };
type GroupMember = { id: string; displayName: string; paymentMeans: string[]; avatarColor: string; isMe: boolean };
type GroupDetails = {
  group: { id: string; name: string; inviteCode: string; roundCash: boolean; memberCount: number };
  members: GroupMember[];
};
type MemberProfile = { id: string; displayName: string; phone: string; paymentMeans: string[]; isMe: boolean };
type GroupLoadState = { groupId: string; details: GroupDetails | null; error: string };
type RoommatesContext = {
  profile: AuthUser;
  groups: GroupOption[];
  activeGroup: GroupOption | null;
  setActiveGroup: (group: GroupOption | null) => void;
  setProfile: (profile: AuthUser) => void;
  setProfileOpen: (open: boolean) => void;
  openGroupAction: (action: 'create' | 'join') => void;
  setToast: (message: string) => void;
  refreshHome: () => void;
};

function Avatar({ name, color }: { name: string; color: string }) {
  return <span aria-hidden="true" className={`home-avatar avatar-${color}`}>{name.trim().slice(0, 2).toLocaleUpperCase('fr-FR')}</span>;
}

export default function RoommatesPage() {
  const {
    profile,
    groups,
    activeGroup,
    setActiveGroup,
    setProfile,
    setProfileOpen,
    openGroupAction,
    setToast,
    refreshHome,
  } = useOutletContext<RoommatesContext>();
  const [groupLoad, setGroupLoad] = useState<GroupLoadState | null>(null);
  const [selectedMember, setSelectedMember] = useState<MemberProfile | null>(null);
  const [localMethods, setLocalMethods] = useState<string[] | null>(null);
  const [savingMethods, setSavingMethods] = useState(false);
  const [actionError, setActionError] = useState('');
  const groupId = activeGroup?.id ?? null;
  const details = groupLoad?.groupId === groupId ? groupLoad.details : null;
  const groupError = groupLoad?.groupId === groupId ? groupLoad.error : '';
  const loading = Boolean(groupId) && groupLoad?.groupId !== groupId;
  const methods = localMethods ?? profile.payment_means;

  useEffect(() => {
    const requestGroupId = groupId ?? '';
    if (!requestGroupId) return;
    const controller = new AbortController();
    async function loadGroup() {
      try {
        const response = await fetch(`/api/groups/${encodeURIComponent(requestGroupId)}`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        const data = await response.json() as GroupDetails & { error?: string };
        if (!response.ok || !data.group) throw new Error(data.error ?? 'Impossible de charger la coloc.');
        setGroupLoad({ groupId: requestGroupId, details: data, error: '' });
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setGroupLoad({ groupId: requestGroupId, details: null, error: loadError instanceof Error ? loadError.message : 'Impossible de charger la coloc.' });
        }
      }
    }
    void loadGroup();
    return () => controller.abort();
  }, [groupId]);

  async function changeMethods(nextMethods: string[]) {
    const previousMethods = methods;
    setLocalMethods(nextMethods);
    setSavingMethods(true);
    setActionError('');
    try {
      const response = await fetch('/api/me/payment-methods', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ methods: nextMethods }),
      });
      const data = await response.json() as { methods?: string[]; error?: string };
      if (!response.ok || !data.methods) throw new Error(data.error ?? 'Impossible de mettre à jour tes moyens de paiement.');
      setProfile({ ...profile, payment_means: data.methods });
      setLocalMethods(null);
      setToast('Profil mis à jour');
      refreshHome();
    } catch (saveError) {
      setLocalMethods(previousMethods);
      setActionError(saveError instanceof Error ? saveError.message : 'Une erreur est survenue.');
    } finally {
      setSavingMethods(false);
    }
  }

  async function openMember(memberId: string) {
    if (!details) return;
    try {
      const response = await fetch(`/api/groups/${encodeURIComponent(details.group.id)}/members/${encodeURIComponent(memberId)}`, {
        credentials: 'same-origin',
      });
      const data = await response.json() as { member?: MemberProfile; error?: string };
      if (!response.ok || !data.member) throw new Error(data.error ?? 'Impossible de charger cette fiche.');
      setSelectedMember(data.member);
    } catch (loadError) {
      setToast(loadError instanceof Error ? loadError.message : 'Impossible de charger cette fiche.');
    }
  }

  async function copyInviteCode() {
    if (!details) return;
    try {
      await navigator.clipboard.writeText(details.group.inviteCode);
      setToast('Code copié');
    } catch {
      setToast(`Code d’invitation : ${details.group.inviteCode}`);
    }
  }

  async function leaveGroup() {
    if (!details || !window.confirm(`Quitter « ${details.group.name} » ?`)) return;
    setActionError('');
    try {
      const response = await fetch(`/api/groups/${encodeURIComponent(details.group.id)}/leave`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) {
        const messages: Record<string, string> = {
          OUTSTANDING_BALANCE: 'Tu ne peux pas quitter cette coloc tant que ton solde n’est pas réglé.',
          PENDING_ITEMS: 'Traite les validations et remboursements en attente avant de quitter la coloc.',
        };
        throw new Error(messages[data.error ?? ''] ?? data.error ?? 'Impossible de quitter cette coloc.');
      }
      localStorage.removeItem('kifkif.activeGroup');
      setActiveGroup(null);
      setToast('Tu as quitté la coloc.');
      refreshHome();
    } catch (leaveError) {
      setActionError(leaveError instanceof Error ? leaveError.message : 'Une erreur est survenue.');
    }
  }

  function selectGroup(groupId: string) {
    const selected = groups.find((group) => group.id === groupId) ?? null;
    if (!selected) return;
    localStorage.setItem('kifkif.activeGroup', groupId);
    setActiveGroup(selected);
    refreshHome();
  }

  const waLink = details
    ? `https://wa.me/?text=${encodeURIComponent(`Rejoins notre coloc « ${details.group.name} » sur KifKif avec le code ${details.group.inviteCode}`)}`
    : '#';

  return (
    <div className="home-app">
      <AppHeader
        activeGroupId={activeGroup?.id ?? null}
        displayName={profile.display_name}
        groups={groups}
        onOpenProfile={() => setProfileOpen(true)}
        onSelectGroup={selectGroup}
      />
      <main className="home-scroll roommates-scroll">
        {loading && <div className="home-skeletons" aria-label="Chargement de la coloc" role="status"><span /><span /><span /></div>}
        {!loading && groupError && <section className="home-error"><h1>Coloc indisponible</h1><p>{groupError}</p></section>}

        {!loading && !groupError && !activeGroup && (
          <section className="roommates-empty">
            <EmptyState
              actionLabel="Créer un groupe"
              description="Crée un groupe pour obtenir un code d’invitation, ou rejoins celui de tes amis."
              icon="people"
              onAction={() => openGroupAction('create')}
              title={`Bienvenue ${profile.display_name}`}
            />
            <button className="button button-secondary roommates-join" onClick={() => openGroupAction('join')} type="button">Rejoindre avec un code</button>
          </section>
        )}

        {!loading && !groupError && details && (
          <div className="roommates-content">
            <h1 className="roommates-title">{details.group.name}</h1>

            <section className="roommates-card invitation-card">
              <span className="roommates-muted">Code d'invitation</span>
              <strong className="roommates-invite-code">{details.group.inviteCode}</strong>
              <div className="roommates-actions">
                <button className="button button-primary" onClick={() => void copyInviteCode()} type="button">Copier le code</button>
                <a className="button button-secondary" href={waLink} rel="noreferrer" target="_blank">Inviter sur WhatsApp</a>
              </div>
            </section>

            <section className="roommates-section">
              <h2>Membres</h2>
              <div className="roommates-card member-list">
                {details.members.map((member) => (
                  <button className="member-row" key={member.id} onClick={() => void openMember(member.id)} type="button">
                    <Avatar color={member.avatarColor} name={member.displayName} />
                    <span className="member-row-info">
                      <strong>{member.displayName}{member.isMe ? ' (toi)' : ''}</strong>
                      <small>{member.paymentMeans.length ? member.paymentMeans.join(' · ') : 'Aucun moyen renseigné'}</small>
                    </span>
                    <svg aria-hidden="true" className="member-chevron" fill="none" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>
                  </button>
                ))}
              </div>
            </section>

            <section className="roommates-section">
              <h2>Mes moyens de paiement</h2>
              <p className="roommates-muted roommates-section-note">Sert à proposer le remboursement le plus simple.</p>
              <PaymentMethodPills disabled={savingMethods} onChange={(nextMethods) => void changeMethods(nextMethods)} selected={methods} />
              {actionError && <p className="roommates-error" role="alert">{actionError}</p>}
            </section>

            <section className="roommates-section">
              <h2>Autres actions</h2>
              <div className="roommates-actions">
                <button className="button button-secondary" onClick={() => openGroupAction('create')} type="button">Créer un groupe</button>
                <button className="button button-secondary" onClick={() => openGroupAction('join')} type="button">Rejoindre avec un code</button>
                <button className="button button-danger-outline" onClick={() => void leaveGroup()} type="button">Quitter le groupe</button>
              </div>
            </section>
          </div>
        )}
      </main>

      {selectedMember && (
        <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setSelectedMember(null); }}>
          <section aria-labelledby="member-profile-title" aria-modal="true" className="home-sheet member-profile-sheet" role="dialog">
            <div className="sheet-topbar">
              <div className="sheet-handle" />
              <button aria-label="Fermer" className="sheet-close" onClick={() => setSelectedMember(null)} type="button">
                <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>
              </button>
            </div>
            <div className="member-profile-heading">
              <Avatar color={details?.members.find((member) => member.id === selectedMember.id)?.avatarColor ?? 'green'} name={selectedMember.displayName} />
              <h2 id="member-profile-title">{selectedMember.displayName}{selectedMember.isMe ? ' (toi)' : ''}</h2>
            </div>
            <div className="member-profile-field"><span>Téléphone</span><strong>{selectedMember.phone || 'Aucun numéro renseigné'}</strong></div>
            <div className="member-profile-field"><span>Moyens de paiement</span><strong>{selectedMember.paymentMeans.length ? selectedMember.paymentMeans.join(' · ') : 'Aucun moyen renseigné'}</strong></div>
          </section>
        </div>
      )}
    </div>
  );
}