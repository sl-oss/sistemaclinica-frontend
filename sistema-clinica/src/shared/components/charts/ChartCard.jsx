import ERPCard from "../cards/ERPCard";

export default function ChartCard({
  title = "Gráfico",
  description = "",
  children,
  actions = null,
}) {
  return (
    <ERPCard title={title} description={description} actions={actions}>
      <div className="min-h-72 rounded-2xl border border-slate-100 bg-slate-50 p-4">
        {children || (
          <div className="grid h-56 place-items-center text-sm font-semibold text-slate-400">
            Aquí irá el gráfico
          </div>
        )}
      </div>
    </ERPCard>
  );
}
