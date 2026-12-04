import { useEffect, useMemo, useState } from "react";
import { ErpActionsMenu, ErpListPage } from "../ui/erp";
import FirmaHeader from "./components/FirmaHeader";
import FirmaConfiguracionPage from "./FirmaConfiguracionPage";
import FirmaDocumentoEditorPage from "./FirmaDocumentoEditorPage";
import {
  cancelSignatureDocument,
  listSignatureDocuments,
} from "./services/firmaElectronicaService";

function getEmpresaId(value) {
  return typeof value === "object" ? value?.id : value;
}

function formatDateTime(value) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return {
    date: new Intl.DateTimeFormat("es-SV", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
      .format(date)
      .replace(/\./g, ""),
    time: new Intl.DateTimeFormat("es-SV", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(date)
      .replace(/\s*a\.\s*m\./i, " a. m.")
      .replace(/\s*p\.\s*m\./i, " p. m."),
  };
}

function DateTimeCell({ value }) {
  const formatted = formatDateTime(value);

  if (!formatted) {
    return <span className="font-semibold text-slate-400">—</span>;
  }

  return (
    <div className="leading-tight">
      <span className="block whitespace-nowrap font-semibold text-slate-600">
        {formatted.date}
      </span>
      <span className="mt-1 block whitespace-nowrap text-[11px] font-semibold text-slate-400">
        {formatted.time}
      </span>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    borrador: "bg-amber-50 text-amber-700",
    pendiente_firma: "bg-cyan-50 text-cyan-700",
    firmado: "bg-emerald-50 text-emerald-700",
    rechazado: "bg-rose-50 text-rose-700",
    cancelado: "bg-slate-100 text-slate-600",
  };

  const labels = {
    borrador: "Borrador",
    pendiente_firma: "Pendiente de firma",
    firmado: "Firmado",
    rechazado: "Rechazado",
    cancelado: "Cancelado",
  };

  return (
    <span
      className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-black ${
        styles[status] || styles.borrador
      }`}
    >
      {labels[status] || status || "Borrador"}
    </span>
  );
}

export default function FirmaElectronicaPage({
  empresaActiva,
  usuarioActual,
  initialDocumentId = null,
  source = null,
  onBack,
}) {
  const empresaId = getEmpresaId(empresaActiva);
  const [view, setView] = useState(initialDocumentId ? "editor" : "documentos");
  const [selectedDocumentId, setSelectedDocumentId] = useState(initialDocumentId);
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [loading, setLoading] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");

  const load = async () => {
    if (!empresaId) {
      setDocuments([]);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      setDocuments(await listSignatureDocuments(empresaId, ""));
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudieron cargar los documentos.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === "documentos") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, view]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return documents.filter((document) => {
      if (status !== "todos" && document.estado !== status) return false;
      if (!term) return true;

      return [
        document.titulo,
        document.archivo_nombre,
        document.modulo_origen,
        document.documento_origen_numero,
        document.estado,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [documents, search, status]);

  const openDocument = (document) => {
    setSelectedDocumentId(document.id);
    setView("editor");
  };

  const navigate = (next) => {
    if (next === "nuevo") {
      setSelectedDocumentId(null);
      setView("editor");
      return;
    }

    setView(next);
  };

  const cancelDocument = async (document) => {
    const accepted = window.confirm(
      `¿Cancelar el documento ${document.titulo || document.archivo_nombre || "seleccionado"}?`
    );
    if (!accepted) return;

    setWorkingId(document.id);
    setMessage("");

    try {
      await cancelSignatureDocument(empresaId, document.id);
      await load();
      setMessage("Documento cancelado correctamente.");
      setMessageType("success");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "No se pudo cancelar el documento.");
      setMessageType("error");
    } finally {
      setWorkingId(null);
    }
  };

  if (view === "configuracion") {
    return (
      <div className="space-y-3">
        <FirmaHeader currentView="configuracion" onNavigate={navigate} />
        <FirmaConfiguracionPage
          empresaActiva={empresaActiva}
          usuarioActual={usuarioActual}
          onBack={() => setView("documentos")}
        />
      </div>
    );
  }

  if (view === "editor") {
    return (
      <div className="space-y-3">
        <FirmaHeader currentView="documentos" onNavigate={navigate} />
        <FirmaDocumentoEditorPage
          empresaActiva={empresaActiva}
          documentId={selectedDocumentId}
          source={source}
          onBack={() => {
            if (source?.returnTo === "compras") {
              onBack?.();
              return;
            }
            setSelectedDocumentId(null);
            setView("documentos");
          }}
          onSaved={load}
        />
      </div>
    );
  }

  const columns = [
    {
      key: "documento",
      header: "Documento",
      render: (document) => (
        <button
          type="button"
          onClick={() => openDocument(document)}
          className="min-w-0 text-left"
        >
          <span className="block truncate text-sm font-black text-slate-900 transition hover:text-cyan-700 hover:underline">
            {document.titulo || "Documento sin título"}
          </span>
          <span className="mt-0.5 block truncate text-[11px] font-semibold text-slate-400">
            {document.archivo_nombre || "Sin archivo"}
          </span>
        </button>
      ),
    },
    {
      key: "origen",
      header: "Origen",
      render: (document) => (
        <div className="min-w-0">
          <p className="truncate font-black text-slate-800">
            {document.documento_origen_numero || "Documento independiente"}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-400">
            {document.modulo_origen || "Firma electrónica"}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (document) => <StatusBadge status={document.estado} />,
    },
    {
      key: "creado",
      header: "Creado",
      render: (document) => <DateTimeCell value={document.created_at} />,
    },
    {
      key: "enviado",
      header: "Enviado",
      render: (document) => (
        <DateTimeCell
          value={document.enviado_at || document.sent_at || document.fecha_envio}
        />
      ),
    },
    {
      key: "firmado",
      header: "Firmado",
      render: (document) => (
        <DateTimeCell
          value={document.firmado_at || document.signed_at || document.fecha_firma}
        />
      ),
    },
    {
      key: "acciones",
      header: "Acción",
      align: "right",
      render: (document) => (
        <ErpActionsMenu
          label={document.titulo || document.archivo_nombre || "Documento"}
          disabled={workingId === document.id}
          actions={[
            {
              key: "abrir",
              label:
                document.estado === "borrador" ? "Ver / editar" : "Ver documento",
              icon: "↗",
              onClick: () => openDocument(document),
            },
            ...(!["firmado", "cancelado"].includes(document.estado)
              ? [
                  {
                    key: "cancelar",
                    label: "Cancelar documento",
                    icon: "×",
                    variant: "danger",
                    onClick: () => cancelDocument(document),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <FirmaHeader currentView="documentos" onNavigate={navigate} />

      <ErpListPage
        toolbar={{
          eyebrow: "FIRMA ELECTRÓNICA",
          title: "Documentos para firma",
          searchValue: search,
          onSearchChange: setSearch,
          searchPlaceholder: "Buscar documento, origen o archivo...",
          filters: [
            {
              id: "estado",
              label: "Estado",
              value: status,
              defaultValue: "todos",
              onChange: setStatus,
              options: [
                { value: "todos", label: "Todos" },
                { value: "borrador", label: "Borrador" },
                { value: "pendiente_firma", label: "Pendiente de firma" },
                { value: "firmado", label: "Firmado" },
                { value: "rechazado", label: "Rechazado" },
                { value: "cancelado", label: "Cancelado" },
              ],
            },
          ],
          countLabel: `${filtered.length} ${
            filtered.length === 1 ? "documento" : "documentos"
          }`,
          primaryLabel: "Nuevo documento",
          onPrimary: () => navigate("nuevo"),
          primaryDisabled: !empresaId,
          message,
          messageType,
        }}
        table={{
          columns,
          rows: filtered,
          rowKey: "id",
          loading,
          loadingText: "Cargando documentos para firma...",
          emptyText: "No hay documentos de firma registrados.",
          minWidth: 1120,
          onRowDoubleClick: openDocument,
        }}
      >
       
      </ErpListPage>
    </div>
  );
}
