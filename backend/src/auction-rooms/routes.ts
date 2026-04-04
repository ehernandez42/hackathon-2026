import { Router } from 'express'
import { authenticate } from '../middleware/authenticate'
import { requireRole } from '../middleware/requireRole'
import { validate } from '../middleware/validate'
import { JoinRoomSchema, PlaceBidSchema, CloseRoomSchema } from './schemas'
import {
    createRoom,
    getRoom,
    listRooms,
    activateRoom,
    joinRoom,
    leaveRoom,
    getParticipants,
    placeBid,
    getBids,
    closeRoom,
    RoomNotFoundError,
    RoomNotActiveError,
    AlreadyJoinedError,
    NotAParticipantError,
    BidTooLowError,
    AuctionExpiredError,
    AlreadyHighestBidderError,
    BidRateLimitedError,
} from './service'
import type { JoinRoomInput, PlaceBidInput, CloseRoomInput } from './schemas'
import type { Request, Response } from 'express'
import type { RoomStatus } from '../db/types'
import { centsToDecimalString } from '../services/currency'
import { listTranscriptEntries, getTranscriptFullText } from '../services/transcriptService'

type RoomRequest = Request<{ roomId: string }>

const router = Router()

router.post(
    '/',
    authenticate,
    requireRole('seller', 'admin'),
    async (_req: Request, res: Response): Promise<void> => {
        const room = await createRoom()
        res.status(201).json({ room })
    },
)

router.get(
    '/',
    authenticate,
    async (req: Request, res: Response): Promise<void> => {
        const status = req.query.status as RoomStatus | undefined
        const rooms = await listRooms(status)
        res.json({ rooms })
    },
)

router.get(
    '/:roomId',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const room = await getRoom(req.params.roomId)
            res.json({ room })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            throw err
        }
    },
)

router.patch(
    '/:roomId/activate',
    authenticate,
    requireRole('seller', 'admin'),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const room = await activateRoom(req.params.roomId)
            res.json({ room })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            throw err
        }
    },
)

router.patch(
    '/:roomId/close',
    authenticate,
    requireRole('seller', 'admin'),
    validate(CloseRoomSchema),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const room = await closeRoom(req.params.roomId, (req.body as CloseRoomInput).winning_bid_id)
            res.json({ room })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found or bid does not belong to this room' })
                return
            }
            throw err
        }
    },
)

router.post(
    '/:roomId/participants',
    authenticate,
    validate(JoinRoomSchema),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const participant = await joinRoom(
                req.params.roomId,
                req.userId,
                (req.body as JoinRoomInput).screen_name,
            )
            res.status(201).json({ participant })
        } catch (err) {
            if (err instanceof AlreadyJoinedError) {
                res.status(409).json({ error: 'You have already joined this room' })
                return
            }
            throw err
        }
    },
)

router.delete(
    '/:roomId/participants/me',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        await leaveRoom(req.params.roomId, req.userId)
        res.json({ message: 'Left room successfully' })
    },
)

router.get(
    '/:roomId/participants',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        const participants = await getParticipants(req.params.roomId)
        res.json({ participants })
    },
)

router.post(
    '/:roomId/bids',
    authenticate,
    validate(PlaceBidSchema),
    async (req: RoomRequest, res: Response): Promise<void> => {
        const { amount, amount_cents, source } = req.body as PlaceBidInput
        try {
            const bidAmount = amount ?? centsToDecimalString(amount_cents ?? 0)
            const bid = await placeBid(req.params.roomId, req.userId, bidAmount, source)
            res.status(201).json({ bid })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomNotActiveError) {
                res.status(422).json({ error: 'Room is not active' })
                return
            }
            if (err instanceof NotAParticipantError) {
                res.status(403).json({ error: 'You are not a participant in this room' })
                return
            }
            if (err instanceof BidTooLowError) {
                res.status(422).json({ error: 'Bid amount must exceed the current highest bid' })
                return
            }
            if (err instanceof AuctionExpiredError) {
                res.status(422).json({ error: 'Auction has expired' })
                return
            }
            if (err instanceof AlreadyHighestBidderError) {
                res.status(422).json({ error: 'You are already the highest bidder' })
                return
            }
            if (err instanceof BidRateLimitedError) {
                res.status(429).json({ error: 'You are bidding too quickly' })
                return
            }
            throw err
        }
    },
)

router.get(
    '/:roomId/bids',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        const bids = await getBids(req.params.roomId)
        res.json({ bids })
    },
)

router.get(
    '/:roomId/transcript',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        const transcript = await listTranscriptEntries(req.params.roomId, 100)
        res.json({ transcript })
    },
)

router.get(
    '/:roomId/transcript/full-text',
    authenticate,
    async (req: RoomRequest, res: Response): Promise<void> => {
        const fullText = await getTranscriptFullText(req.params.roomId)
        res.json({ full_text: fullText })
    },
)

export { router as auctionRoomRouter }
