/**
 * Ficha de un producto combo / pack (mig 112).
 *
 * El combo no tiene stock ni kardex propio: al venderlo, fn_crear_venta
 * descuenta el stock de los COMPONENTES (con su movimiento "Venta #N
 * (combo …)") y registra el ítem de venta con el combo. Por eso, en la
 * ficha del combo, `productos.stock_actual` vale 0 siempre y
 * `movimientos_stock` del combo está vacío: el "stock" del combo es cuántos
 * se pueden armar con lo que hay de cada componente, y su historial son las
 * ventas (`items_venta`), no los movimientos.
 */

export interface ComponenteStock {
  cantidad: number
  stock_actual: number
  controlar_stock: boolean | null
}

/**
 * Cuántos combos se pueden armar con el stock de los componentes: el mínimo
 * de stock/cantidad, para abajo. Los componentes sin control de stock no
 * limitan; si ninguno controla, no hay tope físico (null). Un componente con
 * stock negativo da 0.
 */
export function combosArmables(componentes: readonly ComponenteStock[]): number | null {
  const limitantes = componentes.filter((c) => c.controlar_stock !== false)
  if (limitantes.length === 0) return null
  const posibles = limitantes.map((c) =>
    c.cantidad > 0 ? c.stock_actual / c.cantidad : 0
  )
  return Math.max(0, Math.floor(Math.min(...posibles)))
}

/**
 * Días de cobertura del combo con su stock armable. Misma regla que
 * vista_cobertura_stock: sin ventas → null; si no, stock / promedio con un
 * decimal. Sin tope físico (null) tampoco hay días que calcular.
 */
export function coberturaCombo(
  armables: number | null,
  promedioDiario: number
): number | null {
  if (armables == null || !(promedioDiario > 0)) return null
  return Math.round((armables / promedioDiario) * 10) / 10
}

/** Fila cruda de items_venta con la venta embebida. */
export interface ItemVentaCrudo {
  id: number
  venta_id: number
  cantidad: number | string
  precio_unitario: number | string
  subtotal: number | string | null
  ventas: { id: number; fecha: string; estado: string } | null
}

export interface VentaDeProducto {
  item_id: number
  venta_id: number
  fecha: string
  estado: string
  cantidad: number
  precio_unitario: number
  subtotal: number
}

/** Normaliza las filas de items_venta (PostgREST devuelve numeric como texto). */
export function mapearVentasDeProducto(
  filas: readonly ItemVentaCrudo[]
): VentaDeProducto[] {
  return filas.map((f) => {
    const cantidad = Number(f.cantidad)
    const precio = Number(f.precio_unitario)
    return {
      item_id: f.id,
      venta_id: f.venta_id,
      fecha: f.ventas?.fecha ?? '',
      estado: f.ventas?.estado ?? 'completada',
      cantidad,
      precio_unitario: precio,
      subtotal: f.subtotal == null ? cantidad * precio : Number(f.subtotal),
    }
  })
}
