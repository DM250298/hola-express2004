// Tests de la ficha de combos (stock armable, cobertura, ventas).
//   npm test

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coberturaCombo, combosArmables, mapearVentasDeProducto } from './combo.ts'

test('cajón de 8: 78 gaseosas arman 9 cajones', () => {
  assert.equal(
    combosArmables([{ cantidad: 8, stock_actual: 78, controlar_stock: true }]),
    9
  )
})

test('manda el componente que menos alcanza', () => {
  assert.equal(
    combosArmables([
      { cantidad: 1, stock_actual: 20, controlar_stock: true },
      { cantidad: 1, stock_actual: 3, controlar_stock: true },
    ]),
    3
  )
})

test('stock negativo en un componente da 0, no negativo', () => {
  assert.equal(
    combosArmables([{ cantidad: 8, stock_actual: -10, controlar_stock: true }]),
    0
  )
})

test('componentes sin control de stock no limitan', () => {
  assert.equal(
    combosArmables([
      { cantidad: 1, stock_actual: 0, controlar_stock: false },
      { cantidad: 2, stock_actual: 10, controlar_stock: true },
    ]),
    5
  )
  assert.equal(
    combosArmables([{ cantidad: 1, stock_actual: 0, controlar_stock: false }]),
    null
  )
})

test('cobertura con el stock armable', () => {
  assert.equal(coberturaCombo(9, 2.714), 3.3)
  assert.equal(coberturaCombo(0, 2.714), 0)
  assert.equal(coberturaCombo(9, 0), null)
  assert.equal(coberturaCombo(null, 2), null)
})

test('ventas: numeric como texto y subtotal faltante', () => {
  const [a, b] = mapearVentasDeProducto([
    {
      id: 1,
      venta_id: 30130,
      cantidad: '2.000',
      precio_unitario: '19000',
      subtotal: '38000',
      ventas: { id: 30130, fecha: '2026-12-19T17:42:37Z', estado: 'completada' },
    },
    {
      id: 2,
      venta_id: 30131,
      cantidad: 1,
      precio_unitario: 19000,
      subtotal: null,
      ventas: { id: 30131, fecha: '2026-12-19T18:00:00Z', estado: 'anulada' },
    },
  ])
  assert.equal(a.cantidad, 2)
  assert.equal(a.subtotal, 38000)
  assert.equal(b.subtotal, 19000)
  assert.equal(b.estado, 'anulada')
})
