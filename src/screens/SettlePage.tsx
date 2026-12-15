import EmptyState from '../components/EmptyState';
import PageShell from '../components/PageShell';

export default function SettlePage() {
  return (
    <PageShell
      eyebrow="COLOC"
      title="Régler les comptes"
      description="Consulte les soldes et le plan de remboursement optimisé."
    >
      <section className="page-section">
        <EmptyState icon="arrows" title="Rien à régler" description="Tu ne dois rien et personne ne te doit rien." />
      </section>
    </PageShell>
  );
}