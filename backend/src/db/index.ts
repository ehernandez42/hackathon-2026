import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'
import { config } from '../config'
import type { Database } from './types'

const pool = new Pool({
    host: config.db.host,
    port: config.db.port,
    database: config.db.name,
    user: config.db.user,
    password: config.db.password,
    max: 10,
    ssl: true,
})

pool.on('error', (err) => {
    console.error('[DB] Unexpected idle client error:', err)
})

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool,
    }),
})

export const appDb = db.withSchema('hackathon')
