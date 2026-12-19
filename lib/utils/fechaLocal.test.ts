// Tests de aFechaLocal: una columna `date` (yyyy-MM-dd) no se corre un día.
//   npm test

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aFechaLocal } from './fechaLocal.ts'

test('una fecha yyyy-MM-dd queda en ese mismo día, en hora local', () => {
  const f = aFechaLocal('2026-12-11')
  assert.equal(f.getFullYear(), 2026)
  assert.equal(f.getMonth(), 11)
  assert.equal(f.getDate(), 11)
  assert.equal(f.getHours(), 0)
})

test('el 1 de enero no salta al año anterior', () => {
  const f = aFechaLocal('2027-01-01')
  assert.equal(f.getFullYear(), 2027)
  assert.equal(f.getDate(), 1)
})

test('un timestamp completo se interpreta igual que antes', () => {
  const iso = '2026-12-11T13:32:51Z'
  assert.equal(aFechaLocal(iso).getTime(), new Date(iso).getTime())
})

test('un Date pasa sin cambios', () => {
  const d = new Date(2026, 11, 11, 15, 30)
  assert.equal(aFechaLocal(d).getTime(), d.getTime())
})
