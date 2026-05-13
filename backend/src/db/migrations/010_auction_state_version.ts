import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .addColumn('state_version', 'integer', (col) => col.notNull().defaultTo(0))
        .execute()

    await sql`
        UPDATE hackathon.rooms
        SET state_version = CASE
            WHEN status = 'active' OR status = 'closed' OR bid_count > 0 THEN GREATEST(bid_count, 1)
            ELSE 0
        END
    `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('rooms')
        .dropColumn('state_version')
        .execute()
}
