import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import PageShell from '../components/PageShell';

export default function ExpensesPage() {
  return (
    <PageShell
      eyebrow="COLOC"
      title="Dépenses"
      description="Retrouve les dépenses partagées et leur validation."
    >
      <div className="page-actions">
        <Link className="primary-button" to="/depenses/nouvelle">Nouvelle dépense</Link>
      </div>
      <section className="page-section">
        <EmptyState icon="expense" title="Aucune dépense pour le moment" description="Les dépenses du groupe s’afficheront ici dès qu’elles seront disponibles." />
      </section>
    </PageShell>
  );
}