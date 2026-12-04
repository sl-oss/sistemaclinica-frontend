export const obtenerNombreEmpresa = (empresa) => {
  return empresa?.nombre || empresa?.name || "Empresa";
};

export const empresaTieneModulo = ({
  empresaModulos = [],
  moduloId,
}) => {
  return empresaModulos.includes(moduloId);
};
