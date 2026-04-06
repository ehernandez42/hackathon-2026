import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .addColumn('seller_user_id', 'uuid', (col) =>
            col.references('hackathon.users.id').onDelete('restrict'))
        .execute()

    await sql`
        UPDATE hackathon.rooms AS r
        SET seller_user_id = owner.id
        FROM (
            SELECT id
            FROM hackathon.users
            ORDER BY
                CASE
                    WHEN role = 'seller' THEN 0
                    WHEN role = 'admin' THEN 1
                    ELSE 2
                END,
                created_at ASC
            LIMIT 1
        ) AS owner
        WHERE r.seller_user_id IS NULL
    `.execute(db)

    await sql`
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM hackathon.rooms
                WHERE seller_user_id IS NULL
            ) THEN
                RAISE EXCEPTION 'Cannot backfill rooms.seller_user_id because no users exist';
            END IF;
        END $$;
    `.execute(db)

    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .alterColumn('seller_user_id', (col) => col.setNotNull())
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('rooms_seller_user_id_created_at_idx')
        .on('rooms')
        .columns(['seller_user_id', 'created_at'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createTable('card_lots')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('room_id', 'uuid', (col) =>
            col.notNull().references('hackathon.rooms.id').onDelete('cascade'))
        .addColumn('title', 'varchar(255)', (col) => col.notNull())
        .addColumn('player_name', 'varchar(255)', (col) => col.notNull())
        .addColumn('card_set', 'varchar(255)', (col) => col.notNull())
        .addColumn('year', 'integer', (col) => col)
        .addColumn('card_number', 'varchar(64)', (col) => col)
        .addColumn('grader', 'varchar(64)', (col) => col)
        .addColumn('grade', 'varchar(64)', (col) => col)
        .addColumn('notes', 'text', (col) => col)
        .addColumn('reserve_price_cents', 'integer', (col) => col)
        .addColumn('status', 'varchar(20)', (col) =>
            col.notNull().defaultTo('draft'))
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('card_lots_room_id_created_at_idx')
        .on('card_lots')
        .columns(['room_id', 'created_at'])
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .dropIndex('card_lots_room_id_created_at_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropTable('card_lots')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropIndex('rooms_seller_user_id_created_at_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .dropColumn('seller_user_id')
        .execute()
}
