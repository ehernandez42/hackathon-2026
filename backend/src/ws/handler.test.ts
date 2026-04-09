import test from 'node:test'
import assert from 'node:assert/strict'
import { describeLot, toFrontendStatus } from './handler'

test('toFrontendStatus maps closed rooms to ended for the frontend reducer', () => {
    assert.equal(toFrontendStatus('waiting'), 'waiting')
    assert.equal(toFrontendStatus('active'), 'active')
    assert.equal(toFrontendStatus('closed'), 'ended')
})

test('describeLot builds a readable frontend item description', () => {
    assert.equal(
        describeLot({
            player_name: 'Ken Griffey Jr.',
            card_set: 'Upper Deck',
            year: 1989,
            card_number: '1',
            grader: 'PSA',
            grade: '10',
            notes: 'Rookie card',
        }),
        '1989 • Ken Griffey Jr. • Upper Deck • #1 • PSA 10 • Rookie card',
    )
})
