import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import EmptyState from '../components/EmptyState';
import type { AuthUser } from '../types';
import ReceiptImage from '../components/ReceiptImage';
import { useReceiptSrc } from '../lib/receipt';

type GroupOption = { id: string; name: string; inviteCode: string; memberCount: number };
type HomeMember = {
  id: string;
  displayName: string;
  paymentMeans: string[];
  avatarColor: 'green' | 'yellow' | 'red';
};
type Transfer = {
  from: { id: string; displayName: string };
  to: { id: string; displayName: string };
  amount: number;
  mean: string;
  pay: boolean;
  paymentPending: boolean;
};
type PendingExpense = {
  type: 'expense';
  id: string;
  title: string;
  category: string;
  payer: { id: string; displayName: string };
  amount: number;
  share: number;
  receiptUrl: string | null;
};
type PendingPayment = {
  type: 'payment';
  id: string;
  from: { id: string; displayName: string };
  amount: number;
  mean: string;
  createdAt: string;
};
type Activity = {
  type: 'expense' | 'payment';
  id: string;
  title: string;
  actor: string;
  actorId: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'confirmed' | 'disputed';
  mean?: string;
  createdAt: string;
};
type HomeData = {
  group: { id: string; name: string };
  balance: number;
  pendingDelta: number;
  plan: Transfer[];
  toValidate: (PendingExpense | PendingPayment)[];
  activity: Activity[];
  members: HomeMember[];
  inviteCode: string;
  memberCount: number;
};
type MeData = {
  user: { id: string; displayName: string; phone: string; paymentMeans: string[] };
  groups: GroupOption[];
};
type OutletActions = {
  setAddAction: (action: (() => void) | null) => void;
  setPendingCount: (count: number) => void;
  setExpenseGroup: (group: { id: string; userId: string } | null) => void;
  setActiveGroup: (group: { id: string; memberCount: number } | null) => void;
  setProfileOpen: (open: boolean) => void;
  openGroupAction: (action: 'create' | 'join') => void;
  homeReload: number;
};
type Sheet = 'reject' | 'payment' | null;

function money(cents: number) {
  return `${(Math.abs(cents) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(value));
}

function initials(name: string) {
  return name.trim().slice(0, 2).toLocaleUpperCase('fr-FR');
}

function parseAmount(value: string) {
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(value.trim().replace(/\s/g, ''));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

function Avatar({ name, color = 'green' }: { name: string; color?: string }) {
  return <span aria-hidden="true" className={`home-avatar avatar-${color}`}>{initials(name)}</span>;
}

function CategoryMark({ category }: { category: string }) {
  const symbols: Record<string, string> = {
    elec: '⚡', gaz: '◉', menage: '✦', internet: '⌁', courses: '▤', loyer: '⌂', autre: '·',
  };
  return <span aria-hidden="true" className="validation-category">{symbols[category] ?? '·'}</span>;
}

function statusLabel(status: Activity['status']) {
  if (status === 'pending') return 'En attente';
  if (status === 'rejected' || status === 'disputed') return 'Refusée';
  return 'Validée';
}

function apiErrorMessage(error: string) {
  const messages: Record<string, string> = {
    AUTH_REQUIRED: 'Ta session a expiré. Reconnecte-toi pour continuer.',
    CODE_NOT_FOUND: 'Code introuvable',
    EXPENSE_NOT_ACTIONABLE: 'Cette dépense a déjà été traitée.',
    GROUP_FULL: 'Cette coloc a atteint sa limite de 8 membres.',
    PAYMENT_NOT_ACTIONABLE: 'Ce remboursement a déjà été traité.',
    PAYMENT_ALREADY_PENDING: 'Un remboursement attend déjà la confirmation de cette personne.',
    PAYMENT_MEAN_NOT_AVAILABLE: 'Choisis un moyen de paiement enregistré sur ton profil.',
    SERVER_ERROR: 'Le serveur n’a pas pu terminer cette action. Réessaie.',
  };
  return messages[error] ?? error;
}

export default function HomePage({ user }: { user: AuthUser }) {
  const navigate = useNavigate();
  const { setAddAction, setPendingCount, setExpenseGroup, setActiveGroup, setProfileOpen, openGroupAction, homeReload } = useOutletContext<OutletActions>();
  const [profile, setProfile] = useState({ id: user.id, displayName: user.display_name, paymentMeans: user.payment_means });
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<GroupOption | null>(null);
  const [home, setHome] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [sheetError, setSheetError] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMean, setPaymentMean] = useState('Espèces');
  const [selectedExpense, setSelectedExpense] = useState<PendingExpense | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<Transfer | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const preferredGroupId = useRef<string | null>(null);
  const inviteCardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const meResponse = await fetch('/api/me', { credentials: 'same-origin', signal: controller.signal });
        const meData = await meResponse.json() as MeData & { error?: string };
        if (!meResponse.ok) throw new Error(meData.error ?? 'Impossible de charger ton compte.');
        setProfile(meData.user);
        setGroups(meData.groups);
        setPendingCount(0);

        const savedGroupId = preferredGroupId.current ?? localStorage.getItem('kifkif.activeGroup');
        const activeGroup = meData.groups.find((group) => group.id === savedGroupId) ?? meData.groups[0] ?? null;
        setSelectedGroup(activeGroup);
        setActiveGroup(activeGroup);
        if (!activeGroup) {
          setHome(null);
          localStorage.removeItem('kifkif.activeGroup');
          return;
        }

        localStorage.setItem('kifkif.activeGroup', activeGroup.id);
        const homeResponse = await fetch(`/api/groups/${encodeURIComponent(activeGroup.id)}/home`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        const homeData = await homeResponse.json() as HomeData & { error?: string };
        if (!homeResponse.ok) throw new Error(homeData.error ?? 'Impossible de charger les données de la coloc.');
        setHome(homeData);
        setPendingCount(homeData.toValidate.length);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Une erreur est survenue.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadDashboard();
    return () => controller.abort();
  }, [retry, reloadKey, homeReload, setActiveGroup, setPendingCount]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const addAction = () => {
      if (loading) {
        setToast('Chargement de ta coloc…');
        return;
      }
      if (groups.length === 0) {
        setToast('Invite d’abord tes colocs avec ton code d’invitation.');
        openGroupAction('create');
      } else if (home?.memberCount === 1 || selectedGroup?.memberCount === 1) {
        setToast('Invite d’abord tes colocs avec ton code d’invitation.');
        inviteCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        setExpenseGroup({ id: selectedGroup?.id ?? '', userId: profile.id });
      }
    };
    setAddAction(() => addAction);
    return () => setAddAction(null);
  }, [groups.length, home?.memberCount, loading, openGroupAction, profile.id, selectedGroup?.id, selectedGroup?.memberCount, setAddAction, setExpenseGroup]);

  function reload(groupId = selectedGroup?.id) {
    if (groupId) preferredGroupId.current = groupId;
    setReloadKey((value) => value + 1);
  }

  async function sendAction(url: string, method = 'POST', body?: Record<string, unknown>, successMessage = 'Action effectuée.') {
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ? apiErrorMessage(data.error) : 'Impossible de terminer cette action.');
      if (url === '/api/payments' && selectedTransfer) {
        setHome((current) => current ? {
          ...current,
          plan: current.plan.map((transfer) => transfer.from.id === selectedTransfer.from.id && transfer.to.id === selectedTransfer.to.id
            ? { ...transfer, paymentPending: true }
            : transfer),
        } : current);
      }
      setToast(successMessage);
      setSheet(null);
      setSheetError('');
      setSelectedExpense(null);
      setSelectedTransfer(null);
      setRejectionReason('');
      reload();
    } catch (actionError) {
      const message = actionError instanceof Error ? actionError.message : 'Une erreur est survenue.';
      setToast(message);
      if (sheet) setSheetError(message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedExpense) return;
    await sendAction(`/api/expenses/${encodeURIComponent(selectedExpense.id)}/reject`, 'POST', { reason: rejectionReason }, 'Dépense refusée.');
  }

  async function submitPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTransfer || !selectedGroup) return;
    const amount = parseAmount(paymentAmount);
    if (!amount || amount > 10000000) {
      setSheetError('Saisis un montant valide supérieur à 0 DH.');
      return;
    }
    await sendAction('/api/payments', 'POST', {
      groupId: selectedGroup.id,
      to: selectedTransfer.to.id,
      amount,
      mean: paymentMean,
    }, 'Remboursement déclaré, en attente de confirmation.');
  }

  async function copyInviteCode() {
    if (!home?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(home.inviteCode);
      setToast('Code copié.');
    } catch {
      setToast(`Code d’invitation : ${home.inviteCode}`);
    }
  }

  function inviteOnWhatsApp() {
    if (!home || !selectedGroup) return '#';
    const message = `Rejoins notre coloc « ${selectedGroup.name} » sur KifKif avec le code ${home.inviteCode}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  function switchGroup(groupId: string) {
    localStorage.setItem('kifkif.activeGroup', groupId);
    preferredGroupId.current = groupId;
    const group = groups.find((candidate) => candidate.id === groupId) ?? null;
    setSelectedGroup(group);
    setActiveGroup(group);
    setHome(null);
    reload(groupId);
  }

  const avatarColor = home?.members.find((member) => member.id === profile.id)?.avatarColor ?? 'green';
  const actionCount = home?.toValidate.length ?? 0;
  const membersById = new Map(home?.members.map((member) => [member.id, member]) ?? []);

  return (
    <div className="home-app">
      <AppHeader
        activeGroupId={selectedGroup?.id ?? null}
        avatarColor={avatarColor}
        displayName={profile.displayName}
        groups={groups}
        onOpenProfile={() => setProfileOpen(true)}
        onSelectGroup={switchGroup}
      />

      <main className="home-scroll">
        {loading && (
          <div className="home-skeletons" aria-label="Chargement de l’accueil" role="status">
            <span /><span /><span /><span />
          </div>
        )}

        {!loading && error && (
          <section className="home-error">
            <h1>Accueil indisponible</h1>
            <p>{error}</p>
            <button className="button button-primary" onClick={() => setRetry((value) => value + 1)} type="button">Réessayer</button>
          </section>
        )}

        {!loading && !error && groups.length === 0 && (
          <section className="welcome-card">
            <span className="welcome-symbol" aria-hidden="true">K</span>
            <p className="home-eyebrow">TON ESPACE KIFKIF</p>
            <h1>Bienvenue {profile.displayName}</h1>
            <p>Tu n'as pas encore de coloc. <strong>Invite d'abord tes colocs</strong> pour commencer : crée un groupe pour obtenir un code d'invitation à leur partager, ou rejoins la coloc de tes amis avec leur code.</p>
            <button className="button button-primary" onClick={() => openGroupAction('create')} type="button">Créer un groupe</button>
            <button className="button button-secondary" onClick={() => openGroupAction('join')} type="button">J'ai un code</button>
          </section>
        )}

        {!loading && !error && home && home.memberCount === 1 && (
          <section className="invite-card" ref={inviteCardRef}>
            <p className="home-eyebrow">PREMIÈRE ÉTAPE</p>
            <h1>Invite tes colocs</h1>
            <p>Partage ce code avec les personnes de ta coloc pour commencer les comptes.</p>
            <div className="invite-code">{home.inviteCode}</div>
            <button className="button button-primary" onClick={() => void copyInviteCode()} type="button">Copier le code</button>
            <a className="button button-secondary" href={inviteOnWhatsApp()} rel="noreferrer" target="_blank">Inviter sur WhatsApp</a>
          </section>
        )}

        {!loading && !error && home && home.memberCount >= 2 && (
          <div className="home-content">
            <section className={`balance-hero ${home.balance < 0 ? 'is-owing' : ''}`}>
              <span aria-hidden="true" className="hero-ring" />
              <p>{home.balance < 0 ? 'Tu dois au total' : home.balance > 0 ? 'On te doit au total' : 'Tu es à jour'}</p>
              <strong>{money(home.balance)}</strong>
              {home.pendingDelta !== 0 && (
                <span className="pending-delta">
                  {home.pendingDelta > 0 ? '+' : '−'} {money(home.pendingDelta)} en attente de validation
                </span>
              )}
            </section>

            <section className="home-section">
              <h2>Ton plan pour être quitte</h2>
              {home.plan.length === 0 ? <EmptyState icon="arrows" title="Rien à régler" description="Tu ne dois rien et personne ne te doit rien." /> : (
                <div className="plan-list">
                  {home.plan.map((transfer) => {
                    const other = transfer.pay ? transfer.to : transfer.from;
                    const otherMember = membersById.get(other.id);
                    const reminder = `Salut ${other.displayName}, d'après KifKif tu me dois ${money(transfer.amount)} (${selectedGroup?.name ?? home.group.name}). Merci !`;
                    return (
                      <article className="plan-row" key={`${transfer.from.id}-${transfer.to.id}`}>
                        <div className="plan-person">
                          <Avatar name={other.displayName} color={otherMember?.avatarColor} />
                          <strong>{other.displayName}</strong>
                        </div>
                        <div className={`plan-amount ${transfer.pay ? 'amount-negative' : 'amount-positive'}`}>
                          <strong>{money(transfer.amount)}</strong>
                          <span>{transfer.pay ? transfer.mean || 'à convenir' : `te doit · ${transfer.mean || 'à convenir'}`}</span>
                        </div>
                        {transfer.pay ? (
                          <button className="button button-yellow plan-action" disabled={busy || transfer.paymentPending} onClick={() => {
                            setSelectedTransfer(transfer);
                            setPaymentAmount((transfer.amount / 100).toFixed(2).replace('.', ','));
                            setPaymentMean(transfer.mean || profile.paymentMeans[0] || 'Espèces');
                            setSheetError('');
                            setSheet('payment');
                          }} type="button">{transfer.paymentPending ? 'En attente' : "J'ai payé"}</button>
                        ) : (
                          <a className="button button-secondary plan-action" href={`https://wa.me/?text=${encodeURIComponent(reminder)}`} rel="noreferrer" target="_blank">Relancer</a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="home-section">
              <h2>À valider {actionCount > 0 && <span className="count-badge">{actionCount}</span>}</h2>
              {home.toValidate.length === 0 ? <EmptyState icon="check" title="Tout est à jour" description="Rien à valider pour le moment." /> : (
                <div className="validation-list">
                  {home.toValidate.map((item) => item.type === 'expense' ? (
                    <article className="validation-card" key={`expense-${item.id}`}>
                      <CategoryMark category={item.category} />
                      <div className="validation-main">
                        <strong>{item.title}</strong>
                        <p>{item.payer.displayName} a payé {money(item.amount)} · ta part {money(item.share)}</p>
                        {item.receiptUrl ? (
                          <ReceiptLink path={item.receiptUrl} title={item.title} />
                        ) : <span className="receipt-empty">Sans justificatif</span>}
                        <div className="validation-actions">
                          <button className="button button-primary" disabled={busy} onClick={() => void sendAction(`/api/expenses/${encodeURIComponent(item.id)}/approve`, 'POST', undefined, 'Dépense acceptée.')} type="button">Accepter</button>
                          <button className="button button-outline-danger" disabled={busy} onClick={() => { setSheetError(''); setSelectedExpense(item); setSheet('reject'); }} type="button">Refuser</button>
                        </div>
                      </div>
                    </article>
                  ) : (
                    <article className="payment-validation" key={`payment-${item.id}`}>
                      <Avatar name={item.from.displayName} color={membersById.get(item.from.id)?.avatarColor} />
                      <div className="validation-main">
                        <strong>{item.from.displayName} dit t'avoir remboursé {money(item.amount)}</strong>
                        <p>{item.mean} · {dateLabel(item.createdAt)}</p>
                        <div className="validation-actions">
                          <button className="button button-primary" disabled={busy} onClick={() => void sendAction(`/api/payments/${encodeURIComponent(item.id)}/confirm`, 'POST', undefined, 'Remboursement confirmé, soldes mis à jour.')} type="button">Je confirme</button>
                          <button className="button button-outline-danger" disabled={busy} onClick={() => void sendAction(`/api/payments/${encodeURIComponent(item.id)}/dispute`, 'POST', undefined, 'Remboursement contesté.')} type="button">Pas reçu</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="home-section">
              <h2>Activité récente</h2>
              {home.activity.length === 0 ? (
                <EmptyState
                  actionLabel={home.memberCount >= 2 ? 'Ajouter une dépense' : 'Voir mon code'}
                  description={home.memberCount >= 2 ? 'Ajoute la première dépense avec le bouton +.' : 'Partage ton code d’invitation pour commencer.'}
                  icon="receipt"
                  onAction={() => home.memberCount >= 2
                    ? setExpenseGroup({ id: home.group.id, userId: profile.id })
                    : navigate('/coloc')}
                  title={home.memberCount >= 2 ? 'Pas encore d’activité' : "Invite tes colocs d'abord"}
                />
              ) : (
              <div className="activity-card">
                {home.activity.map((activity) => (
                  <article className="activity-row" key={`${activity.type}-${activity.id}`}>
                    <Avatar name={activity.actor} color={membersById.get(activity.actorId)?.avatarColor} />
                    <div className="activity-description">
                      <strong>{activity.title}</strong>
                      <span>{activity.type === 'payment' ? `${activity.mean ?? ''} · ` : `${activity.actor} · `}{dateLabel(activity.createdAt)}</span>
                    </div>
                    <div className="activity-value">
                      <strong>{money(activity.amount)}</strong>
                      <span className={`status-pill status-${activity.status}`}>
                        {statusLabel(activity.status)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
              )}
            </section>
          </div>
        )}
      </main>

      {toast && <div className="home-toast" role="status">{toast}</div>}
      {sheet && (
        <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setSheet(null); }}>
          <section aria-labelledby="sheet-title" aria-modal="true" className="home-sheet" role="dialog">
            <div className="sheet-topbar">
              <div className="sheet-handle" />
              <button aria-label="Fermer" className="sheet-close" onClick={() => setSheet(null)} type="button">
                <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
                  <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                </svg>
              </button>
            </div>
            {sheet === 'reject' && selectedExpense && (
              <form onSubmit={submitReject}>
                <h2 id="sheet-title">Refuser cette dépense</h2>
                <label className="sheet-field">Pourquoi ? (visible par le groupe)
                  <textarea autoFocus maxLength={200} minLength={3} onChange={(event) => setRejectionReason(event.target.value)} required value={rejectionReason} />
                </label>
                {sheetError && <p className="sheet-error" role="alert">{sheetError}</p>}
                <button className="button button-outline-danger" disabled={busy} type="submit">{busy ? 'Envoi…' : 'Refuser'}</button>
              </form>
            )}
            {sheet === 'payment' && selectedTransfer && (
              <form onSubmit={submitPayment}>
                <h2 id="sheet-title">Déclarer un remboursement</h2>
                <p className="sheet-description">À {selectedTransfer.to.displayName}</p>
                <label className="sheet-field">Montant (DH)
                  <input autoFocus inputMode="decimal" onChange={(event) => setPaymentAmount(event.target.value)} required value={paymentAmount} />
                </label>
                <label className="sheet-field">Moyen de paiement
                  <select onChange={(event) => setPaymentMean(event.target.value)} value={paymentMean}>
                    {Array.from(new Set([...profile.paymentMeans, selectedTransfer.mean, 'Espèces'].filter(Boolean))).map((mean) => <option key={mean} value={mean}>{mean}</option>)}
                  </select>
                </label>
                {sheetError && <p className="sheet-error" role="alert">{sheetError}</p>}
                <button className="button button-yellow" disabled={busy} type="submit">{busy ? 'Envoi…' : 'Déclarer'}</button>
                <p className="sheet-description">Le remboursement compte dès que la personne confirme l'avoir reçu.</p>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

// Vignette cliquable : ouvre le justificatif en grand (data URL sur Android, URL du backend sur le web).
function ReceiptLink({ path, title }: { path: string; title: string }) {
  const src = useReceiptSrc(path);
  return (
    <a className="receipt-link" href={src} rel="noreferrer" target="_blank">
      <ReceiptImage alt={`Justificatif pour ${title}`} height="64" path={path} width="64" />
    </a>
  );
}
