import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import type { AuthUser } from '../types';

type Group = { id: string; name: string; memberCount: number };
type Share = { id: string; name: string; weight: number; amountCents: number; response: 'accepted' | 'rejected' | null };
type Expense = { id: string; title: string; category: string; amountCents: number; status: 'pending' | 'approved' | 'rejected'; rejectReason: string | null; createdAt: string; payer: { id: string; name: string }; receiptUrl: string | null; shares: Share[] };
type Summary = { totalApprovedCents: number; counts: { all: number; wait: number; ok: number; ko: number } };
type Context = { profile: AuthUser; groups: Group[]; activeGroup: Group | null; setActiveGroup: (group: Group) => void; setProfileOpen: (open: boolean) => void; setToast: (message: string) => void; refreshHome: () => void; setExpenseGroup: (expense: { id: string; userId: string; initialExpense?: { id: string; title: string; category: string; amountCents: number; shares: { id: string; weight: number }[] } } | null) => void };
type Filter = 'all' | 'wait' | 'ok' | 'ko';

const filters: { id: Filter; label: string }[] = [{ id: 'all', label: 'Toutes' }, { id: 'wait', label: 'En attente' }, { id: 'ok', label: 'Validées' }, { id: 'ko', label: 'Refusées' }];
const statusLabels = { pending: 'En attente', approved: 'Validée', rejected: 'Refusée' };
const categoryNames: Record<string, string> = { elec: 'Eau / électricité', gaz: 'Gaz', menage: 'Ménage', internet: 'Internet', courses: 'Courses', loyer: 'Loyer', autre: 'Autre' };
function money(cents: number) { return `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`; }
function dateLabel(value: string) { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(value)); }

function CategoryIcon({ category }: { category: string }) {
  const props = { 'aria-hidden': true as const, fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, strokeWidth: 1.6, viewBox: '0 0 24 24' };
  if (category === 'elec') return <svg {...props}><path d="m13 2-8 12h6l-1 8 9-13h-6z" /></svg>;
  if (category === 'internet') return <svg {...props}><path d="M3 8a14 14 0 0 1 18 0M6 11a9 9 0 0 1 12 0M9 14a4 4 0 0 1 6 0M12 18h.01" /></svg>;
  if (category === 'loyer') return <svg {...props}><path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-6h6v6" /></svg>;
  if (category === 'courses') return <svg {...props}><path d="M3 4h2l2.2 11h10.9L21 8H6M9 19h.01M17 19h.01" /></svg>;
  if (category === 'menage') return <svg {...props}><path d="M9 3h6l1 3-1 2 2 11H7L9 8 8 6zM9 8h6M10 12h4" /></svg>;
  if (category === 'gaz') return <svg {...props}><path d="M9 4h6v3H9zM8 7h8l2 3v10H6V10zM9 13h6" /></svg>;
  return <svg {...props}><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></svg>;
}

export default function ExpensesPage() {
  const { profile, groups, activeGroup, setActiveGroup, setProfileOpen, setToast, refreshHome, setExpenseGroup } = useOutletContext<Context>();
  const [filter, setFilter] = useState<Filter>('all');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<Summary>({ totalApprovedCents: 0, counts: { all: 0, wait: 0, ok: 0, ko: 0 } });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [reasonExpense, setReasonExpense] = useState<Expense | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const groupId = activeGroup?.id ?? null;

  useEffect(() => {
    if (!groupId) { setExpenses([]); setSummary({ totalApprovedCents: 0, counts: { all: 0, wait: 0, ok: 0, ko: 0 } }); return; }
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError('');
      try {
        const [listResponse, summaryResponse] = await Promise.all([
          fetch(`/api/groups/${encodeURIComponent(groupId!)}/expenses?status=${filter}`, { credentials: 'same-origin', signal: controller.signal }),
          fetch(`/api/groups/${encodeURIComponent(groupId!)}/expenses/summary`, { credentials: 'same-origin', signal: controller.signal }),
        ]);
        const [list, stats] = await Promise.all([listResponse.json(), summaryResponse.json()]) as [{ expenses?: Expense[]; error?: string }, Summary & { error?: string }];
        if (!listResponse.ok || !list.expenses) throw new Error(list.error ?? 'Impossible de charger les dépenses.');
        if (!summaryResponse.ok) throw new Error(stats.error ?? 'Impossible de charger le résumé des dépenses.');
        setExpenses(list.expenses); setSummary(stats); setExpanded(null);
      } catch (loadError) { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Une erreur est survenue.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [groupId, filter, retry]);

  const emptyCopy = useMemo(() => ({
    all: ['Pas encore de dépense', 'Ajoute la première avec le bouton +.'],
    wait: ['Rien en attente', 'Toutes les dépenses ont été traitées.'],
    ok: ['Aucune dépense validée', 'Elles apparaîtront ici dès que tes colocs les acceptent.'],
    ko: ['Aucune dépense refusée', "Tant mieux, tout le monde est d'accord."],
  }[filter]), [filter]);

  async function action(url: string, method: string, body: object | undefined, success: string) {
    setBusy(true);
    try {
      const response = await fetch(url, { method, credentials: 'same-origin', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Impossible de terminer cette action.');
      setToast(success); setReasonExpense(null); setReason(''); setRetry((value) => value + 1); refreshHome();
    } catch (actionError) { setToast(actionError instanceof Error ? actionError.message : 'Une erreur est survenue.'); }
    finally { setBusy(false); }
  }

  async function reject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!reasonExpense) return;
    await action(`/api/expenses/${encodeURIComponent(reasonExpense.id)}/reject`, 'POST', { reason }, 'Dépense refusée.');
  }

  return <div className="home-app">
    <AppHeader displayName={profile.display_name} groups={groups} activeGroupId={groupId} onSelectGroup={(id) => { const group = groups.find((item) => item.id === id); if (group) { localStorage.setItem('kifkif.activeGroup', id); setActiveGroup(group); } }} onOpenProfile={() => setProfileOpen(true)} />
    <main className="home-scroll expenses-scroll">
      <section className="expenses-heading"><h1>Dépenses du groupe</h1><p>{money(summary.totalApprovedCents)} de dépenses validées au total</p></section>
      {!groupId ? <div className="empty-frame"><strong>Aucune coloc sélectionnée</strong><p>Crée ou rejoins une coloc pour voir ses dépenses.</p></div> : <>
        <div aria-label="Filtrer les dépenses par statut" className="expense-filters" role="group">
          {filters.map((item) => <button aria-pressed={filter === item.id} className={`expense-filter${filter === item.id ? ' is-active' : ''}`} key={item.id} onClick={() => setFilter(item.id)} type="button">{item.label}{item.id !== 'all' && <span>{summary.counts[item.id]}</span>}</button>)}
        </div>
        {loading ? <div aria-label="Chargement des dépenses" className="expense-skeletons"><i /><i /><i /></div> : error ? <section className="home-error" role="alert"><h1>Impossible de charger les dépenses</h1><p>{error}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)} type="button">Réessayer</button></section> : expenses.length === 0 ? <div className="empty-frame"><span aria-hidden="true" className="empty-frame-icon"><svg fill="none" viewBox="0 0 24 24"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L9.5 21 7 19.5 5 21zM8 8h8M8 12h8M8 16h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg></span><strong>{emptyCopy[0]}</strong><p>{emptyCopy[1]}</p></div> : <section aria-label="Liste des dépenses" className="expense-list-card">
          {expenses.map((expense) => <article className="expense-entry" key={expense.id}>
            <button aria-expanded={expanded === expense.id} className="expense-row" onClick={() => setExpanded(expanded === expense.id ? null : expense.id)} type="button">
              <span className="expense-category-icon"><CategoryIcon category={expense.category} /></span>
              <span className="expense-row-main"><strong>{expense.title}</strong><small>Payé par {expense.payer.name.split(' ')[0]} · {dateLabel(expense.createdAt)}</small></span>
              <span className="expense-row-amount"><strong>{money(expense.amountCents)}</strong><small className={`status-pill status-${expense.status}`}>{statusLabels[expense.status]}</small></span>
            </button>
            {expanded === expense.id && <div className="expense-detail">
              {expense.shares.map((share) => <div className="expense-share-detail" key={share.id}><span>{share.name}{share.weight > 1 ? ` · ${share.weight} parts` : ''}<small className={`share-response ${share.id === expense.payer.id ? 'is-payer' : share.response === 'accepted' ? 'is-accepted' : share.response === 'rejected' ? 'is-rejected' : 'is-waiting'}`}>{share.id === expense.payer.id ? 'a payé' : share.response === 'accepted' ? 'a accepté' : share.response === 'rejected' ? 'a refusé' : 'doit valider'}</small></span><strong>{money(share.amountCents)}</strong></div>)}
              {expense.rejectReason && <p className="expense-reason">Motif du refus : « {expense.rejectReason} »</p>}
              {expense.receiptUrl ? <button className="expense-receipt-button" onClick={() => setReceipt(expense.receiptUrl)} type="button"><img alt="Justificatif de la dépense" src={expense.receiptUrl} /></button> : <p className="expense-no-receipt">Pas de justificatif joint.</p>}
              {expense.status !== 'approved' && expense.payer.id === profile.id && <div className="expense-detail-actions"><button className="button button-danger-outline" disabled={busy} onClick={() => { if (window.confirm('Supprimer cette dépense ?')) void action(`/api/expenses/${encodeURIComponent(expense.id)}`, 'DELETE', undefined, 'Dépense supprimée.'); }} type="button">Supprimer</button>{expense.status === 'rejected' && <button className="button button-secondary" disabled={busy} onClick={() => setExpenseGroup({ id: groupId!, userId: profile.id, initialExpense: { id: expense.id, title: expense.title, category: expense.category, amountCents: expense.amountCents, shares: expense.shares.map(({ id, weight }) => ({ id, weight })) } })} type="button">Corriger et renvoyer</button>}</div>}
              {expense.status === 'pending' && expense.payer.id !== profile.id && expense.shares.some((share) => share.id === profile.id && share.response === null) && <div className="expense-detail-actions"><button className="button button-primary" disabled={busy} onClick={() => void action(`/api/expenses/${encodeURIComponent(expense.id)}/approve`, 'POST', undefined, 'Dépense acceptée.')} type="button">Accepter</button><button className="button button-danger-outline" disabled={busy} onClick={() => { setReasonExpense(expense); setReason(''); }} type="button">Refuser</button></div>}
            </div>}
          </article>)}
        </section>}
      </>}
    </main>
    {reasonExpense && <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setReasonExpense(null); }}><section aria-labelledby="expense-reject-title" aria-modal="true" className="home-sheet" role="dialog"><div className="sheet-topbar"><span className="sheet-handle" /><button aria-label="Fermer" className="sheet-close" onClick={() => setReasonExpense(null)} type="button">×</button></div><h2 id="expense-reject-title">Refuser cette dépense</h2><form onSubmit={(event) => void reject(event)}><label className="sheet-field">Pourquoi ?<textarea maxLength={200} minLength={3} onChange={(event) => setReason(event.target.value)} required value={reason} /></label><button className="button button-outline-danger" disabled={busy || reason.trim().length < 3} type="submit">Confirmer le refus</button></form></section></div>}
    {receipt && <div className="receipt-lightbox" onClick={() => setReceipt(null)} role="presentation"><button aria-label="Fermer le justificatif" onClick={() => setReceipt(null)} type="button">×</button><img alt="Justificatif agrandi" onClick={(event) => event.stopPropagation()} src={receipt} /></div>}
  </div>;
}
