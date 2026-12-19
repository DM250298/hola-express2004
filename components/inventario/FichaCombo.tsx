'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Layers, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { MontoARS } from '@/components/shared/MontoARS'
import { SkeletonTabla } from '@/components/shared/SkeletonTabla'
import { useVentasProducto } from '@/lib/hooks/useInventario'
import type { ComponenteCombo } from '@/lib/queries/productos'
import { formatearCantidad, formatearFechaHora } from '@/lib/utils/formato'
import { cn } from '@/lib/utils'

const POR_PAGINA = 20

/**
 * Ficha de un combo / pack (mig 112). El combo no tiene stock ni movimientos
 * propios: al venderlo se descuentan los componentes. Estos paneles muestran
 * lo que sí tiene: de qué está hecho (y cuánto hay de cada cosa) y sus ventas.
 */
export function PanelComponentesCombo({
  componentes,
  armables,
}: {
  componentes: ComponenteCombo[]
  armables: number | null
}) {
  return (
    <div className="bg-white border border-[#e4c9b0]/60 rounded-2xl p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-1">
        <Layers className="h-4 w-4 text-[#f9b44c]" />
        <h2 className="text-[#391511] font-bold">Componentes</h2>
        <span className="text-xs text-[#6f3a2a]">
          · alcanzan para{' '}
          {armables == null ? 'sin tope' : `${armables} ${armables === 1 ? 'combo' : 'combos'}`}
        </span>
      </div>
      <p className="text-xs text-[#6f3a2a] mb-3">
        El combo no lleva stock propio: cada venta descuenta estos productos.
        Sus movimientos se ven en la ficha de cada uno.
      </p>
      <ul className="divide-y divide-[#e4c9b0]/50">
        {componentes.map((c) => {
          const alcanza =
            c.controlar_stock === false || c.cantidad <= 0
              ? null
              : Math.max(0, Math.floor(c.stock_actual / c.cantidad))
          return (
            <li
              key={c.componente_id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <Link
                href={`/inventario/${c.componente_id}`}
                className="text-[#391511] font-medium hover:text-[#c43e2c] hover:underline min-w-0 truncate"
              >
                {formatearCantidad(c.cantidad, false)} × {c.nombre}
              </Link>
              <span className="shrink-0 text-xs text-[#6f3a2a] tabular-nums">
                {c.controlar_stock === false
                  ? 'sin control de stock'
                  : `stock ${formatearCantidad(c.stock_actual, false)} · alcanza para ${alcanza}`}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function HistorialVentasCombo({ productoId }: { productoId: number }) {
  const [pagina, setPagina] = useState(0)
  const { data, isLoading } = useVentasProducto(productoId, pagina, POR_PAGINA)
  const totalPaginas = Math.ceil((data?.total ?? 0) / POR_PAGINA)

  return (
    <div className="bg-white border border-[#e4c9b0]/60 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-5 py-4 border-b border-[#e4c9b0]/60 bg-[#fdfaf6] flex items-center gap-2">
        <ShoppingCart className="h-4 w-4 text-[#391511]" />
        <h2 className="text-[#391511] font-bold">Historial de ventas</h2>
        {data && (
          <span className="text-xs text-[#6f3a2a]">· {data.total} total</span>
        )}
      </div>

      {isLoading ? (
        <div className="p-6">
          <SkeletonTabla filas={6} columnas={5} />
        </div>
      ) : !data || data.ventas.length === 0 ? (
        <div className="p-10 text-center text-[#6f3a2a] text-sm">
          Todavía no se vendió este combo.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b-[#e4c9b0]/60 bg-[#fdfaf6] hover:bg-[#fdfaf6]">
                  <TableHead className="text-[#391511] font-semibold">Fecha</TableHead>
                  <TableHead className="text-[#391511] font-semibold">Venta</TableHead>
                  <TableHead className="text-right text-[#391511] font-semibold">
                    Cantidad
                  </TableHead>
                  <TableHead className="text-right text-[#391511] font-semibold">
                    Precio
                  </TableHead>
                  <TableHead className="text-right text-[#391511] font-semibold">
                    Total
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ventas.map((v) => {
                  const anulada = v.estado !== 'completada'
                  return (
                    <TableRow
                      key={v.item_id}
                      className={cn(
                        'border-b-[#e4c9b0]/40 hover:bg-[#fdfaf6]',
                        anulada && 'opacity-60'
                      )}
                    >
                      <TableCell className="text-[#6f3a2a] text-xs tabular-nums whitespace-nowrap">
                        {v.fecha ? formatearFechaHora(v.fecha) : '—'}
                      </TableCell>
                      <TableCell className="text-[#391511] text-xs">
                        #{v.venta_id}
                        {anulada && (
                          <span className="ml-2 rounded-full bg-[#c8a58a]/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#6f3a2a]">
                            {v.estado}
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right font-bold tabular-nums text-[#391511]',
                          anulada && 'line-through'
                        )}
                      >
                        {formatearCantidad(v.cantidad, false)}
                      </TableCell>
                      <TableCell className="text-right text-[#6f3a2a] tabular-nums">
                        <MontoARS monto={v.precio_unitario} />
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right text-[#391511] font-semibold tabular-nums',
                          anulada && 'line-through'
                        )}
                      >
                        <MontoARS monto={v.subtotal} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {totalPaginas > 1 && (
            <div className="px-5 py-3 border-t border-[#e4c9b0]/60 bg-[#fdfaf6] flex items-center justify-between">
              <span className="text-xs text-[#6f3a2a]">
                Página {pagina + 1} de {totalPaginas}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagina === 0}
                  onClick={() => setPagina((p) => p - 1)}
                  className="border-[#e4c9b0] text-[#6f3a2a] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagina >= totalPaginas - 1}
                  onClick={() => setPagina((p) => p + 1)}
                  className="border-[#e4c9b0] text-[#6f3a2a] disabled:opacity-40"
                >
                  Siguiente
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
