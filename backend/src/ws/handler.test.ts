import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTranscriptCatchUpMessages, describeLot, toFrontendStatus, toNarrationAudioReadyMessage, toNarrationReadyMessage, toRoomAudioMessage } from './handler'
import type { AuctionTranscriptEntry } from '../db/types'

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

test('toNarrationReadyMessage shapes live narration payloads for clients', () => {
    assert.deepEqual(
        toNarrationReadyMessage({
            roomId: 'room-1',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
        }),
        {
            type: 'narration_ready',
            roomId: 'room-1',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
        },
    )
})

test('toNarrationAudioReadyMessage shapes audio-ready narration payloads for clients', () => {
    assert.deepEqual(
        toNarrationAudioReadyMessage({
            roomId: 'room-1',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
            audioUrl: 'http://localhost/audio/entry-1.mp3',
        }),
        {
            type: 'narration_audio_ready',
            roomId: 'room-1',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
            audioUrl: 'http://localhost/audio/entry-1.mp3',
        },
    )
})

test('toRoomAudioMessage shapes generic room audio payloads for clients', () => {
    assert.deepEqual(
        toRoomAudioMessage({
            roomId: 'room-1',
            audioUrl: 'http://localhost/audio/entry-1.mp3',
            audioKind: 'narration',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
        }),
        {
            type: 'room_audio',
            roomId: 'room-1',
            audioUrl: 'http://localhost/audio/entry-1.mp3',
            audioKind: 'narration',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 4,
            entryType: 'going_once',
            text: 'Going once at $120.',
        },
    )
})

test('buildTranscriptCatchUpMessages replays text first and audio when available', () => {
    const transcript = [
        {
            id: 'entry-1',
            room_id: 'room-1',
            entry_type: 'bid_burst',
            content: 'Alice leads at $100.',
            audio_url: null,
            sequence_number: 1,
            metadata: {},
            created_at: new Date('2026-04-10T12:00:00Z'),
        },
        {
            id: 'entry-2',
            room_id: 'room-1',
            entry_type: 'going_once',
            content: 'Going once at $110.',
            audio_url: 'http://localhost/audio/entry-2.mp3',
            sequence_number: 2,
            metadata: {},
            created_at: new Date('2026-04-10T12:00:01Z'),
        },
    ] satisfies AuctionTranscriptEntry[]

    assert.deepEqual(buildTranscriptCatchUpMessages('room-1', transcript), [
        {
            type: 'narration_ready',
            roomId: 'room-1',
            transcriptEntryId: 'entry-1',
            sequenceNumber: 1,
            entryType: 'bid_burst',
            text: 'Alice leads at $100.',
        },
        {
            type: 'narration_ready',
            roomId: 'room-1',
            transcriptEntryId: 'entry-2',
            sequenceNumber: 2,
            entryType: 'going_once',
            text: 'Going once at $110.',
        },
        {
            type: 'narration_audio_ready',
            roomId: 'room-1',
            transcriptEntryId: 'entry-2',
            sequenceNumber: 2,
            entryType: 'going_once',
            text: 'Going once at $110.',
            audioUrl: 'http://localhost/audio/entry-2.mp3',
        },
        {
            type: 'room_audio',
            roomId: 'room-1',
            audioUrl: 'http://localhost/audio/entry-2.mp3',
            audioKind: 'narration',
            transcriptEntryId: 'entry-2',
            sequenceNumber: 2,
            entryType: 'going_once',
            text: 'Going once at $110.',
        },
    ])
})
