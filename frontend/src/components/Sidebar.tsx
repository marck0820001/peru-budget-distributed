import { Icon } from './Icons';

export type Page = 'dashboard' | 'training' | 'history' | 'infrastructure' | 'impact';

const sections: { page: Page; label: string; icon: 'dashboard' | 'cpu' | 'clock' | 'database' | 'globe' }[] = [
  { page: 'dashboard', label: 'Resumen general', icon: 'dashboard' },
  { page: 'training', label: 'Entrenamiento ML', icon: 'cpu' },
  { page: 'history', label: 'Historial y reportes', icon: 'clock' },
  { page: 'infrastructure', label: 'Infraestructura', icon: 'database' },
  { page: 'impact', label: 'Impacto social', icon: 'globe' }
];

export function Sidebar({ page, onNavigate, open, onClose }: {
  page: Page; onNavigate: (next: Page) => void; open: boolean; onClose: () => void;
}) {
  return <>
    {open && <button className="sidebar-backdrop" aria-label="Cerrar menú" onClick={onClose}/>}
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <span className="brand-mark">P<span>B</span></span>
        <div><strong>PeruBudget</strong><span>Distributed Intelligence</span></div>
        <button className="sidebar-close" aria-label="Cerrar navegación" onClick={onClose}><Icon name="close"/></button>
      </div>
      <div className="sidebar-group-label">PLATAFORMA</div>
      <nav aria-label="Navegación principal" className="sidebar-nav">
        {sections.map(item => <button key={item.page} type="button" className={`nav-item ${page === item.page ? 'nav-item-active' : ''}`}
          aria-current={page === item.page ? 'page' : undefined}
          onClick={() => { onNavigate(item.page); onClose(); }}>
          <Icon name={item.icon}/><span>{item.label}</span>
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-help"><span className="sidebar-help-icon"><Icon name="layers" size={21}/></span>
          <strong>Motor distribuido</strong><span>Go · TCP · K-Means</span>
        </div>
        <a href="https://github.com/marck0820001/peru-budget-distributed" target="_blank" rel="noreferrer" className="sidebar-github">
          Repositorio GitHub <Icon name="arrow" size={15}/>
        </a>
        <span className="sidebar-version">UPC · CC65 · TB2 2026-20</span>
      </div>
    </aside>
  </>;
}
