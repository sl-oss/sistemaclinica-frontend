// Usa la casilla Venta del inventario. No confunde venta con compra o gasto.
export const esProductoVenta=producto=>producto?.se_puede_vender===true&&producto.activo!==false;
