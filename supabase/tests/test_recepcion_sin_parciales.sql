-- ╔════════════════════════════════════════════════════════════════════╗
-- ║  PRUEBA · Recepción sin órdenes parciales (migs 347–349)            ║
-- ║                                                                     ║
-- ║  Pegar entero en el SQL Editor, DESPUÉS de correr 347, 348 y 349.   ║
-- ║  Cubre: recibir con faltantes cierra la orden sola y anota quién    ║
-- ║  recibió y la observación; la vista previa del cierre no escribe;   ║
-- ║  cerrar una parcial saca lo que no llegó y achica lo incompleto;    ║
-- ║  una parcial sin nada recibido se rechaza; una orden que no está    ║
-- ║  parcial se rechaza.                                                ║
-- ║  Usa un usuario, un proveedor y 3 productos existentes; crea sus    ║
-- ║  propias órdenes. Termina en ROLLBACK: no deja nada.                ║
-- ║  Si pasa, la última línea de Messages dice                          ║
-- ║  "✔✔✔ RECEPCION SIN PARCIALES OK".                                  ║
-- ╚════════════════════════════════════════════════════════════════════╝
begin;

do $$
declare
  v_usuario uuid;
  v_prov integer;
  v_p integer[];
  v_ped integer;
  v_i1 integer; v_i2 integer; v_i3 integer;
  v_stock numeric;
  v_res jsonb;
  v_n integer;
  v_rec record;
  choco boolean;
begin
  if to_regclass('public.recepciones_pedido') is null then
    raise exception 'FALLO 0a: falta recepciones_pedido (correr la 347)';
  end if;
  if to_regprocedure('public.fn_cerrar_recepcion_parcial(integer, text, boolean)') is null then
    raise exception 'FALLO 0b: falta fn_cerrar_recepcion_parcial (correr la 348)';
  end if;
  if to_regprocedure('public.fn_registrar_recepcion(integer, integer, uuid, integer, jsonb, jsonb, text)') is null then
    raise exception 'FALLO 0c: falta fn_registrar_recepcion (correr la 349)';
  end if;

  select id into v_usuario from public.usuarios order by created_at limit 1;
  select id into v_prov from public.proveedores order by id limit 1;
  select array_agg(id) into v_p from (
    select id from public.productos
     where codigo_barras not like 'HEX-%' order by id limit 3) x;
  if v_usuario is null or v_prov is null or coalesce(array_length(v_p, 1), 0) < 3 then
    raise exception 'Hacen falta un usuario, un proveedor y 3 productos con código para probar';
  end if;

  -- ── 1. Recibir con faltantes: la orden se cierra sola ────────────────
  insert into public.pedidos (proveedor_id, usuario_id, estado, total)
  values (v_prov, v_usuario, 'enviado', 3000) returning id into v_ped;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, precio_costo, subtotal)
  values (v_ped, v_p[1], 10, 100, 1000) returning id into v_i1;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, precio_costo, subtotal)
  values (v_ped, v_p[2], 10, 100, 1000) returning id into v_i2;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, precio_costo, subtotal)
  values (v_ped, v_p[3], 10, 100, 1000) returning id into v_i3;
  select stock_actual into v_stock from public.productos where id = v_p[2];

  v_res := public.fn_registrar_recepcion(
    v_ped, v_prov, v_usuario, 30,
    jsonb_build_array(
      jsonb_build_object('item_id', v_i1, 'producto_id', v_p[1], 'cantidad_recibida', 10, 'precio_costo', 100),
      jsonb_build_object('item_id', v_i2, 'producto_id', v_p[2], 'cantidad_recibida', 4, 'precio_costo', 100)),
    '[]'::jsonb, '  Vino una caja golpeada  ');

  if (select estado::text from public.pedidos where id = v_ped) <> 'recibido' then
    raise exception 'FALLO 1a: la orden quedó parcial';
  end if;
  if (v_res->>'es_parcial')::boolean then raise exception 'FALLO 1b: es_parcial debería ser false'; end if;
  if exists (select 1 from public.items_pedido where id = v_i3) then
    raise exception 'FALLO 1c: el renglón que no llegó sigue en la orden';
  end if;
  if (select cantidad_pedida from public.items_pedido where id = v_i2) <> 4 then
    raise exception 'FALLO 1d: lo pedido del renglón incompleto no bajó a lo recibido';
  end if;
  if (select total from public.pedidos where id = v_ped) <> 1400 then
    raise exception 'FALLO 1e: total de la orden mal';
  end if;
  if (select stock_actual from public.productos where id = v_p[2]) <> v_stock + 4 then
    raise exception 'FALLO 1f: el stock no subió lo recibido';
  end if;
  select * into v_rec from public.recepciones_pedido where pedido_id = v_ped;
  if v_rec.usuario_id is distinct from v_usuario or v_rec.tipo <> 'entrega'
     or v_rec.observaciones <> 'Vino una caja golpeada' then
    raise exception 'FALLO 1g: la entrega no quedó anotada con usuario y observación';
  end if;
  if (select coalesce(sum(monto), 0) from public.cuentas_a_pagar where pedido_id = v_ped) <> 1400 then
    raise exception 'FALLO 1h: la deuda provisoria no vale lo recibido';
  end if;

  -- ── 2. Una parcial que ya existe: vista previa y cierre ──────────────
  insert into public.pedidos (proveedor_id, usuario_id, estado, total)
  values (v_prov, v_usuario, 'enviado', 3000) returning id into v_ped;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, cantidad_recibida, precio_costo, subtotal)
  values (v_ped, v_p[1], 10, 10, 100, 1000) returning id into v_i1;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, cantidad_recibida, precio_costo, subtotal)
  values (v_ped, v_p[2], 10, 6, 100, 600) returning id into v_i2;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, precio_costo, subtotal)
  values (v_ped, v_p[3], 8, 0, 0) returning id into v_i3;
  update public.pedidos set estado = 'recepcion_parcial' where id = v_ped;

  v_res := public.fn_cerrar_recepcion_parcial(v_ped, null, true);
  if jsonb_array_length(v_res->'eliminados') <> 1 or jsonb_array_length(v_res->'reducidos') <> 1 then
    raise exception 'FALLO 2a: vista previa mal: %', v_res;
  end if;
  if (select estado::text from public.pedidos where id = v_ped) <> 'recepcion_parcial'
     or not exists (select 1 from public.items_pedido where id = v_i3) then
    raise exception 'FALLO 2b: la vista previa escribió';
  end if;

  v_res := public.fn_cerrar_recepcion_parcial(v_ped, 'El proveedor no trae más ese producto');
  if (select estado::text from public.pedidos where id = v_ped) <> 'recibido' then
    raise exception 'FALLO 2c: no quedó recibida';
  end if;
  select count(*) into v_n from public.items_pedido where pedido_id = v_ped;
  if v_n <> 2 or (select cantidad_pedida from public.items_pedido where id = v_i2) <> 6 then
    raise exception 'FALLO 2d: renglones mal después del cierre';
  end if;
  if (select total from public.pedidos where id = v_ped) <> 1600 then
    raise exception 'FALLO 2e: total mal después del cierre';
  end if;
  if not exists (select 1 from public.recepciones_pedido
                  where pedido_id = v_ped and tipo = 'cierre'
                    and observaciones = 'El proveedor no trae más ese producto') then
    raise exception 'FALLO 2f: el cierre no quedó anotado';
  end if;
  if not exists (select 1 from public.auditoria
                  where accion = 'cerrar_recepcion_parcial' and entidad_id = v_ped) then
    raise exception 'FALLO 2g: el cierre no quedó en auditoría';
  end if;

  -- ── 3. Cerrar una orden que ya no está parcial se rechaza ────────────
  choco := false;
  begin
    perform public.fn_cerrar_recepcion_parcial(v_ped);
  exception when others then choco := sqlerrm like '%no está recibido en parte%';
    if not choco then raise; end if;
  end;
  if not choco then raise exception 'FALLO 3: cerró una orden que no estaba parcial'; end if;

  -- ── 4. Parcial sin nada recibido: se rechaza y no cambia ─────────────
  insert into public.pedidos (proveedor_id, usuario_id, estado, total)
  values (v_prov, v_usuario, 'enviado', 0) returning id into v_ped;
  insert into public.items_pedido (pedido_id, producto_id, cantidad_pedida, cantidad_recibida, precio_costo, subtotal)
  values (v_ped, v_p[1], 5, 0, 100, 0);
  update public.pedidos set estado = 'recepcion_parcial' where id = v_ped;
  choco := false;
  begin
    perform public.fn_cerrar_recepcion_parcial(v_ped);
  exception when others then choco := sqlerrm like '%no se recibió nada%';
    if not choco then raise; end if;
  end;
  if not choco then raise exception 'FALLO 4a: cerró una orden sin nada recibido'; end if;
  if not exists (select 1 from public.items_pedido where pedido_id = v_ped) then
    raise exception 'FALLO 4b: borró los renglones de una orden sin nada recibido';
  end if;

  raise notice '✔✔✔ RECEPCION SIN PARCIALES OK';
end $$;

rollback;
