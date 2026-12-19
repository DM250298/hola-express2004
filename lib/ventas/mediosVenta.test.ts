// Tests de los medios de pago por línea de una venta.
//   npm test

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { esMixta, montoDelMedio, pagosDeVenta, totalesPorMedio } from './mediosVenta.ts'

const mixta = {
  total: 10000,
  medio_pago: 'efectivo',
  pagos: [
    { medio_pago: 'efectivo', monto: 6000 },
    { medio_pago: 'mp2_qr', monto: 4000 },
  ],
}

test('una venta mixta no cuenta entera como efectivo', () => {
  assert.equal(montoDelMedio(mixta, 'efectivo'), 6000)
  assert.equal(montoDelMedio(mixta, 'mp2_qr'), 4000)
  assert.equal(montoDelMedio(mixta, 'mp2_debito'), 0)
  assert.equal(esMixta(mixta), true)
})

test('una venta sin líneas cuenta entera en su medio principal', () => {
  const vieja = { total: 500, medio_pago: 'efectivo', pagos: [] }
  assert.deepEqual(pagosDeVenta(vieja), [{ medio_pago: 'efectivo', monto: 500 }])
  assert.equal(esMixta(vieja), false)
})

test('dos líneas del mismo medio no la vuelven mixta', () => {
  const v = {
    total: 300,
    medio_pago: 'efectivo',
    pagos: [
      { medio_pago: 'efectivo', monto: 100 },
      { medio_pago: 'efectivo', monto: 200 },
    ],
  }
  assert.equal(esMixta(v), false)
  assert.equal(montoDelMedio(v, 'efectivo'), 300)
})

test('los totales por medio suman lo cobrado por cada medio', () => {
  const simple = { total: 2000, medio_pago: 'mp2_qr', pagos: [{ medio_pago: 'mp2_qr', monto: 2000 }] }
  const r = totalesPorMedio([mixta, simple])
  assert.deepEqual(r, {
    efectivo: { total: 6000, cantidad: 1 },
    mp2_qr: { total: 6000, cantidad: 2 },
  })
  const suma = Object.values(r).reduce((a, x) => a + x.total, 0)
  assert.equal(suma, 12000)
})
