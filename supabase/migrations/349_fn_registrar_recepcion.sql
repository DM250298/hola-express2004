-- ╔════════════════════════════════════════════════════════════════════╗
-- ║  Migration 349 · fn_registrar_recepcion: recibir deja rastro de     ║
-- ║  quién y nunca deja una orden parcial                               ║
-- ║                                                                     ║
-- ║  Envoltorio de fn_recibir_pedido (167, que no se reemite), en UNA   ║
-- ║  transacción:                                                       ║
-- ║   1. recibe con la identidad de la sesión (fn_usuario_efectivo, no  ║
-- ║      el p_usuario_id que manda el cliente);                         ║
-- ║   2. anota la entrega en recepciones_pedido con las observaciones;  ║
-- ║   3. si la orden quedó "recibido en parte", la cierra con lo que    ║
-- ║      llegó (348): los faltantes salen de la orden.                  ║
-- ║  Devuelve lo mismo que fn_recibir_pedido, con es_parcial = false y  ║
-- ║  el detalle del cierre.                                             ║
-- ║                                                                     ║
-- ║  La app pasa a llamar a ésta; fn_recibir_pedido queda en la base    ║
-- ║  porque la usa el envoltorio.                                       ║
-- ║                                                                     ║
-- ║  REQUIERE 347 y 348. Ejecutar UNA sola vez, COMPLETO.               ║
-- ╚════════════════════════════════════════════════════════════════════╝

create or replace function public.fn_registrar_recepcion(
  p_pedido_id integer,
  p_proveedor_id integer,
  p_usuario_id uuid,
  p_condicion_pago_dias integer,
  p_items jsonb,
  p_no_vino jsonb default '[]'::jsonb,
  p_observaciones text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_usuario uuid := public.fn_usuario_efectivo(p_usuario_id);
  v_res jsonb;
  v_cierre jsonb := null;
  v_recepcion_id integer;
begin
  if v_usuario is null then
    raise exception 'No hay una sesión iniciada para registrar la recepción.';
  end if;

  v_res := public.fn_recibir_pedido(
    p_pedido_id, p_proveedor_id, v_usuario, p_condicion_pago_dias,
    p_items, coalesce(p_no_vino, '[]'::jsonb));

  insert into public.recepciones_pedido (pedido_id, usuario_id, tipo, observaciones)
  values (p_pedido_id, v_usuario, 'entrega', nullif(btrim(coalesce(p_observaciones, '')), ''))
  returning id into v_recepcion_id;

  if exists (select 1 from public.pedidos
              where id = p_pedido_id and estado = 'recepcion_parcial'::public.estado_pedido) then
    v_cierre := public.fn_int_cerrar_faltantes_pedido(p_pedido_id, true);
    perform public.fn_auditar(v_usuario, 'cerrar_recepcion_parcial', 'pedido', p_pedido_id,
                              v_cierre || jsonb_build_object('automatico', true));
  end if;

  return v_res || jsonb_build_object(
    'es_parcial', false, 'recepcion_id', v_recepcion_id, 'cierre', v_cierre);
end;
$$;
grant execute on function public.fn_registrar_recepcion(integer, integer, uuid, integer, jsonb, jsonb, text)
  to authenticated, service_role;

notify pgrst, 'reload schema';
