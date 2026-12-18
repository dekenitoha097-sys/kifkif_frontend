import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import type { AuthUser } from '../types';

type Group = { id: string; name: string; memberCount: number };
type Balance = { id: string; name: string; color: string; amount: number };
type Transfer = { from: { id: string; displayName: string }; to: { id: string; displayName: string }; amount: number; pay: number; mean: string; roundingDelta: number; isPending: boolean };
type SettleData = { balances: Balance[]; plan: Transfer[]; planCount: number; naiveCount: number; roundCash: boolean; memberCount: number; approvedExpenseCount: number };
type Context = { profile: AuthUser; groups: Group[]; activeGroup: Group | null; setActiveGroup: (group: Group) => void; setProfileOpen: (open: boolean) => void; setToast: (message: string) => void; refreshHome: () => void };

const means = ['Espèces', 'CIH Bank', 'Attijariwafa', 'Banque Populaire', 'Barid Bank', 'Bank of Africa', 'Orange Money', 'inwi money'];
function money(cents: number) { return `${(Math.abs(cents) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`; }
function signedMoney(cents: number) { return cents > 0 ? `+${money(cents)}` : cents < 0 ? `−${money(cents)}` : `0,00 DH`; }
function parseAmount(value: string) {
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(value.trim().replace(/\s/g, ''));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}
function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toLocaleUpperCase('fr-FR'); }

export default function SettlePage() {
  const { profile, groups, activeGroup, setActiveGroup, setProfileOpen, setToast, refreshHome } = useOutletContext<Context>();
  const navigate = useNavigate();
  const [data, setData] = useState<SettleData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [roundBusy, setRoundBusy] = useState(false);
  const [payment, setPayment] = useState<Transfer | null>(null);
  const [amount, setAmount] = useState('');
  const [mean, setMean] = useState('');
  const [busy, setBusy] = useState(false);
  const groupId = activeGroup?.id ?? null;

  useEffect(() => {
    if (!groupId) { setData(null); return; }
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError('');
      try {
        const response = await fetch(`/api/groups/${encodeURIComponent(groupId!)}/settle`, { credentials: 'same-origin', signal: controller.signal });
        const result = await response.json() as SettleData & { error?: string };
        if (!response.ok) throw new Error(result.error ?? 'Impossible de charger les soldes.');
        setData(result);
      } catch (loadError) { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Une erreur est survenue.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [groupId, retry]);

  const maxBalance = useMemo(() => Math.max(0, ...(data?.balances.map((item) => Math.abs(item.amount)) ?? [])), [data]);
  const isEmptyGroup = Boolean(data && data.memberCount < 2);
  const isUnbalanced = Boolean(data && data.plan.length === 0);

  async function toggleRoundCash(value: boolean) {
    if (!groupId || !data) return;
    setRoundBusy(true);
    try {
      const response = await fetch(`/api/groups/${encodeURIComponent(groupId)}`, { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roundCash: value }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Impossible de modifier l’arrondi.');
      setRetry((current) => current + 1);
    } catch (toggleError) { setToast(toggleError instanceof Error ? toggleError.message : 'Une erreur est survenue.'); }
    finally { setRoundBusy(false); }
  }

  function openPayment(transfer: Transfer) {
    setPayment(transfer);
    setAmount((transfer.pay / 100).toFixed(2).replace('.', ','));
    setMean(profile.payment_means.includes(transfer.mean) ? transfer.mean : profile.payment_means[0] ?? '');
  }

  async function declarePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payment || !groupId) return;
    const amountCents = parseAmount(amount);
    if (!amountCents || amountCents > 10000000) { setToast('Saisis un montant valide supérieur à 0 DH.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/payments', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ groupId, to: payment.to.id, amount: amountCents, mean }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        const messages: Record<string, string> = { PAYMENT_MEAN_NOT_AVAILABLE: 'Ce moyen de paiement n’est pas enregistré dans ton profil.', GROUP_MEMBERS_REQUIRED: 'Cette personne ne fait plus partie de la coloc.', INVALID_AMOUNT: 'Montant invalide.', PAYMENT_ALREADY_PENDING: 'Un remboursement attend déjà la confirmation de cette personne.' };
        throw new Error(messages[result.error ?? ''] ?? result.error ?? 'Impossible de déclarer le remboursement.');
      }
      setData((current) => current ? { ...current, plan: current.plan.map((transfer) => transfer.from.id === profile.id && transfer.to.id === payment.to.id ? { ...transfer, isPending: true } : transfer) } : current);
      setPayment(null); setToast(`${payment.to.displayName.split(' ')[0]} doit confirmer la réception.`); refreshHome(); setRetry((current) => current + 1);
    } catch (submitError) { setToast(submitError instanceof Error ? submitError.message : 'Une erreur est survenue.'); }
    finally { setBusy(false); }
  }

  return <div className="home-app">
    <AppHeader displayName={profile.display_name} groups={groups} activeGroupId={groupId} onSelectGroup={(id) => { const group = groups.find((item) => item.id === id); if (group) { localStorage.setItem('kifkif.activeGroup', id); setActiveGroup(group); } }} onOpenProfile={() => setProfileOpen(true)} />
    <main className="home-scroll settle-scroll">
      {loading ? <div aria-label="Chargement des soldes" className="settle-skeletons"><i /><i /><i /></div> : error ? <section className="home-error" role="alert"><h1>Impossible de charger les soldes</h1><p>{error}</p><button className="button button-primary" onClick={() => setRetry((current) => current + 1)} type="button">Réessayer</button></section> : !groupId ? <EmptyFrame title="Aucune coloc sélectionnée" description="Crée ou rejoins une coloc pour commencer à équilibrer les comptes." /> : data && isEmptyGroup ? <EmptyFrame icon="people" title="Invite tes colocs d'abord" description="Partage ton code d'invitation pour commencer." action="Voir mon code" onAction={() => navigate('/coloc')} /> : data && isUnbalanced && data.approvedExpenseCount === 0 ? <EmptyFrame icon="receipt" title="Rien à équilibrer pour l'instant" description="Les soldes apparaîtront dès que des dépenses seront validées." /> : data && isUnbalanced ? <EmptyFrame icon="check" title="Tout le monde est quitte" description="Aucun remboursement à faire." /> : data && <>
        <section className="settle-section"><h1 className="settle-title">Soldes de la coloc</h1><div className="settle-balances-card">
          {data.balances.map((member) => {
            const size = maxBalance > 0 && member.amount !== 0 ? Math.max(4, Math.abs(member.amount) / maxBalance * 100) : 0;
            return <div className="settle-balance-row" key={member.id}>
              <span className="settle-member-name" title={`${member.name}${member.id === profile.id ? ' (toi)' : ''}`}>{member.name.split(' ')[0]}{member.id === profile.id ? ' (toi)' : ''}</span>
              <span aria-label={member.amount < 0 ? `${member.name} doit ${money(member.amount)}` : undefined} className="settle-bar-zone is-debtor" role={member.amount < 0 ? 'img' : undefined}>{member.amount < 0 && <i style={{ width: `${size}%` }} />}</span>
              <span aria-label={member.amount > 0 ? `${member.name} a avancé ${money(member.amount)}` : undefined} className="settle-bar-zone is-creditor" role={member.amount > 0 ? 'img' : undefined}><i style={{ width: `${size}%`, display: member.amount > 0 ? 'block' : 'none' }} /></span>
              <strong className={`settle-balance-value${member.amount > 0 ? ' is-positive' : member.amount < 0 ? ' is-negative' : ' is-zero'}`}>{signedMoney(member.amount)}</strong>
            </div>;
          })}
          <p className="settle-note">À gauche, ceux qui doivent ; à droite, ceux qui ont avancé de l'argent. Seules les dépenses validées comptent.</p>
        </div></section>

        <section className="settle-section settle-plan-section"><h2 className="settle-title">Plan optimisé</h2>
          <div className="settle-stats"><div><strong>{data.planCount}</strong><span>remboursement{data.planCount > 1 ? 's' : ''} avec KifKif</span></div><div><strong>{Math.max(data.naiveCount, data.planCount)}</strong><span>si chacun rembourse chaque payeur</span></div></div>
          <div className="settle-plan-list">{data.plan.map((transfer, index) => <article className={`settle-transfer${transfer.from.id === profile.id || transfer.to.id === profile.id ? ' is-mine' : ''}`} key={`${transfer.from.id}-${transfer.to.id}-${index}`}>
            <div className="settle-transfer-person is-from"><span aria-hidden="true" className={`settle-avatar avatar-${data.balances.find((member) => member.id === transfer.from.id)?.color ?? 'green'}`}>{initials(transfer.from.displayName)}</span><strong>{transfer.from.displayName.split(' ')[0]}</strong></div>
            <div className="settle-transfer-middle"><strong>{money(transfer.pay)}</strong><span>→ {transfer.mean}</span>{transfer.roundingDelta !== 0 && <small>arrondi, écart {transfer.roundingDelta > 0 ? '+' : '−'}{money(transfer.roundingDelta)} reporté</small>}</div>
            <div className="settle-transfer-person is-to"><strong>{transfer.to.displayName.split(' ')[0]}</strong><span aria-hidden="true" className={`settle-avatar avatar-${data.balances.find((member) => member.id === transfer.to.id)?.color ?? 'green'}`}>{initials(transfer.to.displayName)}</span></div>
            {transfer.from.id === profile.id && <button className="settle-paid-button" disabled={profile.payment_means.length === 0 || transfer.isPending} onClick={() => openPayment(transfer)} type="button">{transfer.isPending ? 'En attente de confirmation' : "J'ai payé"}</button>}
          </article>)}</div>
          <label className="settle-round-toggle"><input checked={data.roundCash} disabled={roundBusy} onChange={(event) => void toggleRoundCash(event.target.checked)} type="checkbox" /><span>Arrondir les paiements en espèces aux 5 DH (problème de monnaie)</span></label>
        </section>

        <section className="settle-explanation"><strong>Transfert de dettes</strong><p>Le plan croise les dettes : quand quelqu'un doit à une personne qui doit elle-même à une autre, il paie directement la dernière. On apparie ensuite en priorité les colocs qui ont la même banque ou le même wallet, pour des virements gratuits et immédiats.</p></section>
      </>}
    </main>
    {payment && <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setPayment(null); }}><section aria-labelledby="declare-payment-title" aria-modal="true" className="home-sheet" role="dialog"><div className="sheet-topbar"><span className="sheet-handle" /><button aria-label="Fermer" className="sheet-close" onClick={() => setPayment(null)} type="button">×</button></div><h2 id="declare-payment-title">Déclarer un remboursement</h2><p className="sheet-description">Tu rembourses {payment.to.displayName}.</p><form onSubmit={(event) => void declarePayment(event)}><label className="sheet-field">Montant (DH)<input inputMode="decimal" onChange={(event) => setAmount(event.target.value)} required value={amount} /></label><label className="sheet-field">Moyen de paiement<select onChange={(event) => setMean(event.target.value)} required value={mean}>{means.filter((item) => profile.payment_means.includes(item)).map((item) => <option key={item} value={item}>{item}</option>)}</select></label><button className="button button-yellow" disabled={busy || !mean} type="submit">{busy ? 'Envoi…' : 'Déclarer le paiement'}</button></form></section></div>}
  </div>;
}

function EmptyFrame({ icon = 'check', title, description, action, onAction }: { icon?: 'check' | 'receipt' | 'people'; title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="empty-frame"><span aria-hidden="true" className="empty-frame-icon">{icon === 'receipt' ? <svg fill="none" viewBox="0 0 24 24"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L9.5 21 7 19.5 5 21zM8 8h8M8 12h8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" /></svg> : icon === 'people' ? <svg fill="none" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" /></svg> : <svg fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" /><path d="m8 12 2.5 2.5L16 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>}</span><strong>{title}</strong><p>{description}</p>{action && <button className="empty-frame-action" onClick={onAction} type="button">{action}</button>}</div>;
}
