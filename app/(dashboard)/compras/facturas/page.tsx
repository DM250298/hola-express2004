import { redirect } from 'next/navigation'
import { getSesionServidor } from '@/lib/sesionServidor'
import { PortalFacturas } from '@/components/facturas/PortalFacturas'

export const metadata = {
  title: 'Facturas de proveedores — ¡Hola! Express',
}

/**
 * Portal único de facturas de proveedores (Compras › Facturas de proveedores).
 * El middleware deja pasar a /compras con compras/pedidos/recepcion, pero las
 * deudas y las facturas están gateadas por RLS a `finanzas`: acá se exige.
 */
export default async function PaginaFacturasProveedores({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>
}) {
  const sesion = await getSesionServidor()
  if (!sesion) redirect('/login')
  const { rol, permisos } = sesion

  if (rol !== 'admin' && !permisos.includes('finanzas')) redirect('/compras')

  const { estado } = await searchParams
  return <PortalFacturas estadoInicial={estado} />
}
