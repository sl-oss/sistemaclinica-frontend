export function validarAccesoModuloMultiempresa({
  moduloId,
  empresasSeleccionadas = [],
  modulosPorEmpresa = {},
}) {
  const empresasSinAcceso = empresasSeleccionadas.filter((empresa) => {
    const modulos = modulosPorEmpresa[String(empresa.id)] || [];
    return !(modulos.includes("*") || modulos.includes(moduloId));
  });

  return {
    permitido: empresasSinAcceso.length === 0,
    empresasSinAcceso,
  };
}
