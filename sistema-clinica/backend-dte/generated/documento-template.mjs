// documento-template.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// ../src/shared/documentos/montoEnLetras.js
var U = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECIS\xC9IS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIUNO", "VEINTID\xD3S", "VEINTITR\xC9S", "VEINTICUATRO", "VEINTICINCO", "VEINTIS\xC9IS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
var D = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
var C = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
var apocope = (s) => s.replace(/VEINTIUNO$/, "VEINTI\xDAN").replace(/UNO$/, "UN");
function centenas(x) {
  if (x === 0) return "";
  if (x === 100) return "CIEN";
  const r = x % 100;
  const t = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? " Y " + U[r % 10] : "");
  return (C[Math.floor(x / 100)] + " " + t).trim();
}
function letras(n2) {
  if (n2 === 0) return "CERO";
  let out = "";
  const mill = Math.floor(n2 / 1e6);
  const mil = Math.floor(n2 % 1e6 / 1e3);
  const rest = n2 % 1e3;
  if (mill) out += (mill === 1 ? "UN MILL\xD3N" : apocope(letras(mill)) + " MILLONES") + " ";
  if (mil) out += (mil === 1 ? "MIL" : apocope(letras(mil)) + " MIL") + " ";
  return (out + centenas(rest)).trim();
}
function montoEnLetras(total) {
  const cents = Math.round(Number(total || 0) * 100);
  const n2 = Math.floor(cents / 100);
  const cts = cents % 100;
  return `${letras(n2)} ${String(cts).padStart(2, "0")}/100 D\xD3LARES`;
}

// ../src/shared/documentos/FacturaDTE.jsx
import { QRCodeSVG } from "qrcode.react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var money = (n2) => Number(n2 || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function FacturaDTE({ dte }) {
  const { emisor = {}, receptor = {}, id = {}, items: lineas = [], sums = [], total: totalPagar = 0 } = dte;
  const fechaVista = String(id.fechaEmision || "");
  const qrUrl = `https://admin.factura.gob.sv/consultaPublica?${new URLSearchParams({ ambiente: id.ambiente || "00", codGen: id.codigoGeneracion || "", fechaEmi: id.fechaEmision || "" })}`;
  const fiscal = dte.fiscal, certificado = fiscal && id.codigoGeneracion && id.selloRecepcion;
  return /* @__PURE__ */ jsxs("article", { className: "dte", "aria-label": dte.titulo, children: [
    /* @__PURE__ */ jsxs("header", { className: "dte-head", children: [
      /* @__PURE__ */ jsx("div", { className: "dte-logo", children: emisor.logoUrl ? /* @__PURE__ */ jsx("img", { src: emisor.logoUrl, alt: "Logo" }) : /* @__PURE__ */ jsx("span", { style: { color: "#64748b", fontSize: 10 }, children: "Sin logo" }) }),
      /* @__PURE__ */ jsxs("div", { className: "dte-company", children: [
        /* @__PURE__ */ jsx("h1", { children: emisor.nombre }),
        /* @__PURE__ */ jsx("p", { className: "dte-sub", children: emisor.actividad }),
        /* @__PURE__ */ jsxs("p", { children: [
          "NIT ",
          emisor.nit || "\u2014",
          " \xB7 NRC ",
          emisor.nrc || "\u2014"
        ] }),
        /* @__PURE__ */ jsxs("p", { children: [
          emisor.direccion,
          " \xB7 ",
          emisor.telefono
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "dte-title", children: [
        /* @__PURE__ */ jsx("h2", { children: dte.titulo }),
        /* @__PURE__ */ jsx("i", {}),
        /* @__PURE__ */ jsx("p", { className: "dte-sub", children: fiscal ? "Documento Tributario Electr\xF3nico" : "Documento comercial" }),
        fiscal && /* @__PURE__ */ jsxs("p", { children: [
          "Tipo ",
          dte.tipo
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "dte-stripe", children: /* @__PURE__ */ jsx("span", {}) }),
    fiscal && id.ambiente === "00" && /* @__PURE__ */ jsx("p", { className: "dte-warning", children: "AMBIENTE 00 \xB7 PRUEBAS \xB7 SIN VALOR TRIBUTARIO" }),
    dte.invalidacion && /* @__PURE__ */ jsxs("section", { style: { border: "2px solid #be123c", background: "#fff1f2", color: "#9f1239", padding: "14px 18px", margin: "16px 0", breakInside: "avoid" }, children: [
      /* @__PURE__ */ jsx("strong", { style: { display: "block", fontSize: 22, letterSpacing: 2 }, children: "DOCUMENTO INVALIDADO" }),
      /* @__PURE__ */ jsxs("p", { style: { fontSize: 10, overflowWrap: "anywhere" }, children: [
        "Invalidaci\xF3n procesada por MH \xB7 ",
        dte.invalidacion.fecha || "",
        /* @__PURE__ */ jsx("br", {}),
        "Evento: ",
        dte.invalidacion.codigo,
        /* @__PURE__ */ jsx("br", {}),
        "Sello de invalidaci\xF3n: ",
        dte.invalidacion.sello
      ] })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "dte-card dte-control", children: [
      /* @__PURE__ */ jsx("dl", { children: [[fiscal ? "N\xFAmero de control" : "N\xFAmero", id.numeroControl], ...fiscal ? [["C\xF3digo de generaci\xF3n", id.codigoGeneracion || "Pendiente"], ["Sello de recepci\xF3n", id.selloRecepcion || "Pendiente"]] : [], ["Fecha de emisi\xF3n", fechaVista + " " + (id.horaEmision || "")], ...id.fechaVencimiento ? [["Vencimiento", id.fechaVencimiento]] : [], ...dte.fechaEntrega ? [["Entrega esperada", dte.fechaEntrega]] : [], ["Moneda", id.moneda], ...dte.estado ? [["Estado", dte.estado]] : []].map(([k, v]) => /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("dt", { children: k }),
        /* @__PURE__ */ jsx("dd", { className: "mono", children: v })
      ] }, k)) }),
      /* @__PURE__ */ jsx("div", { className: "dte-qr", children: certificado ? /* @__PURE__ */ jsxs(Fragment, { children: [
        /* @__PURE__ */ jsx(QRCodeSVG, { value: qrUrl, size: 86, level: "M" }),
        /* @__PURE__ */ jsx("small", { children: "Consulta MH" })
      ] }) : /* @__PURE__ */ jsx("small", { className: "dte-no-qr", children: fiscal ? "Pendiente de recepci\xF3n MH" : "Documento comercial \xB7 sin QR fiscal" }) })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "dte-parties", children: [
      /* @__PURE__ */ jsx(Party, { titulo: "Emisor", filas: [["Nombre", emisor.nombre], ["NIT", emisor.nit], ["NRC", emisor.nrc], ["Actividad", emisor.actividad], ["Direcci\xF3n", emisor.direccion], ["Contacto", [emisor.telefono, emisor.correo].filter(Boolean).join(" \xB7 ")]] }),
      /* @__PURE__ */ jsx(Party, { titulo: dte.tipo === "14" ? "Sujeto excluido" : dte.tipo === "pedido" ? "Proveedor" : "Receptor", filas: [["Nombre", receptor.nombre], ["Documento", receptor.documento], ["NRC", receptor.nrc], ["Actividad", receptor.actividad], ["Direcci\xF3n", receptor.direccion], ["Contacto", [receptor.telefono, receptor.correo].filter(Boolean).join(" \xB7 ")]] })
    ] }),
    /* @__PURE__ */ jsxs("table", { className: "dte-table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { className: "c", children: "#" }),
        /* @__PURE__ */ jsx("th", { className: "c", children: "Cant." }),
        /* @__PURE__ */ jsx("th", { className: "l", children: "Descripci\xF3n / unidad" }),
        /* @__PURE__ */ jsx("th", { children: "Precio unit." }),
        /* @__PURE__ */ jsx("th", { children: "Descuento" }),
        dte.tipo === "14" ? /* @__PURE__ */ jsx("th", { children: "Compra" }) : fiscal ? /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx("th", { children: "No sujeta" }),
          /* @__PURE__ */ jsx("th", { children: "Exenta" }),
          /* @__PURE__ */ jsx("th", { children: "Gravada" })
        ] }) : /* @__PURE__ */ jsx("th", { children: "Importe" })
      ] }) }),
      /* @__PURE__ */ jsx("tbody", { children: lineas.map((l) => /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("td", { className: "c", children: l.n }),
        /* @__PURE__ */ jsx("td", { className: "c", children: Number(l.cantidad).toLocaleString("en-US", { maximumFractionDigits: 8 }) }),
        /* @__PURE__ */ jsxs("td", { className: "l", children: [
          l.descripcion,
          /* @__PURE__ */ jsx("br", {}),
          /* @__PURE__ */ jsxs("small", { children: [
            l.codigo ? l.codigo + " \xB7 " : "",
            l.unidad
          ] })
        ] }),
        /* @__PURE__ */ jsx("td", { children: Number(l.precioUnitario).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 8 }) }),
        /* @__PURE__ */ jsx("td", { children: money(l.descuento) }),
        dte.tipo === "14" ? /* @__PURE__ */ jsx("td", { children: money(l.compra) }) : fiscal ? /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx("td", { children: money(l.ventaNoSujeta) }),
          /* @__PURE__ */ jsx("td", { children: money(l.ventaExenta) }),
          /* @__PURE__ */ jsx("td", { children: money(l.ventaGravada) })
        ] }) : /* @__PURE__ */ jsx("td", { children: money(l.importe) })
      ] }, l.n)) })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "dte-bottom", children: [
      /* @__PURE__ */ jsxs("div", { className: "dte-left", children: [
        /* @__PURE__ */ jsxs("div", { className: "dte-card dte-letras", children: [
          /* @__PURE__ */ jsx("small", { children: "Valor en letras" }),
          /* @__PURE__ */ jsx("b", { children: dte.totalLetras || montoEnLetras(totalPagar) })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "dte-card dte-cond", children: [
          /* @__PURE__ */ jsx("small", { children: "Condici\xF3n de la operaci\xF3n" }),
          /* @__PURE__ */ jsx("b", { children: dte.condicionOperacion }),
          dte.referencia && /* @__PURE__ */ jsxs("p", { children: [
            "Referencia: ",
            dte.referencia
          ] }),
          dte.pagos.map((p, i) => /* @__PURE__ */ jsxs("p", { children: [
            "Pago MH ",
            p.codigo,
            ": $",
            money(p.montoPago),
            " ",
            p.referencia || ""
          ] }, i))
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "dte-right", children: [
        /* @__PURE__ */ jsx("div", { className: "dte-card dte-totals", children: sums.map(([l, v], i) => /* @__PURE__ */ jsx(Linea, { l, v }, i)) }),
        /* @__PURE__ */ jsxs("div", { className: "dte-pay", children: [
          /* @__PURE__ */ jsxs("span", { children: [
            /* @__PURE__ */ jsx("small", { children: dte.invalidacion ? "TOTAL ORIGINAL DEL DOCUMENTO" : "TOTAL A PAGAR" }),
            /* @__PURE__ */ jsx("small", { children: id.moneda })
          ] }),
          /* @__PURE__ */ jsxs("strong", { children: [
            "$",
            money(totalPagar)
          ] })
        ] })
      ] })
    ] }),
    dte.relacionados.length > 0 && /* @__PURE__ */ jsxs("section", { className: "dte-card dte-note", children: [
      /* @__PURE__ */ jsx("h3", { children: "Documentos relacionados" }),
      dte.relacionados.map((r, i) => /* @__PURE__ */ jsxs("p", { children: [
        "Tipo ",
        r.tipoDocumento,
        " \xB7 ",
        r.numeroDocumento,
        " \xB7 ",
        r.fechaEmision
      ] }, i))
    ] }),
    dte.entrega && /* @__PURE__ */ jsxs("section", { className: "dte-card dte-note", children: [
      /* @__PURE__ */ jsx("h3", { children: "Direcci\xF3n de entrega" }),
      /* @__PURE__ */ jsx("p", { children: dte.entrega })
    ] }),
    dte.observaciones && /* @__PURE__ */ jsxs("section", { className: "dte-card dte-note", children: [
      /* @__PURE__ */ jsx("h3", { children: ["05", "06"].includes(dte.tipo) ? "Motivo del ajuste" : "Observaciones" }),
      /* @__PURE__ */ jsx("p", { children: dte.observaciones })
    ] }),
    dte.terminos && /* @__PURE__ */ jsxs("section", { className: "dte-card dte-note", children: [
      /* @__PURE__ */ jsx("h3", { children: "T\xE9rminos y condiciones" }),
      /* @__PURE__ */ jsx("p", { children: dte.terminos })
    ] }),
    dte.firma && /* @__PURE__ */ jsxs("section", { className: "dte-card dte-note", children: [
      /* @__PURE__ */ jsx("h3", { children: "Confirmaci\xF3n de cotizaci\xF3n" }),
      /* @__PURE__ */ jsxs("p", { children: [
        dte.firma.nombre_firmante,
        " \xB7 ",
        dte.firma.referencia || ""
      ] }),
      /^data:image\/png;base64,/.test(dte.firma.firma_png || "") && /* @__PURE__ */ jsx("img", { src: dte.firma.firma_png, alt: "Firma de confirmaci\xF3n", style: { maxWidth: 240, maxHeight: 80 } })
    ] }),
    /* @__PURE__ */ jsx(DocumentoPie, { dte })
  ] });
}
function Party({ titulo, filas }) {
  return /* @__PURE__ */ jsxs("div", { className: "dte-card dte-party", children: [
    /* @__PURE__ */ jsxs("h3", { children: [
      /* @__PURE__ */ jsx("i", {}),
      titulo
    ] }),
    /* @__PURE__ */ jsx("dl", { children: filas.filter(([, v]) => v).map(([k, v]) => /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("dt", { children: k }),
      /* @__PURE__ */ jsx("dd", { children: v })
    ] }, k)) })
  ] });
}
function Linea({ l, v }) {
  return /* @__PURE__ */ jsxs("div", { className: "dte-line", children: [
    /* @__PURE__ */ jsx("span", { children: l }),
    /* @__PURE__ */ jsx("b", { children: money(v) })
  ] });
}
function DocumentoPie({ dte }) {
  const fiscal = dte.fiscal;
  return /* @__PURE__ */ jsxs("div", { className: "dte-page-footer", children: [
    /* @__PURE__ */ jsxs("footer", { className: "dte-foot", children: [
      /* @__PURE__ */ jsxs("p", { children: [
        fiscal ? "Representaci\xF3n gr\xE1fica de un Documento Tributario Electr\xF3nico (DTE). Su validez se verifica con el c\xF3digo QR o en la consulta p\xFAblica del Ministerio de Hacienda." : "Documento comercial. No sustituye un DTE.",
        dte.elaborado ? " \xB7 Elaborado por: " + dte.elaborado : ""
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "dte-atlas-brand", "aria-label": "Atlas ERP", children: [
        /* @__PURE__ */ jsxs("svg", { width: "30", height: "34", viewBox: "0 0 30 34", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", children: [
          /* @__PURE__ */ jsx("path", { d: "M4 29 15 12 26 29M9 22h12", fill: "none", stroke: "#052E2B", strokeWidth: "3.5", strokeLinecap: "round", strokeLinejoin: "round" }),
          /* @__PURE__ */ jsx("circle", { cx: "15", cy: "6", r: "5", fill: "#F59E0B" })
        ] }),
        /* @__PURE__ */ jsx("b", { children: "Atlas ERP" })
      ] })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "dte-footer-stripe", children: /* @__PURE__ */ jsx("span", {}) })
  ] });
}

// ../src/shared/documentos/logoSeguro.js
function logoSeguro(url) {
  return typeof url === "string" && (/^(https?:\/\/)/i.test(url) || /^data:image\/(png|jpeg|webp);base64,/i.test(url)) ? url : null;
}

// ../src/shared/documentos/normalizarDocumento.js
var n = (v) => Number(v || 0);
var txt = (v) => typeof v === "string" ? v : v?.complemento || "";
var titulos = { "01": "FACTURA", "03": "CR\xC9DITO FISCAL", "05": "NOTA DE CR\xC9DITO", "06": "NOTA DE D\xC9BITO", "14": "SUJETO EXCLUIDO", cotizacion: "COTIZACI\xD3N DE VENTA", pedido: "PEDIDO DE COMPRA" };
function normalizarDocumento({ documento = {}, sello = "", tipo, empresa = {}, totals = {} }) {
  const fiscal = !!documento.identificacion?.tipoDte, t = tipo || documento.identificacion?.tipoDte || "cotizacion", id = documento.identificacion || {}, r = documento.resumen || {}, d = documento.datos || documento;
  const emitter = fiscal ? documento.emisor || {} : { ...empresa, nombre: empresa.nombre || empresa.razon_social, descActividad: empresa.giro, correo: empresa.gmail || empresa.correo };
  const recipient = fiscal ? documento.receptor || documento.sujetoExcluido || {} : { nombre: d.cliente_nombre || d.proveedor_nombre, nit: d.cliente_documento || d.proveedor_documento, nrc: d.cliente_nrc || d.proveedor_nrc, direccion: d.cliente_direccion || d.proveedor_direccion, correo: d.cliente_correo || d.proveedor_correo, telefono: d.cliente_telefono || d.proveedor_telefono };
  const rows = (documento.cuerpoDocumento || d.lineas || documento.items || []).filter((l) => !l.tipo_linea || l.tipo_linea === "producto").map((l, i) => ({ n: l.numItem || i + 1, cantidad: n(l.cantidad), codigo: l.codigo || l.producto_codigo, unidad: l.uniMedida || l.unidad_medida || l.unidad_medida_nombre || "", descripcion: (l.descripcion || l.producto_nombre || "") + (l.reservado_nombre || l.reservado_para_nombre ? " - Reservado para: " + (l.reservado_nombre || l.reservado_para_nombre) : ""), precioUnitario: n(l.precioUni ?? l.precio_unitario ?? l.precioUnitario), descuento: n(l.montoDescu ?? l.descuento_total ?? l.descuento), ventaNoSujeta: n(l.ventaNoSuj ?? l.venta_no_sujeta), ventaExenta: n(l.ventaExenta ?? l.venta_exenta), ventaGravada: n(l.ventaGravada ?? l.venta_gravada ?? l.subtotal), compra: l.compra, importe: n(l.compra ?? l.total ?? n(l.ventaNoSuj) + n(l.ventaExenta) + n(l.ventaGravada) + n(l.noGravado)) }));
  const total = fiscal ? n(r.totalPagar ?? r.montoTotalOperacion) : n(totals.total ?? d.total ?? d.total_pagar ?? documento.total);
  const sums = [];
  if (fiscal) {
    if (t === "14") sums.push(["Compras netas", n(r.subTotal ?? r.totalCompra)]);
    else for (const [label, key] of [["Total no sujeto", "totalNoSuj"], ["Total exento", "totalExenta"], ["Total gravado", "totalGravada"]]) sums.push([label, n(r[key])]);
    if (n(r.totalDescu)) sums.push(["Descuentos aplicados (informativo)", n(r.totalDescu)]);
    for (const tax of r.tributos || []) sums.push([tax.descripcion || "Tributo " + tax.codigo, n(tax.valor)]);
    if (t === "01") sums.push(["IVA incluido (informativo)", n(r.totalIva)]);
    for (const [label, key, sign] of [["IVA percibido", "ivaPerci", 1], ["IVA retenido", "ivaRete", -1], ["Retenci\xF3n de renta", "reteRenta", -1]]) if (n(r[key])) sums.push([label, n(r[key]) * sign]);
  } else {
    sums.push(["Subtotal", n(totals.subtotal ?? d.subtotal)], ["Descuentos", n(totals.descuentos ?? totals.descuento ?? d.descuento_total)], ["Impuestos", n(totals.impuestos ?? d.impuestos ?? d.iva_total)]);
  }
  return { tipo: t, titulo: titulos[t] || "DOCUMENTO", fiscal, emisor: { ...emitter, logoUrl: logoSeguro(empresa?.logo_url || empresa?.logoUrl || emitter.logoUrl || emitter.logo_url), actividad: emitter.descActividad || emitter.actividad, direccion: txt(emitter.direccion) }, receptor: { ...recipient, documento: recipient.nit || recipient.numDocumento, actividad: recipient.descActividad || recipient.actividad, direccion: txt(recipient.direccion) }, id: { ...id, fechaEmision: id.fecEmi || d.fecha || d.fecha_emision || d.fecha_pedido, fechaVencimiento: d.fecha_vencimiento, horaEmision: id.horEmi, numeroControl: id.numeroControl || d.numero || documento.numero || "", codigoGeneracion: id.codigoGeneracion || "", selloRecepcion: sello || documento.respuestaHacienda?.selloRecibido || "", modelo: id.tipoModelo === 2 ? "Diferido" : "Previo", moneda: id.tipoMoneda || d.moneda || "USD" }, items: rows, sums, total, totalLetras: r.totalLetras || montoEnLetras(total), condicionOperacion: { 1: "Contado", 2: "Cr\xE9dito", 3: "Otra / mixta" }[r.condicionOperacion || d.condicion_operacion] || d.termino_pago_nombre || "Seg\xFAn condiciones", observaciones: r.observaciones || d.observaciones || "", relacionados: documento.documentoRelacionado || [], pagos: r.pagos || [], estado: d.estado || documento.estado, terminos: d.terminos_condiciones || d.terminos || "", entrega: d.direccion_entrega || "", fechaEntrega: d.fecha_entrega_esperada || "", firma: d.firma_confirmacion || null, referencia: d.referencia, autorizacion: d.autorizacion || null, elaborado: d.elaborado_por_nombre || d.creado_por_nombre };
}

// documento-template.jsx
var css = '/* Factura DTE \xB7 versi\xF3n clara. Usa las variables de atlas-theme.css si existen. */\n.dte {\n  --ink: var(--atlas-ink, #052E2B);\n  --pri: var(--atlas-primary, #047857);\n  --acc: var(--atlas-accent, #F59E0B);\n  --tint: var(--atlas-primary-soft, #D1FAE5);\n  --line: var(--atlas-border, #E2E8F0);\n  --mut: var(--atlas-text-muted, #475569);\n  --tx: var(--atlas-text, #0F172A);\n  --zeb: #F0FBF6;\n\n  width: 8.5in; min-height: 11in; margin: 0 auto; background: #fff; color: var(--tx);\n  box-sizing: border-box; padding: 0 0.5in 0.55in; position: relative; font-size: 11.5px; line-height: 1.35;\n  -webkit-print-color-adjust: exact; print-color-adjust: exact;\n}\n.dte * { box-sizing: border-box; }\n.dte p, .dte h1, .dte h2, .dte h3, .dte dl, .dte dd { margin: 0; }\n\n/* Encabezado claro */\n.dte-head { display: grid; grid-template-columns: auto 1fr auto; gap: 18px; align-items: center; padding: 28px 0 22px; margin: 0 -0.5in; padding-left: 0.5in; padding-right: 0.5in; }\n.dte-logo { width: 60px; height: 60px; border-radius: 14px; background: var(--tint); display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--pri); font-weight: 700; font-size: 11px; }\n.dte-logo img { width: 100%; height: 100%; object-fit: contain; }\n.dte-company h1 { font-size: 20px; font-weight: 700; color: var(--ink); letter-spacing: -0.01em; }\n.dte-company p { font-size: 11.5px; color: var(--tx); }\n.dte-company .dte-sub, .dte-title .dte-sub { color: var(--pri); }\n.dte-title { text-align: right; }\n.dte-title h2 { font-size: 34px; font-weight: 800; color: var(--pri); letter-spacing: -0.02em; line-height: 1; }\n.dte-title i { display: block; width: 56px; height: 4px; border-radius: 2px; background: var(--acc); margin: 8px 0 8px auto; }\n.dte-title p { font-size: 11px; }\n.dte-stripe { height: 6px; margin: 0 -0.5in 16px; background: var(--pri); }\n.dte-stripe span { display: block; width: 90px; height: 6px; background: var(--acc); }\n\n.dte-card { background: #fff; border: 1px solid var(--line); border-radius: 14px; }\n\n/* Control */\n.dte-control { display: grid; grid-template-columns: 1fr 140px; padding: 14px 0 14px 18px; }\n.dte-control dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }\n.dte dt { font-size: 9.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--mut); }\n.dte-control dd { font-weight: 700; font-size: 12px; margin-top: 2px; }\n.dte .mono { font-family: "Courier New", ui-monospace, monospace; font-size: 11px; word-break: break-all; }\n.dte-qr { border-left: 1px solid var(--line); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }\n.dte-qr small { font-size: 9.5px; font-weight: 700; color: var(--pri); }\n\n/* Emisor / Receptor */\n.dte-parties { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; }\n.dte-party { overflow: hidden; }\n.dte-party h3 { background: var(--tint); color: var(--pri); font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 7px 14px; display: flex; align-items: center; gap: 8px; }\n.dte-party h3 i { width: 8px; height: 8px; border-radius: 50%; background: var(--acc); }\n.dte-party dl { padding: 8px 14px 10px; }\n.dte-party dl div { display: grid; grid-template-columns: 62px 1fr; gap: 6px; padding: 2px 0; }\n.dte-party dd { font-size: 11px; }\n.dte-party dt { font-size: 9px; padding-top: 2px; }\n\n/* Tabla */\n.dte-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 14px; }\n.dte-table thead th { background: var(--ink); color: #fff; font-size: 10px; font-weight: 700; padding: 9px 8px; text-align: right; }\n.dte-table thead th:first-child { border-radius: 10px 0 0 10px; }\n.dte-table thead th:last-child { border-radius: 0 10px 10px 0; }\n.dte-table td { padding: 8px; text-align: right; font-size: 11.5px; border-bottom: 1px solid var(--line); }\n.dte-table tbody tr:nth-child(odd) td { background: var(--zeb); }\n.dte-table .c { text-align: center; width: 6%; }\n.dte-table .l { text-align: left; }\n.dte-table th.l { width: 36%; }\n\n/* Totales */\n.dte-bottom { display: grid; grid-template-columns: 1fr 3.3in; gap: 16px; margin-top: 18px; align-items: start; }\n.dte-left { display: grid; gap: 12px; }\n.dte-letras, .dte-cond { padding: 12px 16px; position: relative; }\n.dte-letras::before { content: ""; position: absolute; left: 0; top: 14px; bottom: 14px; width: 4px; background: var(--acc); }\n.dte-card small { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--mut); }\n.dte-letras b, .dte-cond b { display: block; font-size: 13px; margin-top: 4px; }\n.dte-cond p { margin-top: 8px; font-size: 11px; display: flex; gap: 8px; align-items: baseline; }\n.dte-totals { padding: 10px 16px; }\n.dte-line { display: flex; justify-content: space-between; padding: 3px 0; color: var(--mut); }\n.dte-line b { color: var(--tx); }\n.dte-line.strong { color: var(--tx); font-weight: 700; }\n.dte-pay { margin-top: 10px; background: var(--pri); color: #fff; border-radius: 14px; padding: 12px 16px 12px 22px; display: flex; align-items: center; justify-content: space-between; position: relative; }\n.dte-pay::before { content: ""; position: absolute; left: 0; top: 12px; bottom: 12px; width: 5px; background: var(--acc); }\n.dte-pay small { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: 0.04em; color: var(--tint); }\n.dte-pay strong { font-size: 30px; letter-spacing: -0.02em; }\n\n/* Pie */\n.dte-foot { position: absolute; left: 0.5in; right: 0.5in; bottom: 0.4in; border-top: 1px solid var(--line); padding-top: 8px; font-size: 10px; color: var(--mut); }\n\n@page { size: letter; margin: 0; }\n@media print { body { margin: 0; } .dte { box-shadow: none; } }\n/* Documento adaptable y multip\xE1gina: sin altura fija ni pie superpuesto. */\n.dte{height:auto!important;min-height:0!important;max-width:8.5in;width:100%!important;box-sizing:border-box;font-family:Arial,sans-serif}.dte *{box-sizing:border-box}.dte h1,.dte h2,.dte h3,.dte p,.dte dl,.dte dd{margin:0}.dte-foot{position:static!important;margin-top:24px;padding-top:10px}.dte-title h2{overflow-wrap:anywhere}.dte-control dl{min-width:0}.dte dd{overflow-wrap:anywhere}.dte-table{table-layout:fixed}.dte-table th,.dte-table td{overflow-wrap:anywhere}.dte-table th.l{width:26%}.dte-table td{font-size:10px}.dte-warning{margin:10px 0!important;padding:8px;background:#fffbeb;color:#92400e;font-size:11px}.dte-note{margin-top:14px;padding:12px}.dte-note p{white-space:pre-wrap}.dte-table thead{display:table-header-group}.dte-table tr{break-inside:avoid}.dte-bottom,.dte-parties{break-inside:avoid}.dte-title{min-width:150px}.dte-pay strong{font-size:25px}.dte-control .dte-no-qr{padding:12px;text-align:center;color:#64748b;font-size:10px}\n@page{size:letter;margin:10mm}@media print{.dte{padding:0!important;width:100%!important;min-height:0!important;border:0;box-shadow:none!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.dte-foot{break-inside:avoid}}\n\n/* Impresi\xF3n: mismo ancho, m\xE1rgenes y colores que la vista previa. */\n@page{size:letter;margin:0}\n@media print{html,body{margin:0;padding:0;background:#fff}.dte{width:8.5in!important;max-width:none!important;padding:0 .5in .55in!important;margin:0!important}.dte-head{break-inside:avoid}.dte-foot{break-inside:avoid}}\n\n/* Marca de Atlas y logo de la empresa independientes. */\n.dte-logo{background:transparent;border-radius:8px;width:70px;height:70px}.dte-logo img{width:100%;height:100%;object-fit:contain}\n.dte-foot{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-left:0;margin-right:0;padding-bottom:22px}.dte-foot>p{max-width:540px;line-height:1.45}.dte-atlas-brand{display:flex;align-items:center;gap:8px;flex-shrink:0;color:#052E2B;white-space:nowrap;font-size:13px}.dte-atlas-brand svg{flex-shrink:0}.dte-footer-stripe{height:10px;margin:0 -.5in -.55in;background:#047857}.dte-footer-stripe span{display:block;width:15%;height:10px;background:#F59E0B}\n\n/* El pie se reserva por p\xE1gina en Puppeteer: sin flex ni altura carta forzada. */\n.dte{display:block!important;height:auto!important;min-height:0!important}\n.dte-page-footer{break-inside:avoid}\n@media print{\n @page{size:letter;margin:0 0 95px}\n .dte{display:block!important;min-height:0!important;padding-bottom:0!important}\n .dte>.dte-page-footer{display:none!important}\n}\n';
var renderDocumento = (modelo) => renderToStaticMarkup(React.createElement(FacturaDTE, { dte: modelo }));
var renderPie = (modelo) => renderToStaticMarkup(React.createElement(DocumentoPie, { dte: modelo }));
export {
  css,
  normalizarDocumento,
  renderDocumento,
  renderPie
};
