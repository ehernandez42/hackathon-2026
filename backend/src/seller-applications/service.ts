import { appDb } from '../db/index'
import type {
    SellerApplication,
    SellerApplicationStatus,
    UserRole,
} from '../db/types'
import type {
    RejectSellerApplicationInput,
    SubmitSellerApplicationInput,
} from './schemas'

export interface SellerApplicationSummary {
    id: string
    status: SellerApplicationStatus
    rejection_reason: string | null
    submitted_at: Date
    reviewed_at: Date | null
}

export interface SellerApplicationRecord extends SellerApplicationSummary {
    user_id: string
    full_name: string
    date_of_birth: string
    address_line1: string
    address_line2: string | null
    city: string
    state: string
    postal_code: string
    country: string
    phone: string
    attested_name: string
    accepted_terms: boolean
    updated_at: Date
    reviewed_by_user_id: string | null
    attested_at: Date
}

export interface SellerApplicationAdminRecord extends SellerApplicationRecord {
    user: {
        id: string
        email: string
        name: string
        role: UserRole
    }
}

interface SellerApplicationUserRecord {
    id: string
    role: UserRole
}

function toSummary(application: SellerApplication): SellerApplicationSummary {
    return {
        id: application.id,
        status: application.status,
        rejection_reason: application.rejection_reason,
        submitted_at: application.submitted_at,
        reviewed_at: application.reviewed_at,
    }
}

function toRecord(application: SellerApplication): SellerApplicationRecord {
    return {
        id: application.id,
        user_id: application.user_id,
        full_name: application.full_name,
        date_of_birth: application.date_of_birth,
        address_line1: application.address_line1,
        address_line2: application.address_line2,
        city: application.city,
        state: application.state,
        postal_code: application.postal_code,
        country: application.country,
        phone: application.phone,
        attested_name: application.attested_name,
        accepted_terms: application.accepted_terms,
        status: application.status,
        rejection_reason: application.rejection_reason,
        submitted_at: application.submitted_at,
        updated_at: application.updated_at,
        reviewed_at: application.reviewed_at,
        reviewed_by_user_id: application.reviewed_by_user_id,
        attested_at: application.attested_at,
    }
}

async function getUserRecord(userId: string): Promise<SellerApplicationUserRecord> {
    const user = await appDb
        .selectFrom('users')
        .select(['id', 'role'])
        .where('id', '=', userId)
        .executeTakeFirst()

    if (!user) {
        throw new SellerApplicationUserNotFoundError()
    }

    return user
}

function normalizeInput(input: SubmitSellerApplicationInput) {
    return {
        full_name: input.full_name.trim(),
        date_of_birth: input.date_of_birth,
        address_line1: input.address_line1.trim(),
        address_line2: input.address_line2?.trim() || null,
        city: input.city.trim(),
        state: input.state.trim(),
        postal_code: input.postal_code.trim(),
        country: input.country.trim(),
        phone: input.phone.trim(),
        attested_name: input.attested_name.trim(),
        accepted_terms: input.accepted_terms,
    }
}

export async function getSellerApplicationSummaryForUser(userId: string): Promise<SellerApplicationSummary | null> {
    const application = await appDb
        .selectFrom('seller_applications')
        .selectAll()
        .where('user_id', '=', userId)
        .executeTakeFirst()

    return application ? toSummary(application) : null
}

export async function getSellerApplicationForUser(userId: string): Promise<SellerApplicationRecord | null> {
    const application = await appDb
        .selectFrom('seller_applications')
        .selectAll()
        .where('user_id', '=', userId)
        .executeTakeFirst()

    return application ? toRecord(application) : null
}

export async function submitSellerApplication(
    userId: string,
    input: SubmitSellerApplicationInput,
): Promise<{ application: SellerApplicationRecord; created: boolean }> {
    const user = await getUserRecord(userId)

    if (user.role !== 'buyer') {
        throw new SellerApplicationNotAllowedError('Only buyers can apply to become sellers')
    }

    const normalized = normalizeInput(input)
    const existing = await appDb
        .selectFrom('seller_applications')
        .selectAll()
        .where('user_id', '=', userId)
        .executeTakeFirst()

    if (!existing) {
        const application = await appDb
            .insertInto('seller_applications')
            .values({
                user_id: userId,
                ...normalized,
                status: 'pending',
                rejection_reason: null,
                reviewed_at: null,
                reviewed_by_user_id: null,
            })
            .returningAll()
            .executeTakeFirstOrThrow()

        return { application: toRecord(application), created: true }
    }

    if (existing.status === 'pending') {
        throw new SellerApplicationConflictError('A seller application is already pending review')
    }

    if (existing.status === 'approved') {
        throw new SellerApplicationConflictError('Seller application has already been approved')
    }

    const now = new Date()
    const application = await appDb
        .updateTable('seller_applications')
        .set({
            ...normalized,
            status: 'pending',
            rejection_reason: null,
            submitted_at: now,
            updated_at: now,
            reviewed_at: null,
            reviewed_by_user_id: null,
            attested_at: now,
        })
        .where('id', '=', existing.id)
        .returningAll()
        .executeTakeFirstOrThrow()

    return { application: toRecord(application), created: false }
}

export async function listSellerApplications(
    status: SellerApplicationStatus = 'pending',
): Promise<SellerApplicationAdminRecord[]> {
    const rows = await appDb
        .selectFrom('seller_applications')
        .innerJoin('users', 'users.id', 'seller_applications.user_id')
        .select([
            'seller_applications.id',
            'seller_applications.user_id',
            'seller_applications.full_name',
            'seller_applications.date_of_birth',
            'seller_applications.address_line1',
            'seller_applications.address_line2',
            'seller_applications.city',
            'seller_applications.state',
            'seller_applications.postal_code',
            'seller_applications.country',
            'seller_applications.phone',
            'seller_applications.attested_name',
            'seller_applications.accepted_terms',
            'seller_applications.status',
            'seller_applications.rejection_reason',
            'seller_applications.submitted_at',
            'seller_applications.updated_at',
            'seller_applications.reviewed_at',
            'seller_applications.reviewed_by_user_id',
            'seller_applications.attested_at',
            'users.email as user_email',
            'users.name as user_name',
            'users.role as user_role',
        ])
        .where('seller_applications.status', '=', status)
        .orderBy('seller_applications.submitted_at', 'desc')
        .execute()

    return rows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        full_name: row.full_name,
        date_of_birth: row.date_of_birth,
        address_line1: row.address_line1,
        address_line2: row.address_line2,
        city: row.city,
        state: row.state,
        postal_code: row.postal_code,
        country: row.country,
        phone: row.phone,
        attested_name: row.attested_name,
        accepted_terms: row.accepted_terms,
        status: row.status,
        rejection_reason: row.rejection_reason,
        submitted_at: row.submitted_at,
        updated_at: row.updated_at,
        reviewed_at: row.reviewed_at,
        reviewed_by_user_id: row.reviewed_by_user_id,
        attested_at: row.attested_at,
        user: {
            id: row.user_id,
            email: row.user_email,
            name: row.user_name,
            role: row.user_role,
        },
    }))
}

export async function getSellerApplicationById(applicationId: string): Promise<SellerApplicationAdminRecord> {
    const row = await appDb
        .selectFrom('seller_applications')
        .innerJoin('users', 'users.id', 'seller_applications.user_id')
        .select([
            'seller_applications.id',
            'seller_applications.user_id',
            'seller_applications.full_name',
            'seller_applications.date_of_birth',
            'seller_applications.address_line1',
            'seller_applications.address_line2',
            'seller_applications.city',
            'seller_applications.state',
            'seller_applications.postal_code',
            'seller_applications.country',
            'seller_applications.phone',
            'seller_applications.attested_name',
            'seller_applications.accepted_terms',
            'seller_applications.status',
            'seller_applications.rejection_reason',
            'seller_applications.submitted_at',
            'seller_applications.updated_at',
            'seller_applications.reviewed_at',
            'seller_applications.reviewed_by_user_id',
            'seller_applications.attested_at',
            'users.email as user_email',
            'users.name as user_name',
            'users.role as user_role',
        ])
        .where('seller_applications.id', '=', applicationId)
        .executeTakeFirst()

    if (!row) {
        throw new SellerApplicationNotFoundError()
    }

    return {
        id: row.id,
        user_id: row.user_id,
        full_name: row.full_name,
        date_of_birth: row.date_of_birth,
        address_line1: row.address_line1,
        address_line2: row.address_line2,
        city: row.city,
        state: row.state,
        postal_code: row.postal_code,
        country: row.country,
        phone: row.phone,
        attested_name: row.attested_name,
        accepted_terms: row.accepted_terms,
        status: row.status,
        rejection_reason: row.rejection_reason,
        submitted_at: row.submitted_at,
        updated_at: row.updated_at,
        reviewed_at: row.reviewed_at,
        reviewed_by_user_id: row.reviewed_by_user_id,
        attested_at: row.attested_at,
        user: {
            id: row.user_id,
            email: row.user_email,
            name: row.user_name,
            role: row.user_role,
        },
    }
}

export async function approveSellerApplication(
    applicationId: string,
    reviewerUserId: string,
): Promise<SellerApplicationAdminRecord> {
    return appDb.transaction().execute(async (trx) => {
        const application = await trx
            .selectFrom('seller_applications')
            .selectAll()
            .where('id', '=', applicationId)
            .executeTakeFirst()

        if (!application) {
            throw new SellerApplicationNotFoundError()
        }

        if (application.status !== 'pending') {
            throw new SellerApplicationConflictError('Only pending applications can be approved')
        }

        const now = new Date()

        await trx
            .updateTable('seller_applications')
            .set({
                status: 'approved',
                rejection_reason: null,
                reviewed_at: now,
                reviewed_by_user_id: reviewerUserId,
                updated_at: now,
            })
            .where('id', '=', applicationId)
            .execute()

        await trx
            .updateTable('users')
            .set({ role: 'seller' })
            .where('id', '=', application.user_id)
            .execute()

        const row = await trx
            .selectFrom('seller_applications')
            .innerJoin('users', 'users.id', 'seller_applications.user_id')
            .select([
                'seller_applications.id',
                'seller_applications.user_id',
                'seller_applications.full_name',
                'seller_applications.date_of_birth',
                'seller_applications.address_line1',
                'seller_applications.address_line2',
                'seller_applications.city',
                'seller_applications.state',
                'seller_applications.postal_code',
                'seller_applications.country',
                'seller_applications.phone',
                'seller_applications.attested_name',
                'seller_applications.accepted_terms',
                'seller_applications.status',
                'seller_applications.rejection_reason',
                'seller_applications.submitted_at',
                'seller_applications.updated_at',
                'seller_applications.reviewed_at',
                'seller_applications.reviewed_by_user_id',
                'seller_applications.attested_at',
                'users.email as user_email',
                'users.name as user_name',
                'users.role as user_role',
            ])
            .where('seller_applications.id', '=', applicationId)
            .executeTakeFirstOrThrow()

        return {
            id: row.id,
            user_id: row.user_id,
            full_name: row.full_name,
            date_of_birth: row.date_of_birth,
            address_line1: row.address_line1,
            address_line2: row.address_line2,
            city: row.city,
            state: row.state,
            postal_code: row.postal_code,
            country: row.country,
            phone: row.phone,
            attested_name: row.attested_name,
            accepted_terms: row.accepted_terms,
            status: row.status,
            rejection_reason: row.rejection_reason,
            submitted_at: row.submitted_at,
            updated_at: row.updated_at,
            reviewed_at: row.reviewed_at,
            reviewed_by_user_id: row.reviewed_by_user_id,
            attested_at: row.attested_at,
            user: {
                id: row.user_id,
                email: row.user_email,
                name: row.user_name,
                role: row.user_role,
            },
        }
    })
}

export async function rejectSellerApplication(
    applicationId: string,
    reviewerUserId: string,
    input: RejectSellerApplicationInput,
): Promise<SellerApplicationAdminRecord> {
    return appDb.transaction().execute(async (trx) => {
        const application = await trx
            .selectFrom('seller_applications')
            .selectAll()
            .where('id', '=', applicationId)
            .executeTakeFirst()

        if (!application) {
            throw new SellerApplicationNotFoundError()
        }

        if (application.status !== 'pending') {
            throw new SellerApplicationConflictError('Only pending applications can be rejected')
        }

        const now = new Date()

        await trx
            .updateTable('seller_applications')
            .set({
                status: 'rejected',
                rejection_reason: input.reason?.trim() || null,
                reviewed_at: now,
                reviewed_by_user_id: reviewerUserId,
                updated_at: now,
            })
            .where('id', '=', applicationId)
            .execute()

        const row = await trx
            .selectFrom('seller_applications')
            .innerJoin('users', 'users.id', 'seller_applications.user_id')
            .select([
                'seller_applications.id',
                'seller_applications.user_id',
                'seller_applications.full_name',
                'seller_applications.date_of_birth',
                'seller_applications.address_line1',
                'seller_applications.address_line2',
                'seller_applications.city',
                'seller_applications.state',
                'seller_applications.postal_code',
                'seller_applications.country',
                'seller_applications.phone',
                'seller_applications.attested_name',
                'seller_applications.accepted_terms',
                'seller_applications.status',
                'seller_applications.rejection_reason',
                'seller_applications.submitted_at',
                'seller_applications.updated_at',
                'seller_applications.reviewed_at',
                'seller_applications.reviewed_by_user_id',
                'seller_applications.attested_at',
                'users.email as user_email',
                'users.name as user_name',
                'users.role as user_role',
            ])
            .where('seller_applications.id', '=', applicationId)
            .executeTakeFirstOrThrow()

        return {
            id: row.id,
            user_id: row.user_id,
            full_name: row.full_name,
            date_of_birth: row.date_of_birth,
            address_line1: row.address_line1,
            address_line2: row.address_line2,
            city: row.city,
            state: row.state,
            postal_code: row.postal_code,
            country: row.country,
            phone: row.phone,
            attested_name: row.attested_name,
            accepted_terms: row.accepted_terms,
            status: row.status,
            rejection_reason: row.rejection_reason,
            submitted_at: row.submitted_at,
            updated_at: row.updated_at,
            reviewed_at: row.reviewed_at,
            reviewed_by_user_id: row.reviewed_by_user_id,
            attested_at: row.attested_at,
            user: {
                id: row.user_id,
                email: row.user_email,
                name: row.user_name,
                role: row.user_role,
            },
        }
    })
}

export class SellerApplicationNotFoundError extends Error {
    constructor() {
        super('Seller application not found')
        this.name = 'SellerApplicationNotFoundError'
    }
}

export class SellerApplicationConflictError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'SellerApplicationConflictError'
    }
}

export class SellerApplicationNotAllowedError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'SellerApplicationNotAllowedError'
    }
}

export class SellerApplicationUserNotFoundError extends Error {
    constructor() {
        super('User not found')
        this.name = 'SellerApplicationUserNotFoundError'
    }
}
