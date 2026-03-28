import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema.createSchema('hackathon').ifNotExists().execute()
    await db.schema
        .withSchema('hackathon')
        .createTable('users')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('email', 'varchar(255)', (col) => col.unique().notNull())
        .addColumn('password_hash', 'text', (col) => col.notNull())
        .addColumn('name', 'varchar(255)', (col) => col.notNull())
        .addColumn('created_at', 'timestamptz', (col) =>
            col.defaultTo(sql`now()`).notNull()
        )
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.withSchema('hackathon').dropTable('users').execute()
    await db.schema.dropSchema('hackathon').cascade().execute();
}