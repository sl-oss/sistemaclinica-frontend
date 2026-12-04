import { money } from "../utils/cajaChicaUtils";
import { useEffect, useState } from "react";
import useCajaChica from "../hooks/useCajaChica";
import { getCajaChicaCompany } from "../services/cajaChicaService";
import CajaChicaHeader from "../components/CajaChicaHeader";
import ArqueoCajaChica from "../components/ArqueoCajaChica";
import MovimientosCajaChica from "../components/MovimientosCajaChica";
import LiquidacionCajaChica from "../components/LiquidacionCajaChica";
import DocumentoCajaChicaModal from "../components/DocumentoCajaChicaModal";
import HistorialCajaChicaModal from "../components/HistorialCajaChicaModal";
import "../styles/cajaChica.css";

function LiquidacionPage({ empresaActiva }) {
 const model=useCajaChica(empresaActiva);
 if(model.cargandoModulo)return <p role="status" className="p-4 text-sm text-slate-500">Recuperando la última liquidación…</p>;
 if(model.errorInicio)return <p role="alert" className="p-4 text-sm text-rose-600">{model.errorInicio} Recargá la página para volver a intentar.</p>;
 if(!model.empresa)return <p className="p-4 text-sm text-slate-500">No hay empresa seleccionada.</p>;
 const difference=Number(model.diferencia)||0;
 const balanced=Math.abs(difference)<0.009;
 const differenceState=balanced?"balanced":difference>0?"shortage":"surplus";
 const differenceLabel=balanced?"Caja cuadrada":difference>0?"Faltante de efectivo":"Sobrante de efectivo";
 return <div className="caja-chica-module cc-workspace-page">
  <CajaChicaHeader model={model}/>
  <div className="cc-overview">
   {[["Efectivo contado",model.efectivoContadoCierre],["Gastos comprobados",model.totalEgresos],["Saldo esperado",model.montoDeberiaQuedar],["Diferencia",model.diferencia]].map(([label,value],i)=><div key={label} className={i===3?"cc-overview-difference cc-"+differenceState:"cc-metric"}><span>{label}</span><strong>{Number(value)<0?"− ":""}$ {money(Math.abs(value))}</strong>{i===3&&<small className="cc-difference-caption"><i/>{differenceLabel}</small>}</div>)}
  </div>
  <div className="cc-workspace">
   <main className="cc-workspace-main"><MovimientosCajaChica model={model}/><LiquidacionCajaChica model={model}/></main>
   <aside><ArqueoCajaChica model={model}/></aside>
  </div>
  {model.autosaveStatus&&<p role="status" className="cc-save-status">{model.autosaveStatus}</p>}
  <DocumentoCajaChicaModal model={model}/>
  <HistorialCajaChicaModal model={model}/>
 </div>;
}

export default function CajaChicaPage({ empresaActiva }) {
 const [resolved,setResolved]=useState(null),[error,setError]=useState("");
 const companyId=typeof empresaActiva==="string"?empresaActiva:null;
 useEffect(()=>{
  let active=true;setResolved(null);setError("");
  if(!companyId)return;
  getCajaChicaCompany(companyId).then(({data,error})=>{
   if(!active)return;
   if(error)setError(error.message);else if(!data)setError("No se encontró la empresa.");else setResolved(data);
  });
  return()=>{active=false;};
 },[companyId]);
 if(companyId&&error)return <p role="alert" className="p-4 text-sm text-rose-600">{error}</p>;
 if(companyId&&resolved?.id!==companyId)return <p className="p-4 text-sm text-slate-500">Cargando empresa...</p>;
 const current=companyId?resolved:empresaActiva;
 return <LiquidacionPage key={current?.id||"legacy"} empresaActiva={current}/>;
}

