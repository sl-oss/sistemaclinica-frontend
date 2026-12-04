export default function EmptyState({
  title = "Sin registros",
  description = "No hay información para mostrar.",
  action = null,
}) {
  return (
    <div className="grid place-items-center rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <div>
        <h3 className="text-lg font-black text-slate-900">{title}</h3>
        <p className="mt-2 max-w-md text-sm font-medium text-slate-500">
          {description}
        </p>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}
