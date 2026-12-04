import { useEffect, useRef, useState } from "react";

const MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function pad(value) {
  return String(value).padStart(2, "0");
}

function isValidDate(day, month, year) {
  if (!day || !month || !year) return false;
  if (year < 1900 || year > 2999) return false;

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isoToInput(value) {
  if (!value) return "";

  const [year, month, day] = value.split("-").map(Number);
  if (!isValidDate(day, month, year)) return "";

  return `${pad(day)}/${pad(month)}/${year}`;
}

function isoToPretty(value) {
  if (!value) return "";

  const [year, month, day] = value.split("-").map(Number);
  if (!isValidDate(day, month, year)) return "";

  return `${pad(day)} ${MONTHS[month - 1]} ${year}`;
}

function parseDateInput(rawValue) {
  const value = String(rawValue || "").trim();
  if (!value) return { iso: "", input: "" };

  const digits = value.replace(/\D/g, "");
  let day;
  let month;
  let year;

  if (digits.length === 8) {
    day = Number(digits.slice(0, 2));
    month = Number(digits.slice(2, 4));
    year = Number(digits.slice(4, 8));
  } else {
    const parts = value
      .split(/[\/.\-\s]+/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length !== 3) return null;

    day = Number(parts[0]);
    month = Number(parts[1]);
    year = Number(parts[2]);

    if (year < 100) {
      year += year >= 50 ? 1900 : 2000;
    }
  }

  if (!isValidDate(day, month, year)) return null;

  return {
    iso: `${year}-${pad(month)}-${pad(day)}`,
    input: `${pad(day)}/${pad(month)}/${year}`,
  };
}

export default function FechaCompraField({
  label,
  value,
  onChange,
  disabled = false,
  placeholder = "Sin fecha definida",
}) {
  const calendarRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(() => isoToInput(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!editing) {
      setText(isoToInput(value));
      setInvalid(false);
    }
  }, [value, editing]);

  const commit = () => {
    const parsed = parseDateInput(text);

    if (parsed === null) {
      setInvalid(true);
      return false;
    }

    setInvalid(false);
    setText(parsed.input);
    onChange?.(parsed.iso);
    return true;
  };

  const handleBlur = () => {
    const accepted = commit();

    if (accepted) {
      setEditing(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const accepted = commit();

      if (accepted) {
        setEditing(false);
        event.currentTarget.blur();
      }
    }

    if (event.key === "Escape") {
      setText(isoToInput(value));
      setInvalid(false);
      setEditing(false);
      event.currentTarget.blur();
    }
  };

  const openCalendar = () => {
    if (disabled) return;

    const input = calendarRef.current;

    if (typeof input?.showPicker === "function") {
      input.showPicker();
    } else {
      input?.click();
    }
  };

  return (
    <div
      className={`flex min-h-11 items-center justify-between gap-4 py-1.5 transition ${
        invalid ? "text-rose-600" : ""
      }`}
      style={{ border: "none", borderRadius: 0, boxShadow: "none" }}
    >
      <label className="shrink-0 text-xs font-semibold leading-5 text-slate-700">
        {label}
      </label>

      <div
        className="relative ml-auto flex min-w-0 items-center justify-end gap-1.5"
        style={{
          border: "none",
          borderRadius: 0,
          boxShadow: "none",
          background: "transparent",
        }}
      >
        <input
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={editing ? text : isoToPretty(value)}
          onFocus={() => {
            setEditing(true);
            setText(isoToInput(value));
            setInvalid(false);
          }}
          onChange={(event) => {
            setText(event.target.value);
            setInvalid(false);
          }}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          title="Podés escribir 06082026 o 06/08/2026"
          className={`h-8 w-40 bg-transparent px-0 text-right text-sm outline-none ring-0 placeholder:text-slate-400 focus:ring-0 disabled:text-slate-400 ${
            invalid ? "text-rose-600" : "font-medium text-slate-800"
          }`}
          style={{
            border: "none",
            borderRadius: 0,
            boxShadow: "none",
            outline: "none",
            background: "transparent",
            appearance: "none",
            WebkitAppearance: "none",
          }}
        />

        <button
          type="button"
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={openCalendar}
          className="grid h-7 w-7 shrink-0 place-items-center border-0 bg-transparent text-xs text-slate-400 shadow-none transition hover:text-slate-700 disabled:opacity-40"
          style={{ border: "none", borderRadius: 0, boxShadow: "none" }}
          aria-label={`Abrir calendario para ${label}`}
          title="Abrir calendario"
        >
          ▣
        </button>

        <input
          ref={calendarRef}
          type="date"
          tabIndex={-1}
          disabled={disabled}
          value={value || ""}
          onChange={(event) => {
            const nextValue = event.target.value;
            setText(isoToInput(nextValue));
            setInvalid(false);
            setEditing(false);
            onChange?.(nextValue);
          }}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
