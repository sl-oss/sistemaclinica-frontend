import { useEffect, useMemo, useRef, useState } from "react";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "P";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function PacientePhotoField({ paciente, file, onFileChange }) {
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState("");

  const previewUrl = useMemo(() => {
    if (file) return URL.createObjectURL(file);
    return paciente.foto_url || "";
  }, [file, paciente.foto_url]);

  useEffect(() => {
    return () => {
      if (file && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    };
  }, [file, previewUrl]);

  const selectFile = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    setLocalError("");

    if (!selected) return;
    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setLocalError("Usá una imagen JPG, PNG o WEBP.");
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setLocalError("La fotografía no puede superar 5 MB.");
      return;
    }

    onFileChange(selected);
  };

  return (
    <aside className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-2xl border border-cyan-200 bg-cyan-50 text-3xl font-black text-cyan-700 shadow-inner">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Fotografía de ${paciente.nombre || "paciente"}`}
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(paciente.nombre)
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={selectFile}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white transition hover:bg-slate-800"
      >
        {previewUrl ? "Cambiar foto" : "Subir foto"}
      </button>

      {(file || paciente.foto_url) && (
        <button
          type="button"
          onClick={() => onFileChange(null, { remove: true })}
          className="mt-2 text-xs font-semibold text-rose-600 hover:text-rose-700"
        >
          Quitar foto
        </button>
      )}

      <p className="mt-3 text-center text-[11px] leading-4 text-slate-500">
        JPG, PNG o WEBP. Máximo 5 MB.
      </p>

      {localError && (
        <p className="mt-2 text-center text-xs font-bold text-rose-600">
          {localError}
        </p>
      )}
    </aside>
  );
}
