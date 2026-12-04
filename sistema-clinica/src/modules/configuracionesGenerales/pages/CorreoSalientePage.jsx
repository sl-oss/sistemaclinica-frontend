import {useEffect,useState} from "react";
import {beginGoogleMailOAuth,disconnectEmailAccount,listEmailAccounts,listSentEmails,sendEmail} from "../services/correoService";

const empresaIdOf=v=>typeof v==="object"?v?.id:v;
export default function CorreoSalientePage({empresaActiva}) {
  const empresaId=empresaIdOf(empresaActiva);
  const [accounts,setAccounts]=useState([]),[history,setHistory]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const load=async()=>{if(!empresaId)return;try{const [a,h]=await Promise.all([listEmailAccounts(empresaId),listSentEmails(empresaId)]);setAccounts(a);setHistory(h);}catch(e){setMessage(e.message||"No se pudo cargar.");}};
  useEffect(()=>{load();},[empresaId]);
  const test=async a=>{const to=window.prompt("Correo para la prueba",a.correo);if(!to)return;setBusy(true);try{await sendEmail({empresaId,cuentaId:a.id,to,subject:"Correo de prueba del ERP",text:"La cuenta Google quedó conectada correctamente.",html:"<h2>Cuenta conectada</h2><p>Este correo fue enviado desde el ERP.</p>",modulo:"configuraciones_generales",documentoTipo:"correo_prueba"});setMessage(`Correo enviado a ${to}.`);await load();}catch(e){setMessage(e.message||"No se pudo enviar.");}finally{setBusy(false);}};
  return <div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.22em] text-cyan-600">Configuraciones generales</p><h1 className="mt-1 text-2xl font-black text-slate-950">Correo saliente</h1><p className="mt-2 text-sm text-slate-500">Conectá Google para enviar documentos desde el ERP.</p></div>
      <button disabled={busy} onClick={()=>beginGoogleMailOAuth(empresaId)} className="ml-auto h-10 rounded-xl bg-slate-950 px-4 text-xs font-black text-white disabled:opacity-40">Conectar Google</button></div>
      {message&&<div className="mt-4 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm font-bold text-cyan-700">{message}</div>}
    </section>
    <section className="space-y-3">
      <h2 className="text-sm font-black text-slate-900">Cuentas conectadas</h2>
      {accounts.map(a=><article key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-4"><div className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 font-black">G</div><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="truncate text-sm font-black">{a.correo}</h3>{a.es_predeterminada&&<span className="rounded-full bg-cyan-50 px-2 py-1 text-[9px] font-black uppercase text-cyan-700">Predeterminada</span>}</div><p className="mt-1 text-xs text-slate-500">Google Gmail · {a.estado}</p></div><button disabled={busy} onClick={()=>test(a)} className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-black">Probar</button><button disabled={busy} onClick={async()=>{if(!confirm(`¿Desconectar ${a.correo}?`))return;setBusy(true);try{await disconnectEmailAccount(empresaId,a.id);await load();}finally{setBusy(false);}}} className="h-9 rounded-xl border border-rose-200 px-3 text-xs font-black text-rose-600">Desconectar</button></div></article>)}
      {!accounts.length&&<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No hay cuentas conectadas.</div>}
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-black">Historial reciente</h2></div><div className="overflow-auto"><table className="w-full min-w-[650px]"><thead className="bg-slate-50"><tr>{["Fecha","Destinatario","Asunto","Módulo","Estado"].map(x=><th key={x} className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{history.map(h=><tr key={h.id}><td className="px-4 py-3 text-xs text-slate-500">{new Date(h.enviado_at||h.created_at).toLocaleString("es-SV")}</td><td className="px-4 py-3 text-xs font-semibold">{(h.destinatarios||[]).join(", ")}</td><td className="px-4 py-3 text-xs">{h.asunto}</td><td className="px-4 py-3 text-xs text-slate-500">{h.modulo||"—"}</td><td className="px-4 py-3 text-xs font-black">{h.estado}</td></tr>)}</tbody></table></div></section>
  </div>;
}
