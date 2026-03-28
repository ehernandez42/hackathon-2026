import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .createTable('password_reset_tokens')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (col) =>
            col.notNull().references('hackathon.users.id').onDelete('cascade'))
        .addColumn('token_hash', 'text', (col) => col.notNull())
        .addColumn('expires_at', 'timestamptz', (col) => col.notNull())
        .addColumn('used_at', 'timestamptz')
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('idx_password_reset_tokens_hash')
        .on('password_reset_tokens')
        .column('token_hash')
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .dropIndex('idx_password_reset_tokens_hash')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropTable('password_reset_tokens')
        .execute()
}
