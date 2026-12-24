import { FC } from 'react';

export type Tab = 'calculator' | 'recipes' | 'saved' | 'nerd';

interface Props {
  active: Tab;
  onChange: (tab: Tab) => void;
}

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function CalcIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="12" x2="8.01" y2="12" />
      <line x1="12" y1="12" x2="12.01" y2="12" />
      <line x1="16" y1="12" x2="16.01" y2="12" />
      <line x1="8" y1="16" x2="8.01" y2="16" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
      <line x1="16" y1="16" x2="16.01" y2="16" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function BookmarkIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
    </svg>
  );
}

function FlaskIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M9 3h6" />
      <path d="M10 3v5l-5 9a1 1 0 0 0 .9 1.5h12.2a1 1 0 0 0 .9-1.5L14 8V3" />
      <line x1="8.5" y1="13" x2="15.5" y2="13" />
    </svg>
  );
}


const TABS: { id: Tab; label: string; Icon: FC }[] = [
  { id: 'calculator', label: 'Calculator', Icon: CalcIcon },
  { id: 'recipes', label: 'Recipe', Icon: BookIcon },
  { id: 'saved', label: 'Saved', Icon: BookmarkIcon },
  { id: 'nerd', label: 'Nerd Mode', Icon: FlaskIcon },
];

export default function Navigation({ active, onChange }: Props) {
  return (
    <nav className="bottom-nav">
      <div className="nav-brand">
        <img src={`${import.meta.env.BASE_URL}logo192.png`} alt="" className="nav-brand-icon" />
        <span className="nav-brand-name">Pizzacalc</span>
      </div>
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          className={active === id ? 'nav-item active' : 'nav-item'}
          aria-current={active === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          <span className="nav-icon"><Icon /></span>
          <span className="nav-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
