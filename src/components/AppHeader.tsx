type HeaderGroup = { id: string; name: string };

type AppHeaderProps = {
  displayName: string;
  groups: HeaderGroup[];
  activeGroupId: string | null;
  avatarColor?: string;
  onSelectGroup: (groupId: string) => void;
  onOpenProfile: () => void;
};

export default function AppHeader({
  displayName,
  groups,
  activeGroupId,
  avatarColor = 'green',
  onSelectGroup,
  onOpenProfile,
}: AppHeaderProps) {
  return (
    <header className="home-header">
      <a className="home-brand" href="/" aria-label="KifKif, accueil">
        <span className="home-brand-icon">
          <svg aria-hidden="true" fill="none" viewBox="0 0 34 34">
            <path d="M17 7v19M11.5 26h11M7 11h20M9 11l-3.5 8M9 11l3.5 8M25 11l-3.5 8M25 11l3.5 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
            <path d="M4.5 19h9a4.5 4.5 0 0 1-9 0zM20.5 19h9a4.5 4.5 0 0 1-9 0z" fill="#fff" stroke="#003e29" strokeLinejoin="round" strokeWidth="1.4" />
          </svg>
        </span>
        <span>KifKif</span>
      </a>
      {groups.length > 0 && (
        <label className="group-select-wrap">
          <span className="visually-hidden">Coloc active</span>
          <select aria-label="Coloc active" onChange={(event) => onSelectGroup(event.target.value)} value={activeGroupId ?? ''}>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
          <span aria-hidden="true" className="select-chevron">⌄</span>
        </label>
      )}
      <button
        aria-label="Ouvrir mon profil"
        className={`home-avatar avatar-${avatarColor} header-profile-button`}
        onClick={onOpenProfile}
        type="button"
      >
        {displayName.trim().slice(0, 2).toLocaleUpperCase('fr-FR')}
      </button>
    </header>
  );
}
