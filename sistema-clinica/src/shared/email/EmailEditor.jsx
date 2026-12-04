import { useEffect, useRef } from "react";

export default function EmailEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value]);

  const emitChange = () => onChange?.(editorRef.current?.innerHTML || "");

  const rememberSelection = () => {
    const selection = window.getSelection?.();
    if (!selection?.rangeCount || !editorRef.current) return;
    const range = selection.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const range = savedRangeRef.current;
    const selection = window.getSelection?.();
    if (!range || !selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const command = (name, argument = null) => {
    editorRef.current?.focus();
    restoreSelection();
    document.execCommand(name, false, argument);
    rememberSelection();
    emitChange();
  };

  const insertLink = () => {
    rememberSelection();

    const selection = window.getSelection?.();
    const selectedText = selection?.toString()?.trim() || "";
    const name = window.prompt("Nombre que se mostrará", selectedText || "Enlace");
    if (name === null) return;

    const rawUrl = window.prompt("Enlace o URL", "https://");
    if (!rawUrl?.trim()) return;

    const url = /^(https?:\/\/|mailto:|tel:)/i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;

    editorRef.current?.focus();
    restoreSelection();

    const safeName = name.trim() || "Enlace";
    const safeUrl = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const safeText = safeName
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    document.execCommand(
      "insertHTML",
      false,
      `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeText}</a>`
    );
    rememberSelection();
    emitChange();
  };

  const toolbarMouseDown = (event) => {
    // Evita perder la selección al hacer clic en la barra.
    event.preventDefault();
    rememberSelection();
  };

  return (
    <div className="ec-editor-wrap">
      <div className="ec-toolbar">
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("bold")}><b>B</b></button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("italic")}><i>I</i></button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("underline")}><u>U</u></button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("insertUnorderedList")}>• Lista</button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("insertOrderedList")}>1. Lista</button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={insertLink}>Enlace</button>
        <button type="button" onMouseDown={toolbarMouseDown} onClick={() => command("removeFormat")}>Limpiar formato</button>
      </div>

      <div
        ref={editorRef}
        className="ec-editor"
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Escribí el mensaje..."
        onInput={emitChange}
        onKeyUp={rememberSelection}
        onMouseUp={rememberSelection}
        onFocus={rememberSelection}
      />
    </div>
  );
}
