import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .createTable('roles')
        .addColumn('id', 'uuid', (col) =>
            col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('name', 'varchar(50)', (col) => col.notNull().unique())
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createTable('user_roles')
        .addColumn('user_id', 'uuid', (col) =>
            col.notNull().references('hackathon.users.id').onDelete('cascade'))
        .addColumn('role_id', 'uuid', (col) =>
            col.notNull().references('hackathon.roles.id').onDelete('restrict'))
        .addColumn('created_at', 'timestamptz', (col) =>
            col.notNull().defaultTo(sql`now()`))
        .addPrimaryKeyConstraint('user_roles_pkey', ['user_id', 'role_id'])
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('user_roles_user_id_idx')
        .on('user_roles')
        .column('user_id')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .createIndex('user_roles_role_id_idx')
        .on('user_roles')
        .column('role_id')
        .execute()

    await sql`
        INSERT INTO hackathon.roles (name)
        VALUES ('buyer'), ('seller'), ('admin')
    `.execute(db)

    await sql`
        INSERT INTO hackathon.user_roles (user_id, role_id)
        SELECT u.id, r.id
        FROM hackathon.users u
        JOIN hackathon.roles r ON r.name = u.role
    `.execute(db)

    await db.schema
        .withSchema('hackathon')
        .alterTable('users')
        .dropColumn('role')
        .execute()
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .withSchema('hackathon')
        .alterTable('users')
        .addColumn('role', 'varchar(50)', (col) =>
            col.notNull().defaultTo('buyer'))
        .execute()

    await sql`
        UPDATE hackathon.users AS u
        SET role = ranked.role_name
        FROM (
            SELECT
                ur.user_id,
                r.name AS role_name,
                ROW_NUMBER() OVER (
                    PARTITION BY ur.user_id
                    ORDER BY CASE
                        WHEN r.name = 'admin' THEN 0
                        WHEN r.name = 'seller' THEN 1
                        WHEN r.name = 'buyer' THEN 2
                        ELSE 3
                    END
                ) AS row_num
            FROM hackathon.user_roles ur
            JOIN hackathon.roles r ON r.id = ur.role_id
        ) AS ranked
        WHERE ranked.user_id = u.id
          AND ranked.row_num = 1
    `.execute(db)

    await db.schema
        .withSchema('hackathon')
        .dropIndex('user_roles_role_id_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropIndex('user_roles_user_id_idx')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropTable('user_roles')
        .execute()

    await db.schema
        .withSchema('hackathon')
        .dropTable('roles')
        .execute()
}
