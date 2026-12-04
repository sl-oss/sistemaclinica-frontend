import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { numero, money } from "./cajaChicaUtils";

export function exportarCajaChicaExcel(data) {
 const { empresa, fechaDesde, fechaHasta, correlativo, saldoInicial, fondoCajaChica, observaciones, elaboradoPor, revisadoPor, autorizadoPor, billetes, monedas, totalBilletes, totalMonedas, totalEfectivoDisponible, gastosConBalance, totalIngresos, totalEgresos, montoTotalDisponible, montoDeberiaQuedar, efectivoContadoCierre, diferencia }=data;

    const rowsArqueo = [
      ["LIQUIDACIÓN DE CAJA CHICA"],
      [empresa?.nombre || ""],
      [
        `DEL: ${fechaDesde || ""}`,
        `AL: ${fechaHasta || ""}`,
        "",
        "",
        "CORRELATIVO:",
        correlativo,
      ],
      [],
      ["ARQUEO DE CAJA CHICA"],
      [
        "DETALLE DE EFECTIVO / BILLETES",
        "",
        "",
        "",
        "DETALLE DE EFECTIVO / MONEDAS",
      ],
      ["DENOM.", "CANT.", "TOTAL", "", "DENOM.", "CANT.", "TOTAL"],
    ];

    const maxFilas = Math.max(billetes.length, monedas.length);
    for (let i = 0; i < maxFilas; i++) {
      const b = billetes[i];
      const m = monedas[i];
      rowsArqueo.push([
        b ? b.denom : "",
        b ? numero(b.cantidad) : "",
        b ? numero(b.denom) * numero(b.cantidad) : "",
        "",
        m ? m.denom : "",
        m ? numero(m.cantidad) : "",
        m ? numero(m.denom) * numero(m.cantidad) : "",
      ]);
    }

    rowsArqueo.push(["TOTAL BILLETES", "", totalBilletes]);
    rowsArqueo.push(["TOTAL MONEDAS", "", totalMonedas]);
    rowsArqueo.push(["TOTAL EFECTIVO DISPONIBLE", "", totalEfectivoDisponible]);
    rowsArqueo.push(["FONDO DE CAJA CHICA", "", numero(fondoCajaChica)]);
    rowsArqueo.push([]);
    rowsArqueo.push(["LISTADO DE GASTOS"]);
    rowsArqueo.push([
      "SALDO INICIAL",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      numero(saldoInicial),
    ]);
    rowsArqueo.push([
      "#",
      "TIPO DE DOC.",
      "FECHA",
      "CONCEPTO",
      "PROVEEDOR",
      "No. COMPROBANTE",
      "INGRESO",
      "EGRESO",
      "BALANCE",
    ]);

    gastosConBalance.forEach((g) => {
      rowsArqueo.push([
        g.index,
        g.tipoDoc,
        g.fecha,
        g.concepto,
        g.proveedor,
        g.comprobante,
        g.ingresoNum,
        g.egresoNum,
        g.balance,
      ]);
    });

    rowsArqueo.push([
      "Total",
      "",
      "",
      "",
      "",
      "",
      totalIngresos,
      totalEgresos,
      "",
    ]);
    rowsArqueo.push([]);
    rowsArqueo.push(["LIQUIDACIÓN"]);
    rowsArqueo.push(["Saldo inicial del periodo", "", numero(saldoInicial)]);
    rowsArqueo.push([
      "(+) Ingresos / reintegros (reposiciones)",
      "",
      totalIngresos,
    ]);
    rowsArqueo.push([
      "(=) Monto total disponible para gastos",
      "",
      montoTotalDisponible,
    ]);
    rowsArqueo.push([
      "(-) Total comprobado (gastos válidos)",
      "",
      totalEgresos,
    ]);
    rowsArqueo.push([
      "(=) Monto que debería quedar de efectivo",
      "",
      montoDeberiaQuedar,
    ]);
    rowsArqueo.push(["Efectivo contado al cierre", "", efectivoContadoCierre]);
    rowsArqueo.push(["Diferencia (faltante / sobrante)", "", diferencia]);
    rowsArqueo.push([]);
    rowsArqueo.push(["Observaciones / explicación de la diferencia:"]);
    rowsArqueo.push([observaciones || ""]);

    rowsArqueo.push([]);
    rowsArqueo.push([]);
    rowsArqueo.push([
      "________________________",
      "",
      "",
      "________________________",
      "",
      "",
      "________________________",
      "",
      "",
    ]);
    rowsArqueo.push([
      elaboradoPor || "Elaborado por",
      "",
      "",
      revisadoPor || "Revisado por",
      "",
      "",
      autorizadoPor || "Autorizado por",
      "",
      "",
    ]);
    rowsArqueo.push([
      "Elabora caja chica",
      "",
      "",
      "Revisa",
      "",
      "",
      "Autoriza",
      "",
      "",
    ]);

    const ws = XLSX.utils.aoa_to_sheet(rowsArqueo);
    ws["!cols"] = [
      { wch: 10 },
      { wch: 16 },
      { wch: 14 },
      { wch: 28 },
      { wch: 24 },
      { wch: 18 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Caja Chica");
    XLSX.writeFile(wb, `CajaChica_${correlativo}.xlsx`);
  
}

export function exportarCajaChicaPDF(data) {
 const { empresa, fechaDesde, fechaHasta, correlativo, saldoInicial, fondoCajaChica, observaciones, elaboradoPor, revisadoPor, autorizadoPor, billetes, monedas, totalBilletes, totalMonedas, totalEfectivoDisponible, gastosConBalance, totalIngresos, totalEgresos, montoTotalDisponible, montoDeberiaQuedar, efectivoContadoCierre, diferencia }=data;

    const colorPrincipal = [107, 90, 122];
    const colorSecundario = [236, 236, 239];
    const colorTexto = [31, 41, 55];

    const doc = new jsPDF("p", "mm", "a4");

    doc.setFillColor(...colorSecundario);
    doc.circle(185, 10, 35, "F");
    doc.circle(10, 287, 28, "F");

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colorPrincipal);
    doc.setFontSize(18);
    doc.text("LIQUIDACIÓN DE CAJA CHICA", 14, 18);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(...colorTexto);
    doc.setFontSize(10);
    doc.text(empresa?.nombre || "", 14, 25);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colorPrincipal);
    doc.setFontSize(16);
    doc.text(correlativo || "", 196, 18, { align: "right" });

    doc.setTextColor(...colorTexto);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Del: ${fechaDesde || ""}`, 14, 37);
    doc.text(`Al: ${fechaHasta || ""}`, 60, 37);

    doc.setDrawColor(31, 41, 55);
    doc.roundedRect(14, 42, 182, 16, 3, 3);

    doc.setFont("helvetica", "bold");
    doc.text("Saldo inicial", 18, 48);
    doc.text("Fondo caja chica", 106, 48);

    doc.setFont("helvetica", "normal");
    doc.text(`$ ${money(numero(saldoInicial))}`, 18, 54);
    doc.text(`$ ${money(numero(fondoCajaChica))}`, 106, 54);

    autoTable(doc, {
      startY: 66,
      head: [["Billetes", "Cant.", "Total", "Monedas", "Cant.", "Total"]],
      body: Array.from(
        { length: Math.max(billetes.length, monedas.length) },
        (_, i) => {
          const b = billetes[i];
          const m = monedas[i];
          return [
            b ? b.denom : "",
            b ? numero(b.cantidad) : "",
            b ? `$ ${money(numero(b.denom) * numero(b.cantidad))}` : "",
            m ? m.denom : "",
            m ? numero(m.cantidad) : "",
            m ? `$ ${money(numero(m.denom) * numero(m.cantidad))}` : "",
          ];
        }
      ),
      theme: "grid",
      styles: { fontSize: 8.5, textColor: [31, 41, 55] },
      headStyles: { fillColor: colorPrincipal, textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: 14, right: 14 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY,
      body: [
        ["TOTAL BILLETES", `$ ${money(totalBilletes)}`],
        ["TOTAL MONEDAS", `$ ${money(totalMonedas)}`],
        ["TOTAL EFECTIVO DISPONIBLE", `$ ${money(totalEfectivoDisponible)}`],
      ],
      theme: "grid",
      styles: { fontSize: 9, textColor: [31, 41, 55] },
      columnStyles: {
        0: { fontStyle: "bold" },
        1: { halign: "right" },
      },
      margin: { left: 106, right: 14 },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [[
        "#",
        "Tipo",
        "Fecha",
        "Concepto",
        "Proveedor",
        "Comp.",
        "Ingreso",
        "Egreso",
        "Balance",
      ]],
      body: gastosConBalance.map((g) => [
        g.index,
        g.tipoDoc,
        g.fecha,
        g.concepto,
        g.proveedor,
        g.comprobante,
        `$ ${money(g.ingresoNum)}`,
        `$ ${money(g.egresoNum)}`,
        `$ ${money(g.balance)}`,
      ]),
      theme: "grid",
      styles: { fontSize: 7.8, cellPadding: 2, textColor: [31, 41, 55] },
      headStyles: { fillColor: colorPrincipal, textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: 8, right: 8 },
    });

    let y3 = doc.lastAutoTable.finalY + 8;

    if (y3 > 240) {
      doc.addPage();
      y3 = 20;
    }

    autoTable(doc, {
      startY: y3,
      body: [
        ["Saldo inicial del periodo", `$ ${money(numero(saldoInicial))}`],
        ["(+) Ingresos / reintegros (reposiciones)", `$ ${money(totalIngresos)}`],
        ["(=) Monto total disponible para gastos", `$ ${money(montoTotalDisponible)}`],
        ["(-) Total comprobado (gastos válidos)", `$ ${money(totalEgresos)}`],
        ["(=) Monto que debería quedar de efectivo", `$ ${money(montoDeberiaQuedar)}`],
        ["Efectivo contado al cierre", `$ ${money(efectivoContadoCierre)}`],
        ["Diferencia (faltante / sobrante)", `$ ${money(diferencia)}`],
      ],
      theme: "grid",
      styles: { fontSize: 9, textColor: [31, 41, 55] },
      columnStyles: {
        0: { fontStyle: "bold" },
        1: { halign: "right" },
      },
      margin: { left: 100, right: 14 },
    });

    const yObs = doc.lastAutoTable.finalY + 8;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colorTexto);
    doc.text("Observaciones / explicación de la diferencia:", 14, yObs);

    doc.setFont("helvetica", "normal");
    doc.text(observaciones || "-", 14, yObs + 6, {
      maxWidth: 180,
    });

    let yFirmas = yObs + 28;

    if (yFirmas > 260) {
      doc.addPage();
      yFirmas = 34;
    }

    const anchoPagina = 210;
    const margen = 18;
    const espacio = (anchoPagina - margen * 2) / 3;

    const firmas = [
      {
        nombre: elaboradoPor || "",
        cargo: "Elabora caja chica",
      },
      {
        nombre: revisadoPor || "",
        cargo: "Revisa",
      },
      {
        nombre: autorizadoPor || "",
        cargo: "Autoriza",
      },
    ];

    doc.setFontSize(10);

    firmas.forEach((firma, i) => {
      const x = margen + espacio * i + espacio / 2;
      doc.line(x - 28, yFirmas, x + 28, yFirmas);
      doc.setFont("helvetica", "normal");
      doc.text(firma.nombre || " ", x, yFirmas + 6, {
        align: "center",
        maxWidth: 52,
      });
      doc.setFont("helvetica", "bold");
      doc.text(firma.cargo, x, yFirmas + 12, { align: "center" });
    });

    doc.save(`CajaChica_${correlativo}.pdf`);
  
}

