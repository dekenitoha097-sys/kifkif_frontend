import { useEffect, useRef, useState } from 'react';

export type GroupAction = 'create' | 'join';
export type GroupSummary = { id: string; name: string; inviteCode: string; memberCount: number };

type GroupActionSheetProps = {
  action: GroupAction;
  onClose: () => void;
  onSuccess: (group: GroupSummary) => void;
};

export default function GroupActionSheet({ action, onClose, onSuccess }: GroupActionSheetProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => inputRef.current?.focus());
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const joining = action === 'join';
      const response = await fetch(joining ? '/api/groups/join' : '/api/groups', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(joining ? { code } : { name }),
      });
      const data = await response.json() as { group?: Partial<GroupSummary> & { inviteCode?: string }; error?: string };
      if (!response.ok || !data.group?.id) {
        const messages: Record<string, string> = {
          CODE_NOT_FOUND: 'Code introuvable',
          GROUP_FULL: 'Cette coloc a atteint sa limite de 8 membres.',
          INVALID_GROUP_NAME: 'Le nom doit contenir de 1 à 60 caractères.',
          INVALID_INVITE_CODE: 'Vérifie le code à 6 caractères.',
        };
        throw new Error(messages[data.error ?? ''] ?? data.error ?? 'Impossible de terminer cette action.');
      }
      onSuccess({
        id: data.group.id,
        name: data.group.name ?? name,
        inviteCode: data.group.inviteCode ?? '',
        memberCount: data.group.memberCount ?? 1,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="group-action-title" aria-modal="true" className="home-sheet" role="dialog" tabIndex={-1}>
        <div className="sheet-topbar">
          <div className="sheet-handle" />
          <button aria-label="Fermer" className="sheet-close" onClick={onClose} type="button">
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>
          </button>
        </div>
        <form onSubmit={submit}>
          <h2 id="group-action-title">{action === 'create' ? 'Créer un groupe' : 'Rejoindre une coloc'}</h2>
          <label className="sheet-field" htmlFor="group-action-input">
            {action === 'create' ? 'Nom de la coloc' : "Code d'invitation"}
            <input
              autoCapitalize={action === 'join' ? 'characters' : undefined}
              autoFocus
              id="group-action-input"
              maxLength={action === 'create' ? 60 : 6}
              onChange={(event) => action === 'create'
                ? setName(event.target.value)
                : setCode(event.target.value.replace(/\s/g, '').toUpperCase())}
              placeholder={action === 'create' ? 'Ex. Coloc Agdal' : 'ABC234'}
              ref={inputRef}
              required
              value={action === 'create' ? name : code}
            />
          </label>
          {error && <p className="sheet-error" role="alert">{error}</p>}
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? 'En cours…' : action === 'create' ? 'Créer le groupe' : 'Rejoindre'}
          </button>
        </form>
      </section>
    </div>
  );
}
