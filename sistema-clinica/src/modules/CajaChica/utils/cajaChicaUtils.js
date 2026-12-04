export function hoyTexto() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

export const normalizarPrefijo = (texto) => {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
  };

export const obtenerPrefijoEmpresa = (empresaActual) => {
    const directos = [
      empresaActual?.siglas_caja_chica,
      empresaActual?.siglas,
      empresaActual?.codigo,
      empresaActual?.alias,
    ];

    const directo = directos.find((x) => x && String(x).trim());
    if (directo) {
      return normalizarPrefijo(directo).replace(/\s+/g, "").slice(0, 12) || "EMPRESA";
    }

    const nombre = normalizarPrefijo(empresaActual?.nombre || "EMPRESA");
    if (!nombre) return "EMPRESA";

    const nombreSinEspacios = nombre.replace(/\s+/g, "");
    if (nombreSinEspacios.length <= 10) {
      return nombreSinEspacios;
    }

    const palabras = nombre.split(" ").filter(Boolean);

    if (palabras.length >= 2) {
      const primera = palabras[0].slice(0, 6);
      const segunda = palabras[1].slice(0, 4);
      const combinado = `${primera}${segunda}`.replace(/\s+/g, "");
      return combinado.slice(0, 10) || "EMPRESA";
    }

    return palabras[0].slice(0, 10).replace(/\s+/g, "") || "EMPRESA";
  };

export const limpiarDecimalInput = (value) => {
    if (value === "") return "";
    let limpio = String(value).replace(/[^0-9.]/g, "");
    const partes = limpio.split(".");
    if (partes.length > 2) {
      limpio = partes[0] + "." + partes.slice(1).join("");
    }
    return limpio;
  };

export const soloEntero = (value) => {
    if (value === "") return "";
    return String(value).replace(/\D/g, "");
  };

export const numero = (value) => {
    if (value === "" || value === null || value === undefined) return 0;
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };

export const money = (value) =>
    Number(value || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

export const calcularGastosConBalance = (listaGastos, saldoBase) => {
    let balance = numero(saldoBase);

    return (listaGastos || []).map((g, index) => {
      const ingresoNum = numero(g.ingreso);
      const egresoNum = numero(g.egreso);
      balance = balance + ingresoNum - egresoNum;

      return {
        ...g,
        index: index + 1,
        ingresoNum,
        egresoNum,
        balance,
      };
    });
  };
