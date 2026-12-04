export function validarAccesoRuta({
  moduloId,
  modulosActivos = [],
  rolActivo = "",
}) {
  const rol = String(rolActivo || "").toLowerCase();

  if (["owner", "admin", "propietario"].includes(rol)) {
    return {
      permitido: true,
      motivo: "",
    };
  }

  const permitido =
    modulosActivos.includes("*") || modulosActivos.includes(moduloId);

  return {
    permitido,
    motivo: permitido
      ? ""
      : "No tenés acceso a este módulo con la empresa seleccionada.",
  };
}
