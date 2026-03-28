import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('users')
        .addColumn('role', 'varchar(50)', (col) =>
            col.notNull().defaultTo('user')
        )
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('users')
        .dropColumn('role')
        .execute()
}
