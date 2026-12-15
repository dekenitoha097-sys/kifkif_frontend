function BalanceMark({ large = false }: { large?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={large ? 'balance-mark balance-mark-large' : 'balance-mark'}
      viewBox="0 0 34 34"
    >
      <rect width="34" height="34" rx="10" fill="currentColor" />
      <g
        fill="none"
        stroke="#00543a"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M17 7v19M11.5 26h11M7 11h20M9 11l-3.5 8M9 11l3.5 8M25 11l-3.5 8M25 11l3.5 8" />
        <path d="M4.5 19h9a4.5 4.5 0 0 1-9 0zM20.5 19h9a4.5 4.5 0 0 1-9 0z" fill="#fff" />
        <circle cx="17" cy="7" r="1.8" fill="#00543a" />
      </g>
    </svg>
  );
}

export default function BrandPanel({ signedIn }: { signedIn: boolean }) {
  return (
    <aside className="brand-panel">
      <a className="brand-lockup" href="/" aria-label="KifKif, accueil">
        <span className="brand-icon"><BalanceMark /></span>
        <span>KifKif</span>
      </a>

      <div className="brand-message">
        <p className="eyebrow">LES COMPTES DE LA COLOC</p>
        <h1>{signedIn ? 'Content de te retrouver.' : 'La coloc, à parts égales.'}</h1>
        <p className="brand-description">
          {signedIn
            ? 'Ton espace est prêt. Tu es connecté à KifKif.'
            : 'Les dépenses partagées, les comptes clairs et chacun à sa place.'}
        </p>
      </div>

      <div className="balance-art" aria-hidden="true">
        <span className="balance-orbit balance-orbit-back" />
        <span className="balance-orbit balance-orbit-front" />
        <span className="balance-art-icon"><BalanceMark large /></span>
        <span className="balance-caption">KIF · KIF</span>
      </div>

      <p className="brand-footer">Simplement juste, ensemble.</p>
    </aside>
  );
}