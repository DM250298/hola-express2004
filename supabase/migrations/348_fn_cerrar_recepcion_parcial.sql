-- ╔════════════════════════════════════════════════════════════════════╗
-- ║  Migration 348 · Cerrar una recepción parcial con lo que llegó      ║
-- ║                                                                     ║
-- ║  Decisión del dueño (2026-12-04): no tienen que quedar órdenes      ║
-- ║  "recibido en parte". Cerrar = la orden queda con lo recibido:      ║
-- ║   · renglón del que no llegó nada  → sale de la orden;              ║
-- ║   · renglón que llegó incompleto   → lo pedido baja a lo recibido;  ║
-- ║   · renglón ya facturado           → no se toca.                    ║
-- ║  Es la misma regla del "no vino" de fn_recibir_pedido (137/167),    ║
-- ║  aplicada a todos los faltantes y sin exigir una entrega nueva.     ║
-- ║  No mueve stock ni deudas: la provisoria ya vale recibido × costo.  ║
-- ║                                                                     ║
-- ║  fn_int_cerrar_faltantes_pedido: la lógica, sin permisos (la usan   ║
-- ║  también la 349 y la 350). No se expone a la app.                   ║
-- ║  fn_cerrar_recepcion_parcial: el RPC del botón "Cerrar con lo       ║
-- ║  recibido"; p_previsualizar devuelve qué se descartaría sin tocar.  ║
-- ║                                                                     ║
-- ║  REQUIERE la 347. Ejecutar UNA sola vez, COMPLETO.                  ║
-- ╚════════════════════════════════════════════════════════════════════╝

create or replace function public.fn_int_cerrar_faltantes_pedido(
  p_pedido_id integer,
  p_aplicar boolean
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  r record;
  v_eliminados jsonb := '[]'::jsonb;
  v_reducidos jsonb := '[]'::jsonb;
  v_recibido numeric;
begin
  select coalesce(sum(coalesce(cantidad_recibida, 0)), 0) into v_recibido
    from public.items_pedido where pedido_id = p_pedido_id;
  if v_recibido <= 0 then
    return jsonb_build_object('vacia', true, 'eliminados', v_eliminados, 'reducidos', v_reducidos);
  end if;

  for r in
    select ip.id, ip.producto_id, ip.cantidad_pedida,
           coalesce(ip.cantidad_recibida, 0) as recibida, pr.nombre
      from public.items_pedido ip
      join public.productos pr on pr.id = ip.producto_id
     where ip.pedido_id = p_pedido_id
       and ip.cantidad_facturada is null
       and coalesce(ip.cantidad_recibida, 0) < ip.cantidad_pedida
     order by ip.id
     for update of ip
  loop
    if r.recibida <= 0 then
      if p_aplicar then delete from public.items_pedido where id = r.id; end if;
      v_eliminados := v_eliminados || jsonb_build_object(
        'item_id', r.id, 'producto_id', r.producto_id, 'nombre', r.nombre,
        'cantidad_pedida', r.cantidad_pedida);
    else
      if p_aplicar then
        update public.items_pedido
           set cantidad_pedida = r.recibida, subtotal = r.recibida * precio_costo
         where id = r.id;
      end if;
      v_reducidos := v_reducidos || jsonb_build_object(
        'item_id', r.id, 'producto_id', r.producto_id, 'nombre', r.nombre,
        'pedida_anterior', r.cantidad_pedida, 'pedida_nueva', r.recibida);
    end if;
  end loop;

  if p_aplicar then
    update public.pedidos
       set estado = 'recibido'::public.estado_pedido,
           total = (select coalesce(sum(coalesce(cantidad_recibida, 0) * precio_costo), 0)
                      from public.items_pedido where pedido_id = p_pedido_id),
           updated_at = now()
     where id = p_pedido_id;
  end if;

  return jsonb_build_object('vacia', false, 'eliminados', v_eliminados, 'reducidos', v_reducidos);
end;
$$;
revoke all on function public.fn_int_cerrar_faltantes_pedido(integer, boolean) from public, anon, authenticated;

create or replace function public.fn_cerrar_recepcion_parcial(
  p_pedido_id integer,
  p_observaciones text default null,
  p_previsualizar boolean default false
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_usuario uuid := public.fn_usuario_efectivo(null);
  v_aplicar boolean := not coalesce(p_previsualizar, false);
  v_estado text;
  v_res jsonb;
begin
  if public.fn_rol_jwt() = 'authenticated' and not (
       (select public.fn_tiene_permiso('recepcion'))
    or (select public.fn_tiene_permiso('compras'))
    or (select public.fn_tiene_permiso('pedidos'))) then
    raise exception 'No tenés permiso para cerrar recepciones.';
  end if;

  select estado::text into v_estado from public.pedidos where id = p_pedido_id for update;
  if v_estado is null then
    raise exception 'El pedido #% no existe.', p_pedido_id;
  end if;
  if v_estado <> 'recepcion_parcial' then
    raise exception 'El pedido #% no está recibido en parte (estado actual: %).', p_pedido_id, v_estado;
  end if;

  v_res := public.fn_int_cerrar_faltantes_pedido(p_pedido_id, v_aplicar);
  if (v_res->>'vacia')::boolean then
    raise exception 'De esta orden no se recibió nada: cancelala en vez de cerrarla.';
  end if;
  if not v_aplicar then return v_res; end if;

  insert into public.recepciones_pedido (pedido_id, usuario_id, tipo, observaciones)
  values (p_pedido_id, v_usuario, 'cierre', nullif(btrim(coalesce(p_observaciones, '')), ''));

  perform public.fn_auditar(v_usuario, 'cerrar_recepcion_parcial', 'pedido', p_pedido_id, v_res);
  return v_res;
end;
$$;
grant execute on function public.fn_cerrar_recepcion_parcial(integer, text, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
