import { Router } from 'express'
import { authenticate } from '../middleware/authenticate'
import { requireRole } from '../middleware/requireRole'
import { validate } from '../middleware/validate'
import {
    RejectSellerApplicationSchema,
    SellerApplicationStatusSchema,
    SubmitSellerApplicationSchema,
} from './schemas'
import {
    approveSellerApplication,
    getSellerApplicationById,
    getSellerApplicationForUser,
    listSellerApplications,
    rejectSellerApplication,
    SellerApplicationConflictError,
    SellerApplicationNotAllowedError,
    SellerApplicationNotFoundError,
    SellerApplicationUserNotFoundError,
    submitSellerApplication,
} from './service'
import type {
    RejectSellerApplicationInput,
    SubmitSellerApplicationInput,
} from './schemas'
import type { Request, Response } from 'express'

type ApplicationRequest = Request<{ applicationId: string }>

const router = Router()

router.post(
    '/',
    authenticate,
    validate(SubmitSellerApplicationSchema),
    async (req: Request, res: Response): Promise<void> => {
        try {
            const result = await submitSellerApplication(
                req.userId,
                req.body as SubmitSellerApplicationInput,
            )
            res.status(result.created ? 201 : 200).json({ application: result.application })
        } catch (err) {
            if (err instanceof SellerApplicationNotAllowedError) {
                res.status(409).json({ error: err.message })
                return
            }
            if (err instanceof SellerApplicationConflictError) {
                res.status(409).json({ error: err.message })
                return
            }
            if (err instanceof SellerApplicationUserNotFoundError) {
                res.status(401).json({ error: 'User not found' })
                return
            }
            throw err
        }
    },
)

router.get(
    '/me',
    authenticate,
    async (req: Request, res: Response): Promise<void> => {
        const application = await getSellerApplicationForUser(req.userId)
        res.json({ application })
    },
)

router.get(
    '/',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
        const rawStatus = req.query.status
        const parsedStatus = rawStatus === undefined
            ? { success: true as const, data: 'pending' as const }
            : SellerApplicationStatusSchema.safeParse(rawStatus)

        if (!parsedStatus.success) {
            res.status(400).json({ error: 'Invalid status filter' })
            return
        }

        const applications = await listSellerApplications(parsedStatus.data)
        res.json({ applications })
    },
)

router.get(
    '/:applicationId',
    authenticate,
    requireRole('admin'),
    async (req: ApplicationRequest, res: Response): Promise<void> => {
        try {
            const application = await getSellerApplicationById(req.params.applicationId)
            res.json({ application })
        } catch (err) {
            if (err instanceof SellerApplicationNotFoundError) {
                res.status(404).json({ error: 'Seller application not found' })
                return
            }
            throw err
        }
    },
)

router.patch(
    '/:applicationId/approve',
    authenticate,
    requireRole('admin'),
    async (req: ApplicationRequest, res: Response): Promise<void> => {
        try {
            const application = await approveSellerApplication(req.params.applicationId, req.userId)
            res.json({ application })
        } catch (err) {
            if (err instanceof SellerApplicationNotFoundError) {
                res.status(404).json({ error: 'Seller application not found' })
                return
            }
            if (err instanceof SellerApplicationConflictError) {
                res.status(409).json({ error: err.message })
                return
            }
            throw err
        }
    },
)

router.patch(
    '/:applicationId/reject',
    authenticate,
    requireRole('admin'),
    validate(RejectSellerApplicationSchema),
    async (req: ApplicationRequest, res: Response): Promise<void> => {
        try {
            const application = await rejectSellerApplication(
                req.params.applicationId,
                req.userId,
                req.body as RejectSellerApplicationInput,
            )
            res.json({ application })
        } catch (err) {
            if (err instanceof SellerApplicationNotFoundError) {
                res.status(404).json({ error: 'Seller application not found' })
                return
            }
            if (err instanceof SellerApplicationConflictError) {
                res.status(409).json({ error: err.message })
                return
            }
            throw err
        }
    },
)

export { router as sellerApplicationRouter }
