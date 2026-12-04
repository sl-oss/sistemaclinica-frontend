import PacientesHeader from "./PacientesHeader";

export default function PacientesLayout({
  vistaActiva,
  onChangeView,
  children,
}) {
  return (
    <div className="space-y-3">
      <PacientesHeader
        vistaActiva={vistaActiva}
        onChangeView={onChangeView}
      />

      <main>{children}</main>
    </div>
  );
}
