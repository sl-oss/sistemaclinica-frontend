import { useEffect, useRef, useState } from 'react';
import ModalShell from './ModalShell';
import { cargarDestinoCompra, definirDestinoCompra, confirmarCompraConDestino } from '../services/destinoCompraService';

export default function DestinoCompraImportadaModal({ empresaId, facturaId, onClose, onDone, confirmarFactura = false }) {
  const [datos, setDatos] = useState(null), [loading, setLoading] = useState(true);
  const [seleccion, setSeleccion] = useState({}), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [resultado, setResultado] = useState(null), [revision, setRevision] = useState(0);
  const lock = useRef(false), cerrado = useRef(false);
  useEffect(() => {
    let vigente = true;
    setLoading(true); setError(''); setResultado(null); setDatos(null);
    cargarDestinoCompra(empresaId, facturaId).then(d => {
      if (!vigente) return;
      setDatos(d);
      const items = d.factura.metadata?.json_original?.cuerpoDocumento || [];
      setSeleccion(Object.fromEntries((d.factura.factura_proveedor_lineas || []).map(l => {
        const p = d.productos.find(p => p.id === l.producto_id);
        const codigo = String(items[Number(l.num_item) - 1]?.uniMedida || '').padStart(3, '0');
        const matches = d.unidades.filter(u => String(u.codigo_mh) === codigo);
        const unidad = d.unidades.find(u => u.id === l.unidad_medida_id)
          || (matches.length === 1 ? matches[0] : null)
          || d.unidades.find(u => u.id === p?.unidad_medida_id);
        return [l.id, { incluir: false, unidad: unidad?.id || '' }];
      })));
    }).catch(e => { if (vigente) setError(e.message); })
      .finally(() => { if (vigente) setLoading(false); });
    return () => { vigente = false; };
  }, [empresaId, facturaId, revision]);
  const lineas = [...(datos?.factura.factura_proveedor_lineas || [])].sort((a,b) => Number(a.num_item) - Number(b.num_item));
  const elegible = l => {
    const p = datos?.productos.find(p => p.id === l.producto_id);
    return p?.activo && ['bien_fisico','ambos'].includes(p.tipo_producto) && Number(l.tipo_item) !== 2 && Number(l.cantidad) > 0;
  };
  const seleccionadas = lineas.filter(l => elegible(l) && seleccion[l.id]?.incluir);
  const cambiar = (id, patch) => setSeleccion(v => ({ ...v, [id]: { ...v[id], ...patch } }));
  async function guardar(destino) {
    if (lock.current) return;
    if (destino === 'inventario_venta' && (!seleccionadas.length || seleccionadas.some(l => !seleccion[l.id]?.unidad))) {
      setError('Seleccioná al menos un producto y su unidad de medida.'); return;
    }
    lock.current = true; setBusy(true); setError('');
    try {
      const r = await (confirmarFactura ? confirmarCompraConDestino : definirDestinoCompra)(empresaId, facturaId, destino,
        seleccionadas.map(l => ({ linea_id: l.id, unidad_medida_id: seleccion[l.id].unidad })));
      setResultado(r);
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }
  const cerrar = () => { if (busy || cerrado.current) return; cerrado.current = true; if (resultado) onDone?.(resultado); else onClose?.(); };
  return <ModalShell open title={confirmarFactura ? "Confirmar factura · destino de la compra" : "¿Esta compra ingresará a inventario de venta?"}
    subtitle={datos?.factura.numero_control || datos?.factura.codigo_generacion || 'Destino de la compra importada'}
    maxWidth="max-w-5xl" onClose={busy ? undefined : cerrar}
    footer={<div className="flex flex-wrap justify-end gap-2">
      {resultado ? <button type="button" className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white" onClick={cerrar}>Continuar</button>
      : <><button type="button" disabled={busy} className="px-3 py-2 text-xs" onClick={onClose}>{confirmarFactura ? 'Cancelar · seguir en borrador' : 'Decidir después'}</button>
        <button type="button" disabled={busy || loading || !datos} className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold disabled:opacity-40" onClick={() => guardar('compra_gasto')}>{confirmarFactura ? 'Confirmar como compra / gasto' : 'Compra / gasto sin inventario'}</button>
        <button type="button" disabled={busy || loading || !seleccionadas.length} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white disabled:opacity-40" onClick={() => guardar('inventario_venta')}>{busy ? 'Guardando…' : confirmarFactura ? 'Confirmar y crear recepción' : 'Crear recepción para venta'}</button></>}
    </div>}>
    {confirmarFactura && !resultado && <p className="mb-3 rounded-lg bg-cyan-50 p-3 text-sm text-cyan-900">Elegí el destino para confirmar. Después de confirmar la factura ya no podrá editarse. Si cancelás, seguirá en borrador.</p>}
    {loading && <p role="status">Cargando productos de la compra…</p>}
    {error && <div role="alert" className="mb-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}{!datos && !loading && <button type="button" className="ml-3 underline" onClick={() => setRevision(n=>n+1)}>Reintentar</button>}</div>}
    {resultado ? <div className="rounded-xl bg-cyan-50 p-4 text-sm text-cyan-900">
      {resultado.factura && <p className="mb-2 font-bold">Factura confirmada correctamente.</p>}
      {resultado.recepcion_id ? <><b>Recepción {resultado.codigo || ''} · {resultado.estado}</b><p className="mt-2">Los productos seleccionados están habilitados para venta. Revisá y confirmá esta recepción en Inventario → Operaciones → Recepciones para que la existencia esté disponible.</p></>
        : <><b>Compra / gasto registrado sin ingreso a inventario.</b><p className="mt-2">No se generaron entradas de existencias.</p></>}
    </div> : datos && <>
      <p className="mb-3 text-sm text-slate-600">Marcá los bienes que compraste para vender. Se creará una recepción en borrador por sus cantidades facturadas. Las líneas restantes quedarán como compra / gasto sin entrada a inventario.</p>
      {datos.factura.metadata?.destino_importacion && <p className="mb-3 rounded-lg bg-slate-50 p-2 text-xs">Destino registrado: {datos.factura.metadata.destino_importacion}. Si ya existe una recepción activa, se conservará la misma.</p>}
      <div className="overflow-auto"><table className="w-full text-xs"><thead><tr>{['Recibir','Producto / detalle','Cantidad','Unidad de medida'].map(t=><th className="p-2 text-left" key={t}>{t}</th>)}</tr></thead><tbody>
        {lineas.map(l => <tr key={l.id} className="border-t border-slate-100"><td className="p-2"><input type="checkbox" aria-label={`Recibir ${l.descripcion || l.num_item}`} disabled={busy || !elegible(l)} checked={!!seleccion[l.id]?.incluir} onChange={e=>cambiar(l.id,{incluir:e.target.checked})}/></td>
          <td className="p-2"><b>{l.descripcion || l.codigo || 'Producto'}</b>{!elegible(l) && <p className="mt-1 text-slate-400">Servicio, producto inactivo o sin vínculo físico: no se recibirá.</p>}</td>
          <td className="p-2">{Number(l.cantidad)}</td><td className="p-2"><select aria-label={`Unidad ${l.num_item}`} disabled={busy || !elegible(l)} value={seleccion[l.id]?.unidad || ''} onChange={e=>cambiar(l.id,{unidad:e.target.value})} className="rounded-lg border border-slate-200 p-2"><option value="">Seleccionar unidad</option>{datos.unidades.map(u=><option key={u.id} value={u.id}>{u.nombre}</option>)}</select></td></tr>)}
      </tbody></table></div>
      <p className="mt-3 text-xs text-slate-500">No se modifica el total, el IVA ni el pago de la factura. Cerrar este cuadro antes de confirmar conserva la factura en borrador.</p>
    </>}
  </ModalShell>;
}
