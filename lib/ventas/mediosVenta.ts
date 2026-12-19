/**
 * Medios de pago de una venta, línea por línea (`pagos_venta`).
 *
 * `ventas.medio_pago` guarda UN solo medio: el de mayor monto (fn_crear_venta).
 * Para una venta mixta (ej. $6.000 en efectivo + $4.000 por Mercado Pago) ese
 * campo dice "efectivo" y, usado con `ventas.total`, el listado y el reporte
 * mostraban los $10.000 como efectivo. El arqueo de caja ya sumaba
 * `pagos_venta`; esto hace que el listado y los reportes sumen lo mismo.
 */

export interface LineaPago {
  medio_pago: string
  monto: number
}

interface VentaConPagos {
  total: number
  medio_pago: string
  pagos: readonly LineaPago[] | null | undefined
}

/**
 * Las líneas de pago de la venta. Una venta sin líneas (histórico previo a
 * `pagos_venta`) cuenta entera en su medio principal.
 */
export function pagosDeVenta(v: VentaConPagos): LineaPago[] {
  const lineas = (v.pagos ?? []).filter((p) => Number(p.monto) > 0)
  if (lineas.length === 0) return [{ medio_pago: v.medio_pago, monto: Number(v.total) }]
  return lineas.map((p) => ({ medio_pago: p.medio_pago, monto: Number(p.monto) }))
}

/** Lo que entró por `medio` en esta venta (0 si ese medio no se usó). */
export function montoDelMedio(v: VentaConPagos, medio: string): number {
  return redondear(
    pagosDeVenta(v)
      .filter((p) => p.medio_pago === medio)
      .reduce((acc, p) => acc + p.monto, 0)
  )
}

/** true si la venta se cobró con más de un medio distinto. */
export function esMixta(v: VentaConPagos): boolean {
  return new Set(pagosDeVenta(v).map((p) => p.medio_pago)).size > 1
}

/**
 * Total y cantidad de ventas por medio. Una venta mixta suma en cada medio lo
 * que se cobró por ese medio, y cuenta como una venta en cada uno.
 */
export function totalesPorMedio(
  ventas: readonly VentaConPagos[]
): Record<string, { total: number; cantidad: number }> {
  const r: Record<string, { total: number; cantidad: number }> = {}
  for (const v of ventas) {
    const porMedio = new Map<string, number>()
    for (const p of pagosDeVenta(v)) {
      porMedio.set(p.medio_pago, (porMedio.get(p.medio_pago) ?? 0) + p.monto)
    }
    for (const [medio, monto] of porMedio) {
      if (!r[medio]) r[medio] = { total: 0, cantidad: 0 }
      r[medio].total = redondear(r[medio].total + monto)
      r[medio].cantidad += 1
    }
  }
  return r
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100
}
