import { supabase } from "../../../supabaseClient";

const db = () => supabase.schema("erp_core");

export async function listPaymentTerms(empresaId, { includeInactive = false } = {}) {
  if (!empresaId) return [];

  let query = db()
    .from("terminos_pago")
    .select("id, empresa_id, nombre, dias_credito, activo, created_at, updated_at")
    .eq("empresa_id", empresaId)
    .order("dias_credito", { ascending: true })
    .order("nombre", { ascending: true });

  if (!includeInactive) query = query.eq("activo", true);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function savePaymentTerm(empresaId, term) {
  if (!empresaId) throw new Error("No se encontró la empresa activa.");

  const nombre = String(term?.nombre || "").trim();
  const diasCredito = Number(term?.dias_credito ?? 0);

  if (!nombre) throw new Error("Escribí el nombre del término.");
  if (!Number.isInteger(diasCredito) || diasCredito < 0) {
    throw new Error("Los días de crédito deben ser un número entero igual o mayor que cero.");
  }

  const payload = {
    empresa_id: empresaId,
    nombre,
    dias_credito: diasCredito,
    updated_at: new Date().toISOString(),
  };

  const query = term?.id
    ? db().from("terminos_pago").update(payload).eq("empresa_id", empresaId).eq("id", term.id)
    : db().from("terminos_pago").insert({ ...payload, activo: true });

  const { data, error } = await query.select("*").single();
  if (error) throw error;
  return data;
}

export async function setPaymentTermActive(empresaId, termId, activo) {
  const { data, error } = await db()
    .from("terminos_pago")
    .update({ activo: Boolean(activo), updated_at: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("id", termId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export function paymentTermOptions(terms = []) {
  return terms.map((term) => ({
    value: term.id,
    label: term.nombre,
    dias_credito: Number(term.dias_credito || 0),
    term,
  }));
}

export function addDaysToDate(dateValue, days = 0) {
  if (!dateValue) return "";
  const [year, month, day] = String(dateValue).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + Number(days || 0));
  return date.toISOString().slice(0, 10);
}
