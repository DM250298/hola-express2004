import { redirect } from 'next/navigation'
import { getSesionServidor } from '@/lib/sesionServidor'
import { PantallaDashboard } from '@/components/dashboard/PantallaDashboard'

export const metadata = {
  title: 'Inicio — ¡Hola! Express',
}

export default async function PaginaDashboard() {
  const sesion = await getSesionServidor()
  if (!sesion) redirect('/login')

  return <PantallaDashboard nombreUsuario={sesion.nombre} />
}
