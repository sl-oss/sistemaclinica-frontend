import { useEffect, useState } from 'react';
import CuentaContableSelector from '../../catalogo/components/CuentaContableSelector';
import { listarCuentasImpuesto } from '../services/impuestosService';
import '../../catalogo/styles/cuentasContacto.css';

function CuentaEmpresa({ empresa, nombre, value, onChange, disabled }) {
  const [cuentas, setCuentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let vigente = true;
    setLoading(true); setError('');
    listarCuentasImpuesto(empresa).then(rows => { if (vigente) setCuentas(rows); })
      .catch(e => { if (vigente) setError(e.message); })
      .finally(() => { if (vigente) setLoading(false); });
    return () => { vigente = false; };
  }, [empresa, revision]);
  return <div className="cct-wide">
    <CuentaContableSelector label={`Cuenta contable · ${nombre}`} value={value || ''} onChange={onChange}
      cuentas={cuentas} loading={loading} disabled={disabled || !!error} portalDropdown />
    {error && <p role="alert" className="cct-error">{error}<button type="button" disabled={disabled} onClick={() => setRevision(n => n + 1)}>Reintentar catálogo</button></p>}
  </div>;
}

export default function CuentasImpuestoFields({ companias, empresas, values, onChange, disabled }) {
  return <section className="lg:col-span-3 rounded-xl border border-slate-200 p-4">
    <h2 className="text-sm font-black text-slate-900">Cuenta contable</h2>
    <p className="mb-3 mt-1 text-xs text-slate-500">Asigná una cuenta de movimiento del catálogo de cada compañía. Podés dejarla sin asignar.</p>
    <div className="cct-fields">
      {companias.map(id => {
        const empresa = empresas.find(e => e.id === id);
        const nombre = empresa?.nombre_comercial || empresa?.razon_social || empresa?.nombre || 'Empresa';
        return <CuentaEmpresa key={id} empresa={id} nombre={nombre} value={values[id]}
          onChange={value => onChange(id, value)} disabled={disabled} />;
      })}
    </div>
    {!companias.length && <p className="text-xs text-amber-700">Seleccioná al menos una compañía en Opciones avanzadas.</p>}
  </section>;
}
