type EmptyStateIcon = 'check' | 'receipt' | 'arrows' | 'people' | 'expense';

type EmptyStateProps = {
  icon: EmptyStateIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

function Icon({ name }: { name: EmptyStateIcon }) {
  const props = {
    'aria-hidden': true as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.6,
    viewBox: '0 0 24 24',
  };
  if (name === 'check') return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></svg>;
  if (name === 'receipt') return <svg {...props}><path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6L9.5 21 7 19.4 5 21z" /><path d="M8 8h8M8 12h8M8 16h4" /></svg>;
  if (name === 'arrows') return <svg {...props}><path d="M4 8h15l-3-3M20 16H5l3 3" /></svg>;
  if (name === 'people') return <svg {...props}><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2" /></svg>;
  return <svg {...props}><path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6L9.5 21 7 19.4 5 21z" /><path d="M8 8h8M8 12h8M8 16h4" /></svg>;
}

export default function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="empty-frame">
      <span className="empty-frame-icon"><Icon name={icon} /></span>
      <strong>{title}</strong>
      <p>{description}</p>
      {actionLabel && onAction && <button className="empty-frame-action" onClick={onAction} type="button">{actionLabel}</button>}
    </div>
  );
}
