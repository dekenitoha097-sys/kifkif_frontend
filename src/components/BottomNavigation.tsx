import { NavLink } from 'react-router-dom';

type NavigationTab = 'home' | 'expenses' | 'settle' | 'roommates';

function NavigationIcon({ name }: { name: NavigationTab }) {
  const iconProps = {
    'aria-hidden': true as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.7,
    viewBox: '0 0 24 24',
  };

  if (name === 'home') {
    return <svg {...iconProps}><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></svg>;
  }
  if (name === 'expenses') {
    return <svg {...iconProps}><path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6L9.5 21 7 19.4 5 21z" /><path d="M8 8h8M8 12h8M8 16h4" /></svg>;
  }
  if (name === 'settle') {
    return <svg {...iconProps}><path d="M4 8h15l-3-3M20 16H5l3 3" /></svg>;
  }
  return <svg {...iconProps}><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M16 4.2a3.5 3.5 0 0 1 0 6.6M17 14h.5a4.5 4.5 0 0 1 4.5 4.5V20" /></svg>;
}

const tabs: { id: NavigationTab; label: string; to: string }[] = [
  { id: 'home', label: 'Accueil', to: '/' },
  { id: 'expenses', label: 'Dépenses', to: '/depenses' },
  { id: 'settle', label: 'Régler', to: '/regler' },
  { id: 'roommates', label: 'Coloc', to: '/coloc' },
];

export default function BottomNavigation({ onAddClick, pendingCount }: { onAddClick: () => void; pendingCount: number }) {
  return (
    <nav className="mobile-navigation" aria-label="Navigation principale">
      <div className="mobile-navigation-grid">
        {tabs.slice(0, 2).map((tab) => (
          <NavLink
            aria-label={tab.label}
            className={({ isActive }) => `mobile-navigation-tab${isActive ? ' is-active' : ''}`}
            end={tab.id === 'home'}
            key={tab.id}
            to={tab.to}
          >
            <NavigationIcon name={tab.id} />
            <span>{tab.label}</span>
            {tab.id === 'home' && pendingCount > 0 && <span className="navigation-badge">{pendingCount}</span>}
          </NavLink>
        ))}

        <button aria-label="Ajouter une dépense" className="mobile-navigation-add" onClick={onAddClick} type="button">
          <svg aria-hidden="true" fill="none" viewBox="0 0 28 28">
            <path d="M14 5v18M5 14h18" stroke="currentColor" strokeLinecap="round" strokeWidth="2.8" />
          </svg>
        </button>

        {tabs.slice(2).map((tab) => (
          <NavLink
            aria-label={tab.label}
            className={({ isActive }) => `mobile-navigation-tab${isActive ? ' is-active' : ''}`}
            key={tab.id}
            to={tab.to}
          >
            <NavigationIcon name={tab.id} />
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}