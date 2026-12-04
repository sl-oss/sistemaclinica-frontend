function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function taxRate(tax) {
  return Math.max(
    0,
    Number(tax?.importe ?? tax?.porcentaje ?? tax?.tasa ?? 0)
  );
}

function taxIsIncluded(tax) {
  const mode =
    tax?.incluido_precio_modo ??
    tax?.incluido_precio ??
    "predeterminado";

  if (typeof mode === "boolean") return mode;

  const normalized = String(mode).trim().toLowerCase();

  return normalized === "incluido" || normalized === "predeterminado";
}

function taxAmount(base, tax) {
  const rate = taxRate(tax);

  if (String(tax?.calculo || "porcentaje").toLowerCase() === "fijo") {
    return roundMoney(rate);
  }

  return roundMoney(base * (rate / 100));
}

export function calculateLine(line) {
  if (line.tipo_linea !== "producto") {
    return {
      ...line,
      subtotal: 0,
      descuento_total: 0,
      impuesto_incluido_total: 0,
      impuesto_no_incluido_total: 0,
      impuesto_total: 0,
      total: 0,
    };
  }

  const cantidad = Math.max(0, Number(line.cantidad || 0));
  const precio = Math.max(0, Number(line.precio_unitario || 0));
  const descuentoPorcentaje = Math.min(
    100,
    Math.max(0, Number(line.descuento_porcentaje || 0))
  );

  const bruto = roundMoney(cantidad * precio);
  const descuentoTotal = roundMoney(bruto * (descuentoPorcentaje / 100));
  const precioTrasDescuento = roundMoney(bruto - descuentoTotal);

  const taxes = Array.isArray(line.impuestos_snapshot)
    ? line.impuestos_snapshot
    : [];

  const includedPercentageTaxes = taxes.filter(
    (tax) =>
      taxIsIncluded(tax) &&
      String(tax?.calculo || "porcentaje").toLowerCase() === "porcentaje"
  );

  const includedFixedTaxes = taxes.filter(
    (tax) =>
      taxIsIncluded(tax) &&
      String(tax?.calculo || "porcentaje").toLowerCase() === "fijo"
  );

  const includedPercentageRate = includedPercentageTaxes.reduce(
    (sum, tax) => sum + taxRate(tax),
    0
  );

  const includedFixedTotal = includedFixedTaxes.reduce(
    (sum, tax) => sum + taxRate(tax),
    0
  );

  const priceWithoutFixedIncluded = roundMoney(
    Math.max(0, precioTrasDescuento - includedFixedTotal)
  );

  const subtotal =
    includedPercentageRate > 0
      ? roundMoney(
          priceWithoutFixedIncluded / (1 + includedPercentageRate / 100)
        )
      : priceWithoutFixedIncluded;

  const includedPercentageAmount = roundMoney(
    priceWithoutFixedIncluded - subtotal
  );

  const impuestoIncluidoTotal = roundMoney(
    includedPercentageAmount + includedFixedTotal
  );

  const nonIncludedTaxes = taxes.filter((tax) => !taxIsIncluded(tax));

  const impuestoNoIncluidoTotal = roundMoney(
    nonIncludedTaxes.reduce(
      (sum, tax) => sum + taxAmount(subtotal, tax),
      0
    )
  );

  const impuestoTotal = roundMoney(
    impuestoIncluidoTotal + impuestoNoIncluidoTotal
  );

  const total = roundMoney(
    precioTrasDescuento + impuestoNoIncluidoTotal
  );

  return {
    ...line,
    cantidad,
    precio_unitario: precio,
    descuento_porcentaje: descuentoPorcentaje,
    subtotal,
    descuento_total: descuentoTotal,
    impuesto_incluido_total: impuestoIncluidoTotal,
    impuesto_no_incluido_total: impuestoNoIncluidoTotal,
    impuesto_total: impuestoTotal,
    total,
  };
}

export function calculateOrder(lines = []) {
  const calculatedLines = lines.map(calculateLine);

  const totals = calculatedLines.reduce(
    (acc, line) => {
      acc.subtotal += Number(line.subtotal || 0);
      acc.descuento += Number(line.descuento_total || 0);
      acc.impuestos += Number(line.impuesto_total || 0);
      acc.impuestosIncluidos += Number(
        line.impuesto_incluido_total || 0
      );
      acc.impuestosNoIncluidos += Number(
        line.impuesto_no_incluido_total || 0
      );
      acc.total += Number(line.total || 0);
      return acc;
    },
    {
      subtotal: 0,
      descuento: 0,
      impuestos: 0,
      impuestosIncluidos: 0,
      impuestosNoIncluidos: 0,
      total: 0,
    }
  );

  return {
    lines: calculatedLines,
    totals: Object.fromEntries(
      Object.entries(totals).map(([key, value]) => [
        key,
        roundMoney(value),
      ])
    ),
  };
}

export function money(value) {
  return new Intl.NumberFormat("es-SV", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}
