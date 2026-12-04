import { useEffect, useMemo, useRef, useState } from "react";
import "./ModulesHome.css";

/* Iconos de línea sin dependencias externas. */
const ICONS = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  clip: <><rect x="6" y="4" width="12" height="17" rx="2" /><path d="M9 4h6M9 12h6M9 16h4" /></>,
  pulse: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M16 13h2M3 10h18" /></>,
  coin: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9 10h5a2 2 0 010 4H9" /></>,
  bank: <path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />,
  sigma: <path d="M18 5H6l6 7-6 7h12" />,
  cart: <><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /><path d="M3 4h3l2 11h10l2-8H7" /></>,
  tag: <><path d="M4 12l8-8h8v8l-8 8z" /><circle cx="15" cy="9" r="1" /></>,
  box: <path d="M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8" />,
  book: <path d="M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM9 8h6" />,
  brief: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V4h6v3" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M18 15c2 1 3 3 3 5" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
  bars: <path d="M5 20V10M12 20V4M19 20v-7" />,
  dash: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="5" rx="1" /><rect x="13" y="11" width="8" height="10" rx="1" /><rect x="3" y="14" width="8" height="7" rx="1" /></>,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  pen: <path d="M4 20l4-1L20 7a2.8 2.8 0 00-4-4L4 16z" />,
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

/* Diseño de grupos. Solo se muestran los IDs habilitados por el ERP. */
export const DEFAULT_GROUPS = [
  {
    name: "Clínica", color: "#0F766E", tint: "#CCFBF1",
    modules: [
      { name: "Pacientes", desc: "Expedientes", icon: "user", id: "pacientes" },
      { name: "Citas", desc: "Agenda clínica", icon: "cal", id: "citas" },
      { name: "Atención clínica", desc: "Consultas", icon: "clip", id: "atencion_clinica" },
      { name: "Montekido", desc: "Agenda y terapias", icon: "pulse", id: "montekido" },
    ],
  },
  {
    name: "Finanzas", color: "#1D4ED8", tint: "#DBEAFE",
    modules: [
      { name: "Caja diaria", desc: "Ingresos", icon: "wallet", id: "caja" },
      { name: "Caja diaria Beta", desc: "Registro manual e informes clásicos", icon: "wallet", id: "caja_beta" },
      { name: "Caja chica", desc: "Gastos menores", icon: "coin", id: "caja_chica" },
      { name: "Bancos", desc: "Movimientos", icon: "bank", id: "bancos" },
      { name: "Contabilidad", desc: "Asientos", icon: "sigma", id: "contabilidad" },
      { name: "Compras", desc: "Gastos y CCF", icon: "cart", id: "compras" },
      { name: "Ventas", desc: "Cotizaciones y ventas", icon: "tag", id: "ventas" },
    ],
  },
  {
    name: "Operaciones", color: "#92400E", tint: "#FEF3C7",
    modules: [
      { name: "Inventario", desc: "Productos", icon: "box", id: "inventario" },
      { name: "Contactos", desc: "Clientes y proveedores", icon: "book", id: "contactos" },
      { name: "RRHH", desc: "Empleados", icon: "brief", id: "rrhh" },
    ],
  },
  {
    name: "Administración", color: "#5B21B6", tint: "#EDE9FE",
    modules: [
      { name: "Usuarios", desc: "Permisos", icon: "users", id: "usuarios" },
      { name: "Configuración", desc: "Ajustes", icon: "gear", id: "configuracion" },
      { name: "Reportes", desc: "Indicadores", icon: "bars", id: "reportes" },
      { name: "Dashboard", desc: "Resumen general", icon: "dash", id: "dashboard" },
      { name: "Catálogos", desc: "Listas maestras", icon: "list", id: "catalogos" },
      { name: "Firma electrónica", desc: "Firmar y autorizar", icon: "pen", id: "firma_electronica" },
    ],
  },
];

const normal = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DEFAULT_FAVORITES = ['pacientes', 'citas', 'caja', 'ventas'];

export function createDashboardGroups(modulos = [], info = {}) {
  const enabled = new Set(modulos.filter(id => typeof id === 'string' && id));
  const known = new Set(DEFAULT_GROUPS.flatMap(g => g.modules.map(m => m.id)));
  const groups = DEFAULT_GROUPS.map(g => ({...g, modules: g.modules
    .filter(m => enabled.has(m.id))
    .map(m => ({...m, name: info[m.id]?.nombre || m.name, desc: info[m.id]?.descripcion || m.desc}))}));
  const extra = [...enabled].filter(id => !known.has(id)).map(id => ({
    id, name: info[id]?.nombre || id.replace(/_/g, ' '), desc: info[id]?.descripcion || 'Módulo', icon: 'list',
  }));
  groups[1].modules.push(...extra.filter(m => m.id === 'deudas'));
  groups[3].modules.push(...extra.filter(m => m.id !== 'deudas'));
  return groups.filter(g => g.modules.length > 0);
}

export default function ModulesHome({ groups = [], onSelect, storageKey }) {
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState(() => {
    try {
      const stored = storageKey ? JSON.parse(localStorage.getItem(storageKey) || 'null') : null;
      return Array.isArray(stored) ? [...new Set(stored.filter(id => typeof id === 'string'))] : DEFAULT_FAVORITES;
    } catch { return DEFAULT_FAVORITES; }
  });
  const inputRef = useRef(null);
  const all = useMemo(() => groups.flatMap(g => g.modules), [groups]);
  const allowed = useMemo(() => new Set(all.map(m => m.id)), [all]);
  const q = normal(query.trim());
  const visibleGroups = useMemo(() => groups.map(g => ({...g,
    modules: g.modules.filter(m => !q || normal(`${m.name} ${m.desc} ${g.name}`).includes(q)),
  })).filter(g => g.modules.length), [groups, q]);
  const results = visibleGroups.flatMap(g => g.modules);
  const favModules = favorites.map(id => all.find(m => m.id === id)).filter(Boolean);

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey) {
        e.preventDefault(); inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(favorites)); } catch { /* Navegación disponible aunque el almacenamiento esté bloqueado. */ }
  }, [favorites, storageKey]);

  const open = m => { if (allowed.has(m.id)) onSelect?.(m); };
  const toggleFavorite = id => setFavorites(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);
  return (
    <div className="erp-modules-home">
      <div className="mh-head">
        <div><h1 className="mh-title">Inicio</h1><p className="mh-sub">Seleccioná una aplicación para trabajar.</p></div>
        <div className="mh-search" role="search" aria-label="Buscar aplicaciones">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
          <input ref={inputRef} value={query} type="search" onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') { e.preventDefault(); setQuery(''); }
              if (e.key === 'Enter' && q && results.length === 1) { e.preventDefault(); open(results[0]); }
            }} placeholder="Buscar módulo…" aria-label="Buscar módulo" />
          <kbd aria-hidden="true">Ctrl K</kbd>
        </div>
      </div>
      {!q && all.length > 0 && <div className="mh-fav" aria-label="Aplicaciones favoritas">
        <span>Favoritos</span>
        {favModules.map(m => <button key={m.id} type="button" onClick={() => open(m)}>{m.name}</button>)}
        {!favModules.length && <span className="mh-fav-help">Marcá una estrella para agregar accesos.</span>}
      </div>}
      {q && <p className="mh-results" role="status">{results.length} {results.length === 1 ? 'aplicación encontrada' : 'aplicaciones encontradas'}</p>}
      <div className="mh-cols">
        {visibleGroups.map(g => <section key={g.name} className="mh-col" style={{'--a': g.color, '--b': g.tint}} aria-label={g.name}>
          <h2 className="mh-col-head">{g.name}<span aria-label={`${g.modules.length} aplicaciones`}>{g.modules.length}</span></h2>
          {g.modules.map(m => <div key={m.id} className="mh-item">
            <button type="button" className="mh-row" onClick={() => open(m)}>
              <span className="mh-icon"><Icon name={m.icon}/></span>
              <span className="mh-copy"><b>{m.name}</b><small>{m.desc}</small></span>
            </button>
            <button type="button" className="mh-star" aria-pressed={favorites.includes(m.id)}
              aria-label={`${favorites.includes(m.id) ? 'Quitar' : 'Agregar'} ${m.name} ${favorites.includes(m.id) ? 'de' : 'a'} favoritos`}
              title={favorites.includes(m.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'} onClick={() => toggleFavorite(m.id)}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill={favorites.includes(m.id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17.3l-5.7 2.9 1.1-6.2L2.9 9.6l6.3-.9Z"/></svg>
            </button>
          </div>)}
        </section>)}
        {!visibleGroups.length && <div className="mh-empty">
          <Icon name="box" size={26}/>
          <h2>{all.length ? 'No encontramos aplicaciones' : 'No hay módulos activos'}</h2>
          <p>{all.length ? `Probá con otro nombre o limpiá la búsqueda “${query}”.` : 'Revisá la asignación de módulos para las empresas seleccionadas.'}</p>
          {q && <button type="button" onClick={() => {setQuery(''); inputRef.current?.focus();}}>Limpiar búsqueda</button>}
        </div>}
      </div>
    </div>
  );
}

