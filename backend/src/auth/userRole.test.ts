import test from 'node:test'
import assert from 'node:assert/strict'
import { getPrimaryRole } from './userRole'

test('getPrimaryRole prefers admin over seller and buyer', () => {
    assert.equal(getPrimaryRole(['buyer', 'seller', 'admin']), 'admin')
})

test('getPrimaryRole returns seller when admin is absent', () => {
    assert.equal(getPrimaryRole(['buyer', 'seller']), 'seller')
})

test('getPrimaryRole falls back to buyer', () => {
    assert.equal(getPrimaryRole(['buyer']), 'buyer')
})
