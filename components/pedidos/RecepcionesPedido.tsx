import { MessageSquareText, UserCheck } from 'lucide-react'
import type { RecepcionPedido } from '@/lib/queries/pedidos'
import { formatearFechaHora } from '@/lib/utils/formato'
import { cn } from '@/lib/utils'

/** "Ana · 04/12/2026 12:08" de la última entrega (para listas). */
export function textoUltimaRecepcion(
  recepciones: RecepcionPedido[]
): string | null {
  const entregas = recepciones.filter((r) => r.tipo === 'entrega')
  const ultima = (entregas.length > 0 ? entregas : recepciones).at(-1)
  if (!ultima) return null
  return `${ultima.usuario_nombre ?? 'Sin dato'} · ${formatearFechaHora(ultima.created_at)}`
}

interface Props {
  recepciones: RecepcionPedido[]
  /** `aviso` = caja ámbar para quien carga la factura; `lista` = neutro. */
  variante?: 'aviso' | 'lista'
  className?: string
}

/**
 * Quién recibió cada entrega de la orden, cuándo y qué observó (mig 347).
 * No dibuja nada si la orden no tiene recepciones registradas.
 */
export function RecepcionesPedido({
  recepciones,
  variante = 'lista',
  className,
}: Props) {
  if (recepciones.length === 0) return null
  return (
    <div
      className={cn(
        'rounded-xl border p-3 text-sm',
        variante === 'aviso'
          ? 'bg-[#f9b44c]/10 border-[#f9b44c]/40'
          : 'bg-white border-[#e4c9b0]/60',
        className
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6f3a2a] mb-1.5">
        <UserCheck className="h-3.5 w-3.5" />
        {recepciones.length === 1 ? 'Recepción' : 'Recepciones'}
      </div>
      <ul className="space-y-2">
        {recepciones.map((r) => (
          <li key={r.id}>
            <div className="text-[#391511]">
              <span className="font-semibold">
                {r.tipo === 'cierre' ? 'Cerró la orden: ' : 'Recibió: '}
                {r.usuario_nombre ?? (r.tipo === 'cierre' ? 'Sistema' : 'Sin dato')}
              </span>
              <span className="text-[#6f3a2a] tabular-nums">
                {' · '}
                {formatearFechaHora(r.created_at)}
              </span>
            </div>
            {r.observaciones && (
              <p className="mt-0.5 flex items-start gap-1.5 text-[#391511] whitespace-pre-wrap">
                <MessageSquareText className="h-4 w-4 mt-0.5 shrink-0 text-[#6f3a2a]" />
                <span>{r.observaciones}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
