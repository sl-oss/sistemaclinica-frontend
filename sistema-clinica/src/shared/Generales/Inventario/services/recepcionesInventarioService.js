import { supabase } from "../../../../supabaseClient";

const db = () => supabase.schema("erp_core");

function asNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

export async function listInventoryProducts(empresaId) {
  if (!empresaId) return [];
  const { data, error } = await db()
    .from("productos")
    .select("id, nombre, referencia, codigo_barras, unidad_medida_id, tipo_producto, activo, se_puede_comprar")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .in("tipo_producto", ["bien_fisico", "ambos"])
    .order("nombre", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function listInventoryUnits(empresaId) {
  if (!empresaId) return [];
  const { data, error } = await db()
    .from("unidades_medida")
    .select("id, nombre, simbolo, codigo_mh, activo, orden")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function listInventoryReservationContacts(empresaId) {
  if (!empresaId) return [];

  const [contactsResult, montekidoPatientsResult, clinicPatientsResult] = await Promise.all([
    db()
      .from("contactos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("created_at", { ascending: false }),
    supabase
      .schema("erp_montekido")
      .from("pacientes")
      .select("*")
      .eq("empresa_id", empresaId),
    supabase
      .schema("erp_clinica")
      .from("pacientes")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("activo", true),
  ]);

  if (contactsResult.error) throw contactsResult.error;
  if (montekidoPatientsResult.error) {
    console.warn("No se pudieron cargar pacientes de Montekido:", montekidoPatientsResult.error.message);
  }
  if (clinicPatientsResult.error) {
    console.warn("No se pudieron cargar pacientes de Clínica:", clinicPatientsResult.error.message);
  }

  const contacts = (contactsResult.data || []).map((contact) => ({
    ...contact,
    reservado_tipo: "contacto",
    reservado_origen: "erp_core.contactos",
    nombre:
      contact.nombre ||
      contact.nombre_completo ||
      contact.razon_social ||
      contact.nombre_comercial ||
      "Contacto sin nombre",
    documento:
      contact.nit ||
      contact.dui ||
      contact.nrc ||
      contact.numero_documento ||
      contact.documento ||
      "",
    correo: contact.correo || contact.email || "",
    telefono: contact.telefono || contact.celular || "",
  }));

  const normalizePatient = (patient, origin) => ({
    ...patient,
    reservado_tipo: "paciente",
    reservado_origen: origin,
    nombre:
      patient.nombre_completo ||
      patient.nombre ||
      [patient.nombres, patient.apellidos].filter(Boolean).join(" ") ||
      "Paciente sin nombre",
    documento:
      patient.nit ||
      patient.dui ||
      patient.nrc ||
      patient.numero_documento ||
      patient.documento ||
      patient.expediente ||
      "",
    correo: patient.correo || patient.email || "",
    telefono: patient.telefono || patient.celular || "",
  });

  const patients = [
    ...(montekidoPatientsResult.data || []).map((patient) =>
      normalizePatient(patient, "erp_montekido.pacientes")
    ),
    ...(clinicPatientsResult.data || []).map((patient) =>
      normalizePatient(patient, "erp_clinica.pacientes")
    ),
  ];

  return [...patients, ...contacts].sort((a, b) =>
    String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")
  );
}

export async function getPurchaseOrderForReceipt(empresaId, pedidoCompraId) {
  const { data, error } = await db()
    .from("pedidos_compra")
    .select("*, pedido_compra_lineas(*)")
    .eq("empresa_id", empresaId)
    .eq("id", pedidoCompraId)
    .single();

  if (error) throw error;

  const purchaseLineIds = (data.pedido_compra_lineas || [])
    .map((line) => line.id)
    .filter(Boolean);

  let receivedRows = [];
  if (purchaseLineIds.length) {
    const { data: rows, error: receivedError } = await db()
      .from("inventario_operacion_lineas")
      .select("pedido_compra_linea_id, cantidad_recibida, inventario_operaciones!inner(estado, empresa_id)")
      .eq("inventario_operaciones.empresa_id", empresaId)
      .neq("inventario_operaciones.estado", "cancelado")
      .in("pedido_compra_linea_id", purchaseLineIds);

    if (receivedError) throw receivedError;
    receivedRows = rows || [];
  }

  const receivedByLine = (receivedRows || []).reduce((accumulator, row) => {
    accumulator[row.pedido_compra_linea_id] =
      asNumber(accumulator[row.pedido_compra_linea_id]) +
      asNumber(row.cantidad_recibida);
    return accumulator;
  }, {});

  const lines = (data.pedido_compra_lineas || [])
    .filter((line) => line.tipo_linea === "producto" && line.producto_id)
    .sort((a, b) => asNumber(a.orden) - asNumber(b.orden))
    .map((line) => {
      const previouslyReceived = asNumber(receivedByLine[line.id]);
      const demanded = asNumber(line.cantidad);
      const pending = Math.max(0, demanded - previouslyReceived);

      return {
        pedido_compra_linea_id: line.id,
        producto_id: line.producto_id,
        producto_nombre:
          line.producto_nombre || line.descripcion || "Producto sin nombre",
        reservado: asNumber(line.reservado_cantidad || 0),
        reservado_tipo: line.reservado_tipo || null,
        reservado_id: line.reservado_id || null,
        reservado_nombre: line.reservado_nombre || "",
        reservado_origen: line.reservado_origen || null,
        cantidad_demandada: demanded,
        cantidad_recibida_anterior: previouslyReceived,
        cantidad_pendiente: pending,
        cantidad_recibida: pending,
        unidad_medida_id: line.unidad_medida_id || null,
        unidad_medida_nombre: line.unidad_medida_nombre || "Unidad",
      };
    });

  return {
    id: null,
    codigo: "",
    empresa_id: empresaId,
    tipo_operacion: "recepcion",
    estado: "borrador",
    recibir_de_id: data.proveedor_id || null,
    recibir_de_nombre: data.proveedor_nombre || "Proveedor",
    fecha_programada: data.fecha_entrega_esperada || data.fecha_pedido || null,
    fecha_efectiva: new Date().toISOString().slice(0, 10),
    documento_origen_tipo: "orden_compra",
    documento_origen_id: data.id,
    documento_origen_numero: data.numero || "Orden de compra",
    notas: "",
    lineas: lines,
  };
}

export async function getInventoryOperation(empresaId, operationId) {
  const { data, error } = await db()
    .from("inventario_operaciones")
    .select("*, inventario_operacion_lineas(*)")
    .eq("empresa_id", empresaId)
    .eq("id", operationId)
    .single();

  if (error) throw error;

  return {
    ...data,
    lineas: (data.inventario_operacion_lineas || [])
      .sort((a, b) => asNumber(a.orden) - asNumber(b.orden))
      .map((line) => ({
        ...line,
        cantidad_pendiente: Math.max(
          0,
          asNumber(line.cantidad_demandada) -
            asNumber(line.cantidad_recibida_anterior)
        ),
      })),
  };
}

export async function saveInventoryReceipt(empresaId, receipt) {
  const header = {
    empresa_id: empresaId,
    tipo_operacion: receipt.tipo_operacion || "recepcion",
    estado: receipt.estado || "borrador",
    recibir_de_id: receipt.recibir_de_id || null,
    recibir_de_nombre: receipt.recibir_de_nombre || "",
    fecha_programada: receipt.fecha_programada || null,
    fecha_efectiva: receipt.fecha_efectiva || null,
    documento_origen_tipo: receipt.documento_origen_tipo || "orden_compra",
    documento_origen_id: receipt.documento_origen_id || null,
    documento_origen_numero: receipt.documento_origen_numero || "",
    notas: receipt.notas || null,
    updated_at: new Date().toISOString(),
  };

  let saved;

  if (receipt.id) {
    const { data, error } = await db()
      .from("inventario_operaciones")
      .update(header)
      .eq("empresa_id", empresaId)
      .eq("id", receipt.id)
      .select("*")
      .single();

    if (error) throw error;
    saved = data;

    const { error: deleteError } = await db()
      .from("inventario_operacion_lineas")
      .delete()
      .eq("inventario_operacion_id", receipt.id);

    if (deleteError) throw deleteError;
  } else {
    const { data, error } = await db()
      .from("inventario_operaciones")
      .insert(header)
      .select("*")
      .single();

    if (error) throw error;
    saved = data;
  }

  const rows = (receipt.lineas || []).map((line, index) => ({
    empresa_id: empresaId,
    inventario_operacion_id: saved.id,
    pedido_compra_linea_id: line.pedido_compra_linea_id || null,
    orden: index + 1,
    producto_id: line.producto_id,
    producto_nombre: line.producto_nombre || "",
    reservado: asNumber(line.reservado),
    reservado_tipo: line.reservado_tipo || null,
    reservado_id: line.reservado_id || null,
    reservado_nombre: line.reservado_nombre || null,
    reservado_origen: line.reservado_origen || null,
    cantidad_demandada: asNumber(line.cantidad_demandada),
    cantidad_recibida_anterior: asNumber(line.cantidad_recibida_anterior),
    cantidad_recibida: asNumber(line.cantidad_recibida),
    unidad_medida_id: line.unidad_medida_id || null,
    unidad_medida_nombre: line.unidad_medida_nombre || "Unidad",
  }));

  if (rows.length) {
    const { error } = await db().from("inventario_operacion_lineas").insert(rows);
    if (error) throw error;
  }

  return getInventoryOperation(empresaId, saved.id);
}

export async function completeInventoryReceipt(empresaId, receipt) {
  const saved = await saveInventoryReceipt(empresaId, {
    ...receipt,
    estado: "borrador",
  });

  const { data, error } = await db().rpc("confirmar_recepcion_inventario", {
    p_empresa_id: empresaId,
    p_operacion_id: saved.id,
  });

  if (error) throw error;
  return data;
}

export async function cancelInventoryOperation(empresaId, operationId) {
  const { data, error } = await db()
    .from("inventario_operaciones")
    .update({
      estado: "cancelado",
      cancelado_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("empresa_id", empresaId)
    .eq("id", operationId)
    .eq("estado", "borrador")
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function listInventoryOperations(empresaId, filters = {}) {
  if (!empresaId) return [];

  let query = db()
    .from("inventario_operaciones")
    .select(`
      *,
      inventario_operacion_lineas(
        id,
        producto_id,
        cantidad_demandada,
        cantidad_recibida,
        reservado
      )
    `)
    .eq("empresa_id", empresaId)
    .order("created_at", { ascending: false });

  if (filters.tipoOperacion && filters.tipoOperacion !== "todos") {
    query = query.eq("tipo_operacion", filters.tipoOperacion);
  }

  if (filters.estado && filters.estado !== "todos") {
    query = query.eq("estado", filters.estado);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((row) => {
    const lines = row.inventario_operacion_lineas || [];
    return {
      ...row,
      lineas_count: lines.length,
      productos_count: new Set(lines.map((line) => line.producto_id).filter(Boolean)).size,
      cantidad_demandada_total: lines.reduce(
        (sum, line) => sum + asNumber(line.cantidad_demandada),
        0
      ),
      cantidad_recibida_total: lines.reduce(
        (sum, line) => sum + asNumber(line.cantidad_recibida),
        0
      ),
      reservado_total: lines.reduce(
        (sum, line) => sum + asNumber(line.reservado),
        0
      ),
    };
  });
}

export async function getInventoryAvailability(empresaId, productIds = []) {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  if (!empresaId || !uniqueIds.length) return {};

  const { data, error } = await db()
    .from("inventario_existencias")
    .select("producto_id, cantidad_disponible")
    .eq("empresa_id", empresaId)
    .in("producto_id", uniqueIds);

  if (error) throw error;

  return (data || []).reduce((accumulator, row) => {
    accumulator[row.producto_id] = asNumber(row.cantidad_disponible);
    return accumulator;
  }, {});
}

export async function createInventoryReturn(empresaId, payload) {
  const receipt = payload?.receipt;
  const lines = payload?.lineas || [];

  if (!empresaId || !receipt?.id) {
    throw new Error("No se encontró la recepción de origen.");
  }

  const header = {
    empresa_id: empresaId,
    tipo_operacion: "devolucion",
    estado: "borrador",
    recibir_de_id: receipt.recibir_de_id || null,
    recibir_de_nombre: receipt.recibir_de_nombre || "Proveedor",
    fecha_programada: payload.fecha_efectiva || null,
    fecha_efectiva: payload.fecha_efectiva || new Date().toISOString().slice(0, 10),
    documento_origen_tipo: "recepcion_inventario",
    documento_origen_id: receipt.id,
    documento_origen_numero: receipt.codigo || "Recepción",
    operacion_origen_id: receipt.id,
    notas: payload.notas || null,
    metadata: {
      recepcion_codigo: receipt.codigo || null,
      orden_compra_id: receipt.documento_origen_id || null,
      orden_compra_numero: receipt.documento_origen_numero || null,
    },
    updated_at: new Date().toISOString(),
  };

  const { data: operation, error: operationError } = await db()
    .from("inventario_operaciones")
    .insert(header)
    .select("*")
    .single();

  if (operationError) throw operationError;

  const rows = lines.map((line, index) => ({
    empresa_id: empresaId,
    inventario_operacion_id: operation.id,
    pedido_compra_linea_id: null,
    orden: index + 1,
    producto_id: line.producto_id,
    producto_nombre: line.producto_nombre || "Producto",
    reservado: 0,
    cantidad_demandada: asNumber(line.cantidad_recibida_original),
    cantidad_recibida_anterior: 0,
    cantidad_recibida: asNumber(line.cantidad_devolver),
    unidad_medida_id: line.unidad_medida_id || null,
    unidad_medida_nombre: line.unidad_medida_nombre || "Unidad",
  }));

  const { error: linesError } = await db()
    .from("inventario_operacion_lineas")
    .insert(rows);

  if (linesError) {
    await db().from("inventario_operaciones").delete().eq("id", operation.id);
    throw linesError;
  }

  const { data, error } = await db().rpc("confirmar_devolucion_inventario", {
    p_empresa_id: empresaId,
    p_operacion_id: operation.id,
  });

  if (error) throw error;
  return data;
}
