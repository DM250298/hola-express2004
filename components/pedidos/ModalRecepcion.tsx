'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Barcode,
  Calendar,
  Loader2,
  PackageCheck,
  Plus,
  ScanLine,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MontoARS } from '@/components/shared/MontoARS'
import { ModalClaveSupervisor } from '@/components/compras/ModalClaveSupervisor'
import { CampoFechaVencimiento } from '@/components/shared/CampoFechaVencimiento'
import { GaleriaComprobantes } from '@/components/compras/GaleriaComprobantes'
import { DrawerProducto } from '@/components/configuracion/productos/DrawerProducto'
import { ModalCodigoBarras } from '@/components/movil/ModalCodigoBarras'
import { estadoCodigo, etiquetaCodigo } from '@/lib/utils/codigoBarras'
import { useRecibirPedido } from '@/lib/hooks/usePedidos'
import { useComprobantesPedido } from '@/lib/hooks/useComprobantes'
import { useUsuario } from '@/lib/hooks/useUsuario'
import { tienePermiso } from '@/lib/permisos'
import { agregarItemPedido, parsearDiasCondicionPago } from '@/lib/queries/pedidos'
import type { PedidoCompleto } from '@/lib/queries/pedidos'
import type { ProductoRow } from '@/types/database'
import {
  formatearCantidad,
  formatearFechaCorta,
  formatearMonto,
  pareceGramosEnKg,
  formatearNumero,
} from '@/lib/utils/formato'
import {
  ModalImprimirEtiquetas,
  type ItemParaEtiqueta,
} from '@/components/recepcion/ModalImprimirEtiquetas'

interface ItemEstado {
  item_id: number
  producto_id: number
  nombre: string
  codigo_barras: string | null
  /** "No tiene código de barras", marcado a mano (mig 328). */
  sin_codigo_barras: boolean
  plu_balanza: number | null
  codigo_barras_2: string | null
  cantidad_pedida: number
  /** Lo ya recibido en entregas anteriores (acumulado en la DB). */
  ya_recibido: number
  precio_costo: number
  /** Lo que se recibe en ESTA entrega (se suma a `ya_recibido`). */
  cantidad_recibida: string
  /** true = se recibe por peso (kg): la cantidad es un peso decimal, no unidades. */
  venta_por_peso: boolean
  fecha_vencimiento: string
  dias_vencimiento_minimo: number | null
  /** Producto agregado al vuelo (no estaba en la orden): se exime del control
   *  de exceso vs. lo pedido. */
  no_pedido?: boolean
  /** Secuencia de escaneo/carga en esta recepción (orden del papel de la factura). */
  orden: number | null
}

interface Props {
  abierto: boolean
  onCambioAbierto: (v: boolean) => void
  pedido: PedidoCompleto
}

export function ModalRecepcion({ abierto, onCambioAbierto, pedido }: Props) {
  const { data: usuario } = useUsuario()
  // El mostrador (cajero/fiambrero) no ve costos: se ocultan los importes de
  // costo de la recepción aunque el dato exista para calcular el stock.
  const puedeVerCosto = tienePermiso(usuario?.permisos, 'costos')
  const recibir = useRecibirPedido()
  // Lo que quien recibe quiere que sepa quien carga la factura (mig 347).
  const [observaciones, setObservaciones] = useState('')
  const [itemsEstado, setItemsEstado] = useState<ItemEstado[]>([])
  const [itemsParaEtiquetar, setItemsParaEtiquetar] = useState<ItemParaEtiqueta[]>([])
  const [modalEtiquetasAbierto, setModalEtiquetasAbierto] = useState(false)
  // Alta al vuelo de un producto que llegó y no estaba en la orden.
  const [nuevoProductoAbierto, setNuevoProductoAbierto] = useState(false)
  const [agregandoNoPedido, setAgregandoNoPedido] = useState(false)
  // Renglón al que se le carga el código de barras (mig 328): sin él la base
  // no deja recibirlo.
  const [productoCodigo, setProductoCodigo] = useState<{
    id: number
    nombre: string
    codigo_barras: string | null
    sin_codigo_barras: boolean
  } | null>(null)

  const [aceptaPorDebajoMin, setAceptaPorDebajoMin] = useState(false)

  // Escaneo guiado
  const [codigoScan, setCodigoScan] = useState('')
  const refScan = useRef<HTMLInputElement>(null)

  // Autorización de supervisor para recibir más de lo pedido
  const [excesoAutorizado, setExcesoAutorizado] = useState(false)
  const [autorizadoPor, setAutorizadoPor] = useState<string | null>(null)
  const [modalSupervisorAbierto, setModalSupervisorAbierto] = useState(false)

  // "No vino": diálogo de faltantes + ids confirmados a la espera del
  // supervisor (solo cuando además hay exceso).
  const [dialogNoVinoAbierto, setDialogNoVinoAbierto] = useState(false)
  const [noVinoPendiente, setNoVinoPendiente] = useState<number[]>([])
  // Secuencia de escaneo/carga (orden del papel de la factura, mig 137).
  const ordenSiguiente = useRef(1)

  useEffect(() => {
    if (abierto) {
      setItemsEstado(
        pedido.items.map((it) => {
          const yaRecibido = it.cantidad_recibida ?? 0
          return {
            item_id: it.id,
            producto_id: it.producto_id,
            nombre: it.producto?.nombre ?? 'Producto eliminado',
            codigo_barras: it.producto?.codigo_barras ?? null,
            sin_codigo_barras: it.producto?.sin_codigo_barras ?? false,
            plu_balanza: it.producto?.plu_balanza ?? null,
            codigo_barras_2: it.producto?.codigo_barras_2 ?? null,
            cantidad_pedida: it.cantidad_pedida,
            ya_recibido: yaRecibido,
            precio_costo: it.precio_costo,
            // Arranca vacío: el operador ingresa o escanea lo que realmente
            // bajó del camión (evita confirmar de más por inercia).
            cantidad_recibida: '',
            venta_por_peso: it.producto?.venta_por_peso ?? false,
            fecha_vencimiento: '',
            dias_vencimiento_minimo:
              it.producto?.dias_vencimiento_minimo ?? null,
            orden: null,
          }
        })
      )
      setAceptaPorDebajoMin(false)
      setExcesoAutorizado(false)
      setAutorizadoPor(null)
      setCodigoScan('')
      setNoVinoPendiente([])
      ordenSiguiente.current = 1
    }
  }, [abierto, pedido])

  /** Escaneo: suma 1 a la cantidad recibida del producto con ese código. */
  function procesarScan(codigo: string) {
    const cod = codigo.trim()
    if (!cod) return
    const item = itemsEstado.find((it) => it.codigo_barras === cod)
    setCodigoScan('')
    refScan.current?.focus()
    if (!item) {
      toast.error('Ese código no pertenece a este pedido.')
      return
    }
    // Los productos por peso no se cuentan de a 1: se pesa la mercadería y se
    // carga el total en kg a mano (sumar 1 kg por escaneo no tendría sentido).
    if (item.venta_por_peso) {
      toast.info(`${item.nombre} se recibe por peso: cargá los kg a mano.`)
      return
    }
    const actual = Number(item.cantidad_recibida) || 0
    actualizarItem(item.item_id, { cantidad_recibida: String(actual + 1) })
    toast.success(`${item.nombre} · ${actual + 1}`)
  }

  function actualizarItem(
    item_id: number,
    cambios: Partial<Pick<ItemEstado, 'cantidad_recibida' | 'fecha_vencimiento'>>
  ) {
    // La primera vez que el renglón queda con cantidad se le asigna la
    // secuencia de escaneo (= orden del papel de la factura). El escaneo
    // guiado también pasa por acá (procesarScan).
    let orden: number | null = null
    if (
      cambios.cantidad_recibida !== undefined &&
      (Number(cambios.cantidad_recibida) || 0) > 0
    ) {
      const it = itemsEstado.find((i) => i.item_id === item_id)
      if (it && it.orden == null) orden = ordenSiguiente.current++
    }
    setItemsEstado((prev) =>
      prev.map((it) =>
        it.item_id === item_id
          ? { ...it, ...cambios, ...(orden != null ? { orden } : {}) }
          : it
      )
    )
  }

  /**
   * Suma a la recepción un producto que llegó y no estaba en la orden. Se crea
   * una línea en el pedido (cantidad pedida = 1 como placeholder, la real es la
   * recibida) y se marca `no_pedido` para eximirla del control de exceso.
   */
  async function agregarProductoNoPedido(prod: ProductoRow) {
    setNuevoProductoAbierto(false)
    if (itemsEstado.some((it) => it.producto_id === prod.id)) {
      toast.info(`${prod.nombre} ya está en la lista.`)
      return
    }
    setAgregandoNoPedido(true)
    try {
      const nuevoItem = await agregarItemPedido({
        pedido_id: pedido.id,
        producto_id: prod.id,
        cantidad: 1,
        precio_costo: prod.precio_costo ?? 0,
      })
      setItemsEstado((prev) => [
        ...prev,
        {
          item_id: nuevoItem.id,
          producto_id: prod.id,
          nombre: prod.nombre,
          codigo_barras: prod.codigo_barras,
          sin_codigo_barras: prod.sin_codigo_barras ?? false,
          plu_balanza: prod.plu_balanza ?? null,
          codigo_barras_2: prod.codigo_barras_2 ?? null,
          cantidad_pedida: Number(nuevoItem.cantidad_pedida) || 1,
          ya_recibido: 0,
          precio_costo: prod.precio_costo ?? 0,
          cantidad_recibida: '',
          venta_por_peso: prod.venta_por_peso ?? false,
          fecha_vencimiento: '',
          dias_vencimiento_minimo: prod.dias_vencimiento_minimo ?? null,
          no_pedido: true,
          orden: null,
        },
      ])
      toast.success(`${prod.nombre} agregado a la recepción`)
    } catch (e) {
      toast.error(
        `No se pudo agregar: ${e instanceof Error ? e.message : 'error'}`
      )
    } finally {
      setAgregandoNoPedido(false)
    }
  }

  const totalRecibido = useMemo(
    () =>
      itemsEstado.reduce((acc, it) => {
        const cant = Number(it.cantidad_recibida) || 0
        return acc + cant * it.precio_costo
      }, 0),
    [itemsEstado]
  )

  // "¿Se recibió algo?" se mide en CANTIDAD, no en plata: una orden con
  // costos en $0 (precio pendiente, bonificada) igual se tiene que poder recibir.
  const hayAlgoRecibido = itemsEstado.some(
    (it) => (Number(it.cantidad_recibida) || 0) > 0
  )

  // Los términos de pago de la ORDEN mandan; si la orden no los tiene, cae a
  // la condición de pago del proveedor (comportamiento previo).
  const condicionPagoTexto =
    pedido.terminos_pago ?? pedido.proveedor_completo?.condicion_pago ?? null
  const condicionDias = parsearDiasCondicionPago(condicionPagoTexto)
  const fechaVencimientoCuenta = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + condicionDias)
    return d.toISOString().slice(0, 10)
  }, [condicionDias])

  const hayErrores = itemsEstado.some(
    (it) =>
      it.cantidad_recibida !== '' &&
      (Number.isNaN(Number(it.cantidad_recibida)) ||
        Number(it.cantidad_recibida) < 0)
  )

  /** Items donde el ACUMULADO supera lo pedido (requiere supervisor). */
  const itemsConExceso = useMemo(
    () =>
      itemsEstado.filter(
        (it) =>
          !it.no_pedido &&
          it.ya_recibido + (Number(it.cantidad_recibida) || 0) >
            it.cantidad_pedida
      ),
    [itemsEstado]
  )
  const hayExceso = itemsConExceso.length > 0
  const requiereSupervisor = hayExceso && !excesoAutorizado

  /** ¿Hay alguna entrega previa? (recepción sucesiva sobre un parcial) */
  const hayRecepcionPrevia = useMemo(
    () => itemsEstado.some((it) => it.ya_recibido > 0),
    [itemsEstado]
  )

  /**
   * Renglones que no llegan a lo pedido (acumulado por item). Con faltantes
   * NO se puede confirmar: la orden se recibe COMPLETA o no se recibe
   * (política de la empresa, sin recepción parcial). Incluye los `no_pedido`
   * (su placeholder pedida=1 obliga a contar lo que se agregó).
   */
  const itemsFaltantes = useMemo(
    () =>
      itemsEstado.flatMap((it) => {
        const falta =
          it.cantidad_pedida -
          it.ya_recibido -
          (Number(it.cantidad_recibida) || 0)
        return falta > 0 ? [{ ...it, falta }] : []
      }),
    [itemsEstado]
  )
  const ordenIncompleta = itemsFaltantes.length > 0
  const unidadesFaltantes = itemsFaltantes.reduce((a, it) => a + it.falta, 0)

  /** Items que tienen fecha de vencimiento por debajo del mínimo configurado. */
  const itemsPorDebajoMinimo = useMemo(() => {
    return itemsEstado.flatMap((it) => {
      const min = it.dias_vencimiento_minimo
      if (min == null || !it.fecha_vencimiento) return []
      const cant = Number(it.cantidad_recibida) || 0
      if (cant <= 0) return []
      const hoy = new Date()
      hoy.setHours(0, 0, 0, 0)
      const venc = new Date(`${it.fecha_vencimiento}T00:00:00`)
      const dias = Math.floor(
        (venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
      )
      if (dias >= min) return []
      return [{ ...it, diasReales: dias, diasMinimo: min }]
    })
  }, [itemsEstado])

  const hayPorDebajoMinimo = itemsPorDebajoMinimo.length > 0
  const requiereAceptacion = hayPorDebajoMinimo && !aceptaPorDebajoMin

  /**
   * Renglones con cantidad cuyo producto sigue con el HEX-… (mig 328): la base
   * rechaza la recepción entera, así que se frena acá con el nombre.
   */
  const itemsCodigoPendiente = useMemo(
    () =>
      itemsEstado.filter(
        (it) =>
          (Number(it.cantidad_recibida) || 0) > 0 &&
          estadoCodigo(it) === 'pendiente'
      ),
    [itemsEstado]
  )

  // La foto de la factura es obligatoria para recibir (igual que en el
  // celular): sin al menos un comprobante adjunto a la orden no se confirma.
  // Si la lista no se pudo leer (sin datos y sin estar cargando) no se bloquea.
  const comprobantes = useComprobantesPedido(pedido.id)
  const faltaComprobante =
    comprobantes.isLoading || comprobantes.data?.length === 0

  const procesando = recibir.isPending
  const accionDeshabilitada =
    procesando ||
    hayErrores ||
    !hayAlgoRecibido ||
    requiereAceptacion ||
    itemsCodigoPendiente.length > 0 ||
    faltaComprobante

  function confirmar() {
    if (!usuario || hayErrores) return
    if (!pedido.proveedor) return
    // La orden se recibe completa o no se recibe: con faltantes se abre el
    // diálogo que ofrece confirmarlos como "no vino" (descuenta de la orden).
    if (ordenIncompleta) {
      setDialogNoVinoAbierto(true)
      return
    }

    // Recibir más de lo pedido exige autorización de un supervisor
    if (requiereSupervisor) {
      setNoVinoPendiente([])
      setModalSupervisorAbierto(true)
      return
    }

    ejecutarRecepcion()
  }

  /**
   * "No vinieron — descontar y recibir": los faltantes se confirman como no
   * venidos (0 → el renglón se elimina; incompleto → la pedida baja a lo
   * recibido) y la orden se recibe completa en la misma transacción.
   */
  function confirmarNoVino() {
    const ids = itemsFaltantes.map((it) => it.item_id)
    setDialogNoVinoAbierto(false)
    if (requiereSupervisor) {
      setNoVinoPendiente(ids)
      setModalSupervisorAbierto(true)
      return
    }
    ejecutarRecepcion(ids)
  }

  function ejecutarRecepcion(noVino: number[] = []) {
    if (!usuario || !pedido.proveedor) return

    recibir.mutate(
      {
        pedido_id: pedido.id,
        proveedor_id: pedido.proveedor.id,
        usuario_id: usuario.id,
        condicion_pago_dias: condicionDias,
        // SOLO renglones con cantidad: al completar un parcial viejo, mandar
        // los renglones ya recibidos (aunque con 0) haría que el RPC les
        // re-impute la cuenta a esta recepción.
        items: itemsEstado
          .filter((it) => (Number(it.cantidad_recibida) || 0) > 0)
          .map((it) => ({
            item_id: it.item_id,
            producto_id: it.producto_id,
            cantidad_recibida: Number(it.cantidad_recibida),
            precio_costo: it.precio_costo,
            fecha_vencimiento: it.fecha_vencimiento || null,
            orden: it.orden,
          })),
        no_vino: noVino,
        observaciones,
      },
      {
        onSuccess: (resultado) => {
          setObservaciones('')
          // Alertar variaciones de costo por encima del umbral configurado
          if (resultado.variaciones && resultado.variaciones.length > 0) {
            const nombres = resultado.variaciones
              .map((v) => {
                const it = itemsEstado.find(
                  (i) => i.producto_id === v.producto_id
                )
                return `${it?.nombre ?? 'Producto'} (+${v.variacion_pct}%)`
              })
              .join(', ')
            toast.warning(
              `Subas de costo detectadas: ${nombres}. Revisá si conviene remarcar el precio (pestaña Costos).`,
              { duration: 8000 }
            )
          }
          // Recolectar items con fecha de vencimiento — son los que pueden
          // imprimir etiqueta. Productos sin vencimiento no se etiquetan.
          const conVencimiento: ItemParaEtiqueta[] = itemsEstado
            .filter((it) => {
              if (!it.fecha_vencimiento) return false
              const cant = Math.max(0, Number(it.cantidad_recibida) || 0)
              return cant > 0
            })
            .map((it) => ({
              producto_id: it.producto_id,
              producto_nombre: it.nombre,
              codigo_barras:
                pedido.items.find((p) => p.id === it.item_id)?.producto
                  ?.codigo_barras ?? null,
              fecha_vencimiento: it.fecha_vencimiento,
              cantidad_recibida: Math.max(0, Number(it.cantidad_recibida) || 0),
            }))

          if (conVencimiento.length > 0) {
            setItemsParaEtiquetar(conVencimiento)
            setModalEtiquetasAbierto(true)
            // No cerramos el modal de recepción todavía — queda atrás del de
            // etiquetas. Cuando se cierre el de etiquetas, cerramos los dos.
          } else {
            onCambioAbierto(false)
          }
        },
      }
    )
  }

  function cerrarTodo(v: boolean) {
    setModalEtiquetasAbierto(v)
    if (!v) {
      // Al cerrar el modal de etiquetas, también cerramos el de recepción
      onCambioAbierto(false)
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => !recibir.isPending && onCambioAbierto(v)}
    >
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-[#e4c9b0]/60 bg-[#fdfaf6] shrink-0">
          <DialogTitle className="text-[#391511] text-lg flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-[#f9b44c]" />
            Registrar recepción · Pedido #{pedido.id}
          </DialogTitle>
          <DialogDescription className="text-[#6f3a2a]">
            Confirmá las cantidades recibidas. Opcionalmente cargá fecha de
            vencimiento para crear un lote.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Resumen del pedido */}
          <div className="bg-[#fdfaf6] border border-[#e4c9b0]/60 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                Proveedor
              </div>
              <div className="font-semibold text-[#391511] truncate">
                {pedido.proveedor?.nombre ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                Condición de pago
              </div>
              <div className="font-semibold text-[#391511]">
                {condicionPagoTexto ?? 'Contado'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                Cuenta vencerá el
              </div>
              <div className="font-semibold text-[#391511] tabular-nums">
                {formatearFechaCorta(fechaVencimientoCuenta)}
              </div>
            </div>
          </div>

          {/* Escaneo guiado */}
          <div className="bg-[#f9b44c]/8 border border-[#f9b44c]/40 rounded-xl p-3">
            <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold flex items-center gap-1 mb-1.5">
              <ScanLine className="h-3.5 w-3.5 text-[#f9b44c]" />
              Escaneá los productos que bajan del camión
            </Label>
            <Input
              ref={refScan}
              value={codigoScan}
              onChange={(e) => setCodigoScan(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  procesarScan(codigoScan)
                }
              }}
              placeholder="Escaneá o escribí el código de barras y Enter…"
              disabled={recibir.isPending}
              className="h-10 border-[#e4c9b0] focus-visible:ring-[#f9b44c] bg-white font-mono"
            />
            <p className="text-[10px] text-[#6f3a2a] mt-1">
              Cada escaneo suma 1 unidad al producto correspondiente. También
              podés ajustar las cantidades a mano abajo.
            </p>
          </div>

          {/* Comprobante: escanear/subir foto de la factura o el remito */}
          <GaleriaComprobantes
            pedidoId={pedido.id}
            usuarioId={usuario?.id ?? null}
          />

          {/* Aviso de autorización de supervisor concedida */}
          {excesoAutorizado && autorizadoPor && (
            <div className="flex items-center gap-2 text-xs text-[#2f7d4f] bg-[#2f7d4f]/10 border border-[#2f7d4f]/30 rounded-lg px-3 py-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Exceso de cantidad autorizado por{' '}
              <span className="font-semibold">{autorizadoPor}</span>.
            </div>
          )}

          {/* Agregar un producto que llegó y no estaba en la orden */}
          <button
            type="button"
            onClick={() => setNuevoProductoAbierto(true)}
            disabled={recibir.isPending || agregandoNoPedido}
            className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#e4c9b0] bg-white px-3 py-2.5 text-sm font-medium text-[#9e6b15] transition-colors hover:border-[#f9b44c] hover:bg-[#f9b44c]/8 disabled:opacity-50"
          >
            {agregandoNoPedido ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Agregar producto que no estaba en la orden
          </button>

          {/* Items */}
          <ul className="space-y-3">
            {itemsEstado.map((it) => {
              const cantNum = Number(it.cantidad_recibida) || 0
              // La diferencia se mide sobre el acumulado (ya recibido + ahora)
              const diferencia = it.ya_recibido + cantNum - it.cantidad_pedida
              const min = it.dias_vencimiento_minimo
              let diasReales: number | null = null
              let debajoMinimo = false
              if (min != null && it.fecha_vencimiento && cantNum > 0) {
                const hoy = new Date()
                hoy.setHours(0, 0, 0, 0)
                const venc = new Date(`${it.fecha_vencimiento}T00:00:00`)
                diasReales = Math.floor(
                  (venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
                )
                debajoMinimo = diasReales < min
              }
              return (
                <li
                  key={it.item_id}
                  className={
                    debajoMinimo
                      ? 'bg-white border-2 border-[#c43e2c]/60 rounded-xl p-3 space-y-2'
                      : 'bg-white border border-[#e4c9b0]/60 rounded-xl p-3 space-y-2'
                  }
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[#391511] flex items-center gap-2 flex-wrap">
                        {it.nombre}
                        {it.venta_por_peso && (
                          <span className="text-[9px] uppercase tracking-wider font-semibold text-[#9e6b15] bg-[#f9b44c]/20 rounded-full px-1.5 py-0.5">
                            Por kg
                          </span>
                        )}
                        {it.no_pedido && (
                          <span className="text-[9px] uppercase tracking-wider font-semibold text-[#9e6b15] bg-[#f9b44c]/20 rounded-full px-1.5 py-0.5">
                            Extra (no pedido)
                          </span>
                        )}
                        {/* Sin código real (mig 328): se carga acá mismo, con el
                            lector USB o tipeando. */}
                        {estadoCodigo(it) !== 'real' && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductoCodigo({
                                id: it.producto_id,
                                nombre: it.nombre,
                                codigo_barras: it.codigo_barras,
                                sin_codigo_barras: it.sin_codigo_barras,
                              })
                            }
                            disabled={recibir.isPending}
                            className={
                              estadoCodigo(it) === 'pendiente'
                                ? 'inline-flex items-center gap-1 rounded-full bg-[#c43e2c]/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#c43e2c] transition-colors hover:bg-[#c43e2c]/20'
                                : 'inline-flex items-center gap-1 rounded-full bg-[#c8a58a]/30 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#6f3a2a] transition-colors hover:bg-[#c8a58a]/50'
                            }
                          >
                            <Barcode className="h-3 w-3" />
                            {estadoCodigo(it) === 'pendiente'
                              ? 'Sin código · cargar'
                              : etiquetaCodigo(it)}
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-[#6f3a2a] mt-0.5">
                        {it.no_pedido ? (
                          <>Llegó sin estar en la orden</>
                        ) : (
                          <>
                            Pedido:{' '}
                            <span className="font-semibold text-[#391511] tabular-nums">
                              {formatearCantidad(
                                it.cantidad_pedida,
                                it.venta_por_peso
                              )}
                            </span>
                            {puedeVerCosto && (
                              <>
                                {' '}
                                · ${' '}
                                <span className="tabular-nums">
                                  {it.precio_costo.toFixed(2)}
                                </span>{' '}
                                c/u
                              </>
                            )}
                          </>
                        )}
                      </div>
                      {it.ya_recibido > 0 && (
                        <div className="text-[11px] text-[#9e6b15] mt-0.5">
                          Ya recibido:{' '}
                          <span className="font-semibold tabular-nums">
                            {formatearCantidad(it.ya_recibido, it.venta_por_peso)}
                          </span>{' '}
                          · Falta:{' '}
                          <span className="font-semibold tabular-nums">
                            {formatearCantidad(
                              Math.max(0, it.cantidad_pedida - it.ya_recibido),
                              it.venta_por_peso
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                    {puedeVerCosto && (
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a]">
                          Subtotal
                        </div>
                        <div className="font-bold text-[#391511] tabular-nums">
                          {formatearMonto(cantNum * it.precio_costo)}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a]">
                        Cantidad recibida{' '}
                        {it.venta_por_peso && (
                          <span className="text-[#9e6b15]">(kg)</span>
                        )}
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        step={it.venta_por_peso ? '0.001' : '1'}
                        inputMode={it.venta_por_peso ? 'decimal' : 'numeric'}
                        placeholder={it.venta_por_peso ? '0,000' : '0'}
                        value={it.cantidad_recibida}
                        onChange={(e) =>
                          actualizarItem(it.item_id, {
                            cantidad_recibida: e.target.value,
                          })
                        }
                        disabled={recibir.isPending}
                        className="h-10 tabular-nums border-[#e4c9b0] focus-visible:ring-[#f9b44c]"
                      />
                      {it.venta_por_peso &&
                        cantNum > 0 &&
                        (pareceGramosEnKg(it.cantidad_recibida) ? (
                          <div className="rounded-lg border-2 border-[#c43e2c]/60 bg-[#c43e2c]/10 p-2 space-y-1.5">
                            <p className="text-[11px] text-[#c43e2c] font-bold flex items-start gap-1">
                              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                              ¿{formatearNumero(cantNum)} KILOS? Parece un peso
                              en gramos de la balanza.
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                actualizarItem(it.item_id, {
                                  cantidad_recibida: String(cantNum / 1000),
                                })
                              }
                              className="w-full rounded-md border border-[#c43e2c]/50 bg-white px-2 py-1 text-[11px] font-bold text-[#c43e2c] hover:bg-[#c43e2c]/10 transition-colors"
                            >
                              Eran gramos → usar{' '}
                              {formatearCantidad(cantNum / 1000, true)}
                            </button>
                          </div>
                        ) : (
                          <p className="text-[10px] text-[#6f3a2a]">
                            = {formatearNumero(Math.round(cantNum * 1000))} g
                          </p>
                        ))}
                      {!it.no_pedido &&
                        diferencia !== 0 &&
                        !Number.isNaN(diferencia) && (
                          <p
                            className={
                              diferencia > 0
                                ? 'text-[10px] text-[#6f3a2a]'
                                : 'text-[10px] text-[#c43e2c]'
                            }
                          >
                            {diferencia > 0 ? '+' : '−'}
                            {formatearCantidad(
                              Math.abs(diferencia),
                              it.venta_por_peso
                            )}{' '}
                            vs. lo pedido
                          </p>
                        )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Fecha vencimiento (opc.)
                      </Label>
                      <CampoFechaVencimiento
                        value={it.fecha_vencimiento}
                        onChange={(iso) =>
                          actualizarItem(it.item_id, { fecha_vencimiento: iso })
                        }
                        disabled={recibir.isPending}
                        sinAtajos
                      />
                      {it.fecha_vencimiento && !debajoMinimo && (
                        <p className="text-[10px] text-[#6f3a2a]">
                          Se creará un lote con esta fecha.
                          {min != null &&
                            diasReales != null &&
                            ` Vence en ${diasReales} día${
                              diasReales === 1 ? '' : 's'
                            } (mín ${min}).`}
                        </p>
                      )}
                      {debajoMinimo && diasReales != null && min != null && (
                        <p className="text-[11px] text-[#c43e2c] font-semibold flex items-start gap-1">
                          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                          Vence en {diasReales} día
                          {diasReales === 1 ? '' : 's'}, por debajo del mínimo
                          ({min}).
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Cartel global de aceptación si hay items por debajo del mínimo */}
          {hayPorDebajoMinimo && (
            <div className="bg-[#c43e2c]/10 border-2 border-[#c43e2c]/40 rounded-xl p-4 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-[#c43e2c] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-[#c43e2c] font-bold text-sm">
                    Mercadería con vencimiento por debajo del mínimo
                  </p>
                  <p className="text-[#391511] text-xs mt-1">
                    {itemsPorDebajoMinimo.length} producto
                    {itemsPorDebajoMinimo.length === 1 ? '' : 's'} con menos
                    días de los configurados. Si la aceptás igual, se va a
                    registrar el lote.
                  </p>
                  <ul className="text-[11px] text-[#6f3a2a] mt-2 list-disc pl-4 space-y-0.5">
                    {itemsPorDebajoMinimo.map((it) => (
                      <li key={it.item_id}>
                        <strong>{it.nombre}</strong> · vence en{' '}
                        {it.diasReales} d (mín {it.diasMinimo})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-sm text-[#391511] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={aceptaPorDebajoMin}
                  onChange={(e) => setAceptaPorDebajoMin(e.target.checked)}
                  className="h-4 w-4 accent-[#c43e2c]"
                />
                Acepto recibir esta mercadería igual
              </label>
            </div>
          )}
        </div>

        <div className="border-t border-[#e4c9b0]/60 bg-[#fdfaf6] px-6 pt-3 shrink-0">
          <label
            htmlFor="obs-recepcion"
            className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold"
          >
            Observaciones para quien carga la factura (opcional)
          </label>
          <textarea
            id="obs-recepcion"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Ej.: vino una caja golpeada, el proveedor debe 2 unidades, cambió el precio…"
            className="mt-1 w-full rounded-lg border border-[#e4c9b0] bg-white px-3 py-2 text-sm text-[#391511] placeholder:text-[#c8a58a] focus:outline-none focus:ring-2 focus:ring-[#f9b44c]/50"
          />
        </div>

        <div className="bg-[#fdfaf6] px-6 py-3 flex items-center justify-between shrink-0">
          <div>
            {puedeVerCosto && (
              <>
                <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                  {hayRecepcionPrevia ? 'Total de esta entrega' : 'Total a pagar'}
                </div>
                <div
                  className={
                    pedido.total > 0 && totalRecibido > pedido.total * 2
                      ? 'text-2xl font-extrabold text-[#c43e2c] tabular-nums'
                      : 'text-2xl font-extrabold text-[#391511] tabular-nums'
                  }
                >
                  <MontoARS monto={totalRecibido} />
                </div>
                {pedido.total > 0 && totalRecibido > pedido.total * 2 && (
                  <p className="text-[11px] text-[#c43e2c] font-bold mt-0.5 max-w-md flex items-start gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    Esta entrega vale {formatearMonto(totalRecibido)} y la
                    orden era de {formatearMonto(pedido.total)}: revisá las
                    cantidades (¿gramos en vez de kilos?).
                  </p>
                )}
              </>
            )}
            {ordenIncompleta && hayAlgoRecibido && (
              <p className="text-[11px] text-[#c43e2c] font-medium mt-0.5 max-w-md">
                Faltan{' '}
                <span className="font-bold tabular-nums">
                  {formatearNumero(Math.round(unidadesFaltantes * 1000) / 1000)}{' '}
                  u.
                </span>{' '}
                en {itemsFaltantes.length} renglón
                {itemsFaltantes.length === 1 ? '' : 'es'}. Al confirmar podés
                marcarlos como <strong>no vinieron</strong>: se descuentan de la
                orden y se recibe completa.
              </p>
            )}
            {itemsCodigoPendiente.length > 0 && (
              <p className="text-[11px] text-[#c43e2c] font-semibold mt-0.5 max-w-md">
                {itemsCodigoPendiente.length} producto
                {itemsCodigoPendiente.length === 1 ? '' : 's'} sin código de
                barras ({itemsCodigoPendiente.map((it) => it.nombre).join(', ')}
                ): cargalo desde «Sin código» en el renglón, o marcá que no
                lleva, antes de confirmar.
              </p>
            )}
            {hayAlgoRecibido && comprobantes.data?.length === 0 && (
              <p className="text-[11px] text-[#c43e2c] font-semibold mt-0.5 max-w-md">
                Falta la foto de la factura: adjuntá al menos una imagen en
                «Comprobante» (una por hoja) antes de confirmar.
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onCambioAbierto(false)}
              disabled={procesando}
              className="border-[#e4c9b0] text-[#6f3a2a]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={confirmar}
              disabled={accionDeshabilitada}
              className="bg-[#f9b44c] hover:bg-[#e4a42a] text-[#391511] font-semibold"
            >
              {procesando ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Procesando…
                </>
              ) : (
                'Confirmar recepción'
              )}
            </Button>
          </div>
        </div>

        <DialogFooter className="sr-only">
          <span>Acciones</span>
        </DialogFooter>
      </DialogContent>

      {/* Alta desde la recepción: el producto está en la mano, así que exige
          el código del envase o el tilde "No tiene código de barras". */}
      <DrawerProducto
        abierto={nuevoProductoAbierto}
        onCambioAbierto={setNuevoProductoAbierto}
        producto={null}
        proveedorIdInicial={pedido.proveedor?.id ?? null}
        codigoObligatorio
        onCreado={agregarProductoNoPedido}
      />

      {/* Cargar el código de un renglón que sigue con el HEX-… (mig 328): sin
          cámara, el lector USB escribe en el campo y Enter guarda. */}
      <ModalCodigoBarras
        abierto={productoCodigo != null}
        onCambioAbierto={(v) => {
          if (!v) setProductoCodigo(null)
        }}
        producto={productoCodigo}
        sinCamara
        motivo="Para recibirlo hace falta el código del envase, o marcar que no tiene."
        onGuardado={(productoId, cambio) =>
          setItemsEstado((prev) =>
            prev.map((it) =>
              it.producto_id === productoId
                ? {
                    ...it,
                    codigo_barras: cambio.codigo_barras ?? it.codigo_barras,
                    sin_codigo_barras: cambio.sin_codigo_barras,
                  }
                : it
            )
          )
        }
      />

      <ModalImprimirEtiquetas
        abierto={modalEtiquetasAbierto}
        onCambioAbierto={cerrarTodo}
        items={itemsParaEtiquetar}
      />

      <ModalClaveSupervisor
        abierto={modalSupervisorAbierto}
        onCambioAbierto={setModalSupervisorAbierto}
        motivo={`Se está recibiendo más cantidad de la pedida en ${itemsConExceso.length} producto(s). Un encargado debe autorizarlo.`}
        detalle={itemsConExceso.map((it) => {
          const rec = it.ya_recibido + (Number(it.cantidad_recibida) || 0)
          const base = `${it.nombre}: pedido ${formatearCantidad(it.cantidad_pedida, it.venta_por_peso)} → recibiendo ${formatearCantidad(rec, it.venta_por_peso)}`
          // El importe solo si quien mira puede ver costos (mostrador no).
          return puedeVerCosto
            ? `${base} (${formatearMonto(rec * it.precio_costo)})`
            : base
        })}
        onAutorizado={(nombre) => {
          setExcesoAutorizado(true)
          setAutorizadoPor(nombre)
          // Ya autorizado: ejecutar directamente, sin re-chequear supervisor.
          ejecutarRecepcion(noVinoPendiente)
        }}
      />

      {/* Diálogo de faltantes: descontar lo que no vino y recibir completa */}
      <Dialog open={dialogNoVinoAbierto} onOpenChange={setDialogNoVinoAbierto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#391511]">
              <AlertTriangle className="h-5 w-5 text-[#c43e2c]" />
              Falta mercadería del pedido
            </DialogTitle>
            <DialogDescription className="text-[#6f3a2a]">
              Faltan{' '}
              <strong className="tabular-nums">
                {formatearNumero(Math.round(unidadesFaltantes * 1000) / 1000)} u.
              </strong>{' '}
              de lo pedido. Si el proveedor no las trajo, se descuentan de la
              orden y se recibe completa:
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[#e4c9b0]/60 bg-[#fdfaf6] p-2 text-xs text-[#391511]">
            {itemsFaltantes.slice(0, 8).map((it) => {
              const queda = it.cantidad_pedida - it.falta
              return (
                <li
                  key={it.item_id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="min-w-0 truncate font-medium">
                    {it.nombre}
                  </span>
                  <span className="shrink-0 tabular-nums text-[#c43e2c]">
                    {queda <= 0
                      ? 'no vino — se saca de la orden'
                      : `queda en ${formatearCantidad(queda, it.venta_por_peso)}`}
                  </span>
                </li>
              )
            })}
            {itemsFaltantes.length > 8 && (
              <li className="pt-1 text-[#6f3a2a]">
                …y {itemsFaltantes.length - 8} renglón
                {itemsFaltantes.length - 8 === 1 ? '' : 'es'} más
              </li>
            )}
          </ul>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogNoVinoAbierto(false)}
              disabled={procesando}
              className="flex-1 border-[#e4c9b0] text-[#6f3a2a]"
            >
              Volver a cargar
            </Button>
            <Button
              type="button"
              onClick={confirmarNoVino}
              disabled={procesando}
              className="flex-1 bg-[#f9b44c] font-semibold text-[#391511] hover:bg-[#e4a42a]"
            >
              No vinieron — descontar y recibir
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
