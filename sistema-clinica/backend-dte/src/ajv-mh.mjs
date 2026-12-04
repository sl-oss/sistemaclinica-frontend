import Ajv from 'ajv';
import Decimal from 'decimal.js';
const Exact=Decimal.clone({precision:50});
export function crearAjvMh(options={}){
 const ajv=new Ajv(options);
 // Evita dividir Number entre 1e-8: el cociente binario puede parecer no entero.
 // Se conserva la regla del esquema con aritmética decimal exacta.
 ajv.removeKeyword('multipleOf');
 ajv.addKeyword({keyword:'multipleOf',type:'number',schemaType:'number',errors:false,
  metaSchema:{type:'number',exclusiveMinimum:0},
  validate:(step,value)=>Number.isFinite(value)&&Number.isFinite(step)&&step>0&&new Exact(String(value)).mod(new Exact(String(step))).isZero(),
  error:{message:'must be an exact decimal multiple of the configured step'}});
 return ajv;
}
