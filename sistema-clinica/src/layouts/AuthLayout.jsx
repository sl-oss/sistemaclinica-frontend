import { useId, useState } from "react";
import AtlasLogo from "../modules/auth/AtlasLogo";

import "../modules/auth/atlas-auth.css";

const Ico = {
  ojo: <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z" />,
  ojoNo: <path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4.1M6.5 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 004.2 4.2" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  alerta: <path d="M12 8v5m0 3.5h.01M10.3 3.9L2.6 17.5A2 2 0 004.3 20.5h15.4a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />,
  correo: <path d="M3 6.5h18v11H3zM3 7l9 6.5L21 7" />,
};
export const Icono = ({ n, size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{Ico[n]}</svg>;

/* Marco de todas las pantallas de acceso: panel de marca (solo escritorio) + tarjeta del formulario */
export default function AuthLayout({ children }) {
  return (
    <div className="au-shell">
      <aside className="au-brand" aria-hidden="false">
        <div className="au-brand-top"><AtlasLogo variant="dark" height={34} /></div>
        <div className="au-brand-mid">
          <h2>Todo tu negocio,<br />en un solo lugar.</h2>
          <ul>
            <li><Icono n="check" size={16} />Facturación electrónica DTE</li>
            <li><Icono n="check" size={16} />Compras, ventas y contabilidad conectadas</li>
            <li><Icono n="check" size={16} />Inventario, clientes y reportes integrados</li>
          </ul>
        </div>
        <div className="au-brand-foot">© {new Date().getFullYear()} Atlas · Hecho en El Salvador</div>
        <svg className="au-deco" viewBox="0 0 400 400" aria-hidden="true"><circle cx="300" cy="120" r="56" fill="#F59E0B" opacity=".9" /><path d="M40 380L200 180l160 200" fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </aside>
      <main className="au-main">
        <div className="au-mlogo"><AtlasLogo height={30} /></div>
        <div className="au-card">{children}</div>
      </main>
    </div>
  );
}

export function Alerta({ tipo = "error", children }) {
  return <div className={"au-alert " + tipo} role={tipo === "error" ? "alert" : "status"}><Icono n={tipo === "ok" ? "check" : "alerta"} />{children}</div>;
}

/* Campo con etiqueta, ayuda y error accesibles */
export function Campo({ label, error, ayuda, derecha, children, id }) {
  const auto = useId(); const fid = id || auto;
  return (
    <div className={"au-field" + (error ? " has-error" : "")}>
      <div className="au-lrow"><label htmlFor={fid}>{label}</label>{derecha}</div>
      {children(fid, { "aria-invalid": !!error, "aria-describedby": error ? fid + "-e" : ayuda ? fid + "-h" : undefined })}
      {error ? <p className="au-err" id={fid + "-e"}>{error}</p> : ayuda ? <p className="au-help" id={fid + "-h"}>{ayuda}</p> : null}
    </div>
  );
}

export function CampoClave({ label = "Contraseña", valor, onChange, error, autoComplete = "current-password", derecha, ayuda, verInicial = false, id, ...inputProps }) {
  const [ver, setVer] = useState(verInicial);
  return (
    <Campo label={label} error={error} derecha={derecha} ayuda={ayuda} id={id}>
      {(fid, aria) => (
        <div className="au-pw">
          <input id={fid} type={ver ? "text" : "password"} value={valor} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} {...aria} {...inputProps} />
          <button type="button" className="au-eye" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver}><Icono n={ver ? "ojoNo" : "ojo"} /></button>
        </div>
      )}
    </Campo>
  );
}

export function Boton({ cargando, children, ...rest }) {
  return <button className="au-btn" disabled={cargando || rest.disabled} {...rest}>{cargando ? <><span className="au-spin" aria-hidden="true" />Un momento…</> : children}</button>;
}

