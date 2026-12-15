import { Link } from 'react-router-dom';
import PageShell from '../components/PageShell';

export default function NewExpensePage() {
  return (
    <PageShell
      eyebrow="DÉPENSES"
      title="Nouvelle dépense"
      description="Déclare une dépense commune pour la partager avec ta coloc."
    >
      <section className="page-section">
        <p className="empty-state">La création de dépense sera disponible avec la connexion aux groupes et à l’API.</p>
        <Link className="text-link" to="/depenses">Retour aux dépenses</Link>
      </section>
    </PageShell>
  );
}