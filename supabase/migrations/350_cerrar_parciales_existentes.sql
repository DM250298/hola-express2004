-- ╔════════════════════════════════════════════════════════════════════╗
-- ║  Migration 350 · Cerrar las órdenes "recibido en parte" que hay hoy ║
-- ║                                                                     ║
-- ║  Decisión del dueño (2026-12-04): no quedan órdenes parciales. Cada ║
-- ║  una se cierra con lo que llegó (regla de la 348): lo que no llegó  ║
-- ║  sale de la orden, lo incompleto baja a lo recibido. No mueve stock ║
-- ║  ni deudas. Queda anotado en recepciones_pedido (tipo cierre, sin   ║
-- ║  usuario) y en auditoría.                                           ║
-- ║                                                                     ║
-- ║  Las parciales de las que no se recibió nada NO se tocan: aparecen  ║
-- ║  en Messages para cancelarlas o recibirlas a mano.                  ║
-- ║                                                                     ║
-- ║  ANTES de correrla, mirar qué va a cerrar con                       ║
-- ║  supabase/scripts/350_vista_previa_parciales.sql.                   ║
-- ║                                                                     ║
-- ║  REQUIERE 347 y 348. Ejecutar UNA sola vez, COMPLETO.               ║
-- ╚════════════════════════════════════════════════════════════════════╝

do $$
declare
  r record;
  v_res jsonb;
  v_cerradas integer := 0;
  v_salteadas integer := 0;
begin
  for r in
    select id from public.pedidos
     where estado = 'recepcion_parcial'::public.estado_pedido
     order by id for update
  loop
    v_res := public.fn_int_cerrar_faltantes_pedido(r.id, true);
    if (v_res->>'vacia')::boolean then
      v_salteadas := v_salteadas + 1;
      raise notice 'Orden #% sin nada recibido: no se cerró (cancelarla o recibirla).', r.id;
      continue;
    end if;
    insert into public.recepciones_pedido (pedido_id, usuario_id, tipo, observaciones)
    values (r.id, null, 'cierre', 'Cierre automático de órdenes parciales (mig 350)');
    perform public.fn_auditar(null, 'cerrar_recepcion_parcial', 'pedido', r.id,
                              v_res || jsonb_build_object('migracion', 350));
    v_cerradas := v_cerradas + 1;
  end loop;
  raise notice '✔ Órdenes parciales cerradas: %  ·  sin tocar (nada recibido): %', v_cerradas, v_salteadas;
end $$;

notify pgrst, 'reload schema';
