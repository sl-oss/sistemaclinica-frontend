import { useEffect, useMemo, useState } from "react";
import ModalShell from "./ModalShell";
import { parseSupplierInvoiceJson } from "../services/parseSupplierInvoiceJson";

function extraerUuid(value) {
  return (
    String(value || "").match(
      /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i
    )?.[0]?.toUpperCase() || null
  );
}

function money(value) {
  return Number(value || 0).toLocaleString("es-US", {
    style: "currency",
    currency: "USD",
  });
}

function normalizeDocument(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function firstValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== null && value !== undefined && String(value).trim()) {
      return String(value).trim();
    }
  }
  return "";
}

function providerDocuments(provider) {
  return [
    {
      type: "NIT",
      value: firstValue(provider, ["nit", "numero_nit", "documento_nit"]),
    },
    {
      type: "NRC",
      value: firstValue(provider, ["nrc", "numero_nrc", "registro_iva"]),
    },
    {
      type: "DUI",
      value: firstValue(provider, ["dui", "numero_dui"]),
    },
    {
      type: "PASAPORTE",
      value: firstValue(provider, [
        "pasaporte",
        "numero_pasaporte",
        "passport",
      ]),
    },
    {
      type: String(
        firstValue(provider, [
          "tipo_documento",
          "documento_tipo",
          "tipo_identificacion",
        ]) || "DOCUMENTO"
      ).toUpperCase(),
      value: firstValue(provider, [
        "documento_numero",
        "numero_documento",
        "numero_identificacion",
        "identificacion",
        "documento",
      ]),
    },
  ].filter((item) => normalizeDocument(item.value));
}

function dteDocuments(header) {
  return [
    { type: "NIT", value: header?.proveedor_nit },
    { type: "NRC", value: header?.proveedor_nrc },
    {
      type: String(header?.proveedor_documento_tipo || "DOCUMENTO").toUpperCase(),
      value: header?.proveedor_documento_numero,
    },
  ].filter((item) => normalizeDocument(item.value));
}

function compareProviderDocuments(provider, header) {
  const orderDocs = providerDocuments(provider);
  const jsonDocs = dteDocuments(header);

  if (!orderDocs.length || !jsonDocs.length) {
    return {
      status: "warning",
      title: "No se pudo validar el documento del proveedor",
      detail:
        "Falta NIT, NRC, DUI, pasaporte u otro documento en la ODC o en el JSON. Verificá manualmente que la factura corresponda al proveedor.",
      orderDocs,
      jsonDocs,
    };
  }

  const match = orderDocs.some((orderDoc) =>
    jsonDocs.some(
      (jsonDoc) =>
        normalizeDocument(orderDoc.value) === normalizeDocument(jsonDoc.value)
    )
  );

  return match
    ? {
        status: "ok",
        title: "El documento del proveedor coincide con la ODC",
        detail: "Se encontró coincidencia entre los documentos registrados.",
        orderDocs,
        jsonDocs,
      }
    : {
        status: "warning",
        title: "El proveedor no coincide",
        detail:
          "Verificá que la factura sea del proveedor de la Orden de Compra. El NIT, NRC, DUI, pasaporte u otro documento del JSON no coincide con el registrado en la ODC.",
        orderDocs,
        jsonDocs,
      };
}

function ValidationRow({ status, title, detail, children }) {
  const warning = status === "warning";
  const duplicate = status === "duplicate";

  return (
    <div
      className={`rounded-xl px-3.5 py-3 ring-1 ${
        duplicate
          ? "bg-rose-50 text-rose-800 ring-rose-200"
          : warning
          ? "bg-amber-50 text-amber-900 ring-amber-200"
          : "bg-emerald-50 text-emerald-800 ring-emerald-200"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-sm font-black">
          {duplicate || warning ? "⚠" : "✓"}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-black">{title}</p>
          {detail && <p className="mt-1 text-[11px] font-semibold leading-4 opacity-80">{detail}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

export default function FacturaProveedorUploadModal({
  open,
  onClose,
  onSubmit,
  onCheckDuplicate,
  context,
}) {
  const [pdf, setPdf] = useState(null);
  const [json, setJson] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPdf(null);
    setJson(null);
    setParsed(null);
    setDuplicate(null);
    setCheckingDuplicate(false);
    setMessage("");
    setSaving(false);
  }, [open]);

  const providerValidation = useMemo(
    () =>
      parsed
        ? compareProviderDocuments(context?.proveedor || {}, parsed.header)
        : null,
    [context?.proveedor, parsed]
  );

  const pdfValidation = useMemo(() => {
    if (!parsed || !pdf) return null;
    const code = String(parsed.header.codigo_generacion || "").toUpperCase();
    const pdfCode = extraerUuid(pdf.name);

    if (!pdfCode) {
      return {
        status: "warning",
        title: "No se pudo validar el PDF por nombre",
        detail:
          "El nombre del PDF no contiene un código de generación. Verificá manualmente que corresponda al JSON.",
      };
    }

    return pdfCode === code
      ? {
          status: "ok",
          title: "El PDF y el JSON corresponden al mismo DTE",
          detail: "El código de generación coincide en ambos archivos.",
        }
      : {
          status: "warning",
          title: "El PDF y el JSON podrían ser documentos diferentes",
          detail:
            "El código encontrado en el nombre del PDF no coincide con el código de generación del JSON.",
        };
  }, [parsed, pdf]);

  const totalValidation = useMemo(() => {
    if (!parsed) return null;
    const orderTotal = Number(context?.totalPedido || 0);
    const dteTotal = Number(parsed.header.total_pagar || 0);
    const difference = Number((dteTotal - orderTotal).toFixed(2));

    return Math.abs(difference) < 0.01
      ? {
          status: "ok",
          title: "El total del DTE coincide con la ODC",
          detail: `${money(dteTotal)} en ambos documentos.`,
        }
      : {
          status: "warning",
          title: "El total del DTE es diferente al total de la ODC",
          detail: `ODC: ${money(orderTotal)} · DTE: ${money(dteTotal)} · Diferencia: ${money(difference)}`,
        };
  }, [context?.totalPedido, parsed]);

  const readJson = async (file) => {
    setJson(file);
    setParsed(null);
    setDuplicate(null);
    setMessage("");

    if (!file) return;

    try {
      const payload = JSON.parse(await file.text());
      const result = parseSupplierInvoiceJson(payload, context);
      if(result.soloLectura)throw new Error("El DCL se lee desde Facturas de proveedor > Leer JSON / CCF + DCL.");
      setParsed(result);

      const code = result?.header?.codigo_generacion;
      if (code && onCheckDuplicate) {
        setCheckingDuplicate(true);
        try {
          const existing = await onCheckDuplicate(code);
          setDuplicate(existing || null);
        } finally {
          setCheckingDuplicate(false);
        }
      }
    } catch (error) {
      console.error(error);
      setMessage(error.message || "El JSON no corresponde a un DTE compatible.");
      setCheckingDuplicate(false);
    }
  };

  const submit = async () => {
    setMessage("");

    if (!pdf || !json || !parsed) {
      setMessage("Seleccioná el PDF y un JSON DTE válido para continuar.");
      return;
    }

    if (duplicate) {
      setMessage(
        "Este documento ya existe y se está intentando duplicar. Cerrá esta ventana y verificá la factura registrada."
      );
      return;
    }

    setSaving(true);
    try {
      await onSubmit?.({ pdf, json, parsed });
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudieron guardar los archivos.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Subir factura del proveedor"
      subtitle="El JSON reconocerá el DTE y validará la información contra la Orden de Compra."
      onClose={saving ? undefined : onClose}
      maxWidth="max-w-4xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-black text-slate-700 disabled:opacity-40"
          >
            {duplicate ? "Cerrar" : "Cancelar"}
          </button>
          {!duplicate && (
            <button
              type="button"
              onClick={submit}
              disabled={!pdf || !json || !parsed || saving || checkingDuplicate}
              className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-white disabled:opacity-40"
            >
              {saving
                ? "Guardando..."
                : checkingDuplicate
                ? "Validando..."
                : "Guardar archivos y continuar"}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {message && (
          <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 ring-1 ring-rose-100">
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="ac091-upload rounded-2xl border-2 border-dashed border-slate-200 p-5 text-center hover:border-cyan-300">
            <span className="block text-sm font-black text-slate-800">Factura PDF</span>
            <span className="mt-1 block break-all text-xs font-semibold text-slate-400">
              {pdf?.name || "Seleccionar archivo .pdf"}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="mt-4 block w-full text-xs"
              onChange={(event) => setPdf(event.target.files?.[0] || null)}
            />
          </label>

          <label className="ac091-upload rounded-2xl border-2 border-dashed border-slate-200 p-5 text-center hover:border-cyan-300">
            <span className="block text-sm font-black text-slate-800">Documento JSON</span>
            <span className="mt-1 block break-all text-xs font-semibold text-slate-400">
              {json?.name || "Seleccionar archivo .json"}
            </span>
            <input
              type="file"
              accept=".json,application/json"
              className="mt-4 block w-full text-xs"
              onChange={(event) => readJson(event.target.files?.[0] || null)}
            />
          </label>
        </div>

        {parsed && (
          <>
            <div className="rounded-2xl bg-cyan-50/70 p-4 ring-1 ring-cyan-100">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-700">
                Documento reconocido
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Tipo</p>
                  <p className="text-sm font-black text-slate-900">{parsed.header.tipo_dte_nombre}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Fecha</p>
                  <p className="text-sm font-black text-slate-900">{parsed.header.fecha_emision || "-"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Condición</p>
                  <p className="text-sm font-black text-slate-900">
                    {parsed.header.condicion_operacion === 1
                      ? "Contado"
                      : parsed.header.condicion_operacion === 2
                      ? "Crédito"
                      : "Otra"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Total DTE</p>
                  <p className="text-sm font-black text-slate-900">{money(parsed.header.total_pagar)}</p>
                </div>
              </div>
              <div className="mt-3">
                <p className="text-[10px] font-bold text-slate-400">Código de generación</p>
                <p className="break-all font-mono text-xs font-black text-cyan-800">
                  {parsed.header.codigo_generacion}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                Validaciones
              </p>

              {checkingDuplicate ? (
                <ValidationRow
                  status="ok"
                  title="Validando código de generación..."
                  detail="Buscando si el documento ya fue registrado."
                />
              ) : duplicate ? (
                <ValidationRow
                  status="duplicate"
                  title="Este documento ya existe y se está intentando duplicar"
                  detail="Ya hay una factura registrada con el mismo código de generación."
                >
                  <div className="mt-2 grid gap-1 text-[11px] font-bold sm:grid-cols-2">
                    <span>Factura: {duplicate.numero_control || duplicate.numero_factura_fisica || "Sin número"}</span>
                    <span>Estado: {duplicate.estado_documento || duplicate.estado || "Registrada"}</span>
                  </div>
                </ValidationRow>
              ) : (
                <ValidationRow
                  status="ok"
                  title="Código de generación disponible"
                  detail="No se encontró otra factura activa con este código."
                />
              )}

              {providerValidation && (
                <ValidationRow {...providerValidation}>
                  <div className="mt-2 grid gap-2 text-[10px] font-bold sm:grid-cols-2">
                    <div>
                      <span className="block opacity-60">Documentos ODC</span>
                      <span className="block break-all">
                        {providerValidation.orderDocs.map((item) => `${item.type}: ${item.value}`).join(" · ") || "No registrado"}
                      </span>
                    </div>
                    <div>
                      <span className="block opacity-60">Documentos JSON</span>
                      <span className="block break-all">
                        {providerValidation.jsonDocs.map((item) => `${item.type}: ${item.value}`).join(" · ") || "No informado"}
                      </span>
                    </div>
                  </div>
                </ValidationRow>
              )}

              {pdfValidation && <ValidationRow {...pdfValidation} />}
              {totalValidation && <ValidationRow {...totalValidation} />}
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}
