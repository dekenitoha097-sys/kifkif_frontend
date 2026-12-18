import { useEffect, useRef, useState } from 'react';

type GroupMember = { id: string; displayName: string; avatarColor: string };
type MembersResponse = { members?: GroupMember[]; error?: string };
type NewExpenseSheetProps = {
  groupId: string;
  currentUserId: string;
  onClose: () => void;
  onCreated: (message: string) => void;
  onToast: (message: string) => void;
  initialExpense?: { id: string; title: string; category: string; amountCents: number; shares: { id: string; weight: number }[] };
};

const categories = [
  { id: 'elec', label: 'Eau / électricité' },
  { id: 'courses', label: 'Courses' },
  { id: 'loyer', label: 'Loyer' },
  { id: 'internet', label: 'Internet' },
  { id: 'gaz', label: 'Gaz butane' },
  { id: 'menage', label: 'Ménage' },
  { id: 'autre', label: 'Autre' },
];

function parseAmount(value: string) {
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(value.trim().replace(/\s/g, ''));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

function formatMoney(cents: number) {
  return `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;
}

function calculateShares(amountCents: number | null, members: GroupMember[], weights: Record<string, number>) {
  if (amountCents === null) return new Map<string, number>();
  const participants = members
    .map((member, index) => ({ member, index, weight: weights[member.id] ?? 0 }))
    .filter((entry) => entry.weight > 0);
  const totalWeight = participants.reduce((total, entry) => total + entry.weight, 0);
  if (totalWeight === 0) return new Map<string, number>();

  const shares = participants.map((entry) => {
    const weightedCents = amountCents * entry.weight;
    return {
      ...entry,
      cents: Math.floor(weightedCents / totalWeight),
      remainder: weightedCents % totalWeight,
    };
  });
  let remainderCents = amountCents - shares.reduce((total, entry) => total + entry.cents, 0);
  for (const entry of [...shares].sort((left, right) => right.remainder - left.remainder || left.index - right.index)) {
    if (remainderCents === 0) break;
    entry.cents += 1;
    remainderCents -= 1;
  }
  return new Map(shares.map((entry) => [entry.member.id, entry.cents]));
}

async function compressReceipt(file: File) {
  if (file.size > 12 * 1024 * 1024) throw new Error('Photo trop volumineuse.');
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    image.close();
    throw new Error('Impossible de préparer cette photo.');
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Impossible de préparer cette photo.')), 'image/jpeg', 0.7);
  });
  return new File([blob], 'justificatif.jpg', { type: 'image/jpeg' });
}

export default function NewExpenseSheet({ groupId, currentUserId, onClose, onCreated, onToast, initialExpense }: NewExpenseSheetProps) {
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('elec');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const descriptionRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!initialExpense) return;
    setTitle(initialExpense.title);
    setCategory(initialExpense.category);
    setAmount((initialExpense.amountCents / 100).toFixed(2).replace('.', ','));
    setWeights(Object.fromEntries(initialExpense.shares.map((share) => [share.id, share.weight])));
  }, [initialExpense]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => descriptionRef.current?.focus());
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadMembers() {
      setLoadingMembers(true);
      try {
        const response = await fetch(`/api/groups/${encodeURIComponent(groupId)}/members`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        const data = await response.json() as MembersResponse;
        if (!response.ok || !data.members) throw new Error(data.error ?? 'Impossible de charger les membres.');
        setMembers(data.members);
        const initialWeights = initialExpense ? Object.fromEntries(initialExpense.shares.map((share) => [share.id, share.weight])) : {};
        setWeights(Object.fromEntries(data.members.map((member) => [member.id, initialWeights[member.id] ?? 1])));
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : 'Impossible de charger les membres.');
      } finally {
        if (!controller.signal.aborted) setLoadingMembers(false);
      }
    }
    void loadMembers();
    return () => controller.abort();
  }, [groupId, initialExpense]);

  useEffect(() => () => {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
  }, [receiptPreview]);

  const amountCents = parseAmount(amount);
  const calculatedShares = calculateShares(amountCents, members, weights);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!title.trim()) {
      descriptionRef.current?.focus();
      return;
    }
    if (amountCents === null || amountCents <= 0 || amountCents > 10000000) {
      onToast('Montant invalide');
      return;
    }
    if (!Object.values(weights).some((weight) => weight > 0)) {
      onToast('Au moins une personne doit participer');
      return;
    }
    if (loadingMembers || members.length < 2) {
      onToast("Invite d'abord tes colocs");
      return;
    }

    setSubmitting(true);
    try {
      let response: Response;
      if (initialExpense) {
        response = await fetch(`/api/expenses/${encodeURIComponent(initialExpense.id)}`, {
          method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: title.trim(), amountCents, category, weights }),
        });
      } else {
        const formData = new FormData();
        formData.set('groupId', groupId);
        formData.set('title', title.trim());
        formData.set('amount', String(amountCents));
        formData.set('category', category);
        formData.set('weights', JSON.stringify(weights));
        if (receipt) formData.set('receipt', await compressReceipt(receipt));
        response = await fetch('/api/expenses', { method: 'POST', credentials: 'same-origin', body: formData });
      }
      const data = await response.json() as { expense?: { status: string }; status?: string; error?: string };
      if (!response.ok || (!initialExpense && !data.expense)) {
        const messages: Record<string, string> = {
          GROUP_MEMBERSHIP_REQUIRED: 'Tu ne fais pas partie de cette coloc.',
          INVITE_ROOMMATES_FIRST: "Invite d'abord tes colocs",
          SHARE_USER_NOT_IN_GROUP: 'Un participant ne fait pas partie de cette coloc.',
          INVALID_AMOUNT: 'Montant invalide',
          INVALID_RECEIPT: 'Le justificatif doit être une image JPEG de moins de 1 Mo.',
        };
        throw new Error(messages[data.error ?? ''] ?? data.error ?? 'Impossible d’envoyer la dépense.');
      }
      onCreated(initialExpense ? 'Dépense corrigée et renvoyée' : data.expense?.status === 'approved' ? 'Dépense ajoutée' : 'Envoyée à tes colocs pour validation');
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : 'Impossible d’envoyer la dépense.';
      onToast(message);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="expense-sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="new-expense-title" aria-modal="true" className="new-expense-sheet" role="dialog" tabIndex={-1}>
        <header className="expense-sheet-header">
          <h2 id="new-expense-title">{initialExpense ? 'Corriger la dépense' : 'Nouvelle dépense'}</h2>
          <button aria-label="Fermer" className="expense-sheet-close" onClick={onClose} type="button">
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
              <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
            </svg>
          </button>
        </header>

        <form className="new-expense-form" onSubmit={handleSubmit}>
          <label className="expense-field" htmlFor="expense-title">Description</label>
          <input
            autoComplete="off"
            id="expense-title"
            maxLength={80}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex. facture d'électricité"
            ref={descriptionRef}
            required
            value={title}
          />

          <label className="expense-field" htmlFor="expense-amount">Montant (DH)</label>
          <input
            id="expense-amount"
            inputMode="decimal"
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0,00"
            aria-required="true"
            value={amount}
          />

          <label className="expense-field" htmlFor="expense-category">Catégorie</label>
          <select id="expense-category" onChange={(event) => setCategory(event.target.value)} value={category}>
            {categories.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>

          <fieldset className="expense-share-fieldset">
            <legend>Partage par parts (0 = ne participe pas)</legend>
            {loadingMembers ? (
              <p className="expense-muted">Chargement des membres…</p>
            ) : error && members.length === 0 ? (
              <p className="expense-form-error" role="alert">{error}</p>
            ) : (
              <>
                <div className="expense-share-heading" aria-hidden="true">
                  <span>Coloc</span><span>Parts</span><span>Montant</span>
                </div>
                {members.map((member) => (
                  <div className="expense-share-row" key={member.id}>
                    <span className="expense-member-name">
                      {member.displayName}{member.id === currentUserId ? ' (toi, payeur)' : ''}
                    </span>
                    <input
                      aria-label={`Parts pour ${member.displayName}`}
                      max="20"
                      min="0"
                      onChange={(event) => setWeights((current) => ({ ...current, [member.id]: Number(event.target.value) }))}
                      step="1"
                      type="number"
                      value={weights[member.id] ?? 1}
                    />
                    <strong className="expense-share-amount">
                      {(weights[member.id] ?? 0) > 0 && amountCents !== null && amountCents > 0
                        ? formatMoney(calculatedShares.get(member.id) ?? 0)
                        : '—'}
                    </strong>
                  </div>
                ))}
              </>
            )}
          </fieldset>

          <label className="expense-field" htmlFor="expense-receipt">Justificatif (optionnel)</label>
          <input
            accept="image/*"
            className="visually-hidden"
            id="expense-receipt"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setReceipt(file);
              setReceiptPreview(file ? URL.createObjectURL(file) : '');
            }}
            ref={fileInputRef}
            type="file"
          />
          <button className="expense-receipt-picker" onClick={() => fileInputRef.current?.click()} type="button">
            {receiptPreview ? (
              <>
                <img alt="Aperçu du justificatif sélectionné" className="expense-receipt-preview" src={receiptPreview} />
                <span>Changer la photo</span>
              </>
            ) : <span>Ajouter une photo du ticket ou de la facture</span>}
          </button>

          {error && members.length > 0 && <p className="expense-form-error" role="alert">{error}</p>}
          <button className="button button-yellow expense-submit" disabled={submitting || loadingMembers || members.length < 2} type="submit">
            {submitting ? 'Envoi en cours…' : initialExpense ? 'Corriger et renvoyer' : 'Envoyer pour validation'}
          </button>
          <p className="expense-note">Tes colocs concernés devront l'accepter avant qu'elle compte dans les soldes.</p>
        </form>
      </section>
    </div>
  );
}
