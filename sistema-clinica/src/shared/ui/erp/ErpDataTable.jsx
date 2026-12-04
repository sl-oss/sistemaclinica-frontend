export default function ErpDataTable({
  columns = [],
  rows = [],
  rowKey = "id",
  loading = false,
  loadingText = "Cargando...",
  emptyText = "No hay registros.",
  minWidth = 1180,
  onRowDoubleClick,
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? (
        <div className="p-10 text-center text-sm font-black text-slate-400">
          {loadingText}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm" style={{ minWidth }}>
            <thead>
              <tr className="bg-slate-950 text-white">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={`px-4 py-3 text-xs font-black ${column.align === "right" ? "text-right" : "text-left"} ${column.headerClassName || ""}`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr
                  key={typeof rowKey === "function" ? rowKey(row) : row[rowKey]}
                  onDoubleClick={() => onRowDoubleClick?.(row)}
                  className="border-t border-slate-100 hover:bg-slate-50"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-4 py-3 ${column.align === "right" ? "text-right" : ""} ${column.cellClassName || ""}`}
                    >
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-sm font-black text-slate-400">
                    {emptyText}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
