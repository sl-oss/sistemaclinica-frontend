import { useLayoutEffect, useRef, useState } from "react";
import { getScriptFontFamily } from "./signatureFonts";

function formatLongDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(date)
    .replace(/\s+de\s+/g, " ");
}

function AutoFitText({
  text,
  minFontSize = 7,
  maxFontSize = 18,
  fontFamily,
  className = "",
}) {
  const boxRef = useRef(null);
  const textRef = useRef(null);
  const [fontSize, setFontSize] = useState(maxFontSize);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const label = textRef.current;
    if (!box || !label) return undefined;

    let frame = null;

    const fit = () => {
      const availableWidth = Math.max(1, box.clientWidth - 2);
      const availableHeight = Math.max(1, box.clientHeight - 2);
      let next = Number(maxFontSize) || 18;

      label.style.fontSize = `${next}px`;

      while (
        next > minFontSize &&
        (label.scrollWidth > availableWidth ||
          label.scrollHeight > availableHeight)
      ) {
        next -= 0.5;
        label.style.fontSize = `${next}px`;
      }

      setFontSize(next);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedule)
        : null;

    observer?.observe(box);
    schedule();
    document.fonts?.ready?.then(schedule).catch(() => {});

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [text, minFontSize, maxFontSize, fontFamily]);

  return (
    <div
      ref={boxRef}
      className={`flex h-full w-full items-center overflow-hidden ${className}`}
    >
      <span
        ref={textRef}
        className="block max-w-full whitespace-nowrap leading-none"
        style={{
          fontSize: `${fontSize}px`,
          fontFamily,
        }}
      >
        {text}
      </span>
    </div>
  );
}

const borderlessInput =
  "h-full w-full appearance-none border-0 bg-transparent p-0 text-xs font-semibold text-slate-900 outline-none shadow-none focus:border-0 focus:outline-none focus:ring-0";

export default function CampoFirmaInteractivo({
  field,
  value,
  onChange,
  onOpenSignature,
}) {
  const type = field.tipo_campo;
  const options = field.configuracion?.opciones || [];
  const hasDisplayMetadata =
    value && typeof value === "object" && !Array.isArray(value);
  const rawValue = hasDisplayMetadata
    ? value.fieldValue ?? value.text ?? ""
    : value;

  const changeValue = (nextValue) => {
    if (hasDisplayMetadata) {
      onChange({
        ...value,
        fieldValue: nextValue,
      });
      return;
    }

    onChange(nextValue);
  };
  const configuredFontSize = Math.max(
    6,
    Math.min(
      200,
      Number(
        value?.fontSize ||
          field.configuracion?.tamano_fuente ||
          (type === "firma"
            ? 18
            : type === "iniciales"
              ? 16
              : 12)
      )
    )
  );

  if (type === "firma" || type === "iniciales") {
    const maxFontSize = configuredFontSize;

    const selectedFont =
      value?.font ||
      field.configuracion?.fuente_script ||
      "monotype";

    return (
      <button
        type="button"
        onClick={() => onOpenSignature(field)}
        className="flex h-full w-full items-center overflow-hidden border-0 bg-transparent p-0 text-left outline-none"
      >
        {value?.dataUrl ? (
          <img
            src={value.dataUrl}
            alt={field.etiqueta || type}
            className="block h-full w-full origin-left object-contain object-left"
            style={{
              transform: `scale(${Math.max(
                0.25,
                Math.min(2, Number(value?.imageScale || 100) / 100)
              )})`,
            }}
          />
        ) : value?.text ? (
          <AutoFitText
            text={value.text}
            minFontSize={6}
            maxFontSize={maxFontSize}
            fontFamily={getScriptFontFamily(selectedFont)}
            className="justify-start text-violet-900"
          />
        ) : (
          <span className="text-xs font-semibold text-violet-700">
            {field.etiqueta ||
              (type === "firma" ? "Firmar" : "Iniciales")}
          </span>
        )}
      </button>
    );
  }

  if (type === "casilla") {
    const selected = Array.isArray(rawValue) ? rawValue : [];

    return (
      <div
        className="flex h-full w-full flex-col justify-center gap-0.5 overflow-auto bg-transparent p-0 text-slate-900"
        style={{ fontSize: `${configuredFontSize}px` }}
      >
        {options.map((option) => (
          <label key={option} className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(event) =>
                changeValue(
                  event.target.checked
                    ? [...selected, option]
                    : selected.filter((item) => item !== option)
                )
              }
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    );
  }

  if (type === "opcion") {
    return (
      <div
        className="flex h-full w-full flex-col justify-center gap-0.5 overflow-auto bg-transparent p-0 text-slate-900"
        style={{ fontSize: `${configuredFontSize}px` }}
      >
        {options.map((option) => (
          <label key={option} className="flex items-center gap-1">
            <input
              type="radio"
              name={`field-${field.id}`}
              checked={rawValue === option}
              onChange={() => changeValue(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    );
  }

  if (type === "seleccion") {
    return (
      <select
        className={`${borderlessInput} appearance-none`}
        style={{ fontSize: `${configuredFontSize}px` }}
        value={rawValue || ""}
        onChange={(event) => changeValue(event.target.value)}
      >
        <option value="">Seleccionar...</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }

  if (type === "fecha") {
    return (
      <div className="relative h-full w-full bg-transparent">
        <input
          type="date"
          className={`${borderlessInput} absolute inset-0 opacity-0`}
          value={rawValue || ""}
          onChange={(event) => changeValue(event.target.value)}
        />
        <div
          className="pointer-events-none flex h-full items-center font-semibold text-slate-900"
          style={{ fontSize: `${configuredFontSize}px` }}
        >
          {formatLongDate(rawValue) ||
            field.etiqueta ||
            "Elegir fecha"}
        </div>
      </div>
    );
  }

  if (type === "multilinea") {
    return (
      <textarea
        className={`${borderlessInput} resize-none`}
        style={{ fontSize: `${configuredFontSize}px` }}
        value={rawValue || ""}
        onChange={(event) => changeValue(event.target.value)}
      />
    );
  }

  if (type === "sello") {
    return (
      <label className="flex h-full w-full cursor-pointer items-center justify-start overflow-hidden border-0 bg-transparent p-0">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = () =>
              onChange({
                ...(hasDisplayMetadata ? value : {}),
                dataUrl: String(reader.result || ""),
              });
            reader.readAsDataURL(file);
          }}
        />

        {value?.dataUrl ? (
          <img
            src={value.dataUrl}
            alt="Sello"
            className="block h-full w-full origin-left object-contain object-left"
            style={{
              transform: `scale(${Math.max(
                0.25,
                Math.min(2, Number(value?.imageScale || 100) / 100)
              )})`,
            }}
          />
        ) : (
          <span className="text-xs font-semibold">
            Subir sello
          </span>
        )}
      </label>
    );
  }

  const currentText = String(rawValue || "");

  return (
    <input
      className={borderlessInput}
      style={{
        fontSize: `${configuredFontSize}px`,
        lineHeight: 1,
      }}
      type={
        type === "correo"
          ? "email"
          : type === "telefono"
            ? "tel"
            : "text"
      }
      value={currentText}
      placeholder={field.etiqueta || ""}
      onChange={(event) => changeValue(event.target.value)}
    />
  );
}
