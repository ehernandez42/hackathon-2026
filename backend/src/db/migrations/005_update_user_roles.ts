import { Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
    await sql`
        UPDATE hackathon.users
        SET role = CASE
            WHEN role = 'user' THEN 'buyer'
            WHEN role = 'auctioneer' THEN 'seller'
            ELSE role
        END
    `.execute(db)

    await sql`
        ALTER TABLE hackathon.users
        ALTER COLUMN role SET DEFAULT 'buyer'
    `.execute(db)
}

export async function down(db: Kysely<any>): Promise<void> {
    await sql`
        UPDATE hackathon.users
        SET role = CASE
            WHEN role = 'buyer' THEN 'user'
            WHEN role = 'seller' THEN 'auctioneer'
            ELSE role
        END
    `.execute(db)

    await sql`
        ALTER TABLE hackathon.users
        ALTER COLUMN role SET DEFAULT 'user'
    `.execute(db)
}
