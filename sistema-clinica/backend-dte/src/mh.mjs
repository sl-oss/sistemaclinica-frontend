import {validarCredencialesParaEmision} from './credenciales-emision.mjs';
import {signNative} from './native-signer.mjs';
import {isDeepStrictEqual} from 'node:util';
const BASE='https://apitest.dtes.mh.gob.sv';
export class MhClient{
 constructor({credentials,credentialResolver,signerUrl,fetcher=fetch}){this.credentials=credentials;this.credentialResolver=credentialResolver;this.signerUrl=signerUrl;this.fetch=fetcher;this.tokens=new Map();this.failedAuth=new Set();this.authPending=new Map();}
 async creds(job){const c=this.credentialResolver?await this.credentialResolver(job):this.credentials?.[job.empresa_id];return validarCredencialesParaEmision(c,job);}
 async http(url,options,ms=8000){const r=await this.fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(ms)});let data;try{data=await r.json();}catch{throw Error('Respuesta externa no interpretable');}return {ok:r.ok,status:r.status,data};}
 async token(job){const c=await this.creds(job),key=job.empresa_id+':'+(c.revision||0),old=this.tokens.get(key);if(old&&old.until>Date.now())return old.token;if(this.failedAuth.has(key))throw Error('Autenticación MH bloqueada localmente: reemplazá las credenciales guardadas para reintentar');if(this.authPending.has(key))return this.authPending.get(key);
 const promise=(async()=>{try{const {ok,data}=await this.http(BASE+'/seguridad/auth',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'ATLAS-DTE/0.1'},body:new URLSearchParams({user:c.user,pwd:c.password}).toString()});if(!ok||data.status!=='OK'||typeof data.body?.token!=='string')throw Error('Autenticación MH fallida');const token=data.body.token.startsWith('Bearer ')?data.body.token:'Bearer '+data.body.token;let until=Date.now()+23*3600000;try{const exp=JSON.parse(Buffer.from(token.slice(7).split('.')[1],'base64url').toString()).exp*1000;if(Number.isFinite(exp))until=Math.min(until,exp-60000);}catch{}this.tokens.set(key,{token,until});return token;}catch{this.failedAuth.add(key);throw Error('No se pudo autenticar en MH. Revisá las credenciales de pruebas antes de reintentar');}finally{this.authPending.delete(key);}})();this.authPending.set(key,promise);return promise;
 }
 async sign(job,document){const c=await this.creds(job);if(c.certificateBase64)return signNative(c,document);const {ok,data}=await this.http(this.signerUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nit:c.nit,activo:true,passwordPri:c.signingPassword,dteJson:document})},15000);if(!ok||data.status!=='OK'||typeof data.body!=='string')throw Error('El firmador no produjo una firma. Revisá certificado y configuración privada');
 const parts=data.body.split('.');if(parts.length!==3)throw Error('Firma JWS inválida');let payload;try{payload=JSON.parse(Buffer.from(parts[1],'base64url').toString());}catch{throw Error('Payload JWS inválido');}if(!isDeepStrictEqual(payload,document))throw Error('El documento devuelto por el firmador difiere del preparado');return data.body;
 }
 async send(job,token){return this.http(BASE+'/fesv/recepciondte',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token,'User-Agent':'ATLAS-DTE/0.1'},body:JSON.stringify({ambiente:'00',idEnvio:job.intentos,version:job.documento.identificacion.version,tipoDte:job.tipo_dte,documento:job.firmado,codigoGeneracion:job.codigo_generacion.toUpperCase()})});}
 async consult(job,token){return this.http(BASE+'/fesv/recepcion/consultadte',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token,'User-Agent':'ATLAS-DTE/0.1'},body:JSON.stringify({nitEmisor:job.snapshot.emisor.nit,tdte:job.tipo_dte,codigoGeneracion:job.codigo_generacion.toUpperCase()})});}
}
export function outcome(job,response){let d=response?.data;if(d?.body&&typeof d.body==='object')d=d.body; // La consulta envuelve la respuesta en body.
 if(d?.ambiente!=='00'||d?.codigoGeneracion!==job.codigo_generacion.toUpperCase())return {estado:'incierto',respuesta:d&&typeof d==='object'?d:null,error:'Respuesta de otro documento o ambiente; consultá el estado'};
 if(d.estado==='PROCESADO'&&typeof d.selloRecibido==='string'&&d.selloRecibido.trim())return {estado:'aceptado',respuesta:d};
 if(d.estado==='RECHAZADO')return {estado:'rechazado',respuesta:d};
 return {estado:'incierto',respuesta:d&&typeof d==='object'?d:null,error:'MH no confirmó un resultado definitivo; consultá antes de reenviar'};
}
