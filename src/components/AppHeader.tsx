import KifKifLogo from './KifKifLogo';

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
        <KifKifLogo variant="lockup" theme="dark" size={27} />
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
