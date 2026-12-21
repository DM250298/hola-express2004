'use client'

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, ImagePlus, Loader2, Receipt, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  comprobantesKey,
  useComprobantesPedido,
} from '@/lib/hooks/useComprobantes'
import {
  eliminarComprobante,
  subirComprobante,
  type ComprobanteImagen,
} from '@/lib/queries/comprobantes'
import type { FotoFactura } from '@/lib/recepcion/borrador'
import { comprimirImagen } from '@/lib/utils/imagen'
import { cn } from '@/lib/utils'

interface Props {
  pedidoId: number
  usuarioId: string | null
  /** Fotos de la factura activa (las que siguen existiendo en la base). */
  fotos: FotoFactura[]
  /** La factura ya tiene mercadería: la falta de foto se marca en rojo. */
  falta: boolean
  deshabilitado: boolean
  onAgregada: (foto: FotoFactura) => void
  onQuitada: (id: number) => void
  /**
   * Avisa que se abrió/cerró la cámara del teléfono, para que el escáner suelte
   * la suya mientras tanto: el teléfono no da dos cámaras a la vez.
   */
  onCamara: (abierta: boolean) => void
}

/**
 * Fotos del papel de la factura activa: obligatorias, una por hoja.
 *
 * Son lo único de la recepción que viaja a la base ANTES del Confirmar: una
 * foto no entra en el borrador del teléfono (localStorage), así que se sube
 * apenas se saca y en la factura queda solo la referencia. Quedan en los
 * comprobantes de la orden (`pedido_comprobantes`), que es de donde las lee
 * administración al cargar la factura.
 */
export function FotosFactura({
  pedidoId,
  usuarioId,
  fotos,
  falta,
  deshabilitado,
  onAgregada,
  onQuitada,
  onCamara,
}: Props) {
  const qc = useQueryClient()
  const { data: imagenes } = useComprobantesPedido(pedidoId)
  const refCamara = useRef<HTMLInputElement>(null)
  const refGaleria = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(0)
  const [quitando, setQuitando] = useState<number | null>(null)

  // Cancelar la cámara no dispara `change`: se escucha `cancel` para devolverle
  // la cámara al escáner.
  useEffect(() => {
    const input = refCamara.current
    if (!input) return
    const alCancelar = () => onCamara(false)
    input.addEventListener('cancel', alCancelar)
    return () => input.removeEventListener('cancel', alCancelar)
  }, [onCamara])

  const urlDe = new Map((imagenes ?? []).map((img) => [img.id, img.url]))
  const clave = comprobantesKey(pedidoId)

  async function subir(archivos: FileList | null) {
    const lista = Array.from(archivos ?? [])
    if (lista.length === 0) return
    setSubiendo(lista.length)
    let fallidas = 0
    for (const archivo of lista) {
      try {
        const chica = await comprimirImagen(archivo)
        const img = await subirComprobante(pedidoId, chica, usuarioId)
        // Se cancela un refetch en vuelo: si terminara después, traería la
        // lista sin esta foto y la daría por borrada.
        await qc.cancelQueries({ queryKey: clave })
        const previas = qc.getQueryData<ComprobanteImagen[]>(clave)
        if (previas) qc.setQueryData<ComprobanteImagen[]>(clave, [...previas, img])
        else qc.invalidateQueries({ queryKey: clave })
        onAgregada({ id: img.id, storage_path: img.storage_path })
      } catch {
        fallidas++
      } finally {
        setSubiendo((n) => Math.max(0, n - 1))
      }
    }
    if (fallidas > 0) {
      toast.error(
        fallidas === 1
          ? 'No se pudo subir la foto. Revisá la conexión y sacala de nuevo.'
          : `No se pudieron subir ${fallidas} fotos. Revisá la conexión y sacalas de nuevo.`
      )
    }
  }

  async function quitar(foto: FotoFactura) {
    setQuitando(foto.id)
    try {
      await eliminarComprobante(foto.id, foto.storage_path)
      await qc.cancelQueries({ queryKey: clave })
      qc.setQueryData<ComprobanteImagen[]>(clave, (previas) =>
        previas?.filter((img) => img.id !== foto.id)
      )
      onQuitada(foto.id)
    } catch {
      toast.error('No se pudo quitar la foto. Probá de nuevo.')
    } finally {
      setQuitando(null)
    }
  }

  const ocupado = deshabilitado || subiendo > 0
  const sinFoto = fotos.length === 0

  return (
    <div
      className={cn(
        'mt-2 rounded-xl border p-3',
        sinFoto && falta
          ? 'border-[#c43e2c]/50 bg-[#c43e2c]/5'
          : 'border-[#e4c9b0] bg-white'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6f3a2a]">
          <Receipt className="h-3.5 w-3.5 text-[#f9b44c]" />
          Foto de la factura
        </span>
        <span
          className={cn(
            'text-[11px] font-semibold',
            sinFoto ? 'text-[#c43e2c]' : 'text-[#2f7d4f]'
          )}
        >
          {sinFoto
            ? 'Obligatoria'
            : `${fotos.length} hoja${fotos.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {(fotos.length > 0 || subiendo > 0) && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {fotos.map((foto, i) => {
            const url = urlDe.get(foto.id)
            return (
              <li
                key={foto.id}
                className="relative h-20 w-16 overflow-hidden rounded-lg border border-[#e4c9b0] bg-[#fdfaf6]"
              >
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Hoja ${i + 1} de la factura`}
                      className="h-full w-full object-cover"
                    />
                  </a>
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Receipt className="h-5 w-5 text-[#c8a58a]" />
                  </div>
                )}
                <span className="absolute bottom-0.5 left-0.5 rounded bg-[#391511]/70 px-1 text-[10px] font-semibold tabular-nums text-white">
                  {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => quitar(foto)}
                  disabled={ocupado || quitando != null}
                  aria-label={`Quitar la hoja ${i + 1}`}
                  className="absolute right-0.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-[#c43e2c] shadow-sm active:scale-90"
                >
                  {quitando === foto.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            )
          })}
          {Array.from({ length: subiendo }, (_, i) => (
            <li
              key={`subiendo-${i}`}
              className="flex h-20 w-16 items-center justify-center rounded-lg border border-dashed border-[#e4c9b0] bg-[#fdfaf6]"
            >
              <Loader2 className="h-5 w-5 animate-spin text-[#9e6b15]" />
            </li>
          ))}
        </ul>
      )}

      <input
        ref={refCamara}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          onCamara(false)
          void subir(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={refGaleria}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void subir(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            onCamara(true)
            refCamara.current?.click()
          }}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#391511] text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          {subiendo > 0 ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          {subiendo > 0
            ? 'Subiendo…'
            : sinFoto
              ? 'Sacar foto'
              : 'Sacar otra hoja'}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => refGaleria.current?.click()}
          aria-label="Elegir fotos de la galería"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e4c9b0] bg-white text-[#6f3a2a] transition active:scale-95 disabled:opacity-50"
        >
          <ImagePlus className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-[#6f3a2a]">
        Una foto por hoja, que se lean bien los números. Se suben al momento.
      </p>
    </div>
  )
}
