import { useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../types';
import PaymentMethodPills from './PaymentMethodPills';

export type ProfileGroup = { id: string; name: string; memberCount: number };

type ProfileSheetProps = {
  profile: AuthUser;
  groups: ProfileGroup[];
  activeGroupId: string | null;
  onClose: () => void;
  onProfileUpdated: (profile: AuthUser) => void;
  onMethodsUpdated: (methods: string[]) => void;
  onSelectGroup: (groupId: string) => void;
  onLogout: () => void;
  onToast: (message: string) => void;
};

export default function ProfileSheet({
  profile,
  groups,
  activeGroupId,
  onClose,
  onProfileUpdated,
  onMethodsUpdated,
  onSelectGroup,
  onLogout,
  onToast,
}: ProfileSheetProps) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [phone, setPhone] = useState(profile.phone);
  const [methods, setMethods] = useState(profile.payment_means);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingMethods, setSavingMethods] = useState(false);
  const [error, setError] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => nameRef.current?.focus());
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSavingProfile(true);
    try {
      const response = await fetch('/api/me', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, phone }),
      });
      const data = await response.json() as { user?: { displayName: string; phone: string }; error?: string };
      if (!response.ok || !data.user) {
        const messages: Record<string, string> = {
          INVALID_DISPLAY_NAME: 'Le prénom doit contenir de 1 à 40 caractères.',
          INVALID_PHONE: 'Saisis un numéro valide de 6 à 20 caractères.',
        };
        throw new Error(messages[data.error ?? ''] ?? data.error ?? 'Impossible de mettre à jour le profil.');
      }
      onProfileUpdated({ ...profile, display_name: data.user.displayName, phone: data.user.phone });
      onToast('Profil mis à jour');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Une erreur est survenue.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function updateMethods(nextMethods: string[]) {
    const previousMethods = methods;
    setMethods(nextMethods);
    setSavingMethods(true);
    setError('');
    try {
      const response = await fetch('/api/me/payment-methods', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ methods: nextMethods }),
      });
      const data = await response.json() as { methods?: string[]; error?: string };
      if (!response.ok || !data.methods) throw new Error(data.error ?? 'Impossible de mettre à jour les moyens de paiement.');
      onMethodsUpdated(data.methods);
      onToast('Profil mis à jour');
    } catch (saveError) {
      setMethods(previousMethods);
      setError(saveError instanceof Error ? saveError.message : 'Une erreur est survenue.');
    } finally {
      setSavingMethods(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="profile-sheet-title" aria-modal="true" className="profile-sheet" role="dialog" tabIndex={-1}>
        <header className="profile-sheet-heading">
          <h2 id="profile-sheet-title">Mon profil</h2>
          <button aria-label="Fermer" className="sheet-close" onClick={onClose} type="button">
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>
          </button>
        </header>

        <div className="profile-sheet-scroll">
          <header className="profile-identity">
            <span aria-hidden="true" className="profile-large-avatar">{profile.display_name.trim().slice(0, 2).toLocaleUpperCase('fr-FR')}</span>
            <div>
              <h3>{profile.display_name}</h3>
              <p>{profile.phone}</p>
            </div>
          </header>

          <section className="profile-section">
            <h3>Mes informations</h3>
            <form className="profile-form" onSubmit={saveProfile}>
              <label className="sheet-field" htmlFor="profile-name">Prénom
                <input autoComplete="given-name" id="profile-name" maxLength={40} onChange={(event) => setDisplayName(event.target.value)} ref={nameRef} required value={displayName} />
              </label>
              <label className="sheet-field" htmlFor="profile-phone">Téléphone
                <input autoComplete="tel" id="profile-phone" inputMode="tel" maxLength={20} onChange={(event) => setPhone(event.target.value)} pattern="[0-9+() .-]{6,20}" required value={phone} />
              </label>
              {error && <p className="sheet-error" role="alert">{error}</p>}
              <button className="button button-yellow" disabled={savingProfile} type="submit">{savingProfile ? 'Enregistrement…' : 'Enregistrer'}</button>
            </form>
          </section>

          <section className="profile-section">
            <h3>Mes moyens de paiement</h3>
            <PaymentMethodPills disabled={savingMethods} onChange={(nextMethods) => void updateMethods(nextMethods)} selected={methods} />
          </section>

          <section className="profile-section">
            <h3>Mes groupes</h3>
            {groups.length === 0 ? <p className="profile-muted">Aucun groupe pour le moment.</p> : (
              <div className="profile-groups">
                {groups.map((group) => (
                  <button className="profile-group-row" key={group.id} onClick={() => onSelectGroup(group.id)} type="button">
                    <span><strong>{group.name}</strong><small>{group.memberCount} membre{group.memberCount === 1 ? '' : 's'}</small></span>
                    {group.id === activeGroupId && <span className="active-group-badge">actif</span>}
                  </button>
                ))}
              </div>
            )}
          </section>

          <button className="profile-logout" onClick={onLogout} type="button">Se déconnecter</button>
        </div>
      </section>
    </div>
  );
}
