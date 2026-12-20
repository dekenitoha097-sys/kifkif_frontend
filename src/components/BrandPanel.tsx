import KifKifLogo from './KifKifLogo';

export default function BrandPanel({ signedIn }: { signedIn: boolean }) {
  return (
    <aside className="brand-panel">
      <a className="brand-lockup" href="/" aria-label="KifKif, accueil">
        <KifKifLogo variant="lockup" theme="dark" size={40} />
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
        <span className="balance-art-icon"><KifKifLogo theme="dark" size={106} /></span>
        <span className="balance-caption">KIF · KIF</span>
      </div>

      <p className="brand-footer">Simplement juste, ensemble.</p>
    </aside>
  );
}
