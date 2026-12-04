import { supabase } from "../../../supabaseClient";
import {
  createSignatureDocument,
  markSignatureDocumentReady,
  saveSignatureDocumentLayout,
  sendExternalSignatureRequest,
} from "../../../shared/FirmaElectronica/services/firmaElectronicaService";

const db = () => supabase.schema("erp_core");

async function createPurchaseOrderSignatureDocument({
  empresaId,
  pedido,
  approver,
  pdfFile,
  pdfPageNumber,
}) {
  if (!pdfFile) {
    throw new Error("No se generó el PDF original de la orden de compra.");
  }

  const document = await createSignatureDocument(empresaId, pdfFile, {
    titulo: `Autorización ${pedido?.numero || "pedido de compra"}`,
    modulo_origen: "compras",
    documento_origen_id: pedido.id,
    documento_origen_numero: pedido.numero || null,
    metadata: {
      tipo: "autorizacion_pedido_compra",
      pedido_compra_id: pedido.id,
      autorizador_user_id: approver.user_id,
      origen_pdf: "PedidoCompraPdf.jsx",
    },
  });

  const participantId = crypto.randomUUID();
  const pageNumber = Number(pdfPageNumber || 1);
  // La autorización de compras utiliza únicamente tres campos:
  // 1) información del autorizador tomada de su configuración,
  // 2) firma y 3) sello. Firma Electrónica precarga los tres.
  const fields = [
    {
      id: crypto.randomUUID(),
      participante_id: participantId,
      tipo_campo: "multilinea",
      pagina: pageNumber,
      posicion_x: 8,
      posicion_y: 79,
      ancho: 40,
      alto: 13,
      etiqueta: "Información del autorizador",
      obligatorio: true,
      configuracion: {
        tamano_fuente: 10,
        origen_valor: "configuracion_firma_usuario",
      },
    },
    {
      id: crypto.randomUUID(),
      participante_id: participantId,
      tipo_campo: "firma",
      pagina: pageNumber,
      posicion_x: 52,
      posicion_y: 80,
      ancho: 22,
      alto: 11,
      etiqueta: "Firma del autorizador",
      obligatorio: true,
      configuracion: {
        origen_valor: "configuracion_firma_usuario",
      },
    },
    {
      id: crypto.randomUUID(),
      participante_id: participantId,
      tipo_campo: "sello",
      pagina: pageNumber,
      posicion_x: 77,
      posicion_y: 79,
      ancho: 15,
      alto: 13,
      etiqueta: "Sello",
      obligatorio: true,
      configuracion: {
        origen_valor: "configuracion_firma_usuario",
      },
    },
  ];

  const participant = {
    id: participantId,
    user_id: approver.user_id,
    nombre:
      approver.nombre || approver.nombre_mostrar || "Autorizador",
    correo: approver.correo || null,
    rol: "firmante",
    orden_firma: 1,
    estado: "pendiente",
  };

  const layout = await saveSignatureDocumentLayout(
    empresaId,
    document.id,
    fields,
    [participant]
  );

  const persistedParticipantId =
    layout?.participantIdMap?.[participantId] || participantId;
  const persistedParticipant = {
    ...participant,
    id: persistedParticipantId,
  };
  const persistedFields = fields.map((field) => ({
    ...field,
    participante_id:
      field.participante_id === participantId
        ? persistedParticipantId
        : field.participante_id,
  }));

  await markSignatureDocumentReady(empresaId, document.id);
  return {
    document,
    participant: persistedParticipant,
    fields: persistedFields,
  };
}


function empresaDisplayName(empresa) {
  return (
    empresa?.nombre_comercial ||
    empresa?.razon_social ||
    empresa?.nombre ||
    "Empresa"
  );
}

function empresaAddress(empresa) {
  return [
    empresa?.direccion,
    empresa?.calle,
    empresa?.municipio,
    empresa?.ciudad,
    empresa?.departamento,
    empresa?.pais_nombre,
  ]
    .filter(Boolean)
    .join(", ");
}

export async function listDeliveryCompanies() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user?.id) return [];

  const { data: memberships, error: membershipsError } = await supabase
    .from("empresa_usuarios")
    .select("empresa_id, activo")
    .eq("user_id", user.id)
    .eq("activo", true);

  if (membershipsError) throw membershipsError;

  const empresaIds = Array.from(
    new Set((memberships || []).map((item) => item.empresa_id).filter(Boolean))
  );

  if (!empresaIds.length) return [];

  // Se usa select("*") para no depender de columnas opcionales como
  // nombre_comercial, razón_social, ciudad, etc.
  const { data: empresas, error: empresasError } = await supabase
    .from("empresas")
    .select("*")
    .in("id", empresaIds);

  if (empresasError) throw empresasError;

  return (empresas || [])
    .map((empresa) => ({
      ...empresa,
      nombre_mostrar: empresaDisplayName(empresa),
      direccion_completa: empresaAddress(empresa),
    }))
    .sort((a, b) =>
      String(a.nombre_mostrar || "").localeCompare(
        String(b.nombre_mostrar || "")
      )
    );
}

export async function getCurrentPurchaseOrderAuthor() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user?.id) {
    return {
      user_id: null,
      nombre: "",
    };
  }

  const baseName =
    user.user_metadata?.nombre ||
    user.user_metadata?.name ||
    user.email?.split("@")?.[0] ||
    "Usuario";

  const { data: profile, error: profileError } = await db()
    .from("usuario_perfiles")
    .select("nombre, correo_usuario")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    console.warn(
      "No se pudo cargar el perfil para elaborado por:",
      profileError.message
    );
  }

  return {
    user_id: user.id,
    nombre: profile?.nombre || baseName,
  };
}

export async function listPurchaseOrders(empresaId) {
  const { data, error } = await db()
    .from("pedidos_compra")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getPurchaseOrder(empresaId, id) {
  const { data, error } = await db()
    .from("pedidos_compra")
    .select("*, pedido_compra_lineas(*)")
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .single();

  if (error) throw error;

  return {
    ...data,
    lineas: (data.pedido_compra_lineas || []).sort(
      (a, b) => Number(a.orden || 0) - Number(b.orden || 0)
    ),
  };
}

export async function savePurchaseOrder(empresaId, pedido, totals) {
  const author = await getCurrentPurchaseOrderAuthor();

  const header = {
    empresa_id: empresaId,
    empresa_entrega_id: pedido.empresa_entrega_id || empresaId || null,
    empresa_entrega_nombre:
      pedido.empresa_entrega_nombre ||
      pedido.empresa_destino_nombre ||
      "",
    direccion_entrega: pedido.direccion_entrega || "",
    elaborado_por_user_id:
      pedido.elaborado_por_user_id || author.user_id || null,
    elaborado_por_nombre:
      pedido.elaborado_por_nombre || author.nombre || "",
    proveedor_id: pedido.proveedor_id || null,
    proveedor_nombre: pedido.proveedor_nombre || "",
    proveedor_correo: pedido.proveedor_correo || "",
    referencia_proveedor: pedido.referencia_proveedor || null,
    termino_pago: pedido.termino_pago_nombre || pedido.termino_pago || "Contado",
    termino_pago_id: pedido.termino_pago_id || null,
    termino_pago_nombre: pedido.termino_pago_nombre || pedido.termino_pago || "Contado",
    dias_credito: Number(pedido.dias_credito || 0),
    fecha_pedido: pedido.fecha_pedido,
    fecha_entrega_esperada: pedido.fecha_entrega_esperada || null,
    moneda: pedido.moneda || "USD",
    notas_internas: pedido.notas_internas || null,
    terminos_condiciones: pedido.terminos_condiciones || null,
    estado: pedido.estado || "borrador",
    subtotal: totals.subtotal,
    descuento_total: totals.descuento,
    impuesto_total: totals.impuestos,
    total: totals.total,
    updated_at: new Date().toISOString(),
  };

  let saved;

  if (pedido.id) {
    const { data, error } = await db()
      .from("pedidos_compra")
      .update(header)
      .eq("id", pedido.id)
      .eq("empresa_id", empresaId)
      .select("*")
      .single();

    if (error) throw error;
    saved = data;

    const { error: deleteError } = await db()
      .from("pedido_compra_lineas")
      .delete()
      .eq("pedido_compra_id", pedido.id);

    if (deleteError) throw deleteError;
  } else {
    const { data, error } = await db()
      .from("pedidos_compra")
      .insert(header)
      .select("*")
      .single();

    if (error) throw error;
    saved = data;
  }

  const rows = (pedido.lineas || []).map((line, index) => ({
    empresa_id: empresaId,
    pedido_compra_id: saved.id,
    orden: index + 1,
    tipo_linea: line.tipo_linea,
    producto_id: line.producto_id || null,
    producto_nombre: line.producto_nombre || null,
    descripcion: line.descripcion || null,
    unidad_medida_id: line.unidad_medida_id || null,
    unidad_medida_nombre: line.unidad_medida_nombre || null,
    reservado_tipo: line.reservado_tipo || null,
    reservado_id: line.reservado_id || null,
    reservado_nombre: line.reservado_nombre || null,
    reservado_origen: line.reservado_origen || null,
    cantidad: Number(line.cantidad || 0),
    precio_unitario: Number(line.precio_unitario || 0),
    descuento_porcentaje: Number(line.descuento_porcentaje || 0),
    descuento_total: Number(line.descuento_total || 0),
    impuesto_ids: line.impuesto_ids || [],
    impuestos_snapshot: line.impuestos_snapshot || [],
    subtotal: Number(line.subtotal || 0),
    impuesto_total: Number(line.impuesto_total || 0),
    total: Number(line.total || 0),
  }));

  if (rows.length) {
    const { error } = await db().from("pedido_compra_lineas").insert(rows);
    if (error) throw error;
  }

  return getPurchaseOrder(empresaId, saved.id);
}

export async function setPurchaseOrderStatus(empresaId, id, estado) {
  const { data, error } = await db()
    .from("pedidos_compra")
    .update({
      estado,
      updated_at: new Date().toISOString(),
      confirmado_at: estado === "confirmado" ? new Date().toISOString() : undefined,
      cancelado_at: estado === "cancelado" ? new Date().toISOString() : undefined,
    })
    .eq("empresa_id", empresaId)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function listContacts(empresaId) {
  const { data, error } = await db()
    .from("contactos")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function listProducts(empresaId) {
  const { data, error } = await db()
    .from("productos")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("nombre", { ascending: true });

  if (error) throw error;
  return data || [];
}

function normalizeIncludedPrice(value) {
  const normalized = String(value || "predeterminado")
    .trim()
    .toLowerCase();

  return {
    modo: normalized,
    incluido:
      normalized === "incluido" ||
      normalized === "predeterminado",
  };
}

export async function listTaxesForCompany() {
  const { data, error } = await db()
    .from("impuestos")
    .select(
      "id, nombre, calculo, importe, tipo_impuesto, descripcion, ambito, incluido_precio, activo, metadata"
    )
    .eq("activo", true)
    .in("tipo_impuesto", ["compras", "ambos"])
    .order("nombre", { ascending: true });

  if (error) throw error;

  return (data || []).map((tax) => {
    const included = normalizeIncludedPrice(tax.incluido_precio);

    return {
      ...tax,
      incluido_precio: included.incluido,
      incluido_precio_modo: included.modo,
    };
  });
}

export async function listPatients(empresaId) {
  const [montekidoResult, clinicaResult] = await Promise.all([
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

  if (montekidoResult.error) {
    console.warn(
      "No se pudieron cargar pacientes de Montekido:",
      montekidoResult.error.message
    );
  }

  if (clinicaResult.error) {
    console.warn(
      "No se pudieron cargar pacientes de Clínica:",
      clinicaResult.error.message
    );
  }

  const montekido = (montekidoResult.data || []).map((patient) => ({
    ...patient,
    _origen: "erp_montekido",
    _key: `erp_montekido-${patient.id}`,
  }));

  const clinica = (clinicaResult.data || []).map((patient) => ({
    ...patient,
    nombre_completo: patient.nombre,
    _origen: "erp_clinica",
    _key: `erp_clinica-${patient.id}`,
  }));

  return [...clinica, ...montekido].sort((a, b) =>
    String(a.nombre_completo || a.nombre || "").localeCompare(
      String(b.nombre_completo || b.nombre || "")
    )
  );
}

export async function listUnits(empresaId) {
  const { data, error } = await db()
    .from("unidades_medida")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function uploadSupplierInvoiceFiles({
  empresaId,
  pedidoCompraId,
  pdf,
  json,
  dte = null,
}) {
  const records = [];
  const codigoGeneracion = dte?.codigo_generacion || null;

  for (const [tipo, file] of [["pdf", pdf], ["json", json]]) {
    if (!file) continue;

    const extension = file.name.split(".").pop()?.toLowerCase() || tipo;
    const safeCode = String(codigoGeneracion || crypto.randomUUID())
      .replace(/[^a-zA-Z0-9-]/g, "")
      .toUpperCase();
    const path = `${empresaId}/${pedidoCompraId}/${safeCode}/${tipo}-${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("compras-documentos")
      .upload(path, file, {
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) throw uploadError;

    records.push({
      empresa_id: empresaId,
      pedido_compra_id: pedidoCompraId,
      tipo_archivo: tipo,
      nombre_archivo: file.name,
      storage_bucket: "compras-documentos",
      storage_path: path,
      mime_type: file.type || null,
      tamano_bytes: file.size || null,
      tipo_dte: dte?.tipo_dte || null,
      codigo_generacion: codigoGeneracion,
      numero_control: dte?.numero_control || null,
      metadata: {
        origen: "pedido_compra",
        fecha_emision: dte?.fecha_emision || null,
        proveedor_nombre: dte?.proveedor_nombre || null,
      },
    });
  }

  if (records.length) {
    const { data, error } = await db()
      .from("pedido_compra_archivos")
      .insert(records)
      .select("*");
    if (error) throw error;
    return data || records;
  }

  return records;
}

const AUTHORIZER_ROLES = ["super_owner", "owner", "admin"];

export async function getCurrentCompanyMembership(empresaId) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user?.id) return null;

  const { data, error } = await supabase
    .from("empresa_usuarios")
    .select("id, empresa_id, user_id, codigo_usuario, nombre_mostrar, rol, permisos, activo")
    .eq("empresa_id", empresaId)
    .eq("user_id", user.id)
    .eq("activo", true)
    .maybeSingle();

  if (error) throw error;

  return data
    ? {
        ...data,
        correo: user.email || "",
        puede_autorizar: AUTHORIZER_ROLES.includes(data.rol),
      }
    : null;
}

export async function listPurchaseOrderApprovers(empresaId) {
  const { data: memberships, error } = await supabase
    .from("empresa_usuarios")
    .select("id, empresa_id, user_id, codigo_usuario, nombre_mostrar, rol, activo")
    .eq("empresa_id", empresaId)
    .eq("activo", true)
    .in("rol", AUTHORIZER_ROLES)
    .order("nombre_mostrar", { ascending: true });

  if (error) throw error;
  if (!memberships?.length) return [];

  const userIds = memberships.map((item) => item.user_id).filter(Boolean);
  const { data: profiles, error: profileError } = await db()
    .from("usuario_perfiles")
    .select("user_id, nombre, correo_usuario")
    .in("user_id", userIds);

  if (profileError) {
    console.warn("No se pudieron cargar los correos de los autorizadores:", profileError.message);
  }

  const profileMap = new Map((profiles || []).map((item) => [String(item.user_id), item]));

  return memberships.map((item) => {
    const profile = profileMap.get(String(item.user_id));
    return {
      ...item,
      nombre: profile?.nombre || item.nombre_mostrar || item.codigo_usuario || "Usuario",
      correo: profile?.correo_usuario || "",
    };
  });
}

export async function requestPurchaseOrderAuthorization({
  empresaId,
  pedido,
  approver,
  pdfFile,
  pdfPageNumber,
}) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!pedido?.id) throw new Error("Guardá la orden antes de solicitar autorización.");
  if (!approver?.user_id) throw new Error("Seleccioná un autorizador válido.");
  if (!approver?.correo) {
    throw new Error("El autorizador no tiene correo configurado en su perfil.");
  }

  const now = new Date().toISOString();
  const signature = await createPurchaseOrderSignatureDocument({
    empresaId,
    pedido,
    approver,
    pdfFile,
    pdfPageNumber,
  });

  const { data: authorization, error: authorizationError } = await db()
    .from("pedido_compra_autorizaciones")
    .upsert(
      {
        empresa_id: empresaId,
        pedido_compra_id: pedido.id,
        solicitado_por: user?.id || null,
        autorizador_user_id: approver.user_id,
        autorizador_nombre: approver.nombre || approver.nombre_mostrar || "",
        autorizador_correo: approver.correo,
        estado: "pendiente",
        solicitado_at: now,
        firma_documento_id: signature.document.id,
        firma_metadata: {
          participante_id: signature.participant.id,
          documento_firma_id: signature.document.id,
        },
        updated_at: now,
      },
      { onConflict: "pedido_compra_id" }
    )
    .select("*")
    .single();

  if (authorizationError) throw authorizationError;

  const { data: order, error: orderError } = await db()
    .from("pedidos_compra")
    .update({
      estado: "autorizacion_pendiente",
      autorizacion_solicitada_at: now,
      autorizacion_solicitada_a: approver.user_id,
      autorizacion_firma_documento_id: signature.document.id,
      updated_at: now,
    })
    .eq("empresa_id", empresaId)
    .eq("id", pedido.id)
    .select("*")
    .single();

  if (orderError) throw orderError;

  const { error: notificationError } = await db().from("notificaciones").insert({
    empresa_id: empresaId,
    user_id: approver.user_id,
    tipo: "autorizacion_pedido_compra",
    titulo: `Orden ${pedido.numero || ""} pendiente de autorización`.trim(),
    mensaje: `${pedido.proveedor_nombre || "Proveedor"} · ${pedido.moneda || "USD"} ${Number(pedido.total || 0).toFixed(2)}`,
    enlace: `/compras/pedidos/${pedido.id}`,
    metadata: {
      pedido_compra_id: pedido.id,
      numero: pedido.numero || null,
      autorizacion_id: authorization.id,
      documento_firma_id: signature.document.id,
    },
  });

  if (notificationError) {
    console.warn("No se pudo crear la notificación interna:", notificationError.message);
  }

  await sendExternalSignatureRequest(
    empresaId,
    signature.document.id,
    signature.participant,
    signature.fields,
    {
      subject: `Autorizar orden ${pedido.numero || ""}`.trim(),
      text: `Revisá y firmá la orden de compra ${pedido.numero || ""}.`,
      html: `<p>Se te ha solicitado revisar y firmar la orden de compra <strong>${pedido.numero || ""}</strong>.</p><p><strong>Proveedor:</strong> ${pedido.proveedor_nombre || "—"}<br/><strong>Total:</strong> ${pedido.moneda || "USD"} ${Number(pedido.total || 0).toFixed(2)}</p>`,
      templateCode: "solicitud_firma_documento",
    }
  );

  return {
    ...order,
    autorizacion: authorization,
    firma_documento_id: signature.document.id,
    correo_enviado: true,
  };
}

export async function authorizePurchaseOrder({ empresaId, pedidoId, signatureResult }) {
  const membership = await getCurrentCompanyMembership(empresaId);
  if (!membership?.puede_autorizar) {
    throw new Error("Solo un OWNER o ADMIN activo puede autorizar esta orden.");
  }

  const now = new Date().toISOString();
  const documentId = signatureResult?.documentId || signatureResult?.id || null;

  // Primero buscamos la solicitud vinculada al documento firmado. Así funciona
  // tanto cuando se firma dentro del ERP como cuando se abre desde el correo.
  let authorizationQuery = db()
    .from("pedido_compra_autorizaciones")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("pedido_compra_id", pedidoId);

  if (documentId) {
    authorizationQuery = authorizationQuery.eq("firma_documento_id", documentId);
  }

  const { data: currentAuthorization, error: currentAuthorizationError } =
    await authorizationQuery.maybeSingle();

  if (currentAuthorizationError) throw currentAuthorizationError;
  if (!currentAuthorization) {
    throw new Error("No se encontró la solicitud de autorización vinculada al documento firmado.");
  }

  let authorization = currentAuthorization;

  // Operación idempotente: si el documento ya sincronizó la autorización,
  // no vuelve a fallar al recargar o firmar desde otra pestaña.
  if (currentAuthorization.estado !== "autorizado") {
    const { data, error } = await db()
      .from("pedido_compra_autorizaciones")
      .update({
        estado: "autorizado",
        autorizado_por: membership.user_id,
        autorizado_nombre:
          membership.nombre_mostrar || membership.codigo_usuario || "",
        autorizado_at: now,
        firma_documento_id: documentId || currentAuthorization.firma_documento_id,
        firma_metadata: signatureResult || {},
        updated_at: now,
      })
      .eq("empresa_id", empresaId)
      .eq("id", currentAuthorization.id)
      .select("*")
      .single();

    if (error) throw error;
    authorization = data;
  }

  const { data: order, error: orderError } = await db()
    .from("pedidos_compra")
    .update({
      estado: "autorizado",
      autorizado_at: authorization.autorizado_at || now,
      autorizado_por: authorization.autorizado_por || membership.user_id,
      autorizacion_firma_documento_id:
        authorization.firma_documento_id || documentId,
      updated_at: now,
    })
    .eq("empresa_id", empresaId)
    .eq("id", pedidoId)
    .select("*")
    .single();

  if (orderError) throw orderError;
  return { ...order, autorizacion: authorization };
}

export async function resetPurchaseOrderAuthorization(empresaId, pedidoId) {
  const now = new Date().toISOString();

  await db()
    .from("pedido_compra_autorizaciones")
    .update({ estado: "restablecido", updated_at: now })
    .eq("empresa_id", empresaId)
    .eq("pedido_compra_id", pedidoId)
    .neq("estado", "autorizado");

  const { data, error } = await db()
    .from("pedidos_compra")
    .update({
      estado: "borrador",
      autorizacion_solicitada_at: null,
      autorizacion_solicitada_a: null,
      updated_at: now,
    })
    .eq("empresa_id", empresaId)
    .eq("id", pedidoId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
