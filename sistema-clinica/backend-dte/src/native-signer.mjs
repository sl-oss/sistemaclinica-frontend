import {createHash,createPrivateKey,createPublicKey,sign,verify,timingSafeEqual,constants,randomBytes} from 'node:crypto';
import {XMLParser,XMLValidator} from 'fast-xml-parser';
const fail=()=>{throw Error('Certificado MH inválido, NIT diferente o contraseña incorrecta');};
function hashOK(password,expected){if(typeof expected!=='string'||!/^[a-f0-9]{128}$/i.test(expected))return false;return timingSafeEqual(createHash('sha512').update(password,'utf8').digest(),Buffer.from(expected,'hex'));}
export function certificateKeys(c){
 try{
 const bytes=Buffer.from(c.certificateBase64,'base64');if(!bytes.length||bytes.length>262144)fail();const xml=bytes.toString('utf8');if(/<!/i.test(xml)||XMLValidator.validate(xml)!==true)fail();
 let depth=0,tags=0;for(const m of xml.matchAll(/<([^>]+)>/g)){const tag=m[1];if(tag.startsWith('?'))continue;if(++tags>3000)fail();if(tag.startsWith('/'))depth--;else if(!tag.endsWith('/'))depth++;if(depth>64||depth<0)fail();}
 const parsed=new XMLParser({ignoreAttributes:true,parseTagValue:false,processEntities:false,trimValues:true}).parse(xml);const roots=Object.keys(parsed).filter(x=>x!=='?xml');if(roots.length!==1)fail();const cert=parsed[roots[0]];
 if(!cert||Array.isArray(cert)||cert.nit!==c.nit||cert.activo!=='true'||!cert.privateKey||!cert.publicKey||Array.isArray(cert.privateKey)||Array.isArray(cert.publicKey))fail();
 if(!hashOK(c.signingPassword,cert.privateKey.clave))fail();if(c.publicPassword&&!hashOK(c.publicPassword,cert.publicKey.clave))fail();
 const privateKey=createPrivateKey({key:Buffer.from(cert.privateKey.encodied,'base64'),format:'der',type:'pkcs8'}),publicKey=createPublicKey({key:Buffer.from(cert.publicKey.encodied,'base64'),format:'der',type:'spki'});
 if(privateKey.asymmetricKeyType!=='rsa'||publicKey.asymmetricKeyType!=='rsa'||privateKey.asymmetricKeyDetails.modulusLength<2048)fail();
 if(!createPublicKey(privateKey).export({format:'der',type:'spki'}).equals(publicKey.export({format:'der',type:'spki'})))fail();
 const challenge=randomBytes(32);if(!verify('RSA-SHA512',challenge,publicKey,sign('RSA-SHA512',challenge,privateKey)))fail();return {privateKey,publicKey,bytes};
 }catch{fail();}
}
export function validateCredentials(c){
 if(!c||! /^(?:\d{9}|\d{14})$/.test(c.nit||''))throw Error('NIT del emisor: debe contener 9 dígitos para DUI homologado o 14 dígitos para NIT, sin guiones. Revisá los datos de empresa.');
 const campos=[['user','Usuario API',200],['password','Contraseña API',2048],['signingPassword','Contraseña de llave privada',2048]];
 for(const [key,label,max] of campos){
  if(typeof c[key]!=='string'||!c[key]||(key==='user'&&!c[key].trim()))throw Error(`Falta completar: ${label}.`);
  if(c[key].length>max)throw Error(`${label}: supera el largo permitido.`);
 }
 const {bytes}=certificateKeys(c);
 return {nit:c.nit,sha256:createHash('sha256').update(bytes).digest('hex'),certificado_bytes:bytes.length,privada_verificada:true,publica_configurada:!!c.publicPassword,api_configurada:true};
}
export function signNative(c,document){const {privateKey}=certificateKeys(c);const input=Buffer.from(JSON.stringify({alg:'RS512'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(document)).toString('base64url');return input+'.'+sign('RSA-SHA512',Buffer.from(input),{key:privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64url');}
