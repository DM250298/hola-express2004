import { getSesionServidor } from '@/lib/sesionServidor'
import type { Rol } from '@/types/database'

/**
 * Lee rol y permisos del usuario logueado desde un Server Component.
 * Comparte la lectura con el layout (`getSesionServidor`, una sola vez por
 * pedido). Devuelve permisos vacíos si no hay sesión — el middleware ya
 * bloquea el acceso anónimo a rutas protegidas.
 */
export async function getPermisosUsuario(): Promise<{
  userId: string | null
  rol: Rol
  permisos: string[]
}> {
  const sesion = await getSesionServidor()
  if (!sesion) return { userId: null, rol: 'cajero', permisos: [] }
  return { userId: sesion.userId, rol: sesion.rol, permisos: sesion.permisos }
}
