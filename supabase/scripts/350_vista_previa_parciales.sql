-- Vista previa de la migración 350: qué órdenes "recibido en parte" se van a
-- cerrar y qué renglones salen o se achican. Solo lee, no cambia nada.
select p.id as orden,
       pv.nombre as proveedor,
       pr.nombre as producto,
       ip.cantidad_pedida as pedido,
       coalesce(ip.cantidad_recibida, 0) as recibido,
       case
         when ip.cantidad_facturada is not null then 'no se toca (facturado)'
         when coalesce(ip.cantidad_recibida, 0) <= 0 then 'SALE de la orden'
         when coalesce(ip.cantidad_recibida, 0) < ip.cantidad_pedida then 'lo pedido baja a lo recibido'
         else 'queda igual'
       end as que_pasa
  from public.pedidos p
  join public.proveedores pv on pv.id = p.proveedor_id
  join public.items_pedido ip on ip.pedido_id = p.id
  join public.productos pr on pr.id = ip.producto_id
 where p.estado = 'recepcion_parcial'
 order by p.id, ip.id;
