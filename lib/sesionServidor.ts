import { cache } from 'react'
import { createServerClient } from '@/lib/supabase/server'
import { PERMISOS_POR_ROL_LEGACY } from '@/lib/permisos'
import type { Rol } from '@/types/database'

export type SesionServidor = {
  userId: string
  email: string | null
  nombre: string
  rol: Rol
  permisos: string[]
}

/**
 * Sesión del usuario para Server Components: identidad, nombre, rol y
 * permisos. Fuente ÚNICA para el layout y las páginas.
 *
 * - `cache()` de React: el layout y la página de un mismo pedido comparten
 *   el resultado (antes cada uno repetía sesión + usuarios + roles).
 * - `getClaims()` verifica la firma del token con la clave pública del
 *   proyecto, sin ir al servidor de Auth (si el proyecto firmara con la
 *   clave simétrica vieja, auth-js cae solo a `getUser()`). El token dura
 *   poco y se renueva en el middleware.
 *
 * Devuelve null si no hay sesión válida.
 */
export const getSesionServidor = cache(async (): Promise<SesionServidor | null> => {
  const supabase = await createServerClient()
  const { data, error } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (error || !userId) return null
  const email = typeof data.claims.email === 'string' ? data.claims.email : null

  const { data: perfil } = await supabase
    .from('usuarios')
    .select('nombre, rol')
    .eq('id', userId)
    .single<{ nombre: string; rol: Rol }>()

  const rol: Rol = perfil?.rol ?? 'cajero'

  // Permisos del rol: tabla `roles` con fallback al mapeo de roles base.
  let permisos: string[] = PERMISOS_POR_ROL_LEGACY[rol] ?? []
  const { data: rolData } = await supabase
    .from('roles')
    .select('permisos')
    .eq('codigo', rol)
    .maybeSingle<{ permisos: string[] }>()
  if (rolData?.permisos) permisos = rolData.permisos

  return {
    userId,
    email,
    nombre: perfil?.nombre ?? email ?? 'Usuario',
    rol,
    permisos,
  }
})
