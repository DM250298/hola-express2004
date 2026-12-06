'use client'

import { useState } from 'react'
import { Loader2, PackageCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useCerrarRecepcionParcial,
  usePrevisualizarCierreParcial,
} from '@/lib/hooks/usePedidos'

interface Props {
  /** Orden "recibido en parte" a cerrar; null = cerrado. */
  pedido: { id: number; proveedor: { nombre: string } | null } | null
  onCerrar: () => void
}

/**
 * Confirmación de "Cerrar con lo recibido" (mig 348): muestra qué renglones
 * salen de la orden y cuáles se achican antes de cerrar la recepción parcial.
 */
export function DialogCerrarParcial({ pedido, onCerrar }: Props) {
  const previa = usePrevisualizarCierreParcial(pedido?.id ?? null)
  const cerrar = useCerrarRecepcionParcial()
  const [observaciones, setObservaciones] = useState('')

  function salir() {
    if (cerrar.isPending) return
    setObservaciones('')
    onCerrar()
  }

  function confirmar() {
    if (!pedido) return
    cerrar.mutate(
      { pedidoId: pedido.id, observaciones },
      {
        onSuccess: () => {
          setObservaciones('')
          onCerrar()
        },
      }
    )
  }

  const eliminados = previa.data?.eliminados ?? []
  const reducidos = previa.data?.reducidos ?? []

  return (
    <Dialog open={pedido !== null} onOpenChange={(v) => !v && salir()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#391511]">
            <PackageCheck className="h-5 w-5 text-[#6f3a2a]" />
            Cerrar con lo recibido
          </DialogTitle>
          <DialogDescription className="text-[#6f3a2a]">
            La orden{' '}
            <span className="font-semibold">
              #{pedido?.id} · {pedido?.proveedor?.nombre ?? '—'}
            </span>{' '}
            queda recibida con lo que llegó. No cambia el stock ni la deuda.
          </DialogDescription>
        </DialogHeader>

        {previa.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-[#6f3a2a] py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Revisando qué falta…
          </div>
        ) : previa.isError ? (
          <div className="rounded-xl bg-[#c43e2c]/10 border border-[#c43e2c]/30 p-3 text-sm text-[#c43e2c]">
            {previa.error instanceof Error
              ? previa.error.message
              : 'No se pudo revisar la orden.'}
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            {eliminados.length === 0 && reducidos.length === 0 && (
              <p className="text-[#6f3a2a]">
                No falta nada: la orden solo pasa a recibida.
              </p>
            )}
            {eliminados.length > 0 && (
              <div className="rounded-xl bg-[#c43e2c]/5 border border-[#c43e2c]/20 p-3">
                <p className="font-semibold text-[#391511] mb-1">
                  No llegaron · salen de la orden
                </p>
                <ul className="text-xs text-[#6f3a2a] space-y-0.5">
                  {eliminados.map((e) => (
                    <li key={e.item_id} className="flex justify-between gap-3">
                      <span className="truncate">{e.nombre}</span>
                      <span className="tabular-nums shrink-0">
                        {Number(e.cantidad_pedida)} pedidos
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {reducidos.length > 0 && (
              <div className="rounded-xl bg-[#f9b44c]/10 border border-[#f9b44c]/30 p-3">
                <p className="font-semibold text-[#391511] mb-1">
                  Llegaron incompletos · queda lo recibido
                </p>
                <ul className="text-xs text-[#6f3a2a] space-y-0.5">
                  {reducidos.map((r) => (
                    <li key={r.item_id} className="flex justify-between gap-3">
                      <span className="truncate">{r.nombre}</span>
                      <span className="tabular-nums shrink-0">
                        {Number(r.pedida_nueva)} de {Number(r.pedida_anterior)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <label
                htmlFor="obs-cierre-parcial"
                className="text-[11px] font-semibold uppercase tracking-wider text-[#6f3a2a]"
              >
                Observaciones (opcional)
              </label>
              <textarea
                id="obs-cierre-parcial"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Para quien carga la factura"
                className="mt-1 w-full rounded-lg border border-[#e4c9b0] bg-white px-3 py-2 text-sm text-[#391511] placeholder:text-[#c8a58a] focus:outline-none focus:ring-2 focus:ring-[#f9b44c]/50"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={salir}
            disabled={cerrar.isPending}
            className="border-[#e4c9b0] text-[#6f3a2a]"
          >
            Cancelar
          </Button>
          <Button
            onClick={confirmar}
            disabled={cerrar.isPending || previa.isLoading || previa.isError}
            className="bg-[#f9b44c] hover:bg-[#e4a42a] text-[#391511] font-semibold gap-2"
          >
            {cerrar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Cerrar orden
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
