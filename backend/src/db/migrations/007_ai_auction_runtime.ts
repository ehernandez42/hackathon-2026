import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .addColumn('title', 'varchar(255)', (col) => col.notNull().defaultTo('Mystery Item'))
        .addColumn('description', 'text', (col) => col.notNull().defaultTo('A rare and valuable item up for auction.'))
        .addColumn('starting_price_cents', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('current_price_cents', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('reserve_price_cents', 'integer', (col) => col)
        .addColumn('bid_count', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('end_time', 'timestamptz', (col) => col)
        .addColumn('updated_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .addColumn('last_bid_at', 'timestamptz', (col) => col)
        .addColumn('next_transcript_sequence', 'integer', (col) => col.notNull().defaultTo(1))
        .execute()

    await db.schema
        .withSchema('hackathon')
        .alterTable('bids')
        .addColumn('amount_cents', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('status', 'varchar(20)', (col) => col.notNull().defaultTo('valid'))
        .execute()

    await sql`
        UPDATE hackathon.bids
        SET
            amount_cents = ROUND(amount * 100)::integer,
            status = CASE
                WHEN is_valid THEN 'valid'
                ELSE 'outbid'
            END
    `.execute(db)

    await sql`
        UPDATE hackathon.rooms AS r
        SET
            current_price_cents = COALESCE((
                SELECT MAX(b.amount_cents)
                FROM hackathon.bids AS b
                WHERE b.room_id = r.id AND b.status = 'valid'
            ), r.starting_price_cents),
            bid_count = COALESCE((
                SELECT COUNT(*)
                FROM hackathon.bids AS b
                WHERE b.room_id = r.id
            ), 0),
            last_bid_at = (
                SELECT MAX(b.created_at)
                FROM hackathon.bids AS b
                WHERE b.room_id = r.id
            ),
            updated_at = now()
    `.execute(db)

    await sql`
        UPDATE hackathon.rooms
        SET end_time = now() + interval '120 seconds'
        WHERE status = 'active' AND end_time IS NULL
    `.execute(db)

    await db.schema
        .withSchema('hackathon')
        .createTable('auction_transcript_entries')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('room_id', 'uuid', (col) =>
            col.notNull().references('hackathon.rooms.id').onDelete('cascade'))
        .addColumn('entry_type', 'varchar(32)', (col) => col.notNull())
        .addColumn('content', 'text', (col) => col.notNull())
        .addColumn('audio_url', 'text', (col) => col)
        .addColumn('sequence_number', 'integer', (col) => col.notNull())
        .addColumn('metadata', 'jsonb', (col) => col.notNull().defaultTo(sql`'{}'::jsonb`))
        .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .addUniqueConstraint('auction_transcript_entries_room_id_sequence_number_unique', ['room_id', 'sequence_number'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('auction_transcript_entries_room_id_created_at_idx')
        .on('auction_transcript_entries')
        .columns(['room_id', 'created_at'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('rooms_end_time_idx')
        .on('rooms')
        .column('end_time')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('bids_room_id_status_created_at_idx')
        .on('bids')
        .columns(['room_id', 'status', 'created_at'])
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .dropIndex('bids_room_id_status_created_at_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropIndex('rooms_end_time_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropIndex('auction_transcript_entries_room_id_created_at_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropTable('auction_transcript_entries')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .alterTable('bids')
        .dropColumn('status')
        .dropColumn('amount_cents')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .dropColumn('next_transcript_sequence')
        .dropColumn('last_bid_at')
        .dropColumn('updated_at')
        .dropColumn('end_time')
        .dropColumn('bid_count')
        .dropColumn('reserve_price_cents')
        .dropColumn('current_price_cents')
        .dropColumn('starting_price_cents')
        .dropColumn('description')
        .dropColumn('title')
        .execute()
}
