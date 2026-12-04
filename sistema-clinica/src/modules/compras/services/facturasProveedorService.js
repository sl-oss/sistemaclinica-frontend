import { supabase } from "../../../supabaseClient";

const db = () => supabase.schema("erp_core");

export function getEmpresaId(value) {
  if (!value) return null;

  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return String(value);
  }

  return (
    value.id ||
    value.empresa_id ||
    value.empresaId ||
    null
  );
}

function normalizeDocumentStatus(invoice) {
  if (invoice.estado_documento) {
    return invoice.estado_documento;
  }

  if (invoice.estado === "anulada") return "anulada";

  if (
    ["registrada", "validada", "confirmada"].includes(
      invoice.estado
    )
  ) {
    return "confirmada";
  }

  return "borrador";
}

function normalizePaymentStatus(invoice) {
  if (invoice.estado_pago) return invoice.estado_pago;

  const paid = Number(invoice.total_pagado || 0);
  const total = Number(invoice.total_pagar || 0);

  if (paid > 0 && paid < total) return "parcial";
  if (total > 0 && paid >= total) return "pagada";

  return "pendiente";
}

function normalizeSupplierInvoice(invoice) {
  const estadoDocumento = normalizeDocumentStatus(invoice);
  const estadoPago = normalizePaymentStatus(invoice);
  const totalPagado = Number(invoice.total_pagado || 0);

  const saldoPendiente =
    invoice.saldo_pendiente !== null &&
    invoice.saldo_pendiente !== undefined
      ? Number(invoice.saldo_pendiente || 0)
      : Math.max(
          Number(invoice.total_pagar || 0) - totalPagado,
          0
        );

  return {
    ...invoice,
    estado_documento: estadoDocumento,
    estado_pago:
      estadoDocumento === "borrador"
        ? "pendiente"
        : estadoPago,
    total_pagado: totalPagado,
    saldo_pendiente:
      estadoDocumento === "anulada"
        ? 0
        : saldoPendiente,
  };
}


async function ensureSupplierPayable(invoice) {
  const existing = await db()
    .from("cuentas_por_cobrar")
    .select("id")
    .eq("empresa_id", invoice.empresa_id)
    .eq("origen_modulo", "compras")
    .eq("origen_id", invoice.id)
    .eq("tipo_operacion", "saliente")
    .maybeSingle();

  if (existing.error) throw existing.error;
  if (existing.data?.id) return existing.data.id;

  const numero = invoice.numero_factura_fisica || invoice.numero_control || invoice.id;
  const total = Number(invoice.total_pagar || 0);
  const { data, error } = await db()
    .from("cuentas_por_cobrar")
    .insert({
      empresa_id: invoice.empresa_id,
      cliente_id: invoice.proveedor_id || null,
      cliente_nombre: invoice.proveedor_nombre || "Proveedor sin nombre",
      cliente_tipo: "proveedor",
      concepto: `Factura de proveedor ${numero}`,
      monto_total: total,
      saldo: total,
      fecha_emision: invoice.fecha_emision,
      fecha_vencimiento: invoice.fecha_vencimiento || invoice.fecha_emision,
      estado: "pendiente",
      origen_modulo: "compras",
      origen_id: invoice.id,
      tipo_operacion: "saliente",
      metadata: {
        tipo_operacion: "saliente",
        origen_tipo: "factura_proveedor",
        factura_proveedor_id: invoice.id,
        proveedor_id: invoice.proveedor_id || null,
        proveedor_nombre: invoice.proveedor_nombre || null,
        numero_factura: numero,
        condicion_operacion: invoice.condicion_operacion || null,
      },
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function listSupplierInvoices(empresaId) {
  if (!empresaId) return [];

  const { data, error } = await db()
    .from("facturas_proveedor")
    .select("*, factura_proveedor_lineas(*)")
    .eq("empresa_id", empresaId)
    .order("fecha_emision", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data || []).map((invoice) => {
    const normalized = normalizeSupplierInvoice(invoice);

    return {
      ...normalized,
      lineas: (
        invoice.factura_proveedor_lineas || []
      ).sort(
        (a, b) =>
          Number(a.num_item || 0) -
          Number(b.num_item || 0)
      ),
    };
  });
}

export async function listPurchaseOrdersForInvoice(
  empresaId
) {
  if (!empresaId) return [];

  const [ordersResult, invoicesResult] = await Promise.all([
    db()
      .from("pedidos_compra")
      .select("*, pedido_compra_lineas(*)")
      .eq("empresa_id", empresaId)
      .in("estado", [
        "confirmado",
        "recibido",
        "parcial",
        "borrador",
      ])
      .order("fecha_pedido", { ascending: false })
      .order("created_at", { ascending: false }),

    db()
      .from("facturas_proveedor")
      .select("id, pedido_compra_id, estado_documento, estado")
      .eq("empresa_id", empresaId)
      .not("pedido_compra_id", "is", null),
  ]);

  if (ordersResult.error) throw ordersResult.error;
  if (invoicesResult.error) throw invoicesResult.error;

  const pedidosYaFacturados = new Set(
    (invoicesResult.data || [])
      .filter(
        (invoice) =>
          invoice.pedido_compra_id &&
          normalizeDocumentStatus(invoice) !== "anulada"
      )
      .map((invoice) => String(invoice.pedido_compra_id))
  );

  return (ordersResult.data || [])
    .filter(
      (order) =>
        !pedidosYaFacturados.has(String(order.id))
    )
    .map((order) => ({
      ...order,
      lineas: (order.pedido_compra_lineas || []).sort(
        (a, b) =>
          Number(a.orden || 0) -
          Number(b.orden || 0)
      ),
    }));
}


export async function findSupplierInvoiceByPurchaseOrder(empresaId, pedidoCompraId) {
  if (!empresaId || !pedidoCompraId) return null;

  const { data, error } = await db()
    .from("facturas_proveedor")
    .select(
      "id, pedido_compra_id, numero_factura_fisica, numero_control, codigo_generacion, fecha_emision, estado_documento, estado"
    )
    .eq("empresa_id", empresaId)
    .eq("pedido_compra_id", pedidoCompraId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw error;

  return (data || []).find(
    (invoice) => normalizeDocumentStatus(invoice) !== "anulada"
  ) || null;
}

export async function findSupplierInvoiceByGenerationCode(
  empresaId,
  codigoGeneracion
) {
  const code = String(codigoGeneracion || "").trim();
  if (!empresaId || !code) return null;

  const { data, error } = await db()
    .from("facturas_proveedor")
    .select(
      "id, codigo_generacion, numero_control, numero_factura_fisica, proveedor_nombre, fecha_emision, estado_documento, estado"
    )
    .eq("empresa_id", empresaId)
    .eq("codigo_generacion", code)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data || normalizeDocumentStatus(data) === "anulada") return null;
  return data;
}

export async function saveSupplierInvoice(
  empresaId,
  invoice
) {
  if (!empresaId) {
    throw new Error("Seleccioná una empresa.");
  }

  if (!invoice.proveedor_nombre?.trim()) {
    throw new Error("Ingresá el proveedor.");
  }

  if (!invoice.fecha_emision) {
    throw new Error("Ingresá la fecha de emisión.");
  }

  if (
    invoice.id &&
    normalizeDocumentStatus(invoice) !== "borrador"
  ) {
    throw new Error(
      "Solamente se pueden editar facturas en borrador."
    );
  }

  if (invoice.codigo_generacion?.trim()) {
    const { data: duplicateCode, error: duplicateCodeError } = await db()
      .from("facturas_proveedor")
      .select("id, codigo_generacion, estado_documento, estado")
      .eq("empresa_id", empresaId)
      .eq("codigo_generacion", invoice.codigo_generacion.trim())
      .neq("id", invoice.id || "00000000-0000-0000-0000-000000000000")
      .maybeSingle();

    if (duplicateCodeError) throw duplicateCodeError;

    if (duplicateCode && normalizeDocumentStatus(duplicateCode) !== "anulada") {
      throw new Error("Ya existe una factura con este código de generación.");
    }
  }

  if (invoice.pedido_compra_id) {
    const { data: linkedInvoices, error: linkedInvoicesError } =
      await db()
        .from("facturas_proveedor")
        .select("id, pedido_compra_id, estado_documento, estado")
        .eq("empresa_id", empresaId)
        .eq("pedido_compra_id", invoice.pedido_compra_id);

    if (linkedInvoicesError) throw linkedInvoicesError;

    const duplicate = (linkedInvoices || []).find(
      (linkedInvoice) =>
        String(linkedInvoice.id) !== String(invoice.id || "") &&
        normalizeDocumentStatus(linkedInvoice) !== "anulada"
    );

    if (duplicate) {
      throw new Error(
        "Este pedido de compra ya tiene una factura de proveedor vinculada."
      );
    }
  }

  const totalPagar = Number(invoice.total_pagar || 0);
  const totalPagado = Number(invoice.total_pagado || 0);
  const estadoDocumento =
    invoice.estado_documento || "borrador";

  const header = {
    empresa_id: empresaId,
    pedido_compra_id:
      invoice.pedido_compra_id || null,
    pedido_numero: invoice.pedido_numero || null,
    origen_registro:
      invoice.origen_registro || "manual",

    tipo_dte: invoice.tipo_dte || "fisica",
    version_dte: invoice.version_dte || null,
    ambiente: invoice.ambiente || null,
    numero_control:
      invoice.numero_control?.trim() || null,
    codigo_generacion:
      invoice.codigo_generacion?.trim() || null,
    sello_recepcion:
      invoice.sello_recepcion?.trim() || null,
    numero_factura_fisica:
      invoice.numero_factura_fisica?.trim() || null,
    fecha_emision: invoice.fecha_emision,
    fecha_vencimiento:
      invoice.fecha_vencimiento || null,
    hora_emision: invoice.hora_emision || null,
    moneda: invoice.moneda || "USD",
    condicion_operacion: Number(
      invoice.condicion_operacion || 1
    ),
    termino_pago_id: invoice.termino_pago_id || null,
    termino_pago_nombre: invoice.termino_pago_nombre || invoice.termino_pago || null,
    dias_credito: Number(invoice.dias_credito || 0),

    proveedor_id: invoice.proveedor_id || null,
    proveedor_tipo:
      invoice.proveedor_tipo || "contacto",
    proveedor_nombre:
      invoice.proveedor_nombre?.trim() || null,
    proveedor_nombre_comercial:
      invoice.proveedor_nombre_comercial?.trim() ||
      null,
    proveedor_nit:
      invoice.proveedor_nit?.trim() || null,
    proveedor_nrc:
      invoice.proveedor_nrc?.trim() || null,
    proveedor_documento_tipo:
      invoice.proveedor_documento_tipo || null,
    proveedor_documento_numero:
      invoice.proveedor_documento_numero?.trim() ||
      null,
    proveedor_actividad_codigo:
      invoice.proveedor_actividad_codigo?.trim() ||
      null,
    proveedor_actividad_descripcion:
      invoice.proveedor_actividad_descripcion?.trim() ||
      null,
    proveedor_correo:
      invoice.proveedor_correo?.trim() || null,
    proveedor_telefono:
      invoice.proveedor_telefono?.trim() || null,
    proveedor_departamento:
      invoice.proveedor_departamento?.trim() || null,
    proveedor_municipio:
      invoice.proveedor_municipio?.trim() || null,
    proveedor_direccion:
      invoice.proveedor_direccion?.trim() || null,

    subtotal: Number(invoice.subtotal || 0),
    descuento_total: Number(
      invoice.descuento_total || 0
    ),
    total_exento: Number(invoice.total_exento || 0),
    total_no_sujeto: Number(
      invoice.total_no_sujeto || 0
    ),
    total_gravado: Number(
      invoice.total_gravado || 0
    ),
    iva_total: Number(invoice.iva_total || 0),
    iva_retenido: Number(
      invoice.iva_retenido || 0
    ),
    iva_percibido: Number(
      invoice.iva_percibido || 0
    ),
    renta_retenida: Number(
      invoice.renta_retenida || 0
    ),
    monto_total_operacion: Number(
      invoice.monto_total_operacion || 0
    ),
    total_pagar: totalPagar,
    total_letras:
      invoice.total_letras?.trim() || null,
    observaciones:
      invoice.observaciones?.trim() || null,

    estado: estadoDocumento,
    estado_documento: estadoDocumento,
    estado_pago:
      invoice.estado_pago || "pendiente",
    total_pagado: totalPagado,
    saldo_pendiente: Math.max(
      totalPagar - totalPagado,
      0
    ),

    metadata: {
      ...(invoice.metadata || {}),
      termino_pago: invoice.termino_pago_nombre || invoice.termino_pago || null,
      termino_pago_nombre: invoice.termino_pago_nombre || invoice.termino_pago || null,
      termino_pago_id: invoice.termino_pago_id || null,
      dias_credito: Number(invoice.dias_credito || 0),
    },
    updated_at: new Date().toISOString(),
  };

  let saved;

  if (invoice.id) {
    const { data: current, error: currentError } =
      await db()
        .from("facturas_proveedor")
        .select("id, estado_documento, estado")
        .eq("empresa_id", empresaId)
        .eq("id", invoice.id)
        .single();

    if (currentError) throw currentError;

    if (
      normalizeDocumentStatus(current) !== "borrador"
    ) {
      throw new Error(
        "La factura ya fue confirmada y no puede modificarse."
      );
    }

    const { data, error } = await db()
      .from("facturas_proveedor")
      .update(header)
      .eq("empresa_id", empresaId)
      .eq("id", invoice.id)
      .eq("estado_documento", "borrador")
      .select("*")
      .single();

    if (error) throw error;
    saved = data;

    const { error: lineDeleteError } = await db()
      .from("factura_proveedor_lineas")
      .delete()
      .eq("factura_proveedor_id", invoice.id);

    if (lineDeleteError) throw lineDeleteError;
  } else {
    const { data, error } = await db()
      .from("facturas_proveedor")
      .insert(header)
      .select("*")
      .single();

    if (error) throw error;
    saved = data;
  }

  const lineRows = (invoice.lineas || [])
    .filter(
      (line) =>
        line.tipo_linea !== "seccion" &&
        (line.descripcion || line.producto_nombre)
    )
    .map((line, index) => ({
      empresa_id: empresaId,
      factura_proveedor_id: saved.id,
      num_item: index + 1,
      producto_id: line.producto_id || null,
      tipo_item: line.tipo_item || null,
      codigo:
        line.codigo ||
        line.producto_codigo ||
        null,
      descripcion:
        line.descripcion ||
        line.producto_nombre ||
        null,
      cantidad: Number(line.cantidad || 0),
      unidad_medida_id:
        line.unidad_medida_id || null,
      unidad_medida_codigo:
        line.unidad_medida_codigo || null,
      unidad_medida_nombre:
        line.unidad_medida_nombre || null,
      precio_unitario: Number(
        line.precio_unitario || 0
      ),
      descuento: Number(
        line.descuento ||
          line.descuento_total ||
          0
      ),
      compra: Number(
        line.compra ||
          line.subtotal ||
          0
      ),
      venta_gravada: Number(
        line.venta_gravada || 0
      ),
      venta_exenta: Number(
        line.venta_exenta || 0
      ),
      venta_no_sujeta: Number(
        line.venta_no_sujeta || 0
      ),
      no_gravado: Number(line.no_gravado || 0),
      tributos:
        line.tributos ||
        line.impuesto_ids ||
        [],
      total_linea: Number(
        line.total_linea ||
          line.total ||
          0
      ),
      metadata: {
        ...(line.metadata || {}),
        impuestos_snapshot:
          line.impuestos_snapshot ||
          line.metadata?.impuestos_snapshot ||
          [],
      },
    }));

  if (lineRows.length) {
    const { error } = await db()
      .from("factura_proveedor_lineas")
      .insert(lineRows);

    if (error) throw error;
  }

  const attachmentIds = Array.isArray(invoice.metadata?.archivo_ids)
    ? invoice.metadata.archivo_ids.filter(Boolean)
    : [];

  if (attachmentIds.length) {
    const { error: attachmentError } = await db()
      .from("pedido_compra_archivos")
      .update({ factura_proveedor_id: saved.id })
      .eq("empresa_id", empresaId)
      .in("id", attachmentIds);

    if (attachmentError) throw attachmentError;
  }

  return {
    ...normalizeSupplierInvoice(saved),
    lineas: lineRows,
  };
}

export async function confirmSupplierInvoice(
  empresaId,
  id
) {
  if (!empresaId || !id) {
    throw new Error("Factura inválida.");
  }

  const { data: invoice, error: readError } =
    await db()
      .from("facturas_proveedor")
      .select(
        "id, empresa_id, tipo_dte, estado_documento, estado, total_pagar, total_pagado, proveedor_id, proveedor_nombre, numero_factura_fisica, numero_control, fecha_emision, fecha_vencimiento, condicion_operacion"
      )
      .eq("empresa_id", empresaId)
      .eq("id", id)
      .single();

  if (readError) throw readError;
  if(['05','06'].includes(invoice.tipo_dte))throw new Error('Usá el modal de la nota para confirmar o anular su aplicación al CCF.');

  if (
    normalizeDocumentStatus(invoice) !== "borrador"
  ) {
    throw new Error(
      "Solamente una factura en borrador puede confirmarse."
    );
  }

  if (!invoice.proveedor_id && !invoice.proveedor_nombre) {
    throw new Error(
      "La factura necesita un proveedor antes de confirmarse."
    );
  }

  if (
    !invoice.numero_factura_fisica &&
    !invoice.numero_control
  ) {
    throw new Error(
      "La factura necesita un número o referencia antes de confirmarse."
    );
  }

  const total = Number(invoice.total_pagar || 0);

  if (total <= 0) {
    throw new Error(
      "La factura debe tener un total mayor que cero."
    );
  }

  const now = new Date().toISOString();

  const { data, error } = await db()
    .from("facturas_proveedor")
    .update({
      estado: "confirmada",
      estado_documento: "confirmada",
      estado_pago: "pendiente",
      total_pagado: 0,
      saldo_pendiente: total,
      fecha_confirmacion: now,
      updated_at: now,
    })
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .eq("estado_documento", "borrador")
    .select("*")
    .single();

  if (error) throw error;

  const cuentaPorPagarId = await ensureSupplierPayable(data);

  const metadata = {
    ...(data.metadata || {}),
    cuenta_por_pagar_id: cuentaPorPagarId,
    tipo_operacion: "saliente",
  };

  const { data: linked, error: linkError } = await db()
    .from("facturas_proveedor")
    .update({ metadata, updated_at: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .select("*")
    .single();

  if (linkError) throw linkError;

  return normalizeSupplierInvoice({
    ...linked,
    cuenta_por_pagar_id: cuentaPorPagarId,
  });
}

export async function annulSupplierInvoice(
  empresaId,
  id
) {
  if (!empresaId || !id) {
    throw new Error("Factura inválida.");
  }

  const { data: invoice, error: readError } =
    await db()
      .from("facturas_proveedor")
      .select(
        "id, tipo_dte, estado_documento, estado, total_pagado"
      )
      .eq("empresa_id", empresaId)
      .eq("id", id)
      .single();

  if (readError) throw readError;
  if(['05','06'].includes(invoice.tipo_dte))throw new Error('Usá el modal de la nota para confirmar o anular su aplicación al CCF.');

  if (
    normalizeDocumentStatus(invoice) !== "confirmada"
  ) {
    throw new Error(
      "Solamente una factura confirmada puede anularse."
    );
  }

  if (Number(invoice.total_pagado || 0) > 0) {
    throw new Error(
      "No se puede anular una factura que ya tiene pagos."
    );
  }

  const now = new Date().toISOString();

  const { data, error } = await db()
    .from("facturas_proveedor")
    .update({
      estado: "anulada",
      estado_documento: "anulada",
      estado_pago: "pendiente",
      saldo_pendiente: 0,
      fecha_anulacion: now,
      updated_at: now,
    })
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .eq("estado_documento", "confirmada")
    .select("*")
    .single();

  if (error) throw error;

  const { error: payableError } = await db()
    .from("cuentas_por_cobrar")
    .update({ estado: "anulado", saldo: 0 })
    .eq("empresa_id", empresaId)
    .eq("origen_modulo", "compras")
    .eq("origen_id", id)
    .eq("tipo_operacion", "saliente");

  if (payableError) throw payableError;

  return normalizeSupplierInvoice(data);
}

export async function deleteSupplierInvoice(
  empresaId,
  id
) {
  if (!empresaId || !id) {
    throw new Error("Factura inválida.");
  }

  const { data: invoice, error: readError } =
    await db()
      .from("facturas_proveedor")
      .select("id, estado_documento, estado")
      .eq("empresa_id", empresaId)
      .eq("id", id)
      .single();

  if (readError) throw readError;
  if(['05','06'].includes(invoice.tipo_dte))throw new Error('Usá el modal de la nota para confirmar o anular su aplicación al CCF.');

  if (
    normalizeDocumentStatus(invoice) !== "borrador"
  ) {
    throw new Error(
      "Solamente se pueden eliminar facturas en borrador."
    );
  }

  const { error: lineError } = await db()
    .from("factura_proveedor_lineas")
    .delete()
    .eq("factura_proveedor_id", id);

  if (lineError) throw lineError;

  const { error } = await db()
    .from("facturas_proveedor")
    .delete()
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .eq("estado_documento", "borrador");

  if (error) throw error;
}

export function supplierInvoiceTypeLabel(tipoDte) {
  const labels = {
    fisica: "Factura física",
    "01": "Factura",
    "03": "Crédito fiscal",
    "05": "Nota de crédito",
    "06": "Nota de débito",
    "11": "Factura de exportación",
    "14": "Sujeto excluido",
  };

  return (
    labels[String(tipoDte || "")] ||
    `DTE ${tipoDte || "-"}`
  );
}

export function operationConditionLabel(value) {
  return (
    {
      1: "Contado",
      2: "Crédito",
      3: "Otro",
    }[Number(value)] || "Sin definir"
  );
}
