import { createServerClient } from '@supabase/ssr'
import { NextResponse, userAgent, type NextRequest } from 'next/server'
import { PERMISOS_POR_ROL_LEGACY, rutaInicial } from '@/lib/permisos'

// `/api/cron` se autoprotege con el header Authorization Bearer CRON_SECRET
// dentro del handler; debe ser público en el middleware porque Vercel Cron lo
// invoca SIN cookie de sesión (si no, el guard de auth lo redirige a /login).
// `/api/terminales/webhook` es el webhook de Mercado Pago: MP lo llama
// server-to-server SIN cookie y se autoprotege validando la firma HMAC.
const RUTAS_PUBLICAS = [
  '/login',
  '/tienda',
  '/api/tienda',
  '/api/cron',
  '/api/terminales/webhook',
]
/** Rutas que solo deben ver usuarios NO logueados (ej: login). */
const RUTAS_SOLO_ANON = ['/login']

/** Permiso → prefijos de ruta que habilita. */
const PERMISO_RUTA: Record<string, string[]> = {
  dashboard: ['/'],
  proyectos: ['/proyectos', '/agenda'],
  pos: ['/pos'],
  ventas: ['/ventas'],
  clientes: ['/clientes'],
  // El modo móvil de la encargada (/movil) agrupa conteo de stock y recepción;
  // lo habilitan los permisos operativos de stock/abastecimiento.
  inventario: ['/inventario', '/movil', '/mapa'],
  // El módulo de Conteo Físico (hub, zona y revisión) se PRESENTA a quien
  // tiene 'conteo_cierre' (item de menú y tarjeta del hub móvil), así que la
  // ruta también tiene que estar habilitada por ese permiso — si no, el
  // gestor sin 'inventario' ve el acceso pero lo rebota. Los empleados que
  // cuentan llegan por 'inventario' (cubre todo /inventario). Las acciones de
  // gestión siguen gateadas por conteo_cierre a nivel RPC/RLS.
  conteo_cierre: ['/inventario/conteo'],
  vencimientos: ['/vencimientos'],
  // El módulo unificado /compras es accesible con cualquiera de los permisos
  // de abastecimiento (compras, pedidos o recepción). El cajero recibe
  // mercadería, por eso 'recepcion' también habilita /compras.
  compras: ['/compras'],
  etiquetas: ['/etiquetas'],
  // Cargar el PLU de balanza desde el celular (mig 327). Cajero, fiambrero y
  // encargada ya abren /movil por inventario/recepcion; esta entrada es para
  // un rol que tenga solo este permiso.
  plu_balanza: ['/movil/plu'],
  pedidos: ['/pedidos', '/compras', '/movil'],
  recepcion: ['/recepcion', '/compras', '/movil'],
  // Proveedores (ficha y catálogo) para quien compra sin 'configuracion':
  // abre solo esa pantalla, no el resto de Configuración (usuarios, fiscal).
  proveedores: ['/configuracion/proveedores'],
  produccion: ['/produccion'],
  // El portal de facturas vive bajo /compras pero lo gatea 'finanzas' (RLS
  // de cuentas_a_pagar y facturas_compra): así entra quien tiene finanzas sin
  // los permisos de abastecimiento.
  finanzas: ['/finanzas', '/compras/facturas'],
  contabilidad: ['/contabilidad'],
  rrhh: ['/rrhh'],
  // Gestión de tareas: es la pestaña "Tareas" del hub /rrhh. El enforcement
  // real es RLS + gate de UI en PantallaTareas; esta entrada habilita a un rol
  // que tenga tareas_gestion sin rrhh.
  tareas_gestion: ['/rrhh'],
  // Administración de tareas (Tareas v2, mig 265): misma pestaña.
  tareas_admin: ['/rrhh'],
  rrhh_sueldos: ['/rrhh'],
  // El panel y las tareas del empleado viven bajo /rrhh pero los habilita
  // 'mi_panel' (rol empleado), no 'rrhh'. Match por prefijo exacto o sub-ruta.
  // '/movil' también: el empleado común entra al hub móvil desde el celular
  // (ve su panel y la consulta de precio) — ver el bloque de redirección abajo.
  mi_panel: ['/rrhh/mi-panel', '/rrhh/mis-tareas', '/rrhh/mi-cuenta', '/rrhh/pase-turno', '/movil'],
  terminales: ['/terminales'],
  reportes: ['/reportes'],
  tablero: ['/tablero'],
  alertas: ['/alertas'],
  configuracion: ['/configuracion'],
  // Escribir roles y usuarios (mig 260); la pantalla vive en Configuración.
  usuarios_roles: ['/configuracion/usuarios'],
}

/**
 * Permisos por usuario, en memoria de la instancia, por un minuto. El
 * middleware corre en CADA pedido (navegación, /api, precargas): sin esto
 * eran dos consultas a la base por pedido. Un cambio de rol o de permisos
 * tarda como mucho un minuto en reflejarse en las rutas; RLS y los RPC (el
 * control real) lo ven al instante.
 */
const PERMISOS_TTL_MS = 60_000
const PERMISOS_MAX_ENTRADAS = 500
const cachePermisos = new Map<string, { permisos: string[]; vence: number }>()

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims() renueva el token si venció (igual que getUser) y verifica la
  // firma con la clave pública del proyecto, sin un viaje al servidor de Auth
  // por pedido. Con la clave simétrica vieja auth-js cae solo a getUser().
  const { data: sesion } = await supabase.auth.getClaims()
  const userId = sesion?.claims?.sub
  const user = userId ? { id: userId } : null

  const { pathname } = request.nextUrl

  // Redirigir a login si no hay sesión y la ruta no es pública
  if (!user && !RUTAS_PUBLICAS.some((r) => pathname.startsWith(r))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Redirigir al dashboard si ya tiene sesión y va al login (no aplica a tienda)
  if (user && RUTAS_SOLO_ANON.some((r) => pathname.startsWith(r))) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // Las route handlers de /api gestionan su propia autorización; no se les
  // aplica el guard de rutas por permiso (devuelven JSON, no HTML).
  if (pathname.startsWith('/api')) {
    return supabaseResponse
  }

  // Las rutas públicas no pasan por el guard de permisos
  if (RUTAS_PUBLICAS.some((r) => pathname.startsWith(r))) {
    return supabaseResponse
  }

  // Control de acceso por permisos del rol (si hay usuario)
  if (user) {
    const ahora = Date.now()
    const enCache = cachePermisos.get(user.id)
    let permisosUsuario: string[] | null =
      enCache && enCache.vence > ahora ? enCache.permisos : null

    if (!permisosUsuario) {
      const { data: perfil } = await supabase
        .from('usuarios')
        .select('rol')
        .eq('id', user.id)
        .single()

      const rol = (perfil?.rol as string | undefined) ?? null
      if (rol) {
        // Permisos: tabla `roles` con fallback al mapeo de roles base.
        permisosUsuario = PERMISOS_POR_ROL_LEGACY[rol] ?? []
        const { data: rolData, error: errorRol } = await supabase
          .from('roles')
          .select('permisos')
          .eq('codigo', rol)
          .maybeSingle()
        if (rolData?.permisos) permisosUsuario = rolData.permisos as string[]
        // Solo se guarda una lectura completa: si la base falló, se reintenta
        // en el próximo pedido en vez de dejar un minuto el fallback.
        if (!errorRol) {
          if (cachePermisos.size >= PERMISOS_MAX_ENTRADAS) cachePermisos.clear()
          cachePermisos.set(user.id, {
            permisos: permisosUsuario,
            vence: ahora + PERMISOS_TTL_MS,
          })
        }
      }
    }

    if (permisosUsuario) {
      const permisos = permisosUsuario

      // ── Celular / tablet → hub móvil ─────────────────────────────────
      // El dashboard y el POS son de ESCRITORIO. En cualquier dispositivo
      // móvil (celular o tablet), el usuario con acceso al modo móvil entra al
      // hub /movil, nunca al POS ni al dashboard (que en pantalla chica se ven
      // en blanco). Alcanza a todo el personal operativo: encargada/cajero/
      // fiambrero (stock/recepción) y el empleado común (solo 'mi_panel', que
      // ve su panel y la consulta de precio). El POS queda solo para la PC/
      // notebook del mostrador (`device.type` undefined = escritorio → no
      // redirige).
      const tipoDispositivo = userAgent(request).device.type
      const esMovil =
        tipoDispositivo === 'mobile' || tipoDispositivo === 'tablet'
      const tieneAccesoMovil =
        permisos.includes('inventario') ||
        permisos.includes('recepcion') ||
        permisos.includes('pedidos') ||
        permisos.includes('mi_panel')
      if (
        esMovil &&
        tieneAccesoMovil &&
        (pathname === '/' || pathname === '/pos' || pathname.startsWith('/pos/'))
      ) {
        const url = request.nextUrl.clone()
        url.pathname = '/movil'
        return NextResponse.redirect(url)
      }

      // Recién logueado (?desde=login, lo pone FormLogin): quien tiene el
      // tablero del dueño aterriza ahí. Solo al entrar — el dashboard
      // operativo '/' sigue accesible desde el menú.
      if (
        pathname === '/' &&
        request.nextUrl.searchParams.get('desde') === 'login'
      ) {
        const url = request.nextUrl.clone()
        url.search = ''
        url.pathname = permisos.includes('tablero') ? '/tablero' : '/'
        return NextResponse.redirect(url)
      }

      // Quien no tiene permiso de dashboard (ej. el cajero) entra directo a
      // su área de trabajo — nunca al dashboard.
      if (pathname === '/' && !permisos.includes('dashboard')) {
        const destino = rutaInicial(permisos)
        if (destino !== '/') {
          const url = request.nextUrl.clone()
          url.pathname = destino
          return NextResponse.redirect(url)
        }
      }

      const rutasPermitidas = permisos.flatMap(
        (p) => PERMISO_RUTA[p] ?? []
      )

      const tieneAcceso = rutasPermitidas.some(
        (r) => pathname === r || pathname.startsWith(`${r}/`)
      )

      // El dashboard '/' siempre es accesible (evita bucles de redirección).
      if (!tieneAcceso && pathname !== '/') {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Se excluyen también el service worker, el manifest PWA (FASE 2 — POS
    // offline) y los .wasm (el lector de códigos ZXing del escáner en iOS,
    // modo móvil): deben servirse tal cual, sin pasar por los guardas de auth.
    // Si no, el middleware redirige el asset a /login (o a / con sesión) y el
    // fetch recibe HTML en vez del binario → el escáner iOS no instancia el
    // decodificador y la cámara abre pero no lee códigos.
    '/((?!_next/static|_next/image|favicon.ico|sw\\.js|[\\w-]+\\.webmanifest|icono\\.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|wasm)$).*)',
  ],
}
