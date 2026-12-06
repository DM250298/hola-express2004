'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  actualizarEstadoPedido,
  actualizarPedido,
  cancelarPedido,
  cerrarRecepcionParcial,
  crearPedido,
  getPedidoDetalle,
  getPedidos,
  getRecepcionesPorPedido,
  getProductosSugeridos,
  recibirPedido,
  revertirRecepcion,
  type EditarPedidoPayload,
  type FiltrosPedidos,
  type NuevoPedidoPayload,
  type RecibirPedidoPayload,
} from '@/lib/queries/pedidos'
import { traducirErrorCodigoPendiente } from '@/lib/utils/codigoBarras'
import type { EstadoPedido } from '@/types/database'

export const PEDIDOS_KEY = ['pedidos'] as const

export function usePedidos(filtros: FiltrosPedidos = {}) {
  return useQuery({
    queryKey: [...PEDIDOS_KEY, filtros],
    queryFn: () => getPedidos(filtros),
    staleTime: 30 * 1000,
  })
}

export function usePedidoDetalle(id: number | undefined) {
  return useQuery({
    queryKey: ['pedido-detalle', id],
    queryFn: () => {
      if (!id) return null
      return getPedidoDetalle(id)
    },
    enabled: !!id,
    staleTime: 30 * 1000,
  })
}

/** Quién recibió la orden y qué observó (mig 347), sin traer los renglones. */
export function useRecepcionesPedido(pedido_id: number | null | undefined) {
  return useQuery({
    // Cuelga de 'pedido-detalle' para invalidarse junto con la orden.
    queryKey: ['pedido-detalle', pedido_id, 'recepciones'],
    queryFn: async () =>
      (await getRecepcionesPorPedido([pedido_id as number])).get(
        pedido_id as number
      ) ?? [],
    enabled: pedido_id != null,
    staleTime: 30 * 1000,
  })
}

export function useProductosSugeridos(proveedor_id: number | undefined) {
  return useQuery({
    queryKey: ['productos-sugeridos', proveedor_id],
    queryFn: () => {
      if (!proveedor_id) return []
      return getProductosSugeridos(proveedor_id)
    },
    enabled: !!proveedor_id,
    staleTime: 60 * 1000,
  })
}

export function useCrearPedido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: NuevoPedidoPayload) => crearPedido(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      // Una orden enviada es tránsito nuevo: las sugerencias por cobertura
      // quedan viejas si no se invalidan (riesgo de pedir dos veces).
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Pedido creado')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo crear el pedido: ${error.message}`)
    },
  })
}

export function useActualizarPedido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: EditarPedidoPayload) => actualizarPedido(payload),
    onSuccess: (_d, variables) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({ queryKey: ['pedido-detalle', variables.pedido_id] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Orden actualizada')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo guardar la orden: ${error.message}`)
    },
  })
}

export function useActualizarEstadoPedido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: EstadoPedido }) =>
      actualizarEstadoPedido(id, estado),
    onSuccess: (_d, variables) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({ queryKey: ['pedido-detalle', variables.id] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Estado del pedido actualizado')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo cambiar el estado: ${error.message}`)
    },
  })
}

export function useRecibirPedido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: RecibirPedidoPayload) => recibirPedido(payload),
    onSuccess: (_d, variables) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({
        queryKey: ['pedido-detalle', variables.pedido_id],
      })
      qc.invalidateQueries({ queryKey: ['productos'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      qc.invalidateQueries({ queryKey: ['alertas-stock'] })
      qc.invalidateQueries({ queryKey: ['lotes-activos'] })
      qc.invalidateQueries({ queryKey: ['cuentas-a-pagar'] })
      qc.invalidateQueries({ queryKey: ['historial-costos'] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      if (variables.silenciarToasts) return
      toast.success('Recepción registrada · deuda provisoria creada')
    },
    onError: (error: Error) => {
      // El trigger de la 328 corta la recepción entera si un renglón sigue
      // sin código: el mensaje va traducido al mostrador (cubre al cliente
      // viejo que no tiene la traba en pantalla).
      const sinCodigo = traducirErrorCodigoPendiente(error.message)
      if (sinCodigo) {
        toast.error(sinCodigo, { duration: 8000 })
        return
      }
      toast.error(`No se pudo registrar la recepción: ${error.message}`)
    },
  })
}

/** Vista previa de "Cerrar con lo recibido": qué renglones salen o se achican. */
export function usePrevisualizarCierreParcial(pedido_id: number | null) {
  return useQuery({
    queryKey: ['cierre-parcial-previa', pedido_id],
    queryFn: () => cerrarRecepcionParcial(pedido_id as number, null, true),
    enabled: pedido_id != null,
    staleTime: 0,
    retry: false,
  })
}

export function useCerrarRecepcionParcial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      pedidoId,
      observaciones,
    }: {
      pedidoId: number
      observaciones?: string | null
    }) => cerrarRecepcionParcial(pedidoId, observaciones ?? null),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({ queryKey: ['pedido-detalle', vars.pedidoId] })
      qc.invalidateQueries({ queryKey: ['cuentas-a-pagar'] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Orden cerrada con lo recibido')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo cerrar la orden: ${error.message}`)
    },
  })
}

export function useRevertirRecepcion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (pedido_id: number) => revertirRecepcion(pedido_id),
    onSuccess: (_d, pedido_id) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({ queryKey: ['pedido-detalle', pedido_id] })
      qc.invalidateQueries({ queryKey: ['productos'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      qc.invalidateQueries({ queryKey: ['alertas-stock'] })
      qc.invalidateQueries({ queryKey: ['lotes-activos'] })
      qc.invalidateQueries({ queryKey: ['cuentas-a-pagar'] })
      qc.invalidateQueries({ queryKey: ['historial-costos'] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Recepción revertida · el pedido volvió a "Por recibir"')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo revertir: ${error.message}`)
    },
  })
}

export function useCancelarPedido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      pedidoId,
      usuarioId,
    }: {
      pedidoId: number
      usuarioId: string
    }) => cancelarPedido(pedidoId, usuarioId),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: PEDIDOS_KEY })
      qc.invalidateQueries({ queryKey: ['pedido-detalle', vars.pedidoId] })
      qc.invalidateQueries({ queryKey: ['productos'] })
      qc.invalidateQueries({ queryKey: ['inventario'] })
      qc.invalidateQueries({ queryKey: ['alertas-stock'] })
      qc.invalidateQueries({ queryKey: ['lotes-activos'] })
      qc.invalidateQueries({ queryKey: ['vencimientos'] })
      qc.invalidateQueries({ queryKey: ['cuentas-a-pagar'] })
      qc.invalidateQueries({ queryKey: ['comprobantes-cargados'] })
      qc.invalidateQueries({ queryKey: ['resumen-fiscal'] })
      qc.invalidateQueries({ queryKey: ['resumen-financiero'] })
      qc.invalidateQueries({ queryKey: ['tablero-directivo'] })
      qc.invalidateQueries({ queryKey: ['sugerencias-compra'] })
      qc.invalidateQueries({ queryKey: ['productos-sugeridos'] })
      toast.success('Orden borrada · quedó cancelada y se revirtió todo')
    },
    onError: (error: Error) => {
      toast.error(`No se pudo borrar la orden: ${error.message}`)
    },
  })
}
