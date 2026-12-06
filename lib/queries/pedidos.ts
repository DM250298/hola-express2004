import { createClient } from '@/lib/supabase/client'
import { traerTodo } from '@/lib/supabase/paginacion'
import { costoDesdeEmbed, type CostoEmbed } from '@/lib/queries/productos'
import type {
  EstadoPedido,
  ItemPedidoRow,
  Json,
  PedidoRow,
  ProveedorRow,
} from '@/types/database'

/** Una entrega recibida de la orden, o el cierre de una parcial (mig 347). */
export interface RecepcionPedido {
  id: number
  pedido_id: number
  tipo: 'entrega' | 'cierre'
  observaciones: string | null
  created_at: string
  /** null = cierre hecho por el sistema o usuario sin dato. */
  usuario_nombre: string | null
}

export interface PedidoConProveedor extends PedidoRow {
  proveedor: { id: number; nombre: string } | null
  /** Entregas y cierres de la orden, de la más vieja a la más nueva. */
  recepciones: RecepcionPedido[]
}

/**
 * Recepciones de un conjunto de órdenes, agrupadas por orden. Va en una
 * consulta aparte (y no como embed) para que un error acá —p. ej. la tabla
 * todavía no existe porque falta correr la 347— no rompa el listado.
 */
export async function getRecepcionesPorPedido(
  pedidoIds: number[]
): Promise<Map<number, RecepcionPedido[]>> {
  const mapa = new Map<number, RecepcionPedido[]>()
  if (pedidoIds.length === 0) return mapa
  const supabase = createClient()
  const { data, error } = await supabase
    .from('recepciones_pedido')
    .select('id, pedido_id, tipo, observaciones, created_at, usuarios(nombre)')
    .in('pedido_id', pedidoIds)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (error) return mapa

  type Cruda = Omit<RecepcionPedido, 'usuario_nombre'> & {
    usuarios: { nombre: string } | null
  }
  for (const { usuarios, ...resto } of (data ?? []) as unknown as Cruda[]) {
    const lista = mapa.get(resto.pedido_id) ?? []
    lista.push({ ...resto, usuario_nombre: usuarios?.nombre ?? null })
    mapa.set(resto.pedido_id, lista)
  }
  return mapa
}

export interface ItemPedidoConProducto extends ItemPedidoRow {
  producto: {
    id: number
    nombre: string
    codigo_barras: string | null
    /** "No tiene código de barras", marcado a mano (mig 328). */
    sin_codigo_barras: boolean
    /** PLU de balanza (mig 326) y EAN secundario: con cualquiera el producto
     *  se identifica aunque siga con el HEX-… (no está "pendiente"). */
    plu_balanza: number | null
    codigo_barras_2: string | null
    stock_actual: number
    dias_vencimiento_minimo: number | null
    /** true = se recibe por peso (kg); la cantidad recibida es un peso, no unidades. */
    venta_por_peso: boolean
    /** Datos del lado VENTA: los usa la carga de factura para sembrar el
     *  renglón con el precio VIGENTE en vez de repreciar desde el margen. */
    precio_venta: number
    margen: number
    iva_venta: number
    iva_compra: number
    pendiente_precio: boolean
  } | null
}

export interface PedidoCompleto extends PedidoConProveedor {
  proveedor_completo: ProveedorRow | null
  items: ItemPedidoConProducto[]
}

/** Parsea el primer número entero de la condición de pago, e.g. "30 días" → 30 */
export function parsearDiasCondicionPago(
  condicion: string | null | undefined
): number {
  if (!condicion) return 0
  const match = condicion.match(/\d+/)
  return match ? Number(match[0]) : 0
}

export interface FiltrosPedidos {
  estado?: EstadoPedido | null
  /** Varios estados a la vez (OR). Se ignora si `estado` viene seteado. */
  estados?: EstadoPedido[]
  /** Tope de filas; se traen los pedidos más recientes. */
  limite?: number
}

/**
 * Tope explícito del listado: PostgREST corta en 1000 filas por default y
 * truncaría el historial en silencio. Se traen los más recientes.
 */
export const LIMITE_PEDIDOS_DEFAULT = 500

export async function getPedidos(
  filtros: FiltrosPedidos = {}
): Promise<PedidoConProveedor[]> {
  const supabase = createClient()
  let query = supabase
    .from('pedidos')
    .select('*, proveedores(id, nombre)')
    .order('fecha_pedido', { ascending: false })
    .order('id', { ascending: false })

  if (filtros.estado) {
    query = query.eq('estado', filtros.estado)
  } else if (filtros.estados && filtros.estados.length > 0) {
    query = query.in('estado', filtros.estados)
  }

  const { data, error } = await query.limit(
    filtros.limite ?? LIMITE_PEDIDOS_DEFAULT
  )
  if (error) throw error

  type FilaCruda = PedidoRow & {
    proveedores: { id: number; nombre: string } | null
  }

  const filas = (data ?? []) as unknown as FilaCruda[]
  const recepciones = await getRecepcionesPorPedido(filas.map((f) => f.id))

  return filas.map(({ proveedores, ...resto }) => ({
    ...resto,
    proveedor: proveedores,
    recepciones: recepciones.get(resto.id) ?? [],
  }))
}

export async function getPedidoDetalle(
  id: number
): Promise<PedidoCompleto | null> {
  const supabase = createClient()

  const { data: pedido, error: errPedido } = await supabase
    .from('pedidos')
    .select('*, proveedores(*)')
    .eq('id', id)
    .maybeSingle()

  if (errPedido) throw errPedido
  if (!pedido) return null

  type PedidoCrudo = PedidoRow & { proveedores: ProveedorRow | null }
  const pedidoData = pedido as unknown as PedidoCrudo

  const { data: items, error: errItems } = await supabase
    .from('items_pedido')
    .select(
      '*, productos(id, nombre, codigo_barras, sin_codigo_barras, plu_balanza, codigo_barras_2, stock_actual, dias_vencimiento_minimo, venta_por_peso, precio_venta, margen, iva_venta, iva_compra, pendiente_precio)'
    )
    .eq('pedido_id', id)
    .order('id', { ascending: true })

  if (errItems) throw errItems

  type ItemCrudo = ItemPedidoRow & {
    productos: {
      id: number
      nombre: string
      codigo_barras: string | null
      sin_codigo_barras: boolean
      plu_balanza: number | null
      codigo_barras_2: string | null
      stock_actual: number
      dias_vencimiento_minimo: number | null
      venta_por_peso: boolean
      precio_venta: number
      margen: number
      iva_venta: number
      iva_compra: number
      pendiente_precio: boolean
    } | null
  }

  const itemsList: ItemPedidoConProducto[] = (
    (items ?? []) as unknown as ItemCrudo[]
  ).map(({ productos, ...resto }) => ({
    ...resto,
    producto: productos,
  }))

  const recepciones = await getRecepcionesPorPedido([id])

  return {
    ...pedidoData,
    proveedor: pedidoData.proveedores
      ? { id: pedidoData.proveedores.id, nombre: pedidoData.proveedores.nombre }
      : null,
    proveedor_completo: pedidoData.proveedores,
    items: itemsList,
    recepciones: recepciones.get(id) ?? [],
  }
}

export interface ProductoSugerido {
  id: number
  nombre: string
  codigo_barras: string | null
  precio_costo: number
  stock_actual: number
  stock_minimo: number
  /** Prefill del pedido: la sugerencia ya redondeada por presentación. */
  cantidad_sugerida: number
  venta_por_peso: boolean
  // ── Métricas de cobertura (mig 151) — undefined si vino del fallback legacy ──
  /** Necesidad calculada antes del redondeo por presentación. */
  necesidad_calculada?: number
  venta_diaria?: number
  /** null = sin ventas recientes. */
  dias_stock?: number | null
  stock_en_transito?: number
  /** Unidades en OC en borrador (avisan, no descuentan). */
  borrador_pendiente?: number
  /** Unidades por bulto del proveedor (caja x6 = 6). */
  multiplo_compra?: number | null
  /** Bultos sugeridos si hay múltiplo ("2 cajas"). */
  paquetes?: number | null
  clase_abc?: string | null
}

/** Fila que devuelve la RPC fn_sugerencias_compra (migración 151). */
type FilaSugerenciaCompra = {
  producto_id: number
  nombre: string
  codigo_barras: string | null
  venta_por_peso: boolean
  stock_actual: number
  stock_minimo: number
  venta_diaria: number
  dias_stock: number | null
  stock_en_transito: number
  borrador_pendiente: number
  requiere_compra: boolean
  cantidad_sugerida: number
  multiplo_compra: number | null
  cantidad_sugerida_redondeada: number
  clase_abc: string | null
  precio_costo: number
}

/**
 * Productos del proveedor que requieren compra según cobertura (mig 151):
 * venta promedio 30 días + días de stock + tránsito + punto de reposición.
 * La cantidad sugerida llega hasta el stock objetivo, neta de lo que ya
 * viene en camino, redondeada por la presentación del proveedor.
 *
 * La RPC va paginada con traerTodo (el Max Rows de PostgREST corta también
 * a las funciones set-returning). Si la migración 151 todavía no corrió
 * (PGRST202), cae al criterio legacy stock < mínimo para no romper.
 */
export async function getProductosSugeridos(
  proveedor_id: number
): Promise<ProductoSugerido[]> {
  const supabase = createClient()

  try {
    const filas = await traerTodo<FilaSugerenciaCompra>(() =>
      supabase.rpc('fn_sugerencias_compra', { p_proveedor_id: proveedor_id })
    )
    return filas
      .filter((f) => f.requiere_compra && f.cantidad_sugerida_redondeada > 0)
      .map((f) => ({
        id: f.producto_id,
        nombre: f.nombre,
        codigo_barras: f.codigo_barras,
        precio_costo: f.precio_costo,
        stock_actual: f.stock_actual,
        stock_minimo: f.stock_minimo,
        cantidad_sugerida: f.cantidad_sugerida_redondeada,
        venta_por_peso: f.venta_por_peso,
        necesidad_calculada: f.cantidad_sugerida,
        venta_diaria: f.venta_diaria,
        dias_stock: f.dias_stock,
        stock_en_transito: f.stock_en_transito,
        borrador_pendiente: f.borrador_pendiente,
        multiplo_compra: f.multiplo_compra,
        paquetes:
          f.multiplo_compra != null && f.multiplo_compra > 0
            ? Math.round(f.cantidad_sugerida_redondeada / f.multiplo_compra)
            : null,
        clase_abc: f.clase_abc,
      }))
  } catch (e) {
    // PGRST202: la función no está en el schema cache (migración sin correr).
    if ((e as { code?: string })?.code !== 'PGRST202') throw e
  }

  // ── Fallback legacy: stock < mínimo, sugerido = 2×mínimo − stock ──
  const { data, error } = await supabase
    .from('productos')
    .select(
      'id, nombre, codigo_barras, stock_actual, stock_minimo, venta_por_peso, costos_producto(precio_costo)'
    )
    .eq('proveedor_id', proveedor_id)
    .eq('activo', true)

  if (error) throw error

  type Fila = {
    id: number
    nombre: string
    codigo_barras: string | null
    stock_actual: number
    stock_minimo: number
    venta_por_peso: boolean
    costos_producto: CostoEmbed
  }

  return ((data ?? []) as unknown as Fila[])
    .filter((p) => p.stock_actual < p.stock_minimo)
    .map(({ costos_producto, ...p }) => ({
      ...p,
      precio_costo: costoDesdeEmbed(costos_producto),
      // Cantidad sugerida: llevar al doble del mínimo (colchón). Mínimo 1.
      cantidad_sugerida: Math.max(p.stock_minimo * 2 - p.stock_actual, 1),
    }))
}

export interface ItemNuevoPedido {
  producto_id: number
  cantidad_pedida: number
  precio_costo: number
  /** Lo que sugirió el motor de cobertura (mig 152). null/omitido = carga manual. */
  cantidad_sugerida?: number | null
  /** Motivo opcional cuando la cantidad final se aparta fuerte de la sugerida. */
  motivo_ajuste?: string | null
}

export interface NuevoPedidoPayload {
  proveedor_id: number
  usuario_id: string
  fecha_entrega_esperada: string | null
  terminos_pago: string | null
  estado: 'borrador' | 'enviado'
  items: ItemNuevoPedido[]
}

export async function crearPedido(
  payload: NuevoPedidoPayload
): Promise<PedidoRow> {
  const supabase = createClient()

  const total = payload.items.reduce(
    (acc, it) => acc + it.cantidad_pedida * it.precio_costo,
    0
  )

  const { data: pedido, error } = await supabase
    .from('pedidos')
    .insert({
      proveedor_id: payload.proveedor_id,
      usuario_id: payload.usuario_id,
      fecha_entrega_esperada: payload.fecha_entrega_esperada,
      terminos_pago: payload.terminos_pago,
      estado: payload.estado,
      total,
    })
    .select()
    .single<PedidoRow>()

  if (error) throw error

  if (payload.items.length === 0) return pedido

  const itemsInsert = payload.items.map((it) => ({
    pedido_id: pedido.id,
    producto_id: it.producto_id,
    cantidad_pedida: it.cantidad_pedida,
    cantidad_recibida: null,
    precio_costo: it.precio_costo,
    subtotal: it.cantidad_pedida * it.precio_costo,
    cantidad_sugerida: it.cantidad_sugerida ?? null,
    motivo_ajuste: it.motivo_ajuste?.trim() ? it.motivo_ajuste.trim() : null,
  }))

  const { error: errItems } = await supabase
    .from('items_pedido')
    .insert(itemsInsert)

  if (errItems) {
    throw new Error(
      `Pedido #${pedido.id} creado pero faltan items: ${errItems.message}`
    )
  }

  return pedido
}

export interface EditarPedidoPayload {
  pedido_id: number
  proveedor_id: number
  fecha_entrega_esperada: string | null
  terminos_pago: string | null
  estado: 'borrador' | 'enviado'
  items: ItemNuevoPedido[]
}

/**
 * Reescribe una orden existente (edición de borrador/enviado que todavía no se
 * recibió) de forma **atómica** vía `fn_actualizar_pedido`: actualiza la
 * cabecera y reemplaza los items en una única transacción, tomando un lock y
 * validando el estado en el server (una recepción concurrente no se pisa). El
 * reemplazo de items es seguro porque una orden no recibida no tiene lotes ni
 * cuentas a pagar colgando de sus items.
 */
export async function actualizarPedido(
  payload: EditarPedidoPayload
): Promise<PedidoRow> {
  const supabase = createClient()

  const { data, error } = await supabase.rpc('fn_actualizar_pedido', {
    p_pedido_id: payload.pedido_id,
    p_proveedor_id: payload.proveedor_id,
    p_fecha_entrega: payload.fecha_entrega_esperada,
    p_terminos_pago: payload.terminos_pago,
    p_estado: payload.estado,
    p_items: payload.items.map((it) => ({
      producto_id: it.producto_id,
      cantidad_pedida: it.cantidad_pedida,
      precio_costo: it.precio_costo,
      cantidad_sugerida: it.cantidad_sugerida ?? null,
      motivo_ajuste: it.motivo_ajuste?.trim() ? it.motivo_ajuste.trim() : null,
    })) as unknown as Json,
  })

  if (error) throw error
  if (!data) throw new Error('No se pudo actualizar la orden.')
  return data as PedidoRow
}

export async function actualizarEstadoPedido(
  id: number,
  estado: EstadoPedido
): Promise<PedidoRow> {
  const supabase = createClient()
  const ahora = new Date().toISOString()
  const { data, error } = await supabase
    .from('pedidos')
    .update({ estado, updated_at: ahora })
    .eq('id', id)
    .select()
    .single<PedidoRow>()

  if (error) throw error
  return data
}

/**
 * Agrega un producto suelto a un pedido existente (para recibir algo que llegó
 * y no estaba en la orden). Crea una línea en `items_pedido` y devuelve la fila,
 * cuyo id se usa luego en la recepción.
 */
export async function agregarItemPedido(payload: {
  pedido_id: number
  producto_id: number
  cantidad: number
  precio_costo: number
}): Promise<ItemPedidoRow> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('items_pedido')
    .insert({
      pedido_id: payload.pedido_id,
      producto_id: payload.producto_id,
      cantidad_pedida: payload.cantidad,
      cantidad_recibida: null,
      precio_costo: payload.precio_costo,
      subtotal: payload.cantidad * payload.precio_costo,
    })
    .select()
    .single<ItemPedidoRow>()
  if (error) throw error
  return data
}

export interface ItemRecepcion {
  item_id: number
  producto_id: number
  cantidad_recibida: number
  precio_costo: number
  fecha_vencimiento: string | null
  /** Agrupador de la factura de esta entrega a la que se imputa el renglón. */
  factura_ref?: string
  /** Nº de factura tal como lo tipeó quien recibe (NULL = sin identificar). */
  numero_factura?: string | null
  /** Secuencia de escaneo en la entrega (orden del papel de la factura). Mig 137. */
  orden?: number | null
}

export interface RecibirPedidoPayload {
  pedido_id: number
  proveedor_id: number
  usuario_id: string
  condicion_pago_dias: number
  items: ItemRecepcion[]
  /**
   * Item_ids confirmados como faltantes ("no vino"): con 0 recibido total el
   * renglón se elimina de la orden; incompletos bajan la pedida a lo recibido.
   * Solo se manda al RPC cuando tiene elementos (compatibilidad con la firma
   * de 5 argumentos previa a la mig 137).
   */
  no_vino?: number[]
  /** Lo que quien recibe quiere que sepa quien carga la factura (mig 347). */
  observaciones?: string | null
  /**
   * true = el caller muestra su propio toast (p. ej. la recepción móvil
   * factura por factura) y el hook no dispara los genéricos.
   */
  silenciarToasts?: boolean
}

export interface VariacionRecepcion {
  producto_id: number
  costo_anterior: number
  costo_nuevo: number
  variacion_pct: number
}

export interface ResultadoRecepcion {
  cuenta_a_pagar_id: number
  total_recibido: number
  es_parcial: boolean
  variaciones: VariacionRecepcion[]
}

/**
 * Registra la recepción de un pedido, de forma atómica (`fn_registrar_recepcion`,
 * mig 349, que envuelve a `fn_recibir_pedido`):
 *  1. Actualiza la cantidad recibida de cada item, suma el stock, registra los
 *     movimientos, crea los lotes con vencimiento y la deuda provisoria.
 *  2. Anota la entrega (quién, cuándo, observaciones) en `recepciones_pedido`.
 *  3. La orden SIEMPRE queda `recibido`: lo que no llegó sale de la orden.
 *
 * Todo dentro de una única transacción Postgres: o se registra todo, o nada.
 */
export async function recibirPedido(
  payload: RecibirPedidoPayload
): Promise<ResultadoRecepcion> {
  const supabase = createClient()

  const args = {
    p_pedido_id: payload.pedido_id,
    p_proveedor_id: payload.proveedor_id,
    p_usuario_id: payload.usuario_id,
    p_condicion_pago_dias: payload.condicion_pago_dias,
    p_items: payload.items.map((it) => ({
      item_id: it.item_id,
      producto_id: it.producto_id,
      cantidad_recibida: it.cantidad_recibida,
      precio_costo: it.precio_costo,
      fecha_vencimiento: it.fecha_vencimiento,
      factura_ref: it.factura_ref ?? null,
      numero_factura: it.numero_factura ?? null,
      orden: it.orden ?? null,
    })) as unknown as Json,
    p_no_vino: (payload.no_vino ?? []) as unknown as Json,
  }

  const nuevo = await supabase.rpc('fn_registrar_recepcion', {
    ...args,
    p_observaciones: payload.observaciones?.trim() || null,
  })
  let data = nuevo.data
  let error = nuevo.error
  // PGRST202 = la función no existe todavía (falta correr la 349): se recibe
  // con el RPC anterior para que el deploy no dependa de la migración.
  if (error?.code === 'PGRST202') {
    const viejo = await supabase.rpc('fn_recibir_pedido', args)
    data = viejo.data
    error = viejo.error
  }

  if (error) throw error
  if (!data) throw new Error('No se pudo registrar la recepción.')
  return data as unknown as ResultadoRecepcion
}

/** Un renglón que el cierre saca de la orden (no llegó nada). */
export interface RenglonEliminadoCierre {
  item_id: number
  producto_id: number
  nombre: string
  cantidad_pedida: number
}

/** Un renglón que llegó incompleto: lo pedido baja a lo recibido. */
export interface RenglonReducidoCierre {
  item_id: number
  producto_id: number
  nombre: string
  pedida_anterior: number
  pedida_nueva: number
}

export interface ResultadoCierreParcial {
  eliminados: RenglonEliminadoCierre[]
  reducidos: RenglonReducidoCierre[]
}

/**
 * Cierra una orden "recibido en parte" con lo que llegó
 * (`fn_cerrar_recepcion_parcial`, mig 348): los renglones de los que no llegó
 * nada salen de la orden y los incompletos bajan lo pedido a lo recibido. No
 * mueve stock ni deudas. Con `previsualizar` devuelve qué cambiaría sin tocar.
 */
export async function cerrarRecepcionParcial(
  pedido_id: number,
  observaciones: string | null = null,
  previsualizar = false
): Promise<ResultadoCierreParcial> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('fn_cerrar_recepcion_parcial', {
    p_pedido_id: pedido_id,
    p_observaciones: observaciones?.trim() || null,
    p_previsualizar: previsualizar,
  })
  if (error) throw error
  if (!data) throw new Error('No se pudo cerrar la recepción.')
  return data as unknown as ResultadoCierreParcial
}

export interface ResultadoReversion {
  pedido_id: number
  estado: EstadoPedido
  items_revertidos: number
}

/**
 * Revierte una recepción y devuelve el pedido a "enviado" (Por recibir), de
 * forma atómica (`fn_revertir_recepcion`): descuenta el stock ingresado y deja
 * el movimiento de salida, borra los lotes creados, el historial de costos de
 * la recepción y las deudas provisorias, y limpia lo recibido de cada renglón.
 *
 * Falla (y no toca nada) si la mercadería ya se movió o la deuda ya está
 * comprometida: factura cargada, pagos hechos, lotes consumidos/dados de baja,
 * o stock actual menor a lo recibido.
 */
export async function revertirRecepcion(
  pedido_id: number
): Promise<ResultadoReversion> {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('fn_revertir_recepcion', {
    p_pedido_id: pedido_id,
  })
  if (error) throw error
  if (!data) throw new Error('No se pudo revertir la recepción.')
  return data as unknown as ResultadoReversion
}

/**
 * Cancela (borra) una orden de compra completa, de forma atómica
 * (`fn_cancelar_pedido`): anula las facturas cargadas, revierte la recepción
 * (stock/lotes/deudas provisorias) y deja la orden en 'cancelado' — queda en el
 * historial y se puede reactivar. Falla (y no toca nada) si la orden tiene
 * pagos registrados o si ya se vendió/consumió mercadería de la orden.
 */
export async function cancelarPedido(
  pedido_id: number,
  usuario_id: string
): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.rpc('fn_cancelar_pedido', {
    p_pedido_id: pedido_id,
    p_usuario_id: usuario_id,
  })
  if (error) throw error
}

// ─── Lotes del pedido (para reimprimir etiquetas) ─────────────────────

export interface LoteDePedido {
  id: number
  producto_id: number
  producto_nombre: string
  codigo_barras: string | null
  fecha_vencimiento: string
  cantidad_inicial: number
}

export async function getLotesPorPedido(
  pedido_id: number
): Promise<LoteDePedido[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('lotes')
    .select(
      'id, producto_id, fecha_vencimiento, cantidad_inicial, productos(nombre, codigo_barras)'
    )
    .eq('pedido_origen_id', pedido_id)
    .order('id', { ascending: true })

  if (error) throw error

  type FilaCruda = {
    id: number
    producto_id: number
    fecha_vencimiento: string
    cantidad_inicial: number
    productos: { nombre: string; codigo_barras: string | null } | null
  }

  return ((data ?? []) as unknown as FilaCruda[]).map((l) => ({
    id: l.id,
    producto_id: l.producto_id,
    producto_nombre: l.productos?.nombre ?? 'Producto eliminado',
    codigo_barras: l.productos?.codigo_barras ?? null,
    fecha_vencimiento: l.fecha_vencimiento,
    cantidad_inicial: l.cantidad_inicial,
  }))
}
