import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .createTable('seller_applications')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (col) =>
            col.notNull().references('hackathon.users.id').onDelete('cascade'))
        .addColumn('full_name', 'varchar(255)', (col) => col.notNull())
        .addColumn('date_of_birth', 'date', (col) => col.notNull())
        .addColumn('address_line1', 'varchar(255)', (col) => col.notNull())
        .addColumn('address_line2', 'varchar(255)', (col) => col)
        .addColumn('city', 'varchar(120)', (col) => col.notNull())
        .addColumn('state', 'varchar(120)', (col) => col.notNull())
        .addColumn('postal_code', 'varchar(40)', (col) => col.notNull())
        .addColumn('country', 'varchar(120)', (col) => col.notNull())
        .addColumn('phone', 'varchar(40)', (col) => col.notNull())
        .addColumn('attested_name', 'varchar(255)', (col) => col.notNull())
        .addColumn('accepted_terms', 'boolean', (col) => col.notNull().defaultTo(true))
        .addColumn('status', 'varchar(20)', (col) => col.notNull().defaultTo('pending'))
        .addColumn('rejection_reason', 'text', (col) => col)
        .addColumn('submitted_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addColumn('updated_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addColumn('reviewed_at', 'timestamptz', (col) => col)
        .addColumn('reviewed_by_user_id', 'uuid', (col) =>
            col.references('hackathon.users.id').onDelete('set null'))
        .addColumn('attested_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addUniqueConstraint('seller_applications_user_id_unique', ['user_id'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('seller_applications_status_idx')
        .on('seller_applications')
        .column('status')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('seller_applications_submitted_at_idx')
        .on('seller_applications')
        .column('submitted_at')
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.withSchema('hackathon').dropTable('seller_applications').execute()
}
