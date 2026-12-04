const U = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
const D = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const C = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
const apocope = (s) => s.replace(/VEINTIUNO$/, "VEINTIÚN").replace(/UNO$/, "UN");

function centenas(x) {
  if (x === 0) return "";
  if (x === 100) return "CIEN";
  const r = x % 100;
  const t = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " Y " + U[r % 10] : "");
  return (C[Math.floor(x / 100)] + " " + t).trim();
}
function letras(n) {
  if (n === 0) return "CERO";
  let out = "";
  const mill = Math.floor(n / 1e6);
  const mil = Math.floor((n % 1e6) / 1000);
  const rest = n % 1000;
  if (mill) out += (mill === 1 ? "UN MILLÓN" : apocope(letras(mill)) + " MILLONES") + " ";
  if (mil) out += (mil === 1 ? "MIL" : apocope(letras(mil)) + " MIL") + " ";
  return (out + centenas(rest)).trim();
}
export function montoEnLetras(total) {
  const cents=Math.round(Number(total||0)*100);
  const n = Math.floor(cents/100);
  const cts = cents%100;
  return `${letras(n)} ${String(cts).padStart(2, "0")}/100 DÓLARES`;
}

