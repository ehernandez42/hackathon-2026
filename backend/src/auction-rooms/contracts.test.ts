import test from 'node:test'
import assert from 'node:assert/strict'
import type { CardLot, Room } from '../db/types'
import { chooseNextStep, isSellerCapable } from './contracts'

function makeRoom(status: Room['status']): Room {
    return {
        id: '00000000-0000-0000-0000-000000000001',
        seller_user_id: '00000000-0000-0000-0000-000000000002',
        status,
        state_version: 0,
        title: 'Auction',
        description: '',
        starting_price_cents: 1000,
        current_price_cents: 1000,
        reserve_price_cents: null,
        bid_count: 0,
        end_time: null,
        updated_at: new Date('2026-04-07T00:00:00.000Z'),
        last_bid_at: null,
        next_transcript_sequence: 1,
        first_bid_at: null,
        created_at: new Date('2026-04-07T00:00:00.000Z'),
        closed_at: null,
        winner_participant_id: null,
        winning_bid_id: null,
    }
}

function makeLot(): CardLot {
    return {
        id: '00000000-0000-0000-0000-000000000003',
        room_id: '00000000-0000-0000-0000-000000000001',
        title: 'Lot',
        player_name: 'Player',
        card_set: 'Set',
        year: 2024,
        card_number: null,
        grader: null,
        grade: null,
        notes: null,
        reserve_price_cents: null,
        status: 'queued',
        created_at: new Date('2026-04-07T00:00:00.000Z'),
    }
}

test('chooseNextStep requires lots before activation', () => {
    assert.equal(chooseNextStep(makeRoom('waiting'), []), 'add_lots')
    assert.equal(chooseNextStep(makeRoom('waiting'), [makeLot()]), 'activate_room')
})

test('chooseNextStep reflects active and closed workflow phases', () => {
    assert.equal(chooseNextStep(makeRoom('active'), [makeLot()]), 'close_room')
    assert.equal(chooseNextStep(makeRoom('closed'), [makeLot()]), 'view_logs')
})

test('isSellerCapable accepts seller and admin only', () => {
    assert.equal(isSellerCapable(['seller']), true)
    assert.equal(isSellerCapable(['admin']), true)
    assert.equal(isSellerCapable(['buyer']), false)
})
