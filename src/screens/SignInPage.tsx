import { useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import BrandPanel from '../components/BrandPanel';
import type { AuthResponse, AuthUser } from '../types';

export default function SignInPage({ onSuccess }: { onSuccess: (user: AuthUser) => void }) {
  const location = useLocation();
  const [mode, setMode] = useState<'signup' | 'login'>(() =>
    new URLSearchParams(location.search).get('mode') === 'login' ? 'login' : 'signup',
  );
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setSubmitting(true);

    try {
      const login = mode === 'login';
      const response = await fetch(login ? '/api/auth/login' : '/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(login ? { email, phone } : { display_name: displayName, email, phone, consent }),
      });
      const data = (await response.json()) as AuthResponse;

      if (!response.ok || !data.user) {
        const messages: Record<string, string> = {
          ACCOUNT_EXISTS: 'Cette adresse a déjà un compte. Connecte-toi avec ton adresse e-mail et ton téléphone.',
          INVALID_DISPLAY_NAME: 'Saisis un prénom de 1 à 40 caractères.',
          INVALID_EMAIL: 'Vérifie le format de ton adresse e-mail.',
          INVALID_PHONE: 'Saisis un numéro de téléphone valide.',
          CONSENT_REQUIRED: 'Ton consentement est nécessaire pour créer le compte.',
          INVALID_CREDENTIALS: 'Adresse e-mail ou téléphone incorrect.',
          LOGIN_RATE_LIMITED: 'Trop de tentatives. Réessaie dans 15 minutes.',
        };
        setErrorMessage(messages[data.error ?? ''] ?? 'Impossible de créer le compte. Réessaie dans un instant.');
        return;
      }

      onSuccess(data.user);
    } catch {
      setErrorMessage('Le serveur ne répond pas. Vérifie que le backend est lancé, puis réessaie.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <BrandPanel signedIn={false} />
      <section className="content-panel" aria-live="polite">
        <div className="form-wrap">
          <div className="form-heading">
            <p className="eyebrow">BIENVENUE CHEZ KIFKIF</p>
            <h2>{mode === 'signup' ? 'Créer ton compte' : 'Se reconnecter'}</h2>
            <p className="form-intro">{mode === 'signup'
              ? 'Quelques informations et tu es prêt à rejoindre ta coloc.'
              : 'Saisis l’adresse e-mail et le téléphone associés à ton compte.'}</p>
          </div>

          <form className="signup-form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <label className="field">
                <span>Prénom</span>
                <input autoComplete="given-name" maxLength={40} minLength={1} name="display_name"
                  onChange={(event) => setDisplayName(event.target.value)} placeholder="Ex. Amina" required value={displayName} />
              </label>
            )}

            <label className="field">
              <span>Adresse e-mail</span>
              <input autoComplete="email" maxLength={254} name="email"
                onChange={(event) => setEmail(event.target.value)} placeholder="toi@exemple.com" required type="email" value={email} />
            </label>

            <label className="field">
              <span>Téléphone</span>
              <input autoComplete="tel" inputMode="tel" maxLength={20} name="phone"
                onChange={(event) => setPhone(event.target.value)} pattern="[0-9+() .-]{6,20}"
                placeholder="06 00 00 00 00" required type="tel" value={phone} />
            </label>

            {mode === 'signup' && (
              <label className="consent-row">
                <input checked={consent} onChange={(event) => setConsent(event.target.checked)} required type="checkbox" />
                <span>J’accepte que KifKif enregistre mes informations et mes dépenses pour partager les comptes avec les membres de ma coloc.</span>
              </label>
            )}

            {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

            <button className="primary-button" disabled={submitting} type="submit">
              {submitting ? (mode === 'signup' ? 'Création en cours…' : 'Connexion…') : (mode === 'signup' ? 'Créer et me connecter' : 'Se reconnecter')}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <button className="auth-mode-switch" onClick={() => { setErrorMessage(''); setMode(mode === 'signup' ? 'login' : 'signup'); }} type="button">
            {mode === 'signup' ? 'Déjà un compte ? Se reconnecter' : 'Pas encore de compte ? Créer un compte'}
          </button>

          <p className="form-note">{mode === 'signup'
            ? 'Ta session restera active sur cet appareil.'
            : 'Connexion de démonstration : vérification avec ton e-mail et ton téléphone.'}</p>
        </div>

        <footer className="content-footer">
          <span>© KifKif</span>
          <span>Les comptes de la coloc, sans prise de tête.</span>
        </footer>
      </section>
    </main>
  );
}