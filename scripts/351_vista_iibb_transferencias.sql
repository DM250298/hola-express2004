-- Solo lectura. Lista el IIBB que el sistema descontó en ventas cobradas por
-- Transferencia antes de la migración 351 (MP no retiene IIBB ahí).
-- Sirve para comparar con los ajustes que ya se hicieron a mano: NO corrige nada.
-- Cambiar la fecha de inicio si hace falta.
select
  v.id                                   as venta_id,
  v.fecha::date                          as fecha,
  pv.monto                               as cobrado_por_transferencia,
  round(pv.monto * c.retencion_iibb_porcentaje) / 100 as iibb_calculado,
  c.nombre                               as cuenta
from public.pagos_venta pv
join public.ventas v       on v.id = pv.venta_id
join public.medios_pago mp on mp.codigo = pv.medio_pago
join public.cuentas c      on c.id = mp.cuenta_id
where pv.medio_pago = 'transferencia'
  and v.estado = 'completada'
  and v.fecha >= '2026-12-01'
  and exists (
    select 1 from public.movimientos_cuenta m
    where m.referencia_tipo = 'venta' and m.referencia_id = v.id and m.categoria = 'iibb'
  )
order by v.id;
