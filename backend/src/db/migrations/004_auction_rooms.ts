import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .createTable('rooms')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('status', 'varchar(20)', (col) =>
            col.notNull().defaultTo('waiting'))
        .addColumn('first_bid_at', 'timestamptz', (col) => col)
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addColumn('closed_at', 'timestamptz', (col) => col)
        .addColumn('winner_participant_id', 'uuid', (col) => col)
        .addColumn('winning_bid_id', 'uuid', (col) => col)
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createTable('participants')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('room_id', 'uuid', (col) =>
            col.notNull().references('hackathon.rooms.id').onDelete('cascade'))
        .addColumn('user_id', 'uuid', (col) =>
            col.notNull().references('hackathon.users.id').onDelete('cascade'))
        .addColumn('screen_name', 'varchar(100)', (col) => col.notNull())
        .addColumn('paddle_number', 'integer', (col) => col.notNull())
        .addColumn('joined_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addColumn('is_active', 'boolean', (col) => col.notNull().defaultTo(true))
        .addUniqueConstraint('participants_room_id_user_id_unique', ['room_id', 'user_id'])
        .addUniqueConstraint('participants_room_id_paddle_number_unique', ['room_id', 'paddle_number'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createTable('bids')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('room_id', 'uuid', (col) =>
            col.notNull().references('hackathon.rooms.id').onDelete('cascade'))
        .addColumn('participant_id', 'uuid', (col) =>
            col.notNull().references('hackathon.participants.id').onDelete('cascade'))
        .addColumn('amount', sql`decimal(12,2)`, (col) => col.notNull())
        .addColumn('source', 'varchar(20)', (col) => col.notNull())
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addColumn('is_valid', 'boolean', (col) => col.notNull().defaultTo(true))
        .execute()

    // Deferred FKs on rooms pointing to participants and bids
    await sql`
        ALTER TABLE hackathon.rooms
        ADD CONSTRAINT rooms_winner_participant_id_fkey
            FOREIGN KEY (winner_participant_id) REFERENCES hackathon.participants(id),
        ADD CONSTRAINT rooms_winning_bid_id_fkey
            FOREIGN KEY (winning_bid_id) REFERENCES hackathon.bids(id)
    `.execute(db)

    await db.schema
        .withSchema('hackathon')
        .createIndex('rooms_status_idx')
        .on('rooms')
        .column('status')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('bids_room_id_idx')
        .on('bids')
        .column('room_id')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('bids_participant_id_idx')
        .on('bids')
        .column('participant_id')
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.withSchema('hackathon').dropTable('bids').execute()
    await db.schema.withSchema('hackathon').dropTable('participants').execute()
    await db.schema.withSchema('hackathon').dropTable('rooms').execute()
}
