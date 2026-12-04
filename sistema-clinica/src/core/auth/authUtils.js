export const usuarioEstaAutenticado = (user) => {
  return !!user?.id;
};

export const obtenerNombreUsuario = (user) => {
  return (
    user?.user_metadata?.nombre ||
    user?.user_metadata?.name ||
    user?.email ||
    "Usuario"
  );
};

export const obtenerCorreoUsuario = (user) => {
  return user?.email || "";
};

export const usuarioEsOwner = (rol) => {
  return rol === "owner";
};

export const usuarioEsAdmin = (rol) => {
  return ["owner", "admin"].includes(rol);
};