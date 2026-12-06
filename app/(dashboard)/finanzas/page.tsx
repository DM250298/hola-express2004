import { redirect } from 'next/navigation'
import { getSesionServidor } from '@/lib/sesionServidor'
import { PantallaFinanzas } from '@/components/finanzas/PantallaFinanzas'

export const metadata = {
  title: 'Finanzas y tesorería — ¡Hola! Express',
}

export default async function PaginaFinanzas({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  // Doble protección: solo entran los roles con permiso 'finanzas'.
  const sesion = await getSesionServidor()
  if (!sesion) redirect('/login')
  const { permisos } = sesion

  if (!permisos.includes('finanzas')) {
    redirect('/')
  }

  const { tab } = await searchParams
  return <PantallaFinanzas permisos={permisos} tabInicial={tab} />
}
