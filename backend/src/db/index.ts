import { Kysely, PostgresDialect } from "kysely";
import { Database } from "./types";
import { Pool } from "pg";
import * as dotenv from 'dotenv';

dotenv.config()

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool: new Pool({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            database: process.env.DB_NAME,
            user: String(process.env.DB_USER),
            password: String(process.env.DB_PASSWORD),
            max: 10,
        })
    })
})

export const appDb = db.withSchema('hackathon')