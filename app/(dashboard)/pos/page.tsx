import { redirect } from 'next/navigation'
import { getSesionServidor } from '@/lib/sesionServidor'
import { PantallaPOS } from '@/components/pos/PantallaPOS'

export const metadata = {
  title: 'POS — ¡Hola! Express',
}

export default async function PaginaPOS() {
  const sesion = await getSesionServidor()
  if (!sesion) redirect('/login')

  return <PantallaPOS usuarioId={sesion.userId} nombreUsuario={sesion.nombre} />
}
