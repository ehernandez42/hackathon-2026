import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'
import { config } from '../config'
import type { Database } from './types'

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool: new Pool({
            host: config.db.host,
            port: config.db.port,
            database: config.db.name,
            user: config.db.user,
            password: config.db.password,
            max: 10,
            ssl: true
        }),
    }),
})

export const appDb = db.withSchema('hackathon')
