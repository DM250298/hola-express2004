/**
 * `Date` a partir de lo que viene de la base. Una columna `date` de Postgres
 * llega como `yyyy-MM-dd`, y `new Date('2026-12-11')` la toma como medianoche
 * UTC: en Argentina (UTC-3) eso es el 10 a las 21 h, y se mostraba un día
 * antes (entrega esperada de las órdenes, libro diario, cuotas). Se arma en
 * hora local. Los timestamps completos siguen igual.
 */
export function aFechaLocal(fecha: string | Date): Date {
  if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const [anio, mes, dia] = fecha.split('-').map(Number)
    return new Date(anio, mes - 1, dia)
  }
  return new Date(fecha)
}
