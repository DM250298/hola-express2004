'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SelectAlicuota } from '@/components/shared/SelectAlicuota'
import { esAlicuotaValida } from '@/lib/utils/fiscal'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { MontoARS } from '@/components/shared/MontoARS'
import {
  EditorCuotas,
  cuotasValidas,
  type CuotaForm,
} from '@/components/finanzas/EditorCuotas'
import { GaleriaComprobantes } from '@/components/compras/GaleriaComprobantes'
import { DrawerProducto } from '@/components/configuracion/productos/DrawerProducto'
import { RecepcionesPedido } from '@/components/pedidos/RecepcionesPedido'
import { usePedidoDetalle } from '@/lib/hooks/usePedidos'
import { useProductos } from '@/lib/hooks/useProductos'
import { useProveedores } from '@/lib/hooks/useProveedores'
import { useUsuario } from '@/lib/hooks/useUsuario'
import { DialogoEliminarFactura } from '@/components/facturas/DialogoEliminarFactura'
import { useCuentas } from '@/lib/hooks/useCuentas'
import { useConfigFiscal } from '@/lib/hooks/useFiscal'
import {
  useFacturaCompra,
  useGuardarFacturaCompra,
} from '@/lib/hooks/useFacturasCompra'
import { usePricing } from '@/lib/hooks/usePricing'
import { calcularLinea } from '@/lib/queries/facturasCompra'
import {
  difiereDeRecibido,
  errorSinCargo,
  parseSinCargo,
  promedioConSinCargo,
  totalesDifieren,
  totalesUnidades,
  unidadesRenglon,
} from '@/lib/facturas/sinCargo'
import {
  borrarBorrador,
  guardarBorrador,
  leerBorrador,
  purgarBorradoresVencidos,
} from '@/lib/utils/borradores'
import {
  TIPOS_COMPROBANTE_COMPRA,
  TIPOS_COMPROBANTE_COMPRA_ITEMS,
  cuitValido,
  exigeDatosFiscales,
  numeroComprobanteValido,
  puntoVentaValido,
  soloDigitos,
  tipoDesdeCondicionIva,
} from '@/lib/utils/fiscal'
import { hoyIso, isoMasDias } from '@/lib/utils/periodos'
import { cn } from '@/lib/utils'
import type { ProductoConRelaciones } from '@/lib/queries/productos'
import {
  FORMAS_PAGO,
  FORMA_PAGO_LABEL,
  labelComprobante,
  requiereComprobante,
  type FormaPago,
  type CuentaAPagarConProveedor,
} from '@/lib/queries/finanzas'
import type { ProveedorRow } from '@/types/database'

interface Props {
  abierto: boolean
  onCambioAbierto: (v: boolean) => void
  cuenta: CuentaAPagarConProveedor | null
}

interface LineaFactura {
  /** Clave única en el modal (un producto no se repite). */
  key: string
  /** id del item del pedido, o null si es un producto extra (no pedido). */
  item_pedido_id: number | null
  producto_id: number
  nombre: string
  codigo_barras: string | null
  /** Lo físicamente recibido (para mostrar recibido vs. facturado). null = extra. */
  cantidad_recibida: number | null
  /** Lo pedido en la OC (referencia secundaria). null = extra o dato viejo. */
  cantidad_pedida: number | null
  cantidad: string
  /**
   * Unidades SIN CARGO del comprobante (mig 325): entran a stock junto con
   * `cantidad` pero no suman al neto ni cambian el costo. '' = ninguna.
   */
  sin_cargo: string
  costo: string
  descuento: string
  iva_compra: string
  margen: string
  iva_venta: string
  /**
   * Qué campo manda en el lado venta de ESTA fila:
   *  · 'margen' → el motor calcula el precio (y lo redondea al múltiplo de arriba)
   *  · 'precio' → el precio tipeado se respeta tal cual y el margen se deduce
   */
  modoVenta: 'margen' | 'precio'
  /** Precio final CON IVA tipeado a mano. Solo manda en modo 'precio'. */
  precio: string
  /**
   * Precio con el que se SEMBRÓ la fila: el VIGENTE en el POS, o el guardado
   * en la factura al reabrirla. '' = el producto no tenía precio. No se toca
   * al editar, así que comparar `precio` contra esto dice —sin heurísticos
   * de floats— si el administrativo lo cambió en esta sesión.
   */
  precioVigente: string
  /**
   * Vencimiento del lote (yyyy-MM-dd). Solo se carga en los renglones EXTRA
   * (mig 166): nadie los recibió, así que es acá donde se pide la fecha.
   * Vacío = entra a stock sin lote, como un ajuste de inventario.
   */
  fecha_vencimiento: string
}

type CampoEditable =
  | 'cantidad'
  | 'sin_cargo'
  | 'costo'
  | 'descuento'
  | 'iva_compra'
  | 'margen'
  | 'iva_venta'

/**
 * Lo mínimo que hace falta de un producto para sembrar el lado venta de una
 * fila. Lo cumplen tanto el embed de `items_pedido.producto` como un
 * `ProductoConRelaciones` entero del buscador.
 */
type ProductoVenta = {
  precio_venta?: number | null
  margen?: number | null
  iva_venta?: number | null
  iva_compra?: number | null
  pendiente_precio?: boolean | null
}

/**
 * Último recurso: solo se usan si el producto no vino con el dato (borrado del
 * catálogo). Lo normal es que precio, margen e IVAs salgan del producto —ver
 * `semillaVenta`—, no de estas constantes.
 */
const DEFAULTS = {
  // Vacío = sin descuento (Number('') || 0). Con '0' había que borrarlo antes
  // de tipear y quedaba "05".
  descuento: '',
  iva_compra: '21',
  margen: '30',
  iva_venta: '21',
} as const

interface CabeceraState {
  tipo_comprobante: string
  punto_venta: string
  numero_comprobante: string
  cae: string
  cuit_proveedor: string
  fecha_emision: string
}

/** Una fila del widget "Agregar pago" (migs 144/145). */
interface PagoLinea {
  key: string
  monto: string
  forma: FormaPago
  cuenta_id: string
  comprobante: string
  nota: string
}

/**
 * Pre-guardado: foto completa del form que se autoguarda como borrador local
 * (localStorage) mientras se carga la factura. Un cierre accidental, un F5 o
 * un corte de luz no tiran el trabajo — al reabrir la misma cuenta el
 * borrador se restaura, y se descarta solo al guardar la factura.
 */
interface BorradorFactura {
  v: number
  lineas: LineaFactura[]
  cab: CabeceraState
  percepciones: { iibb: string; iva: string; otros: string }
  gastosNoDebitables: string
  redondeo: string
  /** Total impreso en el papel: si está, el redondeo se deriva de él.
   *  Opcional: los borradores viejos no lo traen. */
  totalPapel?: string
  pagosLineas: PagoLinea[]
  fechaPago: string
  vencimientoCC: string
  /** Plan de cuotas del saldo (mig 148). Opcionales: los borradores viejos
   *  (sin estos campos) se restauran igual, sin bumpear BORRADOR_V. */
  usarCuotas?: boolean
  cuotas?: CuotaForm[]
  /** Cómo se paga (mig 155). Opcional por el mismo motivo. */
  modoPago?: ModoPago | null
}

/**
 * Cómo se cancela la factura — elección EXPLÍCITA y obligatoria (pedido del
 * dueño: "sí o sí hay que configurar cómo se va a pagar"):
 *  · ahora           → uno o más pagos de HOY (o atrasados), con cuenta,
 *                      método y n° de comprobante si el método lo tiene
 *  · programado      → uno o más pagos con fecha FUTURA (no debitan hoy)
 *  · cuenta_corriente→ sin pagos: vencimiento único o plan de cuotas
 */
type ModoPago = 'ahora' | 'programado' | 'cuenta_corriente'

/**
 * Versión del formato del borrador: si cambia la forma, los viejos se ignoran.
 * v2: las filas ganaron `precioVigente` y ahora nacen en modo 'precio'. Un
 * borrador v1 las tiene todas en modo 'margen' → restaurarlo repreciaría todo.
 */
const BORRADOR_V = 2

function claveBorrador(cuentaId: number): string {
  return `factura-c${cuentaId}`
}

/**
 * Preferencia del panel derecho (comprobante y totales) en pantallas 2xl+:
 * plegado deja toda la banda para la tabla de renglones. Se recuerda en el
 * navegador (misma convención `hola-…` que el sidebar).
 */
const LS_PANEL_PLEGADO = 'hola-factura-panel-plegado'

/**
 * Debajo de este ancho de ventana la tabla (piso de 1080 px) no entra al lado
 * del panel abierto (420 px + paddings del modal al 97vw): 1536 × 0,97 − 461
 * ≈ 1029 px. Sin preferencia guardada, ahí el panel arranca plegado; en un
 * monitor de 1920 arranca abierto.
 */
const ANCHO_MIN_PANEL_ABIERTO = 1600

function leerPanelPlegado(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const guardado = window.localStorage.getItem(LS_PANEL_PLEGADO)
    if (guardado === '1') return true
    if (guardado === '0') return false
  } catch {
    // sin localStorage (modo privado, etc.): decide solo el ancho
  }
  return window.innerWidth < ANCHO_MIN_PANEL_ABIERTO
}

function guardarPanelPlegado(plegado: boolean): void {
  try {
    window.localStorage.setItem(LS_PANEL_PLEGADO, plegado ? '1' : '0')
  } catch {
    // sin localStorage la preferencia no se recuerda, nada más
  }
}

/** dd/mm/aaaa desde un ISO (para mostrar vencimiento y fecha de pago). */
function fechaCorta(iso: string | null): string {
  if (!iso) return '—'
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

/** Redondeo a 2 decimales — mismo criterio que el RPC, para que el "Costo
 *  final" mostrado coincida al centavo con lo que se guarda. */
function r2(n: number): number {
  return Math.round(n * 100) / 100
}

const CABECERA_DEFAULT: CabeceraState = {
  // Vacío a propósito: lo completa el proveedor de la cuenta según su condición
  // de IVA (ver tipoDesdeCondicionIva); si no hay dato, cae a 'A'.
  tipo_comprobante: '',
  punto_venta: '',
  numero_comprobante: '',
  cae: '',
  cuit_proveedor: '',
  fecha_emision: hoyIso(),
}

/**
 * Pto. venta y número desde el "N° de factura" que pidió la recepción móvil
 * (cuentas_a_pagar.numero_factura): "0001-00012345" o "A 0001-00012345" →
 * ambos; solo dígitos (≤ 8) → número. Así una factura recibida por celular
 * no obliga a retipear lo que ya se cargó en el depósito.
 */
function parsearNumeroFactura(
  s: string | null | undefined
): { punto: string; numero: string } | null {
  const t = (s ?? '').trim()
  if (!t) return null
  const m = t.match(/^(?:[A-Z]\s+)?(\d{1,5})-(\d{1,8})$/i)
  if (m) return { punto: m[1], numero: m[2] }
  if (/^\d{1,8}$/.test(t)) return { punto: '', numero: t }
  return null
}

/**
 * Campo numérico con etiqueta arriba — para las tarjetas en mobile, donde no
 * hay encabezado de columna que diga qué se está cargando. Input alto y
 * cómodo de tocar; teclado numérico en el celular.
 */
function CampoNumero({
  label,
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  inputMode = 'decimal',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  min?: string
  max?: string
  step?: string
  placeholder?: string
  inputMode?: 'decimal' | 'numeric'
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#6f3a2a]">
        {label}
      </span>
      <Input
        type="number"
        inputMode={inputMode}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border-[#e4c9b0] px-2.5 text-left text-base tabular-nums"
      />
    </label>
  )
}

/** Alícuota de IVA con etiqueta arriba (tarjetas mobile): solo las legales. */
function CampoAlicuota({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#6f3a2a]">
        {label}
      </span>
      <SelectAlicuota
        value={value}
        onChange={onChange}
        ariaLabel={label}
        className="h-11 rounded-lg px-2.5 text-base"
      />
    </div>
  )
}

/**
 * Letra sugerida por la ficha del proveedor (tipoDesdeCondicionIva compartido
 * en lib/utils/fiscal.ts). Sin ficha resuelta devuelve ''
 * (y NO 'A'): si devolviera 'A', el effect de relleno la vería como un valor
 * ya puesto y no la corregiría cuando la ficha llegue tarde (un monotributista
 * quedaría clavado en A).
 */
function tipoSugerido(p: ProveedorRow | undefined): string {
  return p ? tipoDesdeCondicionIva(p.condicion_iva) : ''
}

export function ModalEditarFactura({ abierto, onCambioAbierto, cuenta }: Props) {
  const { data: usuario } = useUsuario()
  const { data: pedido, isLoading: cargandoPedido } = usePedidoDetalle(
    cuenta?.pedido_id ?? undefined
  )
  const { data: facturaGuardada, isLoading: cargandoFactura } =
    useFacturaCompra(cuenta?.id ?? null)
  const guardar = useGuardarFacturaCompra()
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)
  const pricing = usePricing()

  const [lineas, setLineas] = useState<LineaFactura[]>([])
  const [cab, setCab] = useState<CabeceraState>(CABECERA_DEFAULT)
  const [busqueda, setBusqueda] = useState('')
  // Percepciones sufridas (las que el proveedor carga en la factura).
  const [percepciones, setPercepciones] = useState({
    iibb: '',
    iva: '',
    otros: '',
  })
  // Gastos no debitables (flete, etc.): se prorratean al costo de los productos.
  const [gastosNoDebitables, setGastosNoDebitables] = useState('')
  // Redondeo del comprobante (+/−): para que el total dé EXACTO como el papel.
  const [redondeo, setRedondeo] = useState('')
  // Total impreso en la factura: al cargarlo, el redondeo sale solo
  // (papel − total calculado) y sigue a las líneas si se corrigen.
  const [totalPapel, setTotalPapel] = useState('')
  // ── Pago integrado (migs 144/145): lista de pagos ─────────────────────
  // Sin filas = la deuda queda a cuenta corriente (comportamiento clásico).
  // Cada fila es un pago independiente (importe, método, cuenta, comprobante,
  // nota); todos se ejecutan EN ORDEN dentro de la transacción del guardado.
  const [pagosLineas, setPagosLineas] = useState<PagoLinea[]>([])
  const pagoKeyRef = useRef(0)
  // Fecha única para todos los pagos del guardado (default hoy, nunca futura).
  const [fechaPago, setFechaPago] = useState(hoyIso())
  // Vencimiento de la deuda, editable acá (al cargar la factura se ve el
  // vencimiento real del comprobante). Solo se guarda si lo cambian.
  const [vencimientoCC, setVencimientoCC] = useState('')
  // ── Plan de cuotas del saldo (mig 148) ────────────────────────────────
  // Activo, el saldo a cuenta corriente se divide en cuotas (reemplaza al
  // vencimiento único). Con plan vigente, el editor precarga los REMANENTES
  // impagos de cada cuota (Σ = saldo actual) y siempre se re-manda entero.
  const [usarCuotas, setUsarCuotas] = useState(false)
  const [cuotas, setCuotas] = useState<CuotaForm[]>([])
  // ── Modo de pago explícito (mig 155) ─────────────────────────────────
  // null = todavía no eligió. NO se setea un default: se DERIVA en render
  // (modoPagoEfectivo) porque `facturaGuardada` resuelve async y setearlo en
  // el bloque (2) de la init pisaría lo que el usuario tocó mientras cargaba.
  const [modoPago, setModoPago] = useState<ModoPago | null>(null)
  // Los "Falta …" de los datos obligatorios se muestran en ámbar hasta que
  // se intenta guardar; después, en rojo (patrón RecepcionMovil).
  const [intentoGuardar, setIntentoGuardar] = useState(false)
  // Panel derecho plegado (solo cuenta en 2xl+; abajo de eso va debajo de la
  // tabla y siempre visible). El componente queda montado en la pestaña
  // aunque el modal esté cerrado, así que el valor se RECALCULA en cada
  // apertura (preferencia guardada o, si no hay, el ancho de la ventana de
  // ese momento). El inicializador perezoso evita el salto en la primera
  // apertura; es seguro para la hidratación porque el Dialog cerrado no
  // renderiza contenido.
  const [panelPlegado, setPanelPlegado] = useState(leerPanelPlegado)
  useEffect(() => {
    if (abierto) setPanelPlegado(leerPanelPlegado())
  }, [abierto])
  function alternarPanel(plegado: boolean) {
    setPanelPlegado(plegado)
    guardarPanelPlegado(plegado)
  }
  const ptoRef = useRef<HTMLInputElement>(null)
  const nroRef = useRef<HTMLInputElement>(null)
  const cuitRef = useRef<HTMLInputElement>(null)
  const fechaEmisionRef = useRef<HTMLInputElement>(null)
  const { data: cuentasTesoreria } = useCuentas(true)
  // CUIT propio (config fiscal): copiar el del receptor es el error más fácil
  // y pasa la validación del verificador — se bloquea explícito.
  const { data: configFiscal } = useConfigFiscal()

  const { data: productosBusqueda } = useProductos({
    activo: true,
    busqueda: busqueda || undefined,
  })

  // Catálogo completo (activos) → mapa por id para marcar qué línea es un
  // producto "pendiente de precio" (alta al vuelo) y poder corregirlo.
  const { data: catalogoProductos } = useProductos({ activo: true })
  const productosMap = useMemo(() => {
    const m = new Map<number, ProductoConRelaciones>()
    for (const p of catalogoProductos ?? []) m.set(p.id, p)
    return m
  }, [catalogoProductos])
  const [productoEditar, setProductoEditar] =
    useState<ProductoConRelaciones | null>(null)

  /**
   * Semilla del lado VENTA de un renglón:
   *  · el producto YA tiene precio → arranca en modo PRECIO con el precio
   *    VIGENTE (el que cobra el POS hoy). Guardar la factura NO lo mueve, suba
   *    lo que suba el costo, y el margen queda como quede —incluso negativo,
   *    que hay productos así a propósito—. Solo cambia si alguien tipea otro
   *    precio o toca el margen de esa fila.
   *  · el producto NO tiene precio (alta al vuelo, pendiente_precio) → modo
   *    MARGEN, que es el único caso donde el margen debe fijar el precio.
   * Los impuestos salen del PRODUCTO, no de un 21 hardcodeado. `??` y no
   * `||`: un exento tiene iva_venta = 0 y `||` lo pisaría con 21.
   */
  function semillaVenta(
    p: ProductoVenta | null | undefined,
    /** Respaldo: el precio ya guardado en la factura que se está reabriendo. */
    precioRespaldo = 0
  ) {
    const vigente = Number(p?.precio_venta ?? 0) || precioRespaldo
    const congelar = vigente > 0 && p?.pendiente_precio !== true
    return {
      margen:
        p?.margen != null && p.margen > 0 ? String(p.margen) : DEFAULTS.margen,
      iva_venta: p?.iva_venta != null ? String(p.iva_venta) : DEFAULTS.iva_venta,
      iva_compra:
        p?.iva_compra != null ? String(p.iva_compra) : DEFAULTS.iva_compra,
      modoVenta: (congelar ? 'precio' : 'margen') as 'margen' | 'precio',
      precio: congelar ? String(vigente) : '',
      precioVigente: congelar ? String(vigente) : '',
    }
  }

  // Ficha del proveedor de la cuenta → autocompleta el comprobante y se muestra
  // en la tarjeta de arriba (razón social).
  const { data: proveedores } = useProveedores()
  const proveedorCuenta = useMemo(
    () => proveedores?.find((p) => p.id === cuenta?.proveedor_id),
    [proveedores, cuenta?.proveedor_id]
  )
  // Derivados PRIMITIVOS para el effect de relleno: `proveedorCuenta` cambia de
  // identidad en cada refetch de la lista aunque el dato sea idéntico (find
  // sobre un array nuevo = objeto nuevo), y el useMemo no lo evita.
  const hayFicha = proveedorCuenta != null
  const provCuit = proveedorCuenta?.cuit ?? ''
  const provCondIva = proveedorCuenta?.condicion_iva ?? ''

  function setCabCampo(campo: keyof CabeceraState, valor: string) {
    setCab((prev) => ({ ...prev, [campo]: valor }))
  }

  const items = useMemo(() => pedido?.items ?? [], [pedido])
  const cargando = cargandoPedido || cargandoFactura

  // Init del modal, en DOS bloques con guards independientes (van en el mismo
  // effect para no depender del orden de declaración entre effects):
  //
  //  (1) CABECERA — no depende de ninguna query, así que corre apenas se abre.
  //      Si esperara a que resuelvan pedido/factura/pricing, borraría lo que el
  //      administrativo tipeó mientras las líneas estaban en skeleton (los
  //      campos de arriba se renderizan siempre, no tienen skeleton).
  //  (2) LÍNEAS — recién con todo resuelto. Su guard es el que impide que una
  //      query que resuelve tarde pise lo ya tipeado en los renglones.
  const initRef = useRef<string | null>(null)
  const cabRef = useRef<string | null>(null)
  // ── Pre-guardado (borrador local) ──────────────────────────────────
  // Se restauró un borrador en esta apertura → banner con "Descartar".
  const [borradorRestaurado, setBorradorRestaurado] = useState(false)
  // Bump manual para re-correr la init tras descartar el borrador.
  const [reinitTick, setReinitTick] = useState(0)
  // Última foto del form: el flush sincrónico del cierre la escribe a
  // localStorage para no perder lo tipeado que el debounce aún no guardó.
  const snapshotRef = useRef<BorradorFactura | null>(null)
  // JSON del estado "virgen" post-init: mientras el form no difiera de cómo
  // arrancó, no se escribe borrador (abrir y mirar no deja rastro).
  const pristineRef = useRef<string | null>(null)
  // Gate del autoguardado. Es STATE (no ref) a propósito: se setea batcheado
  // con los sets de la init, así el effect de autoguardado recién pasa en el
  // commit donde los valores iniciales YA están aplicados — leyendo el ref
  // pasaría un commit antes, con el closure viejo, y grabaría como "virgen"
  // el estado de la apertura anterior (borrador fantasma al reabrir).
  const [initListo, setInitListo] = useState<string | null>(null)
  useEffect(() => {
    if (!abierto) {
      initRef.current = null
      cabRef.current = null
      snapshotRef.current = null
      pristineRef.current = null
      setInitListo(null)
      return
    }
    const claveInit = `c${cuenta?.id ?? 0}`

    // ── (1) Cabecera + percepciones + gastos ──────────────────────────
    // `proveedorCuenta` se lee del closure a propósito (no es dep): el effect
    // que se ejecuta es el del render que lo agendó, así que ve el valor
    // actual. Si la lista de proveedores resuelve DESPUÉS, completa el effect
    // de relleno de más abajo.
    if (cabRef.current !== claveInit) {
      cabRef.current = claveInit
      purgarBorradoresVencidos()
      // ¿Quedó un borrador de ESTA cuenta (cierre accidental, F5, corte)?
      // Se restaura entero acá —sincrónico, sin esperar queries— y se marca
      // la init de líneas como hecha para que nada lo pise al resolver.
      const borrador = cuenta
        ? leerBorrador<BorradorFactura>(claveBorrador(cuenta.id))
        : null
      if (
        borrador &&
        borrador.v === BORRADOR_V &&
        Array.isArray(borrador.lineas) &&
        Array.isArray(borrador.pagosLineas) &&
        borrador.cab != null &&
        borrador.percepciones != null
      ) {
        setCab(borrador.cab)
        setPercepciones(borrador.percepciones)
        setGastosNoDebitables(borrador.gastosNoDebitables)
        setRedondeo(borrador.redondeo)
        setTotalPapel(borrador.totalPapel ?? '')
        setPagosLineas(borrador.pagosLineas)
        // Que las filas de pago nuevas no repitan keys de las restauradas.
        pagoKeyRef.current = borrador.pagosLineas.reduce(
          (max, p) => Math.max(max, Number(p.key.slice(1)) || 0),
          pagoKeyRef.current
        )
        setFechaPago(borrador.fechaPago || hoyIso())
        setVencimientoCC(borrador.vencimientoCC)
        // Cuotas (mig 148): con fallback — un borrador pre-cuotas no las trae.
        setUsarCuotas(borrador.usarCuotas ?? false)
        setCuotas(Array.isArray(borrador.cuotas) ? borrador.cuotas : [])
        // Modo de pago (mig 155): un borrador anterior al cambio no lo trae →
        // se infiere de sus pagos (como hacía el server por fecha); sin pagos
        // queda null para forzar la elección explícita.
        setModoPago(
          borrador.modoPago ??
            (borrador.pagosLineas.length > 0
              ? borrador.fechaPago > hoyIso()
                ? 'programado'
                : 'ahora'
              : null)
        )
        setIntentoGuardar(false)
        // Un borrador anterior a la mig 166 no trae fecha_vencimiento (ni uno
        // anterior a la 325 sin_cargo): sin el fallback el input de la línea
        // quedaría sin controlar.
        setLineas(
          borrador.lineas.map((l) => ({
            ...l,
            fecha_vencimiento: l.fecha_vencimiento || '',
            precioVigente: l.precioVigente ?? '',
            sin_cargo: l.sin_cargo ?? '',
          }))
        )
        setBusqueda('')
        setBorradorRestaurado(true)
        initRef.current = claveInit
        setInitListo(claveInit)
        // Centinela: con borrador restaurado, TODO cambio cuenta como
        // borrador (nunca se compara contra un estado virgen que no hubo).
        pristineRef.current = ''
        return
      }
      setBorradorRestaurado(false)
      // Pto/número precargados desde el N° que pidió la recepción móvil (si
      // lo hay): los datos fiscales son obligatorios y no se retipean.
      const nf = parsearNumeroFactura(cuenta?.numero_factura)
      setCab({
        ...CABECERA_DEFAULT,
        cuit_proveedor: proveedorCuenta?.cuit ?? '',
        tipo_comprobante: tipoSugerido(proveedorCuenta),
        punto_venta: nf?.punto ?? '',
        numero_comprobante: nf?.numero ?? '',
      })
      setPercepciones({ iibb: '', iva: '', otros: '' })
      setGastosNoDebitables('')
      setRedondeo('')
      setTotalPapel('')
      // Pago integrado: cada apertura arranca sin pagos y SIN modo elegido
      // (el default de una factura ya guardada se deriva en render).
      setPagosLineas([])
      setFechaPago(hoyIso())
      setVencimientoCC(cuenta?.fecha_vencimiento?.slice(0, 10) ?? '')
      setModoPago(null)
      setIntentoGuardar(false)
      // Plan de cuotas vigente → el editor arranca con los REMANENTES impagos
      // (Σ = saldo actual). Si el total cambia al re-editar, el editor marca
      // la diferencia y bloquea el guardado hasta que vuelva a cerrar.
      const remanentes = (cuenta?.cuotas ?? []).filter(
        (c) => c.pagado < c.monto - 0.009
      )
      if (remanentes.length > 0) {
        setUsarCuotas(true)
        setCuotas(
          remanentes.map((c) => ({
            key: `qi${c.id}`,
            monto: String(r2(c.monto - c.pagado)),
            fecha: c.fecha_vencimiento.slice(0, 10),
          }))
        )
      } else {
        setUsarCuotas(false)
        setCuotas([])
      }
    }

    // ── (2) Líneas ────────────────────────────────────────────────────
    //  · Con factura guardada → reconstruir lo que se había facturado.
    //  · Sin factura → SOLO los productos efectivamente recibidos (lo que el
    //    proveedor entregó); el resto se agrega a mano con el buscador.
    if (cargando || pricing.cargando) return
    if (initRef.current === claveInit) return
    initRef.current = claveInit
    setInitListo(claveInit)
    let nuevas: LineaFactura[]
    if (facturaGuardada && facturaGuardada.items.length > 0) {
      // Las facturas de este flujo siempre tienen producto (las líneas sin
      // producto son solo de la compra directa, que no se edita acá).
      nuevas = facturaGuardada.items
        .filter(
          (g): g is typeof g & { producto_id: number } => g.producto_id != null
        )
        .map((g) => {
          const it = items.find((i) => i.producto_id === g.producto_id)
          const prod: ProductoVenta | null | undefined =
            it?.producto ?? productosMap.get(g.producto_id)
          // Ya no hay que adivinar si el precio guardado fue manual: TODA fila
          // con precio vuelve en modo precio. Manda el VIGENTE del producto
          // (respeta una corrección hecha después desde el Drawer) y el
          // guardado en la factura es el respaldo.
          const precioGuardado = Number(g.precio_con_iva) || 0
          return {
            key: `prod-${g.producto_id}`,
            item_pedido_id: it?.id ?? null,
            producto_id: g.producto_id,
            // Un renglón EXTRA no está en items_pedido: su nombre sale del
            // embed de la factura (mig 166) y el id pelado es el último
            // recurso (producto borrado).
            nombre:
              it?.producto?.nombre ??
              g.producto_nombre ??
              `Producto #${g.producto_id}`,
            codigo_barras:
              it?.producto?.codigo_barras ?? g.producto_codigo ?? null,
            cantidad_recibida: it?.cantidad_recibida ?? null,
            cantidad_pedida: it?.cantidad_pedida ?? null,
            cantidad: String(g.cantidad),
            // Sin cargo guardadas (mig 325); 0 → vacío (= ninguna).
            sin_cargo:
              Number(g.cantidad_sin_cargo) > 0
                ? String(g.cantidad_sin_cargo)
                : '',
            costo: String(g.costo_sin_iva),
            ...semillaVenta(prod, precioGuardado),
            // Si el producto sigue SIN precio (la carga anterior se guardó con
            // el switch viejo apagado), el margen tipeado ese día manda sobre
            // el de la ficha: re-guardar la factura lo aplica sin retipear.
            ...(prod?.pendiente_precio === true && Number(g.margen_porcentaje) > 0
              ? { margen: String(g.margen_porcentaje) }
              : {}),
            // Lo que quedó GUARDADO en esta factura manda sobre la ficha del
            // producto: son los porcentajes del papel que se cargó ese día, y
            // así re-guardarla es delta 0.
            descuento: String(g.descuento_porcentaje),
            iva_compra: String(g.iva_compra_porcentaje),
            iva_venta: String(g.iva_venta_porcentaje),
            // El vencimiento vive en `lotes`, no en la factura: al reabrir
            // vuelve vacío, y vacío no toca el lote que ya se creó.
            fecha_vencimiento: '',
          }
        })
    } else {
      // Solo los renglones imputados a ESTA factura/deuda (multi-factura).
      // Fallback para pedidos viejos (pre multi-factura): si ningún renglón tiene
      // cuenta imputada, se muestran todos los recibidos (comportamiento anterior).
      // Orden = el del papel de la factura: la recepción guarda la secuencia de
      // escaneo en orden_recepcion (mig 137); sin ese dato (pedidos viejos) se
      // cae al orden por id de siempre.
      const hayImputacion = items.some((it) => it.cuenta_a_pagar_id != null)
      nuevas = [...items]
        .filter((it) => (it.cantidad_recibida ?? 0) > 0)
        .filter((it) => !hayImputacion || it.cuenta_a_pagar_id === cuenta?.id)
        .sort(
          (a, b) =>
            (a.orden_recepcion ?? Number.MAX_SAFE_INTEGER) -
              (b.orden_recepcion ?? Number.MAX_SAFE_INTEGER) || a.id - b.id
        )
        .map((it) => ({
          key: `prod-${it.producto_id}`,
          item_pedido_id: it.id,
          producto_id: it.producto_id,
          nombre: it.producto?.nombre ?? 'Producto eliminado',
          codigo_barras: it.producto?.codigo_barras ?? null,
          cantidad_recibida: it.cantidad_recibida ?? null,
          cantidad_pedida: it.cantidad_pedida ?? null,
          // Baseline: si ya se facturó una vez, arranca de lo facturado (así
          // re-guardar es delta 0); si no, de lo recibido.
          cantidad: String(it.cantidad_facturada ?? it.cantidad_recibida ?? 0),
          // Misma regla para las sin cargo (mig 325): anular las vuelve a 0.
          sin_cargo:
            Number(it.cantidad_sin_cargo) > 0
              ? String(it.cantidad_sin_cargo)
              : '',
          costo: String(it.precio_costo || 0),
          descuento: DEFAULTS.descuento,
          // El precio VIGENTE viaja dentro del pedido (embed de items_pedido),
          // no en `productosMap`: esa query resuelve después y sembraría en
          // modo margen —repreciando— en la primera pasada del effect.
          ...semillaVenta(it.producto ?? productosMap.get(it.producto_id)),
          fecha_vencimiento: '',
        }))
    }
    setLineas(nuevas)
    setBusqueda('')
    // La cabecera solo se pisa cuando HAY factura guardada (ahí el dato del
    // comprobante manda). Sin factura ya quedó lista en el bloque (1), y lo que
    // se haya tipeado mientras cargaban las líneas tiene que sobrevivir.
    if (facturaGuardada) {
      const f = facturaGuardada.factura
      // Factura vieja sin pto/número: cae al N° que pidió la recepción móvil
      // (misma precarga que el bloque 1), el dato de la factura manda si existe.
      const nfGuardada = parsearNumeroFactura(cuenta?.numero_factura)
      setCab({
        tipo_comprobante: f.tipo_comprobante || tipoSugerido(proveedorCuenta),
        punto_venta: f.punto_venta || nfGuardada?.punto || '',
        numero_comprobante: f.numero_comprobante || nfGuardada?.numero || '',
        cae: f.cae ?? '',
        // El CUIT de la FACTURA manda: puede diferir del de la ficha (el
        // proveedor facturó con otro) y es el que va al Libro IVA.
        cuit_proveedor: f.cuit_proveedor || proveedorCuenta?.cuit || '',
        fecha_emision: f.fecha ?? hoyIso(),
      })
      setPercepciones({
        iibb: f.percepcion_iibb ? String(f.percepcion_iibb) : '',
        iva: f.percepcion_iva ? String(f.percepcion_iva) : '',
        otros: f.percepcion_otros ? String(f.percepcion_otros) : '',
      })
      setGastosNoDebitables(
        f.gastos_no_debitables ? String(f.gastos_no_debitables) : ''
      )
      setRedondeo(f.redondeo ? String(f.redondeo) : '')
      setTotalPapel('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, cargando, pricing.cargando, facturaGuardada, cuenta?.id, reinitTick])

  // Rellena la cabecera con la ficha del proveedor cuando la lista resuelve
  // DESPUÉS de la init. Solo completa lo VACÍO: nunca pisa lo tipeado ni lo
  // que vino de una factura guardada. Deps primitivas para no re-correr en
  // cada refetch de la lista de proveedores.
  useEffect(() => {
    if (!abierto || !hayFicha) return
    setCab((prev) => ({
      ...prev,
      cuit_proveedor: prev.cuit_proveedor || provCuit,
      tipo_comprobante:
        prev.tipo_comprobante || tipoDesdeCondicionIva(provCondIva),
    }))
  }, [abierto, hayFicha, provCuit, provCondIva])

  // Autoguardado del borrador: cada cambio del form (con la init ya hecha)
  // queda en localStorage a los 600 ms. La primera foto tras la init es el
  // estado virgen (no se guarda); si el form vuelve a ese estado, el borrador
  // que hubiera se borra (deshacer todo = no dejar rastro).
  useEffect(() => {
    const id = cuenta?.id
    if (!abierto || id == null || initListo !== `c${id}`) return
    const foto: BorradorFactura = {
      v: BORRADOR_V,
      lineas,
      cab,
      percepciones,
      gastosNoDebitables,
      redondeo,
      totalPapel,
      pagosLineas,
      fechaPago,
      vencimientoCC,
      usarCuotas,
      cuotas,
      modoPago,
    }
    const json = JSON.stringify(foto)
    if (pristineRef.current === null) {
      pristineRef.current = json
      return
    }
    if (json === pristineRef.current) {
      snapshotRef.current = null
      const timer = setTimeout(() => borrarBorrador(claveBorrador(id)), 600)
      return () => clearTimeout(timer)
    }
    snapshotRef.current = foto
    const timer = setTimeout(() => guardarBorrador(claveBorrador(id), foto), 600)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    abierto,
    cuenta?.id,
    initListo,
    lineas,
    cab,
    percepciones,
    gastosNoDebitables,
    redondeo,
    totalPapel,
    pagosLineas,
    fechaPago,
    vencimientoCC,
    usarCuotas,
    cuotas,
    modoPago,
  ])

  // Flush del borrador al cerrar (como sea que se cierre): lo tipeado en los
  // últimos 600 ms —que el debounce todavía no escribió— también se guarda.
  // Tras guardar/anular con éxito, snapshotRef ya está en null y no escribe.
  useEffect(() => {
    const id = cuenta?.id
    if (!abierto || id == null) return
    return () => {
      if (snapshotRef.current) {
        guardarBorrador(claveBorrador(id), snapshotRef.current)
      }
    }
  }, [abierto, cuenta?.id])

  /** Tira el borrador restaurado y rearma el modal desde los datos reales. */
  function descartarBorrador() {
    if (cuenta) borrarBorrador(claveBorrador(cuenta.id))
    snapshotRef.current = null
    pristineRef.current = null
    initRef.current = null
    cabRef.current = null
    setBorradorRestaurado(false)
    setReinitTick((t) => t + 1)
  }

  /** Borra el borrador de esta cuenta (la factura ya quedó guardada/anulada). */
  function limpiarBorrador() {
    if (cuenta) borrarBorrador(claveBorrador(cuenta.id))
    snapshotRef.current = null
  }

  function setLineaCampo(key: string, campo: CampoEditable, valor: string) {
    setLineas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, [campo]: valor } : l))
    )
  }

  /** Tocar el margen hace que ESTE campo mande: el precio vuelve a calcularse. */
  function setMargenLinea(key: string, valor: string) {
    setLineas((prev) =>
      prev.map((l) =>
        l.key === key ? { ...l, margen: valor, modoVenta: 'margen' } : l
      )
    )
  }

  /** Tipear el precio lo fija: se respeta tal cual y el margen se deduce. */
  function setPrecioLinea(key: string, valor: string) {
    setLineas((prev) =>
      prev.map((l) =>
        l.key === key ? { ...l, precio: valor, modoVenta: 'precio' } : l
      )
    )
  }

  /** Vencimiento del lote de un renglón extra (mig 166). */
  function setVencimientoLinea(key: string, valor: string) {
    setLineas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, fecha_vencimiento: valor } : l))
    )
  }

  function quitarLinea(key: string) {
    setLineas((prev) => prev.filter((l) => l.key !== key))
  }

  function agregarProducto(
    p: {
      id: number
      nombre: string
      codigo_barras: string | null
      precio_costo?: number | null
    } & ProductoVenta
  ) {
    if (lineas.some((l) => l.producto_id === p.id)) {
      toast.info('Ese producto ya está en la factura.')
      setBusqueda('')
      return
    }
    const it = items.find((i) => i.producto_id === p.id)
    setLineas((prev) => [
      ...prev,
      {
        key: `prod-${p.id}`,
        item_pedido_id: it?.id ?? null,
        producto_id: p.id,
        nombre: p.nombre,
        codigo_barras: p.codigo_barras ?? null,
        cantidad_recibida: it?.cantidad_recibida ?? null,
        cantidad_pedida: it?.cantidad_pedida ?? null,
        cantidad:
          it?.cantidad_facturada != null
            ? String(it.cantidad_facturada)
            : it?.cantidad_recibida
              ? String(it.cantidad_recibida)
              : '1',
        sin_cargo:
          it && Number(it.cantidad_sin_cargo) > 0
            ? String(it.cantidad_sin_cargo)
            : '',
        costo: String((it?.precio_costo ?? p.precio_costo ?? 0) || 0),
        descuento: DEFAULTS.descuento,
        // `p` viene entero del buscador (select '*'), así que trae precio,
        // margen e IVAs; el renglón de la orden es el respaldo.
        ...semillaVenta(p.precio_venta != null ? p : it?.producto),
        fecha_vencimiento: '',
      },
    ])
    setBusqueda('')
  }

  // Productos del buscador que todavía no están en la factura (máx 6).
  const resultados = useMemo(() => {
    if (!busqueda.trim() || !productosBusqueda) return []
    const enFactura = new Set(lineas.map((l) => l.producto_id))
    return productosBusqueda.filter((p) => !enFactura.has(p.id)).slice(0, 6)
  }, [busqueda, productosBusqueda, lineas])

  // Gastos no debitables (flete, etc.): se prorratean al costo de cada
  // producto por su neto, idéntico al RPC fn_guardar_factura_compra (mig. 086).
  // Hay que calcular el factor ANTES de las líneas para que el "Costo final" y
  // el precio reflejen el prorrateo en pantalla (WYSIWYG con lo que se guarda).
  // Se redondea a 2 decimales igual que el RPC (v_gastos := round(...)), para
  // que el factor —y todo lo derivado: costo final, precio, total— coincida al
  // centavo con lo que se guarda, incluso si pegan un valor con más decimales.
  const gastos = r2(Number(gastosNoDebitables) || 0)
  // Neto gravado (sin gastos) = base del prorrateo. Se redondea cada línea como
  // en el RPC para que el factor —y por ende el costo final— coincidan al centavo.
  const netoGravado = r2(
    lineas.reduce((acc, l) => {
      const costoNeto = r2(
        (Number(l.costo) || 0) * (1 - (Number(l.descuento) || 0) / 100)
      )
      return acc + costoNeto * (Number(l.cantidad) || 0)
    }, 0)
  )
  const factorGastos = netoGravado > 0 ? 1 + gastos / netoGravado : 1
  const factorGastosPct = (factorGastos - 1) * 100
  // Hay prorrateo efectivo → se muestra la columna/línea "Costo final".
  const hayGastos = gastos > 0 && factorGastos > 1

  // Cálculo por línea (ya con el prorrateo de gastos en costo final y precio).
  const calculadas = lineas.map((l) => {
    const cantidad = Number(l.cantidad) || 0
    // Sin cargo (mig 325): entran a stock con las pagadas; no tocan el neto,
    // el IVA ni el costo (el costo del producto es el unitario pagado).
    const sinCargo = parseSinCargo(l.sin_cargo)
    const unidades = unidadesRenglon(cantidad, sinCargo)
    const calc = calcularLinea(
      {
        costo_sin_iva: Number(l.costo) || 0,
        descuento_porcentaje: Number(l.descuento) || 0,
        iva_compra_porcentaje: Number(l.iva_compra) || 0,
        margen_porcentaje: Number(l.margen) || 0,
        iva_venta_porcentaje: Number(l.iva_venta) || 0,
      },
      factorGastos
    )
    // Promedio INFORMATIVO con las sin cargo (neto pagado ÷ total que entra
    // a stock). Solo se muestra; no se guarda ni pricea nada.
    const promSinCargo = promedioConSinCargo(calc.costoNeto, cantidad, sinCargo)
    // Base del lado VENTA (v22, mig 164). Una bonificada (desc 100% → costo
    // final $0) se pricea con el costo de LISTA (pre-descuento, × gastos): el
    // regalo se vende al mismo precio que sus hermanas pagadas. El descuento
    // se ignora SOLO acá — el lado compra (neto, IVA, landed) no cambia.
    const costoLista = r2((Number(l.costo) || 0) * factorGastos)
    const costoPricing = calc.costoFinal > 0 ? calc.costoFinal : costoLista
    // Lado venta, dos vías (espejo del RPC v13, mig 138):
    //  · modo margen → el MOTOR calcula el precio (margen asegurado neto de
    //    IIBB + imp. créd/déb + comisión MP) y lo redondea al múltiplo de arriba.
    //  · modo precio → el precio tipeado manda y se DEDUCE el margen real.
    if (l.modoVenta === 'precio') {
      const precioFinal = Number(l.precio) || 0
      const inv = pricing.calcularDesdePrecio(
        precioFinal,
        costoPricing,
        Number(l.iva_venta) || 0
      )
      // `desglose.margen` viene como FRACCIÓN (y es null si el costo es 0).
      const margenPct =
        inv.desglose?.margen != null ? r2(inv.desglose.margen * 100) : null
      // Bonificada (desc 100% / costo 0) con precio a mano: el margen se mide
      // contra el costo de LISTA (costoPricing); solo queda "—" si tampoco hay
      // lista, y aun así NO es error — el precio manda y el server guarda
      // igual (y desde la mig 156 conserva el último costo real).
      const bonificada = calc.costoFinal <= 0 && precioFinal > 0
      // ¿El precio es el VIGENTE tal cual se sembró, o lo tipearon ahora?
      const precioTocado = l.precio !== l.precioVigente
      const error =
        inv.error ??
        (precioFinal <= 0
          ? 'Poné un precio, o tocá el margen para volver al automático.'
          : pricing.config === null
            ? null // config de pricing todavía cargando: sin veredicto
            : // Sin NINGÚN costo (ni final ni de lista) el margen no se puede
              // deducir. Con el precio tipeado a mano se acepta igual (es la
              // bonificación deliberada de la mig 164); con el precio apenas
              // sembrado sería un renglón al que le falta el costo del papel.
              costoPricing <= 0 && !precioTocado
              ? 'Este renglón no tiene costo: poné el Costo s/IVA (o tipeá el precio de venta para confirmar que es una bonificación).'
              : null)
      return {
        l,
        calc,
        cantidad,
        sinCargo,
        unidades,
        promSinCargo,
        venta: null,
        precioFinal,
        margenPct,
        bonificada,
        precioTocado,
        error,
      }
    }
    const venta = pricing.calcular(
      costoPricing,
      Number(l.margen) || 0,
      Number(l.iva_venta) || 0
    )
    // Bonificada en modo margen: el precio sale del costo de LISTA. Solo se
    // bloquea si tampoco hay costo de lista (el par precio/margen se guarda
    // en items_factura_compra y en el producto: mig 322).
    const bonificada = calc.costoFinal <= 0
    return {
      l,
      calc,
      cantidad,
      sinCargo,
      unidades,
      promSinCargo,
      venta,
      precioFinal: venta.desglose?.precioRedondeado ?? 0,
      margenPct: Number(l.margen) || 0,
      bonificada,
      // En modo margen el precio lo pone el motor, no la mano.
      precioTocado: false,
      error:
        venta.error ??
        (bonificada && costoPricing <= 0
          ? 'Producto bonificado sin costo de lista: poné el Costo s/IVA del renglón o tipeá el precio de venta a mano.'
          : null),
    }
  })
  // Con un divisor inválido (cargas > 100%) o un precio vacío en modo precio,
  // el par precio/margen no cierra: el error se muestra en la línea y entra a
  // la lista `bloqueos` (banner + toast al intentar guardar).

  const totales = calculadas.reduce(
    (acc, { calc, cantidad }) => {
      acc.neto += calc.costoNeto * cantidad
      acc.iva += (calc.costoConIva - calc.costoNeto) * cantidad
      return acc
    },
    { neto: 0, iva: 0 }
  )
  const percIibb = Number(percepciones.iibb) || 0
  const percIva = Number(percepciones.iva) || 0
  const percOtros = Number(percepciones.otros) || 0
  const totalPercepciones = percIibb + percIva + percOtros
  // Redondeo del comprobante (mig 146): ajusta el total para que coincida
  // EXACTO con el impreso; asienta contra 5.2.10 y no toca costos ni IVA.
  const totalSinRedondeo = totales.neto + totales.iva + totalPercepciones + gastos
  // Con "Total del papel" cargado, el redondeo es la diferencia contra el
  // calculado (vivo: sigue a las líneas); sin él, el que se tipeó a mano.
  const totalPapelNum = Number(totalPapel.replace(',', '.')) || 0
  const usaTotalPapel = totalPapel.trim() !== '' && totalPapelNum > 0
  const redondeoNum = usaTotalPapel
    ? r2(totalPapelNum - totalSinRedondeo)
    : r2(Number(redondeo) || 0)
  // Una diferencia grande no es redondeo: casi seguro hay un renglón mal
  // cargado (cantidad, costo, IVA). Se avisa; no bloquea.
  const REDONDEO_SOSPECHOSO = 50
  const redondeoSospechoso = usaTotalPapel && Math.abs(redondeoNum) > REDONDEO_SOSPECHOSO
  const totalConIva = totalSinRedondeo + redondeoNum

  // ── Derivados del pago integrado (migs 144/145) ───────────────────────
  const cuentaPagada = cuenta?.estado === 'pagada'
  const yaPagado = cuenta?.monto_pagado ?? 0
  // Aplicado (pagado − sobrantes de redondeo): la definición de pendiente del
  // server. Contra monto_pagado, un sobrepago histórico subestimaría el saldo.
  const yaAplicado = cuenta?.monto_aplicado ?? yaPagado
  // Lo que falta pagar contra el total que se está por guardar (vivo: sigue
  // los cambios de líneas/percepciones/gastos).
  const pendientePago = Math.max(0, r2(totalConIva - yaAplicado))
  // El Select de base-ui necesita `items` (value → label) para que el trigger
  // muestre el nombre de la cuenta y no el id crudo.
  const itemsCuentaPago = useMemo(() => {
    const r: Record<string, string> = {}
    for (const c of cuentasTesoreria ?? []) r[String(c.id)] = c.nombre
    return r
  }, [cuentasTesoreria])
  const hayPagos = pagosLineas.length > 0
  const totalPagos = r2(
    pagosLineas.reduce((acc, f) => acc + (Number(f.monto) || 0), 0)
  )
  // Saldo que queda a cuenta corriente tras estos pagos (negativo = sobrepago).
  const saldoRestante = r2(pendientePago - totalPagos)
  const sobrantePago = saldoRestante < -0.009 ? r2(-saldoRestante) : 0
  const sobrantePagoGrande =
    sobrantePago > Math.max(1000, r2(pendientePago * 0.01))
  // Solo la ÚLTIMA fila puede cubrir/sobrepasar el total: un pago posterior a
  // uno que ya dejó la deuda 'pagada' es rechazado por el server (abortaría
  // todo el guardado), así que se bloquea acá con mensaje claro.
  const ordenInvalido = (() => {
    let acumulado = 0
    for (let i = 0; i < pagosLineas.length; i++) {
      acumulado += Number(pagosLineas[i].monto) || 0
      if (i < pagosLineas.length - 1 && acumulado >= pendientePago - 0.009)
        return true
    }
    return false
  })()
  // Débitos agregados por cuenta (dos filas pueden salir de la misma cuenta):
  // el saldo resultante se evalúa sobre la SUMA, no fila por fila.
  const avisosCuentas = useMemo(() => {
    const porCuenta = new Map<string, number>()
    for (const f of pagosLineas) {
      if (!f.cuenta_id) continue
      porCuenta.set(
        f.cuenta_id,
        (porCuenta.get(f.cuenta_id) ?? 0) + (Number(f.monto) || 0)
      )
    }
    return [...porCuenta.entries()].flatMap(([id, monto]) => {
      const c = (cuentasTesoreria ?? []).find((x) => String(x.id) === id)
      if (!c) return []
      const despues = r2(Number(c.saldo_actual) - monto)
      return [
        {
          nombre: c.nombre,
          despues,
          negativa: despues < -0.009,
          boveda: c.es_caja_fuerte ?? false,
        },
      ]
    })
  }, [pagosLineas, cuentasTesoreria])
  const bovedaNegativa = avisosCuentas.some((a) => a.negativa && a.boveda)
  const filaIncompleta = pagosLineas.some(
    (f) => !f.cuenta_id || (Number(f.monto) || 0) <= 0
  )
  // Con los pagos previos cubriendo el total no hay nada que pagar: el server
  // rechazaría cualquier monto y abortaría también la factura.
  const deudaCubierta = !cuentaPagada && pendientePago <= 0 && yaPagado > 0.009

  // ── Modo de pago explícito (mig 155) ─────────────────────────────────
  // requiereModo: con la deuda viva hay que elegir. Pagada o cubierta por
  // pagos previos → no hay nada que configurar (selector oculto, CC implícito).
  // El default de una factura ya guardada (o con plan de cuotas) es CC: así
  // re-guardar para corregir un precio no exige elegir de nuevo.
  const teniaPlan = (cuenta?.cuotas.length ?? 0) > 0
  const requiereModo = !!cuenta && !cuentaPagada && !deudaCubierta
  const modoPagoEfectivo: ModoPago | null =
    modoPago ?? (facturaGuardada || teniaPlan ? 'cuenta_corriente' : null)
  const modoAhora = requiereModo && modoPagoEfectivo === 'ahora'
  // PROGRAMADO (mig 146): no debita nada al guardar, queda agendado y se
  // ejecuta desde Finanzas › Cuentas a pagar. Ya no se infiere por la fecha:
  // lo dice el modo, y la fecha tiene que ser coherente con él.
  const pagoProgramado = requiereModo && modoPagoEfectivo === 'programado'
  const fechaPagoInvalida =
    (modoAhora && (!fechaPago || fechaPago > hoyIso())) ||
    (pagoProgramado && (!fechaPago || fechaPago <= hoyIso()))
  // N° de comprobante obligatorio en los pagos de HOY con forma rastreable
  // (transferencia/cheque/débito). En programados se carga al ejecutarlos.
  const idxSinComprobante = modoAhora
    ? pagosLineas.findIndex(
        (f) => requiereComprobante(f.forma) && f.comprobante.trim() === ''
      )
    : -1
  const comprobanteFaltante = idxSinComprobante >= 0
  // Nada de esto deshabilita Guardar: el click siempre corre y TODO lo que
  // bloquea se lista en el banner de faltantes (`bloqueos`) + toast. La
  // bóveda en negativo solo aplica a pagos que debitan HOY (los programados
  // se validan al ejecutarse). Mismo gate que el payload (solo cuentan los
  // pagos en los modos que los mandan).
  const pagoInvalido =
    (modoAhora || pagoProgramado) &&
    hayPagos &&
    (ordenInvalido || (!pagoProgramado && bovedaNegativa))
  const filasIncompletasPendientes =
    (modoAhora || pagoProgramado) && hayPagos && filaIncompleta

  // ── Cuotas del saldo (mig 148) ───────────────────────────────────────
  // Viven donde vive el saldo a cuenta corriente: modo CC, o "ahora" con pago
  // parcial. En "programado" NO se tocan (la fecha futura ya agenda el saldo
  // y el plan vigente se mantiene intacto).
  const cuotasActivas =
    usarCuotas && requiereModo && !pagoProgramado && saldoRestante > 0.009
  const cuotasInvalidas =
    cuotasActivas && !cuotasValidas(cuotas, Math.max(0, saldoRestante))
  // Saldo que queda a CC sin plan de cuotas → necesita vencimiento.
  const faltaVencimientoCC =
    requiereModo &&
    !pagoProgramado &&
    saldoRestante > 0.009 &&
    !cuotasActivas &&
    !vencimientoCC
  const modoInvalido =
    requiereModo &&
    (modoPagoEfectivo === null ||
      ((modoAhora || pagoProgramado) && !hayPagos) ||
      faltaVencimientoCC)

  /** Cambiar el modo normaliza fecha y filas para que las reglas se cumplan. */
  function elegirModo(m: ModoPago) {
    if (m === 'cuenta_corriente') {
      // Solo pide confirmación por filas con algo cargado POR EL USUARIO: la
      // fila que se crea sola al elegir "ahora" trae importe pero no cuenta.
      const cargadas = pagosLineas.filter(
        (f) =>
          f.cuenta_id !== '' ||
          f.comprobante.trim() !== '' ||
          f.nota.trim() !== ''
      ).length
      if (
        cargadas > 0 &&
        !window.confirm(
          `Se ${cargadas === 1 ? 'quita el pago cargado' : `quitan los ${cargadas} pagos cargados`}. ¿Seguir?`
        )
      ) {
        return
      }
      setPagosLineas([])
    } else if (m === 'ahora') {
      setFechaPago((f) => (!f || f > hoyIso() ? hoyIso() : f))
      if (pagosLineas.length === 0) agregarPagoLinea()
    } else {
      // Programado: sugiere el vencimiento de la deuda si es futuro; si no,
      // mañana (la fecha tiene que ser > hoy).
      setFechaPago((f) => {
        if (f && f > hoyIso()) return f
        const venc = cuenta?.fecha_vencimiento?.slice(0, 10) ?? ''
        return venc > hoyIso() ? venc : isoMasDias(hoyIso(), 1)
      })
      if (pagosLineas.length === 0) agregarPagoLinea()
    }
    setModoPago(m)
  }

  // Σ de unidades del comprobante (pagadas y sin cargo) vs. lo recibido,
  // separando los productos por peso (venta_por_peso: la cantidad es en kg,
  // no se mezcla con unidades). Lógica pura en lib/facturas/sinCargo.ts.
  const totalesCantidad = totalesUnidades(
    calculadas.map(({ l, cantidad, sinCargo }) => ({
      cantidad,
      sinCargo,
      recibida: l.item_pedido_id !== null ? l.cantidad_recibida : null,
      porPeso: productosMap.get(l.producto_id)?.venta_por_peso ?? false,
    }))
  )
  // Lo que entra a stock (pagadas + sin cargo) no cierra con lo recibido.
  const unidadesDifieren = totalesDifieren(totalesCantidad)
  const fmtCantidad = (u: number, kg: number) => {
    const partes: string[] = []
    if (u > 0 || kg <= 0)
      partes.push(`${new Intl.NumberFormat('es-AR').format(u)} u.`)
    if (kg > 0)
      partes.push(
        `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 }).format(kg)} kg`
      )
    return partes.join(' + ')
  }

  function agregarPagoLinea() {
    pagoKeyRef.current += 1
    setPagosLineas((prev) => [
      ...prev,
      {
        key: `p${pagoKeyRef.current}`,
        // Precargado con lo que falta cubrir (editable).
        monto: saldoRestante > 0 ? String(saldoRestante) : '',
        forma: 'transferencia',
        cuenta_id: '',
        comprobante: '',
        nota: '',
      },
    ])
  }

  function setPagoCampo(
    key: string,
    campo: 'monto' | 'comprobante' | 'nota',
    valor: string
  ) {
    setPagosLineas((prev) =>
      prev.map((f) => (f.key === key ? { ...f, [campo]: valor } : f))
    )
  }

  function elegirCuentaPagoLinea(key: string, id: string) {
    // Al elegir la cuenta se sugiere la forma de pago por su tipo (editable).
    const c = (cuentasTesoreria ?? []).find((x) => String(x.id) === id)
    setPagosLineas((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              cuenta_id: id,
              forma: c
                ? c.tipo === 'caja'
                  ? 'efectivo'
                  : 'transferencia'
                : f.forma,
            }
          : f
      )
    )
  }

  function setFormaPagoLinea(key: string, forma: FormaPago) {
    setPagosLineas((prev) =>
      prev.map((f) => (f.key === key ? { ...f, forma } : f))
    )
  }

  function quitarPagoLinea(key: string) {
    setPagosLineas((prev) => prev.filter((f) => f.key !== key))
  }

  // ── Datos formales del comprobante ───────────────────────────────────
  // Errores de FORMATO (solo si hay algo tipeado) + CUIT propio: siempre en
  // rojo; bloquean vía la lista `bloqueos` (banner + toast al guardar).
  const cuitDigitos = soloDigitos(cab.cuit_proveedor)
  const cuitError =
    cab.cuit_proveedor.trim() !== '' && !cuitValido(cab.cuit_proveedor)
  const cuitPropio = soloDigitos(configFiscal?.cuit ?? '')
  const esCuitPropio = cuitPropio.length === 11 && cuitDigitos === cuitPropio
  const ptoError =
    cab.punto_venta.trim() !== '' && !puntoVentaValido(cab.punto_venta)
  const nroError =
    cab.numero_comprobante.trim() !== '' &&
    !numeroComprobanteValido(cab.numero_comprobante)
  // FALTANTES (mig 155: tipo, pto, número, CUIT y fecha son obligatorios;
  // CAE no; el tipo X exime pto/número/CUIT). No deshabilitan el botón: se
  // muestran en ámbar y, al intentar guardar, en rojo con foco al primero.
  const fiscalObligatorio = exigeDatosFiscales(cab.tipo_comprobante)
  const faltaTipo = cab.tipo_comprobante === ''
  const faltaPto = fiscalObligatorio && cab.punto_venta.trim() === ''
  const faltaNro = fiscalObligatorio && cab.numero_comprobante.trim() === ''
  const faltaCuit = fiscalObligatorio && cuitDigitos.length === 0
  const fechaEmisionError =
    !cab.fecha_emision || cab.fecha_emision > hoyIso()
  // Color de los avisos de faltante: ámbar hasta el intento, rojo después.
  const clsFalta = intentoGuardar ? 'text-[#c43e2c]' : 'text-[#b3821b]'
  const bordeFalta = intentoGuardar ? 'border-[#c43e2c]' : 'border-[#f9b44c]'
  // Factura guardada antes de la obligatoriedad, sin cabecera completa.
  const cabeceraIncompletaGuardada =
    !!facturaGuardada && (faltaTipo || faltaPto || faltaNro || faltaCuit)

  // ── Ficha del proveedor: lo que se muestra y el aviso de datos faltantes ──
  // La ficha viva manda; `cuenta.proveedor_nombre` (del embed) es el fallback
  // para que el nombre no parpadee mientras la lista resuelve.
  const nombreProveedor =
    proveedorCuenta?.nombre || cuenta?.proveedor_nombre || 'Sin asignar'
  const razonSocial = (proveedorCuenta?.razon_social ?? '').trim()
  // El aviso solo sale con la ficha YA resuelta: sin eso parpadearía en cada
  // apertura, y no podemos afirmar nada de una ficha que no leímos (proveedor
  // borrado, o que no está en la lista).
  const faltaRazonSocial = hayFicha && razonSocial === ''
  // El CUIT tipeado completa la ficha sola al guardar (completarCuitProveedor),
  // pero SOLO si es válido de 11 dígitos: hasta entonces el aviso se queda.
  const avisarCuit =
    hayFicha && provCuit.trim() === '' && !cuitValido(cab.cuit_proveedor)
  const avisoFicha = faltaRazonSocial || avisarCuit

  // ── Bloqueos de guardado, TODOS en una lista (en orden visual) ────────
  // Lo único que apaga el botón es pending / sin líneas: cualquier otro
  // problema deja clickear y se lista COMPLETO en el banner de faltantes
  // (BannerFaltantes) + toast, en vez de apagar el botón sin decir por qué.
  // Derivada en cada render: los ítems desaparecen en vivo al corregirlos.
  const idxFilaIncompleta = pagosLineas.findIndex(
    (f) => !f.cuenta_id || (Number(f.monto) || 0) <= 0
  )
  const bloqueos: string[] = [
    // Cabecera del comprobante: formato inválido + faltantes obligatorios
    ...(esCuitPropio
      ? ['Ese es el CUIT de Hola Express: cargá el del proveedor que emite la factura.']
      : []),
    ...(cuitError ? ['El CUIT del proveedor no es válido (11 dígitos).'] : []),
    ...(ptoError ? ['El punto de venta no es válido (hasta 5 dígitos).'] : []),
    ...(nroError
      ? ['El número de comprobante no es válido (hasta 8 dígitos).']
      : []),
    ...(faltaTipo ? ['Elegí el tipo de comprobante.'] : []),
    ...(faltaPto ? ['Falta el punto de venta del comprobante.'] : []),
    ...(faltaNro ? ['Falta el número del comprobante.'] : []),
    ...(faltaCuit ? ['Falta el CUIT del proveedor.'] : []),
    ...(fechaEmisionError
      ? [
          cab.fecha_emision
            ? 'La fecha de emisión no puede ser futura.'
            : 'Falta la fecha de emisión.',
        ]
      : []),
    // Líneas con error de precio/margen, con nombre del producto
    ...calculadas
      .filter((c) => c.error !== null)
      .map((c) => `«${c.l.nombre}»: ${c.error}`),
    // Alícuotas: solo las legales (un 22 % no existe y el Libro IVA lo
    // mandaba a "exento" mientras el asiento lo contaba como IVA).
    ...lineas
      .filter(
        (l) =>
          (l.iva_compra.trim() !== '' && !esAlicuotaValida(l.iva_compra)) ||
          (l.iva_venta.trim() !== '' && !esAlicuotaValida(l.iva_venta))
      )
      .map((l) => `«${l.nombre}»: la alícuota de IVA no es legal. Elegí 0, 2,5, 5, 10,5, 21 o 27 %.`),
    ...lineas
      .filter((l) => (Number(l.descuento) || 0) > 100)
      .map((l) => `«${l.nombre}»: el descuento no puede pasar del 100 %.`),
    // Sin cargo (mig 325): vacío = ninguna; negativo o texto no se guarda.
    ...lineas.flatMap((l) => {
      const e = errorSinCargo(l.sin_cargo)
      return e ? [`«${l.nombre}»: ${e}`] : []
    }),
    ...calculadas
      .filter((c) => Math.abs(c.margenPct ?? 0) > 10000)
      .map((c) => `«${c.l.nombre}»: el margen da más de 10.000 % — revisá el costo o el precio.`),
    // Pago
    ...(modoInvalido
      ? [
          modoPagoEfectivo === null
            ? 'Elegí cómo se paga la factura: ahora, programado o a cuenta corriente.'
            : faltaVencimientoCC
              ? 'Poné la fecha de vencimiento del saldo que queda a cuenta corriente.'
              : 'Agregá al menos un pago (o elegí "Cuenta corriente").',
        ]
      : []),
    ...(fechaPagoInvalida
      ? [
          pagoProgramado
            ? 'Un pago programado necesita una fecha posterior a hoy.'
            : 'La fecha del pago no puede ser futura: para pagar más adelante elegí "Pago programado".',
        ]
      : []),
    ...(filasIncompletasPendientes
      ? [`Completá la cuenta y el importe del pago ${idxFilaIncompleta + 1}.`]
      : []),
    ...(comprobanteFaltante
      ? [
          `Poné el ${labelComprobante(pagosLineas[idxSinComprobante].forma)} del pago ${idxSinComprobante + 1}.`,
        ]
      : []),
    ...(pagoInvalido
      ? [
          bovedaNegativa && !ordenInvalido
            ? 'Los pagos dejan la caja fuerte en negativo: bajá el monto o elegí otra cuenta.'
            : 'Los pagos anteriores ya cubren el total: borrá o bajá el último pago.',
        ]
      : []),
    ...(cuotasInvalidas
      ? [
          'Las cuotas no cierran: la suma tiene que dar igual al saldo que queda a cuenta corriente.',
        ]
      : []),
  ]

  function handleGuardar() {
    if (!pedido || !cuenta || !usuario || guardar.isPending) return
    if (lineas.length === 0) return
    if (bloqueos.length > 0) {
      setIntentoGuardar(true)
      toast.error(
        bloqueos.length === 1
          ? bloqueos[0]
          : `Faltan ${bloqueos.length} cosas para guardar: mirá el detalle abajo del todo.`
      )
      // Foco al primer campo fiscal con problema (misma prioridad de siempre).
      const ref = faltaPto
        ? ptoRef
        : faltaNro
          ? nroRef
          : faltaCuit
            ? cuitRef
            : fechaEmisionError
              ? fechaEmisionRef
              : cuitError || esCuitPropio
                ? cuitRef
                : null
      ref?.current?.focus()
      return
    }
    const limpio = (s: string) => {
      const t = s.trim()
      return t === '' ? null : t
    }
    guardar.mutate(
      {
        cuenta_id: cuenta.id,
        pedido_id: pedido.id,
        proveedor_id: cuenta.proveedor_id,
        // Sin fallback a hoy (mig 155): la fecha de emisión es obligatoria y
        // ya se validó arriba (fechaEmisionError).
        fecha: cab.fecha_emision,
        usuario_id: usuario.id,
        percepciones: { iva: percIva, iibb: percIibb, otros: percOtros },
        gastos_no_debitables: gastos,
        redondeo: redondeoNum,
        comprobante: {
          tipo_comprobante: cab.tipo_comprobante || null,
          punto_venta: limpio(cab.punto_venta),
          numero_comprobante: limpio(cab.numero_comprobante),
          cae: limpio(cab.cae),
          cuit_proveedor: limpio(cab.cuit_proveedor),
        },
        lineas: calculadas.map(({ l, cantidad, sinCargo, margenPct }) => ({
          item_pedido_id: l.item_pedido_id,
          producto_id: l.producto_id,
          cantidad,
          // Unidades sin cargo (mig 325): el RPC las suma al stock, no al neto.
          cantidad_sin_cargo: sinCargo,
          costo_sin_iva: Number(l.costo) || 0,
          descuento_porcentaje: Number(l.descuento) || 0,
          iva_compra_porcentaje: Number(l.iva_compra) || 0,
          // En modo precio manda el precio: el margen viaja informativo (el
          // RPC lo re-deduce del precio, que es la fuente de verdad).
          margen_porcentaje: margenPct ?? 0,
          iva_venta_porcentaje: Number(l.iva_venta) || 0,
          precio_venta:
            l.modoVenta === 'precio' ? r2(Number(l.precio) || 0) : null,
          // Las alícuotas vuelven a la ficha del producto (mig 168) — así
          // corregir un 10,5 acá no se pierde. Un campo VACÍO no es un 0: es
          // "no lo definí", y no tiene que pisar la ficha con 0% (exento).
          aplicar_iva:
            l.iva_venta.trim() !== '' && l.iva_compra.trim() !== '',
          // Solo el EXTRA manda vencimiento (mig 166): el renglón de la orden
          // ya tiene su lote de la recepción y mandarlo se lo pisaría.
          fecha_vencimiento:
            l.item_pedido_id === null ? l.fecha_vencimiento || null : null,
        })),
        // Pagos en el mismo acto (mig 145) o programados (mig 146), según el
        // MODO elegido (mig 155). Todos con la misma fecha; en "ahora" con
        // fecha de hoy viaja null → el RPC usa su "hoy" LOCAL (La Rioja) y
        // nunca queda programado por un reloj desfasado. El guard de período
        // cerrado del server valida la fecha.
        pagos:
          (modoAhora || pagoProgramado) && hayPagos
            ? pagosLineas.map((f) => ({
                cuenta_origen_id: Number(f.cuenta_id),
                monto: r2(Number(f.monto) || 0),
                forma_pago: f.forma,
                comprobante: f.comprobante.trim() || null,
                fecha: modoAhora && fechaPago === hoyIso() ? null : fechaPago,
                nota: f.nota.trim() || null,
              }))
            : null,
        // Vencimiento ajustado desde el modal: solo viaja si lo cambiaron
        // (y la deuda sigue viva). Con cuotas activas NO viaja: el plan fija
        // el vencimiento del padre.
        // Con plan vigente y pago PROGRAMADO tampoco viaja: el plan no se
        // toca y el vencimiento del padre lo fija la próxima cuota.
        fecha_vencimiento:
          !cuentaPagada &&
          !cuotasActivas &&
          !(pagoProgramado && teniaPlan) &&
          vencimientoCC &&
          vencimientoCC !== (cuenta.fecha_vencimiento ?? '').slice(0, 10)
            ? vencimientoCC
            : undefined,
        // Plan de cuotas (mig 148): activo → se re-manda ENTERO (Σ = saldo
        // post-pagos); desactivado con plan previo → [] lo borra; sin plan y
        // sin activar → undefined (no viaja, no toca nada). En PROGRAMADO
        // nunca se toca: el plan vigente se mantiene y el pago agendado se
        // aplica a la próxima cuota al ejecutarse.
        cuotas: cuotasActivas
          ? cuotas.map((c) => ({
              monto: r2(Number(c.monto) || 0),
              fecha_vencimiento: c.fecha,
            }))
          : teniaPlan && !cuentaPagada && !pagoProgramado
            ? []
            : undefined,
      },
      {
        onSuccess: () => {
          limpiarBorrador()
          onCambioAbierto(false)
        },
      }
    )
  }

  // `md:text-xs` pisa el `md:text-sm` del Input base (twMerge solo reemplaza
  // con el MISMO modificador): así el input mide lo mismo que la tabla. Las
  // flechitas del type=number se ocultan (patrón CarritoVenta) para no
  // comerse ancho útil.
  const inputCls =
    'h-8 w-full px-1.5 text-right text-xs md:text-xs tabular-nums border-[#e4c9b0] ' +
    '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'

  return (
    <>
    <Dialog
      open={abierto}
      onOpenChange={(v, detalles) => {
        // Ni Escape ni el click afuera cierran: acá hay mucho trabajo tipeado
        // a mano y un cierre accidental lo tiraba todo. Cerrar = X o Cancelar.
        // Tampoco se cierra mientras está guardando/anulando.
        if (
          !v &&
          (guardar.isPending ||
            detalles.reason === 'escape-key' ||
            detalles.reason === 'outside-press')
        ) {
          detalles.cancel()
          return
        }
        onCambioAbierto(v)
      }}
    >
      <DialogContent className="sm:max-w-[min(1800px,97vw)] h-[96vh] max-h-[96vh] p-0 gap-0 overflow-hidden flex flex-col">
        <DialogHeader className="px-5 py-3 border-b border-[#e4c9b0]/60 bg-[#fdfaf6] shrink-0">
          <DialogTitle className="text-[#391511] text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#f9b44c]" />
            Cargar factura{cuenta ? ` · Pedido #${cuenta.pedido_id}` : ''}
          </DialogTitle>
          <DialogDescription className="text-[#6f3a2a]">
            Vienen cargados los productos recibidos. Quitá los que la factura no
            traiga y agregá los que falten. El costo guardado es el neto (sin
            IVA). <span className="font-semibold text-[#9e6b15]">Al guardar, si
            cambiás una cantidad se ajusta el stock por la diferencia contra lo
            recibido, y los productos extra (que no estaban en la orden) entran
            al stock por lo facturado.</span>
          </DialogDescription>
        </DialogHeader>

        {/* Banda central: en 2xl+ (≥1536px) dos columnas — la tabla de
            productos a la IZQUIERDA (protagonista, con su propio scroll) y el
            detalle del comprobante/totales/pago a la DERECHA (plegable); por
            debajo de 2xl todo apilado con el scroll de la banda, porque la
            tabla de 10 columnas no entra al lado del panel. */}
        <div className="flex-1 min-h-0 flex flex-col 2xl:flex-row overflow-y-auto 2xl:overflow-hidden">
          <div className="flex flex-col gap-3 px-5 pt-4 pb-4 2xl:flex-1 2xl:min-w-0 2xl:overflow-hidden">
          {/* Pre-guardado: se recuperó un borrador de esta cuenta */}
          {borradorRestaurado && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f9b44c]/60 bg-[#f9b44c]/15 px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-[#6f3a2a]">
                <History className="h-4 w-4 shrink-0 text-[#9e6b15]" />
                <span>
                  <span className="font-semibold text-[#391511]">
                    Borrador restaurado:
                  </span>{' '}
                  volvió el trabajo que tenías a medias en esta factura (se
                  guarda solo mientras cargás).
                </span>
              </div>
              <button
                type="button"
                onClick={descartarBorrador}
                className="shrink-0 rounded-lg border border-[#e4c9b0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6f3a2a] transition-colors hover:border-[#c43e2c]/40 hover:text-[#c43e2c]"
              >
                Descartar y empezar de nuevo
              </button>
            </div>
          )}

          {/* Quién recibió la mercadería y qué dejó anotado (mig 347) */}
          <RecepcionesPedido
            recepciones={pedido?.recepciones ?? []}
            variante="aviso"
            className="shrink-0"
          />

          {/* La leyenda del margen quedó junto a la tabla (la protagonista);
              la ficha del proveedor y el comprobante viven en la columna
              derecha. */}
          <p className="shrink-0 text-[11px] text-[#c8a58a]">
            <strong>Lo que ves en esta tabla es lo que queda en el producto.</strong>{' '}
            Cada renglón arranca con el <strong>precio que rige hoy</strong> en el
            punto de venta: si no lo tocás, ese precio se conserva y el{' '}
            <strong>margen se actualiza al real</strong> con el costo de esta
            factura (puede quedar negativo). Tipeá otro{' '}
            <strong>precio de venta</strong> para cambiarlo, o tocá el{' '}
            <strong>margen</strong> para que el precio se recalcule solo (asegura
            el margen después de IIBB, imp. créd/déb y la comisión de Mercado
            Pago —peor caso—, y redondea para arriba
            {pricing.config
              ? ` a múltiplos de $${pricing.config.redondeoMultiplo}`
              : ''}
            ). Los productos nuevos reciben el precio de su renglón.
          </p>
          {/* Buscador para agregar un producto a la factura */}
          <div className="relative shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#c8a58a]" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Agregar un producto a la factura (del pedido o uno extra)…"
              className="pl-9 border-[#e4c9b0] focus-visible:ring-[#f9b44c]"
            />
            {busqueda && resultados.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-[#e4c9b0] rounded-xl shadow-lg max-h-64 overflow-y-auto">
                {resultados.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => agregarProducto(p)}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#fdfaf6] text-left border-b border-[#e4c9b0]/40 last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[#391511] text-sm truncate">
                        {p.nombre}
                      </div>
                      {p.codigo_barras && (
                        <div className="text-xs text-[#c8a58a] font-mono">
                          {p.codigo_barras}
                        </div>
                      )}
                    </div>
                    <Plus className="h-4 w-4 text-[#f9b44c] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {cargando || !pedido ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 rounded-lg bg-[#f9d2a2]/30" />
              ))}
            </div>
          ) : lineas.length === 0 ? (
            <p className="text-sm text-[#6f3a2a] py-6 text-center">
              No hay productos en la factura. Usá el buscador de arriba para
              agregar lo que trae el comprobante.
            </p>
          ) : (
            <>
            {/* Mobile (< md): cada línea como tarjeta apilada, compra arriba y
                venta abajo, para no tener que hacer scroll horizontal. */}
            <div className="space-y-3 md:hidden">
              {calculadas.map(({ l, calc, venta, cantidad, unidades, promSinCargo, precioFinal, margenPct, bonificada, precioTocado, error }) => (
                <div
                  key={l.key}
                  className="overflow-hidden rounded-xl border border-[#e4c9b0] bg-white"
                >
                  {/* Encabezado: nombre del producto + quitar */}
                  <div className="flex items-start justify-between gap-2 border-b border-[#e4c9b0]/60 bg-[#fdfaf6] px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight text-[#391511]">
                        {l.nombre}
                      </div>
                      {l.codigo_barras && (
                        <span className="mt-0.5 block font-mono text-[10px] text-[#c8a58a]">
                          {l.codigo_barras}
                        </span>
                      )}
                      {l.item_pedido_id === null && (
                        <span className="mt-0.5 inline-block text-[10px] font-semibold text-[#9e6b15]">
                          Extra (no pedido) · entra a stock
                        </span>
                      )}
                      {productosMap.get(l.producto_id)?.pendiente_precio && (
                        <span className="mt-0.5 ml-1 inline-block text-[10px] font-semibold uppercase tracking-wider text-[#c43e2c] bg-[#c43e2c]/12 rounded-full px-1.5 py-0.5">
                          Nuevo · completá precio
                        </span>
                      )}
                      {/* El extra no pasó por la recepción: su lote (y el
                          semáforo de vencimientos) sale de esta fecha. */}
                      {l.item_pedido_id === null && (
                        <label className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#6f3a2a]">
                          Vence
                          <Input
                            type="date"
                            value={l.fecha_vencimiento}
                            onChange={(ev) =>
                              setVencimientoLinea(l.key, ev.target.value)
                            }
                            title="Vencimiento del lote (opcional): sin fecha entra a stock sin lote."
                            className="h-9 w-[150px] rounded-lg border-[#e4c9b0] px-2 text-xs tabular-nums"
                          />
                        </label>
                      )}
                      {l.item_pedido_id !== null && l.cantidad_recibida != null && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                              difiereDeRecibido(unidades, l.cantidad_recibida)
                                ? 'bg-[#c43e2c]/12 text-[#c43e2c]'
                                : 'bg-[#e4c9b0]/40 text-[#6f3a2a]'
                            )}
                            title={
                              difiereDeRecibido(unidades, l.cantidad_recibida)
                                ? 'Al guardar, el stock se ajusta por la diferencia entre lo facturado (pagadas + sin cargo) y lo recibido.'
                                : undefined
                            }
                          >
                            Recibido {l.cantidad_recibida}
                            {difiereDeRecibido(unidades, l.cantidad_recibida)
                              ? ' · ajusta stock'
                              : ''}
                          </span>
                          {l.cantidad_pedida != null && (
                            <span className="rounded-full bg-[#e4c9b0]/25 px-1.5 py-0.5 text-[10px] font-medium text-[#6f3a2a]">
                              Pedido {l.cantidad_pedida}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => {
                          const p = productosMap.get(l.producto_id)
                          if (p) setProductoEditar(p)
                        }}
                        title="Editar producto (nombre, código, etc.)"
                        className="rounded-lg p-2 text-[#c8a58a] transition-colors hover:bg-white hover:text-[#6f3a2a]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => quitarLinea(l.key)}
                        title="Quitar de la factura"
                        className="-mr-1 rounded-lg p-2 text-[#c8a58a] transition-colors hover:bg-white hover:text-[#c43e2c]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* COMPRA */}
                  <div className="px-3 pb-3 pt-2.5">
                    <span className="mb-2 inline-block rounded bg-[#6f3a2a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f9d2a2]">
                      Compra
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <CampoNumero
                        label="Cantidad facturada"
                        value={l.cantidad}
                        onChange={(v) => setLineaCampo(l.key, 'cantidad', v)}
                        min="0"
                        step="any"
                        inputMode={
                          productosMap.get(l.producto_id)?.venta_por_peso
                            ? 'decimal'
                            : 'numeric'
                        }
                      />
                      <CampoNumero
                        label="Sin cargo"
                        value={l.sin_cargo}
                        onChange={(v) => setLineaCampo(l.key, 'sin_cargo', v)}
                        min="0"
                        step="any"
                        placeholder="0"
                        inputMode={
                          productosMap.get(l.producto_id)?.venta_por_peso
                            ? 'decimal'
                            : 'numeric'
                        }
                      />
                      <CampoNumero
                        label="Costo s/IVA"
                        value={l.costo}
                        onChange={(v) => setLineaCampo(l.key, 'costo', v)}
                        min="0"
                        step="0.01"
                      />
                      <CampoNumero
                        label="Desc. %"
                        value={l.descuento}
                        onChange={(v) => setLineaCampo(l.key, 'descuento', v)}
                        min="0"
                        max="100"
                        placeholder="0"
                      />
                      <CampoAlicuota
                        label="IVA compra %"
                        value={l.iva_compra}
                        onChange={(v) => setLineaCampo(l.key, 'iva_compra', v)}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-[#e4c9b0]/60 pt-2 text-xs">
                      <span className="text-[#6f3a2a]">Subtotal neto</span>
                      <span className="font-medium text-[#6f3a2a]">
                        <MontoARS monto={calc.costoNeto * cantidad} />
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-[#6f3a2a]">Subtotal c/IVA</span>
                      <span className="font-semibold text-[#391511]">
                        <MontoARS monto={calc.costoConIva * cantidad} />
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-[#6f3a2a]">Costo c/IVA (unit.)</span>
                      <span className="font-semibold text-[#391511]">
                        <MontoARS monto={calc.costoConIva} />
                      </span>
                    </div>
                    {promSinCargo != null && (
                      <div
                        className="mt-1 flex items-center justify-between text-xs"
                        title="Promedio informativo con las unidades sin cargo: neto pagado ÷ (pagadas + sin cargo). No se guarda: el costo del producto es el unitario pagado."
                      >
                        <span className="text-[#9e6b15]">Promedio c/ sin cargo (info)</span>
                        <span className="font-semibold text-[#9e6b15]">
                          <MontoARS monto={promSinCargo} />
                        </span>
                      </div>
                    )}
                    {hayGastos && (
                      <div className="mt-1.5 flex items-center justify-between rounded-md bg-[#f9b44c]/15 px-2 py-1 text-xs">
                        <span className="font-medium text-[#6f3a2a]">
                          Costo final s/IVA (c/gastos)
                        </span>
                        <span className="font-bold text-[#391511]">
                          <MontoARS monto={calc.costoFinal} />
                        </span>
                      </div>
                    )}
                  </div>

                  {/* VENTA */}
                  <div className="border-t border-[#e4c9b0]/60 bg-[#fdfaf6] px-3 pb-3 pt-2.5">
                    <span className="mb-2 inline-block rounded bg-[#c43e2c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f9d2a2]">
                      Venta
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <CampoNumero
                        label={
                          l.modoVenta === 'precio' ? 'Margen % (real)' : 'Margen %'
                        }
                        value={
                          l.modoVenta === 'margen'
                            ? l.margen
                            : margenPct != null
                              ? String(margenPct)
                              : ''
                        }
                        onChange={(v) => setMargenLinea(l.key, v)}
                      />
                      <CampoNumero
                        label="Precio venta $"
                        value={
                          l.modoVenta === 'precio'
                            ? l.precio
                            : venta?.desglose
                              ? String(venta.desglose.precioRedondeado)
                              : ''
                        }
                        onChange={(v) => setPrecioLinea(l.key, v)}
                        min="0"
                        step="0.01"
                      />
                      <CampoAlicuota
                        label="IVA venta %"
                        value={l.iva_venta}
                        onChange={(v) => setLineaCampo(l.key, 'iva_venta', v)}
                      />
                    </div>
                    {error ? (
                      <p className="mt-2.5 border-t border-[#e4c9b0]/60 pt-2 text-xs text-[#c43e2c]">
                        {error}
                      </p>
                    ) : l.modoVenta === 'precio' ? (
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#e4c9b0]/60 pt-2 text-xs">
                        <span className="text-[#6f3a2a]">
                          {precioTocado ? 'Precio nuevo' : 'Precio vigente'}
                        </span>
                        <span
                          className={
                            margenPct == null
                              ? 'font-semibold text-[#b3821b]'
                              : margenPct < 0
                                ? 'font-semibold text-[#c43e2c]'
                                : 'font-semibold text-[#2f7d4f]'
                          }
                        >
                          {margenPct == null
                            ? bonificada
                              ? 'Bonificada · margen —'
                              : 'Margen —'
                            : margenPct < 0
                              ? `Margen ${margenPct}% · vendés abajo del costo`
                              : bonificada
                                ? `Bonificada · margen s/lista ${margenPct}%`
                                : `Margen real ${margenPct}%`}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#e4c9b0]/60 pt-2 text-xs">
                          <span className="text-[#6f3a2a]">
                            {bonificada
                              ? 'Precio exacto (s/costo de lista)'
                              : 'Precio exacto'}
                          </span>
                          <span className="font-medium text-[#6f3a2a]">
                            {venta?.desglose ? (
                              <MontoARS monto={venta.desglose.precioFinalExacto} />
                            ) : (
                              '…'
                            )}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#391511]">
                            Precio venta
                          </span>
                          <span className="font-bold text-[#391511]">
                            <MontoARS monto={precioFinal} />
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {/* Σ unidades del comprobante vs. lo recibido (espejo del tfoot) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4c9b0]/60 bg-[#fdfaf6] px-3 py-2 text-xs text-[#6f3a2a]">
                <span>
                  Recibido:{' '}
                  <span className="font-bold tabular-nums text-[#391511]">
                    {fmtCantidad(totalesCantidad.recU, totalesCantidad.recKg)}
                  </span>
                </span>
                <span>
                  Facturado:{' '}
                  <span className="font-bold tabular-nums text-[#391511]">
                    {fmtCantidad(totalesCantidad.facU, totalesCantidad.facKg)}
                  </span>
                </span>
                {(totalesCantidad.scU > 0 || totalesCantidad.scKg > 0) && (
                  <span>
                    Sin cargo:{' '}
                    <span className="font-bold tabular-nums text-[#9e6b15]">
                      {fmtCantidad(totalesCantidad.scU, totalesCantidad.scKg)}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* md+: tabla completa (la protagonista). Regla de oro: ningún
                número se corta nunca. Cada columna tiene un ancho PISO en su
                <th> (layout auto: el contenido nowrap solo puede ensancharla)
                y la tabla un min-w total; si la banda es más angosta, scroll
                horizontal con la columna Producto y el encabezado fijos.
                Costo c/IVA, Subtotal c/IVA y Precio exacto viven como línea
                chica debajo de su valor principal. En 2xl+ la tabla tiene
                scroll propio ocupando todo el alto; por debajo, altura
                acotada para que el encabezado se pegue igual (el contenedor
                con overflow es su scroll container, no la banda). Con gastos
                no debitables aparece la columna read-only "Costo final". */}
            <div className="hidden md:block rounded-xl border border-[#e4c9b0]/60 overflow-auto max-2xl:max-h-[65vh] 2xl:flex-1 2xl:min-h-0">
              <table className="w-full min-w-[1170px] text-xs border-separate border-spacing-0">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#391511] text-[#f9d2a2]">
                    {/* Esquina fija: el fondo propio es obligatorio porque el
                        del <tr> no acompaña a la celda sticky al scrollear. */}
                    <th
                      className="sticky left-0 z-[1] bg-[#391511] border-r border-[#f9d2a2]/20 p-2 text-left min-w-[220px] whitespace-nowrap"
                      rowSpan={2}
                    >
                      Producto
                    </th>
                    <th
                      className="w-[112px] p-2 whitespace-nowrap"
                      rowSpan={2}
                      title="Cantidad que dice el comprobante (editable)"
                    >
                      Cant. factura ✎
                    </th>
                    <th
                      className="w-[84px] p-2 whitespace-nowrap"
                      rowSpan={2}
                      title="Unidades sin cargo (bonificación del proveedor): entran a stock junto con las facturadas, no suman al neto ni cambian el costo del producto"
                    >
                      Sin cargo ✎
                    </th>
                    <th
                      className="w-[104px] p-2 whitespace-nowrap"
                      rowSpan={2}
                      title="Unidades físicamente recibidas en la recepción (y lo pedido en la orden)"
                    >
                      Recibido
                    </th>
                    <th
                      className="p-2 text-center bg-[#6f3a2a]"
                      colSpan={hayGastos ? 5 : 4}
                    >
                      COMPRA
                    </th>
                    <th className="p-2 text-center bg-[#c43e2c]" colSpan={3}>
                      VENTA
                    </th>
                  </tr>
                  <tr className="bg-[#391511] text-[#f9d2a2]">
                    <th
                      className="w-[108px] p-1.5 font-medium whitespace-nowrap"
                      title="Neto unitario del comprobante. Debajo, el mismo costo c/IVA (informativo: el IVA es crédito fiscal, no forma parte del costo)"
                    >
                      Costo s/IVA
                    </th>
                    <th className="w-[64px] p-1.5 font-medium whitespace-nowrap">
                      Desc. %
                    </th>
                    <th
                      className="w-[112px] p-1.5 font-medium whitespace-nowrap"
                      title="Neto × cantidad facturada. Debajo, el subtotal c/IVA"
                    >
                      Subtotal
                    </th>
                    <th className="w-[84px] p-1.5 font-medium whitespace-nowrap">
                      IVA %
                    </th>
                    {hayGastos && (
                      <th
                        className="w-[100px] p-1.5 font-medium whitespace-nowrap bg-[#5a2f22]"
                        title="Unitario s/IVA: costo neto + gastos no debitables prorrateados (es el costo que se guarda). No incluye IVA porque es crédito fiscal — por eso puede ser menor que el Costo c/IVA"
                      >
                        Costo final
                      </th>
                    )}
                    <th className="w-[76px] p-1.5 font-medium whitespace-nowrap">
                      Margen %
                    </th>
                    <th className="w-[84px] p-1.5 font-medium whitespace-nowrap">
                      IVA %
                    </th>
                    <th
                      className="w-[116px] p-1.5 font-medium whitespace-nowrap"
                      title="Editable: tipeá el precio que querés y el margen se deduce solo. Si no lo tocás, sale del margen (redondeado hacia arriba) y debajo se ve el precio exacto antes del redondeo."
                    >
                      Precio venta ✎
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {calculadas.map(({ l, calc, venta, cantidad, unidades, promSinCargo, precioFinal, margenPct, bonificada, precioTocado, error }) => (
                    <tr
                      key={l.key}
                      // border-separate: el borde va en las celdas (`*:`), el
                      // del <tr> no se dibuja. Todas las celdas alinean arriba
                      // y el valor principal ocupa un bloque de 32px (como el
                      // input) para que inputs y textos queden a la misma
                      // altura aunque haya líneas secundarias debajo.
                      className="bg-white *:border-b *:border-[#e4c9b0]/40"
                    >
                      <td className="sticky left-0 z-[1] bg-white border-r border-[#e4c9b0]/60 p-2 align-top text-[#391511] font-medium">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => quitarLinea(l.key)}
                            title="Quitar de la factura"
                            className="mt-0.5 shrink-0 text-[#c8a58a] transition-colors hover:text-[#c43e2c]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const p = productosMap.get(l.producto_id)
                              if (p) setProductoEditar(p)
                            }}
                            title="Editar producto (nombre, código, etc.)"
                            className="mt-0.5 shrink-0 text-[#c8a58a] transition-colors hover:text-[#6f3a2a]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <div className="min-w-0">
                            {l.nombre}
                            {l.codigo_barras && (
                              <span className="block text-[#c8a58a] font-mono text-[10px]">
                                {l.codigo_barras}
                              </span>
                            )}
                            {l.item_pedido_id === null && (
                              <span className="block text-[10px] font-semibold text-[#9e6b15]">
                                Extra (no pedido) · entra a stock
                              </span>
                            )}
                            {productosMap.get(l.producto_id)?.pendiente_precio && (
                              <span className="mt-0.5 inline-block text-[10px] font-semibold uppercase tracking-wider text-[#c43e2c] bg-[#c43e2c]/12 rounded-full px-1.5 py-0.5">
                                Nuevo · completá precio
                              </span>
                            )}
                            {/* El extra no pasó por la recepción: su lote (y el
                                semáforo de vencimientos) sale de esta fecha. */}
                            {l.item_pedido_id === null && (
                              <label className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#6f3a2a]">
                                Vence
                                <Input
                                  type="date"
                                  value={l.fecha_vencimiento}
                                  onChange={(ev) =>
                                    setVencimientoLinea(l.key, ev.target.value)
                                  }
                                  title="Vencimiento del lote (opcional): sin fecha entra a stock sin lote."
                                  className="h-7 w-[130px] rounded-lg border-[#e4c9b0] px-1.5 text-[11px] tabular-nums"
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-1 align-top">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={l.cantidad}
                          onChange={(ev) =>
                            setLineaCampo(l.key, 'cantidad', ev.target.value)
                          }
                          className={inputCls}
                        />
                      </td>
                      <td className="p-1 align-top">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={l.sin_cargo}
                          onChange={(ev) =>
                            setLineaCampo(l.key, 'sin_cargo', ev.target.value)
                          }
                          placeholder="0"
                          title="Unidades sin cargo: entran a stock, no suman al neto ni cambian el costo"
                          className={inputCls}
                        />
                      </td>
                      <td className="px-2 py-1 align-top text-center whitespace-nowrap">
                        {l.item_pedido_id === null ||
                        l.cantidad_recibida == null ? (
                          <span className="block h-8 leading-8 text-[#c8a58a]">—</span>
                        ) : (
                          <div
                            title={
                              difiereDeRecibido(unidades, l.cantidad_recibida)
                                ? 'Al guardar, el stock se ajusta por la diferencia entre lo facturado (pagadas + sin cargo) y lo recibido.'
                                : undefined
                            }
                          >
                            <span
                              className={cn(
                                'block h-8 leading-8 tabular-nums',
                                difiereDeRecibido(unidades, l.cantidad_recibida)
                                  ? 'font-bold text-[#c43e2c]'
                                  : 'font-semibold text-[#391511]'
                              )}
                            >
                              {l.cantidad_recibida}
                            </span>
                            {difiereDeRecibido(unidades, l.cantidad_recibida) && (
                              <span className="block text-[9px] font-semibold leading-tight text-[#c43e2c]">
                                ajusta stock
                              </span>
                            )}
                            {l.cantidad_pedida != null && (
                              <span className="block text-[9px] leading-tight text-[#c8a58a]">
                                Pedido: {l.cantidad_pedida}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-1 align-top whitespace-nowrap">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={l.costo}
                          onChange={(ev) =>
                            setLineaCampo(l.key, 'costo', ev.target.value)
                          }
                          className={inputCls}
                        />
                        <span
                          className="mt-0.5 block px-1.5 text-right text-[10px] leading-tight tabular-nums text-[#6f3a2a]"
                          title="Unitario c/IVA, informativo del comprobante: el IVA es crédito fiscal, no forma parte del costo"
                        >
                          c/IVA <MontoARS monto={calc.costoConIva} />
                        </span>
                        {promSinCargo != null && (
                          <span
                            className="mt-0.5 block px-1.5 text-right text-[10px] leading-tight tabular-nums text-[#9e6b15]"
                            title="Promedio informativo con las unidades sin cargo: neto pagado ÷ (pagadas + sin cargo). No se guarda: el costo del producto es el unitario pagado."
                          >
                            promedio <MontoARS monto={promSinCargo} />
                          </span>
                        )}
                      </td>
                      <td className="p-1 align-top">
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          value={l.descuento}
                          onChange={(ev) =>
                            setLineaCampo(l.key, 'descuento', ev.target.value)
                          }
                          placeholder="0"
                          className={inputCls}
                        />
                      </td>
                      <td className="px-2 py-1 align-top whitespace-nowrap text-right tabular-nums">
                        <span className="block h-8 leading-8 text-[#391511]">
                          <MontoARS monto={calc.costoNeto * cantidad} />
                        </span>
                        <span
                          className="block text-[10px] leading-tight text-[#6f3a2a]"
                          title="Costo c/IVA × cantidad facturada"
                        >
                          c/IVA <MontoARS monto={calc.costoConIva * cantidad} />
                        </span>
                      </td>
                      <td className="p-1 align-top">
                        <SelectAlicuota
                          size="default"
                          value={l.iva_compra}
                          onChange={(v) => setLineaCampo(l.key, 'iva_compra', v)}
                          ariaLabel={`IVA compra de ${l.nombre}`}
                          className="px-1.5 text-xs"
                        />
                      </td>
                      {hayGastos && (
                        <td className="px-2 py-1 align-top whitespace-nowrap text-right tabular-nums font-bold text-[#391511] bg-[#f9b44c]/12">
                          <span className="block h-8 leading-8">
                            <MontoARS monto={calc.costoFinal} />
                          </span>
                        </td>
                      )}
                      <td className="p-1 align-top">
                        <Input
                          type="number"
                          value={
                            l.modoVenta === 'margen'
                              ? l.margen
                              : margenPct != null
                                ? String(margenPct)
                                : ''
                          }
                          onChange={(ev) =>
                            setMargenLinea(l.key, ev.target.value)
                          }
                          title={
                            l.modoVenta === 'precio'
                              ? bonificada
                                ? 'Producto bonificado: margen medido sobre el costo de LISTA (sin descuento). Tocalo para volver al precio automático.'
                                : 'Margen real que deja el precio fijado con el costo de esta factura: es el que queda guardado en el producto. Tocalo para recalcular el precio.'
                              : bonificada
                                ? 'Producto bonificado: el precio se calcula sobre el costo de LISTA (sin descuento).'
                                : undefined
                          }
                          className={cn(
                            inputCls,
                            l.modoVenta === 'precio' &&
                              'border-dashed text-[#6f3a2a]',
                            l.modoVenta === 'precio' &&
                              (margenPct ?? 0) < 0 &&
                              'border-[#c43e2c] text-[#c43e2c] font-bold'
                          )}
                        />
                      </td>
                      <td className="p-1 align-top">
                        <SelectAlicuota
                          size="default"
                          value={l.iva_venta}
                          onChange={(v) => setLineaCampo(l.key, 'iva_venta', v)}
                          ariaLabel={`IVA venta de ${l.nombre}`}
                          className="px-1.5 text-xs"
                        />
                      </td>
                      <td
                        className="p-1 align-top whitespace-nowrap"
                        title={error ?? undefined}
                      >
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={
                            l.modoVenta === 'precio'
                              ? l.precio
                              : venta?.desglose
                                ? String(venta.desglose.precioRedondeado)
                                : ''
                          }
                          onChange={(ev) =>
                            setPrecioLinea(l.key, ev.target.value)
                          }
                          placeholder={error ? '—' : '0'}
                          title={
                            precioTocado
                              ? 'Precio nuevo: al guardar reemplaza al vigente.'
                              : l.modoVenta === 'precio'
                                ? 'Precio VIGENTE en el punto de venta: se conserva al guardar y el margen se actualiza al real con el costo de esta factura. Tipeá otro para cambiarlo, o tocá el margen para recalcularlo.'
                                : 'Tipealo para fijar el precio final; el margen se deduce solo'
                          }
                          className={cn(
                            inputCls,
                            'font-bold',
                            // Dorado = lo cambiaron en esta carga. Con el
                            // precio apenas sembrado no se pinta: si no,
                            // quedarían dorados TODOS los renglones y el
                            // resaltado dejaría de decir nada.
                            precioTocado && 'border-[#f9b44c] bg-[#f9b44c]/10',
                            error && 'border-[#c43e2c]'
                          )}
                        />
                        {/* Precio exacto (antes del redondeo comercial) solo
                            tiene sentido en modo margen: en modo precio el
                            precio tipeado manda y no hay "exacto" que mostrar.
                            Los errores son oraciones largas: van en el title
                            (y en el banner), acá solo el guion rojo. */}
                        {l.modoVenta === 'margen' && (
                          <span
                            className={cn(
                              'mt-0.5 block px-1.5 text-right text-[10px] leading-tight tabular-nums',
                              error ? 'font-bold text-[#c43e2c]' : 'text-[#6f3a2a]'
                            )}
                            title={
                              error ??
                              (bonificada
                                ? 'Bonificada: precio calculado sobre el costo de lista (sin descuento)'
                                : 'Precio final exacto que asegura el margen (antes del redondeo comercial)')
                            }
                          >
                            {error ? (
                              '—'
                            ) : venta?.desglose ? (
                              <>
                                exacto{' '}
                                <MontoARS monto={venta.desglose.precioFinalExacto} />
                              </>
                            ) : (
                              '…'
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#fdfaf6] text-[11px] font-semibold text-[#391511] *:border-t-2 *:border-[#e4c9b0]">
                    <td className="sticky left-0 z-[1] bg-[#fdfaf6] border-r border-[#e4c9b0]/60 p-2 text-right text-[10px] uppercase tracking-wide text-[#6f3a2a]">
                      Σ unidades
                    </td>
                    <td className="p-2 text-center tabular-nums whitespace-nowrap">
                      {fmtCantidad(totalesCantidad.facU, totalesCantidad.facKg)}
                    </td>
                    <td className="p-2 text-center tabular-nums whitespace-nowrap text-[#9e6b15]">
                      {totalesCantidad.scU > 0 || totalesCantidad.scKg > 0
                        ? fmtCantidad(totalesCantidad.scU, totalesCantidad.scKg)
                        : '—'}
                    </td>
                    <td
                      className={cn(
                        'p-2 text-center tabular-nums whitespace-nowrap',
                        unidadesDifieren && 'text-[#c43e2c]'
                      )}
                      title={
                        unidadesDifieren
                          ? 'Lo que entra a stock (facturado + sin cargo) no coincide con lo recibido.'
                          : undefined
                      }
                    >
                      {fmtCantidad(totalesCantidad.recU, totalesCantidad.recKg)}
                    </td>
                    {/* Costo s/IVA · Desc. % */}
                    <td colSpan={2} />
                    <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                      <span className="block">
                        <MontoARS monto={totales.neto} />
                      </span>
                      <span className="block text-[10px] font-normal text-[#6f3a2a]">
                        c/IVA <MontoARS monto={totales.neto + totales.iva} />
                      </span>
                    </td>
                    {/* IVA % */}
                    <td />
                    {/* Costo final */}
                    {hayGastos && <td />}
                    {/* Margen % · IVA % · Precio venta */}
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
            </>
          )}
          </div>

          {/* ── DERECHA: proveedor, comprobante, totales y pago, en segundo
              plano. En 2xl+ es una columna angosta con su propio scroll que
              se puede PLEGAR a un riel para darle todo el ancho a la tabla;
              por debajo de 2xl va debajo de la tabla, siempre visible. ── */}
          <div
            className={cn(
              'shrink-0 border-t 2xl:border-t-0 2xl:border-l border-[#e4c9b0]/60 bg-[#fdfaf6]',
              panelPlegado
                ? '2xl:w-11 2xl:overflow-hidden'
                : '2xl:w-[420px] 2xl:overflow-y-auto'
            )}
          >
          {/* Riel plegado (solo 2xl+): reabrir, etiqueta vertical y, si falta
              algo para guardar, la cantidad (misma lista que el banner). */}
          <div
            className={cn(
              'hidden h-full w-11 flex-col items-center gap-3 py-3',
              panelPlegado && '2xl:flex'
            )}
          >
            <button
              type="button"
              onClick={() => alternarPanel(false)}
              aria-expanded={false}
              aria-controls="panel-comprobante"
              title="Mostrar comprobante y totales"
              className="rounded-lg p-1.5 text-[#6f3a2a] transition-colors hover:bg-white hover:text-[#391511]"
            >
              <PanelRightOpen className="h-5 w-5" />
            </button>
            {bloqueos.length > 0 && (
              <span
                title={`${bloqueos.length} ${bloqueos.length === 1 ? 'cosa falta' : 'cosas faltan'} para guardar: abrí el panel`}
                className={cn(
                  'flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums text-white',
                  intentoGuardar ? 'bg-[#c43e2c]' : 'bg-[#b3821b]'
                )}
              >
                {bloqueos.length}
              </span>
            )}
            <span className="select-none rotate-180 text-[10px] font-semibold uppercase tracking-wider text-[#6f3a2a] [writing-mode:vertical-rl]">
              Comprobante y totales
            </span>
          </div>

          {/* Contenido del panel: queda MONTADO al plegar (2xl:hidden) para no
              perder el estado de la galería, los inputs y los pagos. */}
          <div
            id="panel-comprobante"
            className={cn('space-y-3 px-5 py-4', panelPlegado && '2xl:hidden')}
          >
          <div className="hidden items-center justify-between 2xl:flex">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6f3a2a]">
              Comprobante y totales
            </span>
            <button
              type="button"
              onClick={() => alternarPanel(true)}
              aria-expanded
              aria-controls="panel-comprobante"
              title="Plegar el panel: la tabla usa todo el ancho"
              className="rounded-lg p-1 text-[#6f3a2a] transition-colors hover:bg-white hover:text-[#391511]"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          </div>
          {/* Ficha del proveedor: lo que va a salir en el comprobante y en el
              Libro IVA. Read-only a propósito — la fuente de verdad es
              Configuración › Proveedores. */}
          <div className="rounded-xl border border-[#e4c9b0]/60 bg-white p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6f3a2a]">
                  Proveedor
                </span>
                <span className="block truncate text-base font-bold leading-tight text-[#391511]">
                  {nombreProveedor}
                </span>
                {razonSocial && (
                  <span className="mt-0.5 block text-xs text-[#6f3a2a]">
                    Razón social:{' '}
                    <span className="font-medium text-[#391511]">
                      {razonSocial}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {avisoFicha && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#f9b44c]/50 bg-[#f9b44c]/15 px-3 py-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9e6b15]" />
                <div className="min-w-0 space-y-0.5 text-[11px] leading-snug text-[#6f3a2a]">
                  <p className="font-semibold text-[#391511]">
                    La ficha de {nombreProveedor} está incompleta
                  </p>
                  {faltaRazonSocial && (
                    <p>
                      Le falta la <strong>razón social</strong>. Cargala en
                      Configuración › Proveedores: es la que sale en el Libro
                      IVA y, si está vacía, sale el nombre de fantasía.
                    </p>
                  )}
                  {avisarCuit && (
                    <p>
                      Le falta el <strong>CUIT</strong>. El que pongas acá abajo
                      queda guardado en la ficha al guardar la factura.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Comprobante escaneado en la recepción (se puede agregar más acá) */}
          <GaleriaComprobantes
            pedidoId={cuenta?.pedido_id ?? undefined}
            usuarioId={usuario?.id ?? null}
          />

          {/* Datos formales del comprobante */}
          <div className="rounded-xl border border-[#e4c9b0]/60 bg-white p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold mb-2">
              Datos del comprobante (para libro IVA)
            </div>
            {cabeceraIncompletaGuardada && (
              <div className="mb-2 flex items-start gap-2 rounded-lg border border-[#f9b44c]/60 bg-[#f9b44c]/15 px-2.5 py-1.5 text-[11px] leading-snug text-[#6f3a2a]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9e6b15]" />
                <span>
                  Esta factura se guardó sin todos los datos del comprobante:
                  completalos para poder guardar cambios (eliminar sigue
                  disponible).
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">
                  Tipo <span className="text-[#c43e2c]">*</span>
                </Label>
                <Select
                  items={TIPOS_COMPROBANTE_COMPRA_ITEMS}
                  value={cab.tipo_comprobante}
                  onValueChange={(v) =>
                    setCabCampo('tipo_comprobante', v ?? 'A')
                  }
                >
                  <SelectTrigger
                    className={cn(
                      'h-8 bg-white text-xs',
                      faltaTipo ? bordeFalta : 'border-[#e4c9b0]'
                    )}
                  >
                    <SelectValue placeholder="Elegí" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_COMPROBANTE_COMPRA.map((t) => (
                      <SelectItem key={t.valor} value={t.valor}>
                        {t.etiqueta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {faltaTipo && (
                  <p className={cn('text-[9px]', clsFalta)}>Falta el tipo.</p>
                )}
                {!fiscalObligatorio && (
                  <p className="text-[9px] text-[#9e6b15]">
                    Ticket sin datos fiscales: pto., número y CUIT opcionales.
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">
                  Pto. venta{' '}
                  {fiscalObligatorio && <span className="text-[#c43e2c]">*</span>}
                </Label>
                <Input
                  ref={ptoRef}
                  inputMode="numeric"
                  placeholder="0001"
                  value={cab.punto_venta}
                  onChange={(e) => setCabCampo('punto_venta', e.target.value)}
                  className={cn(
                    'h-8 bg-white text-xs tabular-nums',
                    ptoError
                      ? 'border-[#c43e2c]'
                      : faltaPto
                        ? bordeFalta
                        : 'border-[#e4c9b0]'
                  )}
                />
                {ptoError ? (
                  <p className="text-[9px] text-[#c43e2c]">Solo números (hasta 5 dígitos).</p>
                ) : faltaPto ? (
                  <p className={cn('text-[9px]', clsFalta)}>Falta el punto de venta.</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">
                  Número{' '}
                  {fiscalObligatorio && <span className="text-[#c43e2c]">*</span>}
                </Label>
                <Input
                  ref={nroRef}
                  inputMode="numeric"
                  placeholder="00001234"
                  value={cab.numero_comprobante}
                  onChange={(e) =>
                    setCabCampo('numero_comprobante', e.target.value)
                  }
                  className={cn(
                    'h-8 bg-white text-xs tabular-nums',
                    nroError
                      ? 'border-[#c43e2c]'
                      : faltaNro
                        ? bordeFalta
                        : 'border-[#e4c9b0]'
                  )}
                />
                {nroError ? (
                  <p className="text-[9px] text-[#c43e2c]">Solo números (hasta 8 dígitos).</p>
                ) : faltaNro ? (
                  <p className={cn('text-[9px]', clsFalta)}>Falta el número.</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">
                  CUIT proveedor{' '}
                  {fiscalObligatorio && <span className="text-[#c43e2c]">*</span>}
                </Label>
                <Input
                  ref={cuitRef}
                  inputMode="numeric"
                  placeholder="30-xxxxxxxx-x"
                  value={cab.cuit_proveedor}
                  onChange={(e) =>
                    setCabCampo('cuit_proveedor', e.target.value)
                  }
                  className={cn(
                    'h-8 bg-white text-xs tabular-nums',
                    cuitError || esCuitPropio
                      ? 'border-[#c43e2c]'
                      : faltaCuit
                        ? bordeFalta
                        : 'border-[#e4c9b0]'
                  )}
                />
                {esCuitPropio ? (
                  <p className="text-[9px] text-[#c43e2c]">
                    Ese es el CUIT de Hola Express: va el del proveedor.
                  </p>
                ) : cuitError ? (
                  <p className="text-[9px] text-[#c43e2c]">CUIT inválido (11 dígitos).</p>
                ) : faltaCuit ? (
                  <p className={cn('text-[9px]', clsFalta)}>Falta el CUIT.</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">
                  Fecha emisión <span className="text-[#c43e2c]">*</span>
                </Label>
                <Input
                  ref={fechaEmisionRef}
                  type="date"
                  value={cab.fecha_emision}
                  max={hoyIso()}
                  onChange={(e) => setCabCampo('fecha_emision', e.target.value)}
                  className={cn(
                    'h-8 bg-white text-xs tabular-nums',
                    fechaEmisionError ? bordeFalta : 'border-[#e4c9b0]'
                  )}
                />
                {fechaEmisionError && (
                  <p className={cn('text-[9px]', clsFalta)}>
                    {cab.fecha_emision
                      ? 'No puede ser posterior a hoy.'
                      : 'Falta la fecha.'}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-[#6f3a2a]">CAE</Label>
                <Input
                  inputMode="numeric"
                  placeholder="Opcional"
                  value={cab.cae}
                  onChange={(e) => setCabCampo('cae', e.target.value)}
                  className="h-8 border-[#e4c9b0] bg-white text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Percepciones sufridas en el comprobante */}
          <div className="flex flex-wrap items-center justify-end gap-3 mb-3">
            <span className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold mr-1">
              Percepciones
            </span>
            {(
              [
                ['IIBB', 'iibb'],
                ['IVA', 'iva'],
                ['Otros', 'otros'],
              ] as const
            ).map(([etiqueta, clave]) => (
              <div key={clave} className="flex items-center gap-1.5">
                <span className="text-xs text-[#6f3a2a]">{etiqueta}</span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={percepciones[clave]}
                  onChange={(e) =>
                    setPercepciones((p) => ({ ...p, [clave]: e.target.value }))
                  }
                  placeholder="0"
                  className="h-8 w-24 text-right tabular-nums border-[#e4c9b0] text-xs"
                />
              </div>
            ))}
          </div>

          {/* Gastos no debitables: se prorratean al costo de cada producto */}
          <div className="flex flex-wrap items-center justify-end gap-2 mb-1.5">
            <span className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold mr-1">
              Gastos no debitables
            </span>
            <span className="text-[11px] text-[#c8a58a]">(se suman al costo)</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={gastosNoDebitables}
              onChange={(e) => setGastosNoDebitables(e.target.value)}
              placeholder="0"
              className="h-8 w-28 text-right tabular-nums border-[#e4c9b0] text-xs"
            />
          </div>

          {/* Total del papel → el redondeo sale solo */}
          <div className="flex flex-wrap items-center justify-end gap-2 mb-1.5">
            <span className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold mr-1">
              Total del papel
            </span>
            <span className="text-[11px] text-[#c8a58a]">
              (opcional · el total impreso en la factura)
            </span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={totalPapel}
              onChange={(e) => setTotalPapel(e.target.value)}
              placeholder="—"
              className="h-8 w-28 text-right tabular-nums border-[#e4c9b0] text-xs"
            />
          </div>

          {/* Redondeo (+/−): para que el total dé EXACTO como el papel */}
          <div className="flex flex-wrap items-center justify-end gap-2 mb-1.5">
            <span className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold mr-1">
              Redondeo
            </span>
            <span className="text-[11px] text-[#c8a58a]">
              {usaTotalPapel
                ? '(calculado: papel − total del sistema · va a Diferencias)'
                : '(+/− centavos para que el total dé igual al papel · va a Diferencias)'}
            </span>
            <Input
              type="number"
              step="0.01"
              value={usaTotalPapel ? String(redondeoNum) : redondeo}
              onChange={(e) => setRedondeo(e.target.value)}
              readOnly={usaTotalPapel}
              placeholder="0"
              className={cn(
                'h-8 w-28 text-right tabular-nums border-[#e4c9b0] text-xs',
                usaTotalPapel && 'bg-[#fdfaf6] text-[#6f3a2a]',
                redondeoSospechoso && 'border-[#e4a42a] font-bold text-[#9e6b15]'
              )}
            />
          </div>
          {redondeoSospechoso && (
            <p className="text-[11px] text-[#9e6b15] text-right mb-3">
              La diferencia con el papel es de{' '}
              <span className="font-semibold">
                <MontoARS monto={Math.abs(redondeoNum)} />
              </span>
              : eso no es redondeo. Revisá cantidades, costos, descuentos e IVA
              de los renglones antes de guardar.
            </p>
          )}
          {hayGastos && (
            <p className="text-[11px] text-[#9e6b15] text-right mb-3">
              Se prorratea al costo de cada producto (+
              {factorGastosPct.toFixed(1)}% sobre el neto). Ya está reflejado en
              la columna <span className="font-semibold">Costo final s/IVA</span>{' '}
              y en el precio de venta. El IVA no entra al costo (es crédito
              fiscal), por eso puede quedar debajo del Costo c/IVA.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 mb-3 text-sm">
            <span className="text-[#6f3a2a]">
              Importe neto:{' '}
              <span className="font-semibold text-[#391511] tabular-nums">
                <MontoARS monto={totales.neto} />
              </span>
            </span>
            <span className="text-[#6f3a2a]">
              IVA:{' '}
              <span className="font-semibold text-[#391511] tabular-nums">
                <MontoARS monto={totales.iva} />
              </span>
            </span>
            <span className="text-[#6f3a2a]">
              Subtotal c/IVA:{' '}
              <span className="font-semibold text-[#391511] tabular-nums">
                <MontoARS monto={totales.neto + totales.iva} />
              </span>
            </span>
            {totalPercepciones > 0 && (
              <span className="text-[#6f3a2a]">
                Percepciones:{' '}
                <span className="font-semibold text-[#391511] tabular-nums">
                  <MontoARS monto={totalPercepciones} />
                </span>
              </span>
            )}
            {gastos > 0 && (
              <span className="text-[#6f3a2a]">
                Gastos no debit.:{' '}
                <span className="font-semibold text-[#391511] tabular-nums">
                  <MontoARS monto={gastos} />
                </span>
              </span>
            )}
            {redondeoNum !== 0 && (
              <span className="text-[#6f3a2a]">
                Redondeo:{' '}
                <span className="font-semibold text-[#391511] tabular-nums">
                  {redondeoNum > 0 ? '+' : ''}
                  <MontoARS monto={redondeoNum} />
                </span>
              </span>
            )}
            <span className="text-[#391511] font-bold">
              Total a pagar:{' '}
              <span className="text-xl font-extrabold tabular-nums">
                <MontoARS monto={totalConIva} />
              </span>
            </span>
          </div>

          {/* ── Agregar pago (migs 144/145): lista de pagos ─────────────── */}
          {cuenta &&
            (cuentaPagada ? (
              <div className="mb-3 flex items-center justify-end gap-1.5 text-xs font-semibold text-[#2f8f4e]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Deuda pagada el {fechaCorta(cuenta.fecha_pago)}
              </div>
            ) : (
              <div className="mb-3 rounded-xl border border-[#e4c9b0]/60 bg-white p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-[#f9b44c]" />
                    Cómo se paga{' '}
                    {requiereModo && <span className="text-[#c43e2c]">*</span>}
                  </span>
                  {yaPagado > 0.009 && (
                    <span className="rounded-full bg-[#f9b44c]/15 border border-[#f9b44c]/50 px-2 py-0.5 text-[10px] font-semibold text-[#9e6b15]">
                      Ya tiene pagos por <MontoARS monto={yaPagado} />
                    </span>
                  )}
                </div>

                {/* Modo de pago (mig 155): elección explícita y obligatoria */}
                {requiereModo && (
                  <div
                    className={cn(
                      'grid grid-cols-3 gap-1.5 rounded-lg',
                      intentoGuardar &&
                        modoPagoEfectivo === null &&
                        'ring-2 ring-[#c43e2c]/60 ring-offset-1'
                    )}
                  >
                    {(
                      [
                        {
                          v: 'ahora',
                          t: 'Pago ahora',
                          d: 'Sale plata hoy',
                        },
                        {
                          v: 'programado',
                          t: 'Pago programado',
                          d: 'Se agenda a fecha',
                        },
                        {
                          v: 'cuenta_corriente',
                          t: 'Cuenta corriente',
                          d: 'Vence o en cuotas',
                        },
                      ] as { v: ModoPago; t: string; d: string }[]
                    ).map((op) => {
                      const activo = modoPagoEfectivo === op.v
                      return (
                        <button
                          key={op.v}
                          type="button"
                          onClick={() => elegirModo(op.v)}
                          className={cn(
                            'rounded-lg border-2 px-2 py-1.5 text-left transition-all',
                            activo
                              ? 'border-[#f9b44c] bg-[#f9b44c]/15'
                              : 'border-[#e4c9b0] bg-white hover:border-[#c8a58a]'
                          )}
                        >
                          <div className="text-[11px] font-bold leading-tight text-[#391511]">
                            {op.t}
                          </div>
                          <div className="text-[9px] leading-tight text-[#6f3a2a]">
                            {op.d}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
                {/* Sin `cargando`: con factura guardada el default CC recién
                    se conoce cuando resuelve la query; evita el parpadeo. */}
                {requiereModo && modoPagoEfectivo === null && !cargando && (
                  <p className={cn('text-[11px]', clsFalta)}>
                    Elegí cómo se paga la factura para poder guardar.
                  </p>
                )}

                {(modoAhora || pagoProgramado) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6f3a2a]">
                    <span>{pagoProgramado ? 'Programado para el' : 'Fecha del pago'}</span>
                    <Input
                      type="date"
                      value={fechaPago}
                      max={modoAhora ? hoyIso() : undefined}
                      min={pagoProgramado ? isoMasDias(hoyIso(), 1) : undefined}
                      onChange={(e) => setFechaPago(e.target.value)}
                      className={cn(
                        'h-8 w-36 text-xs tabular-nums focus-visible:ring-[#f9b44c]',
                        fechaPagoInvalida
                          ? 'border-[#c43e2c]'
                          : pagoProgramado
                            ? 'border-[#f9b44c] bg-[#f9b44c]/10'
                            : 'border-[#e4c9b0]'
                      )}
                    />
                    {fechaPagoInvalida && (
                      <span className="text-[#c43e2c]">
                        {pagoProgramado
                          ? 'Tiene que ser posterior a hoy.'
                          : 'No puede ser futura (elegí "Programado").'}
                      </span>
                    )}
                  </div>
                )}

                {/* Filas de pago (labels solo en la primera) */}
                {pagosLineas.map((f, i) => (
                  <div
                    key={f.key}
                    className="grid grid-cols-2 gap-2 items-end"
                  >
                    <div className="space-y-1">
                      {i === 0 && (
                        <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                          Importe
                        </Label>
                      )}
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#c8a58a] text-xs">
                          $
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={f.monto}
                          onChange={(e) =>
                            setPagoCampo(f.key, 'monto', e.target.value)
                          }
                          className={cn(
                            'pl-5 h-8 text-right text-xs font-semibold tabular-nums focus-visible:ring-[#f9b44c]',
                            intentoGuardar && (Number(f.monto) || 0) <= 0
                              ? 'border-[#c43e2c]'
                              : 'border-[#e4c9b0]'
                          )}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      {i === 0 && (
                        <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                          Método de pago
                        </Label>
                      )}
                      <Select
                        items={FORMA_PAGO_LABEL}
                        value={f.forma}
                        onValueChange={(v) =>
                          v && setFormaPagoLinea(f.key, v as FormaPago)
                        }
                      >
                        <SelectTrigger className="w-full h-8 text-xs border-[#e4c9b0] focus:ring-[#f9b44c] bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FORMAS_PAGO.map((fp) => (
                            <SelectItem key={fp.valor} value={fp.valor}>
                              {fp.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      {i === 0 && (
                        <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                          Cuenta de pago
                        </Label>
                      )}
                      <Select
                        items={itemsCuentaPago}
                        value={f.cuenta_id}
                        onValueChange={(v) =>
                          elegirCuentaPagoLinea(f.key, v ?? '')
                        }
                      >
                        <SelectTrigger
                          className={cn(
                            'w-full h-8 text-xs focus:ring-[#f9b44c] bg-white',
                            intentoGuardar && !f.cuenta_id
                              ? 'border-[#c43e2c]'
                              : 'border-[#e4c9b0]'
                          )}
                        >
                          <SelectValue placeholder="Elegí la cuenta…" />
                        </SelectTrigger>
                        <SelectContent>
                          {(cuentasTesoreria ?? []).map((c) => (
                            <SelectItem key={c.id} value={String(c.id)}>
                              {c.nombre} · saldo{' '}
                              {new Intl.NumberFormat('es-AR', {
                                style: 'currency',
                                currency: 'ARS',
                                maximumFractionDigits: 0,
                              }).format(Number(c.saldo_actual))}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      {i === 0 && (
                        <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                          {labelComprobante(f.forma)}{' '}
                          {modoAhora && requiereComprobante(f.forma) && (
                            <span className="text-[#c43e2c]">*</span>
                          )}
                        </Label>
                      )}
                      {/* Obligatorio en pagos de HOY con forma rastreable
                          (transferencia/cheque/débito); en programados se carga
                          al ejecutar. El placeholder lo dice por fila (el label
                          solo sale en la primera). */}
                      <Input
                        value={f.comprobante}
                        onChange={(e) =>
                          setPagoCampo(f.key, 'comprobante', e.target.value)
                        }
                        placeholder={
                          requiereComprobante(f.forma)
                            ? `${labelComprobante(f.forma)}${modoAhora ? ' *' : ' (al ejecutar)'}`
                            : 'Opcional'
                        }
                        className={cn(
                          'h-8 text-xs focus-visible:ring-[#f9b44c]',
                          intentoGuardar &&
                            modoAhora &&
                            requiereComprobante(f.forma) &&
                            f.comprobante.trim() === ''
                            ? 'border-[#c43e2c]'
                            : 'border-[#e4c9b0]'
                        )}
                      />
                    </div>
                    <div className="space-y-1">
                      {i === 0 && (
                        <Label className="text-[10px] uppercase tracking-wider text-[#6f3a2a] font-semibold">
                          Nota de pago
                        </Label>
                      )}
                      <Input
                        value={f.nota}
                        onChange={(e) =>
                          setPagoCampo(f.key, 'nota', e.target.value)
                        }
                        placeholder="Opcional"
                        className="h-8 text-xs border-[#e4c9b0] focus-visible:ring-[#f9b44c]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => quitarPagoLinea(f.key)}
                      className="h-8 w-8 flex items-center justify-center rounded-lg border border-[#e4c9b0] text-[#c43e2c] hover:bg-[#c43e2c]/10 transition-colors"
                      title="Quitar este pago"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {/* Agregar: solo en los modos con pagos, y mientras quede
                    algo por cubrir */}
                {(modoAhora || pagoProgramado) &&
                  !deudaCubierta &&
                  saldoRestante > 0.009 && (
                  <button
                    type="button"
                    onClick={agregarPagoLinea}
                    className="w-full rounded-lg border-2 border-dashed border-[#e4c9b0] py-2 text-xs font-semibold text-[#6f3a2a] hover:border-[#f9b44c] hover:text-[#391511] transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar nuevo pago
                  </button>
                )}

                {/* Avisos */}
                {pagoProgramado && (
                  <p className="text-[11px] text-[#9e6b15] bg-[#f9b44c]/10 border border-[#f9b44c]/40 rounded-lg px-2.5 py-1.5">
                    Pagos <span className="font-bold">PROGRAMADOS</span> para
                    el {fechaCorta(fechaPago)}: no descuentan plata hoy. Se
                    ejecutan (o cancelan) desde Finanzas › Cuentas a pagar.
                  </p>
                )}
                {deudaCubierta && (
                  <p className="text-[11px] text-[#b3821b]">
                    Con este total la deuda ya queda cubierta por los pagos
                    registrados: guardá la factura sin pagos (se cierra sola).
                  </p>
                )}
                {!pagoProgramado &&
                  avisosCuentas.map((a) => (
                  <p
                    key={a.nombre}
                    className={cn(
                      'text-[11px] flex items-center gap-1',
                      a.negativa && a.boveda
                        ? 'text-[#c43e2c] font-semibold'
                        : a.negativa
                          ? 'text-[#b3821b]'
                          : 'text-[#6f3a2a]'
                    )}
                  >
                    {a.negativa && (
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                    )}
                    Saldo de {a.nombre} después:{' '}
                    <span className="font-semibold tabular-nums">
                      <MontoARS monto={a.despues} />
                    </span>
                    {a.negativa && a.boveda
                      ? ' — la caja fuerte no puede quedar en negativo.'
                      : a.negativa
                        ? ' (queda en negativo)'
                        : null}
                  </p>
                ))}
                {ordenInvalido && (
                  <p className="text-[11px] text-[#c43e2c] flex items-start gap-1">
                    <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                    Los pagos anteriores ya cubren el total: borrá o bajá el
                    último pago.
                  </p>
                )}
                {sobrantePagoGrande && !ordenInvalido && (
                  <p className="text-[11px] text-[#c43e2c] flex items-start gap-1">
                    <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                    Estás pagando bastante por encima del total. ¿Es correcto?
                    El excedente queda registrado como diferencia por redondeo.
                  </p>
                )}

                {/* Saldo (lo que queda a cuenta corriente) */}
                <div className="pt-2 border-t border-[#e4c9b0]/40 text-center space-y-1.5">
                  <div className="text-sm font-extrabold text-[#391511] tabular-nums">
                    Saldo{pagoProgramado ? ' (al ejecutar los programados)' : ''}
                    : <MontoARS monto={Math.max(0, saldoRestante)} />
                  </div>
                  {pagoProgramado ? (
                    <div className="space-y-1.5">
                      {teniaPlan ? (
                        // Programado NO toca el plan: se mantiene intacto y el
                        // pago agendado se aplica a la próxima cuota al ejecutarse.
                        <p className="text-[11px] text-[#6f3a2a]">
                          El plan de {cuenta.cuotas.length} cuotas se mantiene;
                          el pago programado se aplica a la próxima cuota al
                          ejecutarse.
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[11px] text-[#6f3a2a]">
                          <span>
                            La deuda queda a cuenta corriente (vence el
                          </span>
                          <Input
                            type="date"
                            value={vencimientoCC}
                            onChange={(e) => setVencimientoCC(e.target.value)}
                            className="h-8 w-36 text-xs tabular-nums border-[#e4c9b0] focus-visible:ring-[#f9b44c]"
                          />
                          <span>
                            ) hasta ejecutar los pagos programados.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : !deudaCubierta && saldoRestante > 0.009 ? (
                    <div className="space-y-2 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-[11px] text-[#6f3a2a]">
                        <span>
                          {hayPagos ? 'El saldo queda' : 'La deuda queda'} a
                          cuenta corriente del proveedor
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#391511]">
                          <Switch
                            checked={usarCuotas}
                            onCheckedChange={setUsarCuotas}
                          />
                          En cuotas
                        </label>
                      </div>
                      {usarCuotas ? (
                        <EditorCuotas
                          objetivo={Math.max(0, saldoRestante)}
                          cuotas={cuotas}
                          onChange={setCuotas}
                          condicionPago={
                            pedido?.terminos_pago ??
                            proveedorCuenta?.condicion_pago ??
                            null
                          }
                        />
                      ) : (
                        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[11px] text-[#6f3a2a]">
                          <span>
                            vence el <span className="text-[#c43e2c]">*</span>
                          </span>
                          <Input
                            type="date"
                            value={vencimientoCC}
                            onChange={(e) => setVencimientoCC(e.target.value)}
                            className={cn(
                              'h-8 w-36 text-xs tabular-nums focus-visible:ring-[#f9b44c]',
                              faltaVencimientoCC ? bordeFalta : 'border-[#e4c9b0]'
                            )}
                          />
                          {faltaVencimientoCC && (
                            <span className={clsFalta}>Poné la fecha.</span>
                          )}
                        </div>
                      )}
                    </div>
                  ) : sobrantePago > 0 ? (
                    <p
                      className={cn(
                        'text-[11px]',
                        sobrantePagoGrande
                          ? 'text-[#c43e2c] font-semibold'
                          : 'text-[#b3821b]'
                      )}
                    >
                      Cancela la deuda · <MontoARS monto={sobrantePago} /> de
                      más → diferencia por redondeo
                    </p>
                  ) : hayPagos && Math.abs(saldoRestante) <= 0.009 ? (
                    <p className="text-[11px] text-[#2f8f4e] font-semibold flex items-center justify-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Los pagos cancelan la deuda completa.
                    </p>
                  ) : null}
                </div>
              </div>
            ))}

          </div>
          </div>
        </div>

        {/* ── Banner de faltantes: recién después del primer intento de
            guardar, con TODO lo que bloquea. Derivado → se actualiza en vivo
            al corregir y desaparece solo al quedar en cero. ── */}
        {intentoGuardar && bloqueos.length > 0 && (
          <BannerFaltantes items={bloqueos} />
        )}

        {/* ── Banda inferior: resumen + acciones, SIEMPRE visibles ── */}
        <div className="border-t border-[#e4c9b0]/60 bg-[#fdfaf6] px-5 py-3 shrink-0 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <span className="text-sm font-bold text-[#391511]">
              Total a pagar:{' '}
              <span className="text-lg font-extrabold tabular-nums">
                <MontoARS monto={totalConIva} />
              </span>
            </span>
            {cuenta && !cuentaPagada && (
              <span className="text-xs text-[#6f3a2a]">
                {requiereModo && modoPagoEfectivo === null ? (
                  <span className={cn('font-semibold', clsFalta)}>
                    Elegí cómo se paga
                  </span>
                ) : (
                  <>
                    {modoAhora && hayPagos
                      ? 'Pago ahora '
                      : pagoProgramado && hayPagos
                        ? `Programado ${fechaCorta(fechaPago)} `
                        : ''}
                    {(modoAhora || pagoProgramado) && hayPagos && (
                      <>
                        <span className="font-bold tabular-nums text-[#391511]">
                          <MontoARS monto={totalPagos} />
                        </span>
                        {' · '}
                      </>
                    )}
                    Saldo a cta. cte.:{' '}
                    <span className="font-bold tabular-nums text-[#391511]">
                      <MontoARS monto={Math.max(0, saldoRestante)} />
                    </span>
                    {cuotasActivas ? ` · en ${cuotas.length} cuotas` : ''}
                  </>
                )}
              </span>
            )}
          </div>
          <div className="flex w-full gap-2 sm:w-auto sm:min-w-[420px]">
            {facturaGuardada && (
              <Button
                variant="outline"
                onClick={() => setConfirmarEliminar(true)}
                disabled={guardar.isPending}
                className="border-[#c43e2c]/40 text-[#c43e2c] hover:bg-[#c43e2c]/10 hover:text-[#c43e2c]"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => onCambioAbierto(false)}
              disabled={guardar.isPending}
              className="flex-1 border-[#e4c9b0] text-[#6f3a2a]"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleGuardar}
              disabled={
                guardar.isPending || lineas.length === 0
              }
              className="flex-[2] bg-[#f9b44c] hover:bg-[#e4a42a] text-[#391511] font-bold disabled:opacity-50"
            >
              {guardar.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Guardando…
                </>
              ) : (modoAhora || pagoProgramado) && hayPagos ? (
                <>
                  {pagoProgramado ? 'Guardar y programar' : 'Guardar y pagar'}
                  &nbsp;
                  <MontoARS monto={totalPagos} />
                </>
              ) : cuotasActivas ? (
                `Guardar · saldo en ${cuotas.length} cuotas`
              ) : (
                'Guardar factura'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
      {cuenta && (
        <DialogoEliminarFactura
          abierto={confirmarEliminar}
          onCambioAbierto={setConfirmarEliminar}
          cuentaId={cuenta.id}
          facturaId={null}
          descripcion={cuenta.proveedor_nombre ?? 'Factura de proveedor'}
          onEliminada={() => {
            limpiarBorrador()
            onCambioAbierto(false)
          }}
        />
      )}
    </Dialog>

    {/* Editor completo del producto (corregir nombre, código, precio, etc.).
        Se abre desde el lápiz de cada línea; útil sobre todo para productos
        dados de alta al vuelo que llegan "pendientes de precio". */}
    <DrawerProducto
      abierto={productoEditar !== null}
      onCambioAbierto={(v) => !v && setProductoEditar(null)}
      producto={productoEditar}
    />
    </>
  )
}

/** Banner de alta jerarquía con TODO lo que falta para poder guardar.
    Anclado arriba de la banda inferior, siempre visible (no scrollea). */
function BannerFaltantes({ items }: { items: string[] }) {
  return (
    <div
      role="alert"
      className="shrink-0 border-t-2 border-[#c43e2c] bg-[#c43e2c]/10 px-5 py-2.5"
    >
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#c43e2c]">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        Falta para poder guardar ({items.length})
      </p>
      <ul className="mt-1 max-h-24 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs font-medium text-[#7a2619]">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  )
}
