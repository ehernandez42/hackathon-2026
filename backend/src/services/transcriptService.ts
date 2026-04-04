import { appDb } from '../db/index'
import type { AuctionTranscriptEntry } from '../db/types'

export async function listTranscriptEntries(roomId: string, limit = 25): Promise<AuctionTranscriptEntry[]> {
    return appDb
        .selectFrom('auction_transcript_entries')
        .selectAll()
        .where('room_id', '=', roomId)
        .orderBy('sequence_number', 'desc')
        .limit(limit)
        .execute()
        .then((entries) => entries.reverse())
}

export async function getTranscriptFullText(roomId: string): Promise<string> {
    const entries = await appDb
        .selectFrom('auction_transcript_entries')
        .select(['content'])
        .where('room_id', '=', roomId)
        .orderBy('sequence_number', 'asc')
        .execute()

    return entries.map((entry) => entry.content).join('\n')
}
