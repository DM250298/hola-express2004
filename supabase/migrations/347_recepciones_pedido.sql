-- ╔════════════════════════════════════════════════════════════════════╗
-- ║  Migration 347 · recepciones_pedido: quién recibió cada entrega    ║
-- ║  y qué observó                                                      ║
-- ║                                                                     ║
-- ║  Hasta acá el que recibía una orden solo quedaba en                 ║
-- ║  movimientos_stock.usuario_id y ninguna pantalla lo mostraba. Esta  ║
-- ║  tabla guarda UNA FILA POR ENTREGA (o por cierre de una parcial):   ║
-- ║  usuario, fecha y las observaciones que escribe quien recibe para   ║
-- ║  quien después carga la factura.                                    ║
-- ║                                                                     ║
-- ║  Solo lectura para la app: escriben los RPC de las 348 y 349.       ║
-- ║  El histórico se completa desde movimientos_stock (cada llamada a   ║
-- ║  fn_recibir_pedido comparte created_at = inicio de la transacción). ║
-- ║                                                                     ║
-- ║  Ejecutar UNA sola vez, COMPLETO.                                   ║
-- ╚════════════════════════════════════════════════════════════════════╝

create table if not exists public.recepciones_pedido (
  id            serial primary key,
  pedido_id     integer not null references public.pedidos(id) on delete cascade,
  -- NULL = cierre hecho por el sistema (mig 350) o usuario sin dato.
  usuario_id    uuid references public.usuarios(id),
  tipo          text not null default 'entrega' check (tipo in ('entrega', 'cierre')),
  observaciones text,
  created_at    timestamptz not null default now()
);
create index if not exists idx_recepciones_pedido_pedido
  on public.recepciones_pedido(pedido_id, created_at);

comment on table public.recepciones_pedido is
  'Una fila por entrega recibida de una orden (tipo entrega) o por cierre de una recepción parcial (tipo cierre). Escriben solo fn_registrar_recepcion y fn_cerrar_recepcion_parcial.';

alter table public.recepciones_pedido enable row level security;
drop policy if exists recepciones_pedido_lectura on public.recepciones_pedido;
create policy recepciones_pedido_lectura on public.recepciones_pedido
  for select to authenticated using (true);
revoke insert, update, delete on public.recepciones_pedido from authenticated, anon;
grant select on public.recepciones_pedido to authenticated;

-- ── Histórico: una fila por (orden, usuario, momento) ──────────────────
insert into public.recepciones_pedido (pedido_id, usuario_id, tipo, created_at)
select m.referencia_id, m.usuario_id, 'entrega', m.created_at
  from public.movimientos_stock m
  join public.pedidos p on p.id = m.referencia_id
 where m.tipo = 'entrada'
   and m.nota = 'Recepción de pedido #' || m.referencia_id
   and p.estado in ('recibido', 'recepcion_parcial')
   and not exists (select 1 from public.recepciones_pedido r where r.pedido_id = m.referencia_id)
 group by m.referencia_id, m.usuario_id, m.created_at;

notify pgrst, 'reload schema';
