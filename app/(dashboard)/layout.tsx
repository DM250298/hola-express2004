import { redirect } from 'next/navigation'
import { getSesionServidor } from '@/lib/sesionServidor'
import { Sidebar } from '@/components/shared/Sidebar'
import { Header } from '@/components/shared/Header'
import { GuardianSesion } from '@/components/shared/GuardianSesion'
import { AvisoVersion } from '@/components/shared/AvisoVersion'
import { AvisosTareasEnVivo } from '@/components/rrhh/AvisosTareas'

export default async function LayoutDashboard({
  children,
}: {
  children: React.ReactNode
}) {
  // Una sola lectura por pedido, compartida con la página (ver sesionServidor).
  const sesion = await getSesionServidor()
  if (!sesion) redirect('/login')
  const { userId, nombre, rol, permisos } = sesion

  // Avisos de tareas atrasadas en vivo: encargadas y administradores.
  const recibeAvisos =
    rol === 'admin' || permisos.includes('tareas_gestion') || permisos.includes('tareas_admin')

  return (
    <div className="flex h-screen overflow-hidden bg-[#fdfaf6]">
      {/* La pantalla se armó con `userId`; el guardián la recarga o la
          manda al login si la sesión real del navegador deja de ser esa. */}
      <GuardianSesion usuarioId={userId} />
      <AvisosTareasEnVivo usuarioId={userId} habilitado={recibeAvisos} />
      <Sidebar permisos={permisos} />

      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <Header nombre={nombre} rol={rol} permisos={permisos} />
        <AvisoVersion />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
