import { Router } from 'express'
import { authenticate } from '../middleware/authenticate'
import { requireRole } from '../middleware/requireRole'
import { validate } from '../middleware/validate'
import {
    AddCardLotSchema,
    CloseRoomSchema,
    CreateRoomSchema,
    JoinRoomSchema,
    PlaceBidSchema,
} from './schemas'
import {
    addCardLot,
    listCardLots,
    createRoom,
    getRoom,
    getSellerRoomLog,
    listRooms,
    activateRoom,
    joinRoom,
    leaveRoom,
    getParticipant,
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
    RoomAccessDeniedError,
    InvalidRoomStateError,
    RoomLotsRequiredError,
    RoomClosedError,
} from './service'
import type {
    AddCardLotInput,
    CloseRoomInput,
    CreateRoomInput,
    JoinRoomInput,
    PlaceBidInput,
} from './schemas'
import type { Request, Response } from 'express'
import type { RoomStatus } from '../db/types'
import { centsToDecimalString } from '../services/currency'
import { listTranscriptEntries, getTranscriptFullText } from '../services/transcriptService'
import { hasAnyRole } from '../auth/roles'
import { buildSellerOperationResponse, chooseNextStep } from './contracts'
import { sendToRoom, unsubscribeParticipantFromRoom } from '../ws/rooms'

type RoomRequest = Request<{ roomId: string }>

const router = Router()

router.post(
    '/',
    authenticate,
    requireRole('seller', 'admin'),
    validate(CreateRoomSchema),
    async (req: Request, res: Response): Promise<void> => {
        const room = await createRoom(req.userId, req.body as CreateRoomInput)
        res.status(201).json(buildSellerOperationResponse({
            message: 'Auction room created',
            nextStep: 'add_lots',
            room,
            data: { lots: [] },
        }))
    },
)

router.get(
    '/',
    authenticate,
    async (req: Request, res: Response): Promise<void> => {
        const status = req.query.status as RoomStatus | undefined
        const mine = req.query.mine === 'true'
        const rooms = await listRooms(
            status,
            mine && hasAnyRole(req.userRoles, ['seller', 'admin']) ? req.userId : undefined,
        )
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
            const room = await activateRoom(req.params.roomId, req.userId, req.userRoles)
            const lots = await listCardLots(req.params.roomId, req.userId, req.userRoles)
            res.json(buildSellerOperationResponse({
                message: 'Auction room activated',
                nextStep: chooseNextStep(room, lots),
                room,
                data: { lots },
            }))
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomAccessDeniedError) {
                res.status(403).json({ error: 'Forbidden' })
                return
            }
            if (err instanceof RoomLotsRequiredError || err instanceof InvalidRoomStateError) {
                res.status(422).json({ error: err.message })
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
            const room = await closeRoom(
                req.params.roomId,
                req.userId,
                req.userRoles,
                (req.body as CloseRoomInput).winning_bid_id,
            )
            const logs = await getSellerRoomLog(req.params.roomId, req.userId, req.userRoles)
            res.json(buildSellerOperationResponse({
                message: 'Auction room closed',
                nextStep: 'view_logs',
                room,
                data: { logs },
            }))
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found or bid does not belong to this room' })
                return
            }
            if (err instanceof RoomAccessDeniedError) {
                res.status(403).json({ error: 'Forbidden' })
                return
            }
            if (err instanceof InvalidRoomStateError) {
                res.status(422).json({ error: err.message })
                return
            }
            throw err
        }
    },
)

router.post(
    '/:roomId/lots',
    authenticate,
    requireRole('seller', 'admin'),
    validate(AddCardLotSchema),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const lot = await addCardLot(
                req.params.roomId,
                req.userId,
                req.userRoles,
                req.body as AddCardLotInput,
            )
            const room = await getRoom(req.params.roomId)
            const lots = await listCardLots(req.params.roomId, req.userId, req.userRoles)
            res.status(201).json(buildSellerOperationResponse({
                message: 'Lot added to auction room',
                nextStep: chooseNextStep(room, lots),
                room,
                data: { lot, lots },
            }))
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomAccessDeniedError) {
                res.status(403).json({ error: 'Forbidden' })
                return
            }
            if (err instanceof InvalidRoomStateError) {
                res.status(422).json({ error: err.message })
                return
            }
            throw err
        }
    },
)

router.get(
    '/:roomId/lots',
    authenticate,
    requireRole('seller', 'admin'),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const lots = await listCardLots(req.params.roomId, req.userId, req.userRoles)
            res.json({ lots })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomAccessDeniedError) {
                res.status(403).json({ error: 'Forbidden' })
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
            sendToRoom(req.params.roomId, {
                type: 'participant_joined',
                userId: participant.user_id,
                username: participant.screen_name,
            })
            res.status(201).json({ participant })
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomClosedError) {
                res.status(423).json({ error: 'Room is closed', code: 'ROOM_CLOSED' })
                return
            }
            if (err instanceof AlreadyJoinedError) {
                res.status(409).json({ error: 'You have already joined this room', code: 'ALREADY_JOINED' })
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
        const participant = await getParticipant(req.params.roomId, req.userId)
        await leaveRoom(req.params.roomId, req.userId)
        unsubscribeParticipantFromRoom(req.params.roomId, req.userId)
        if (participant) {
            sendToRoom(req.params.roomId, {
                type: 'participant_left',
                userId: participant.user_id,
                username: participant.screen_name,
            })
        }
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

router.get(
    '/:roomId/logs',
    authenticate,
    requireRole('seller', 'admin'),
    async (req: RoomRequest, res: Response): Promise<void> => {
        try {
            const logs = await getSellerRoomLog(req.params.roomId, req.userId, req.userRoles)
            res.json(buildSellerOperationResponse({
                message: 'Auction logs fetched',
                nextStep: chooseNextStep(logs.room, logs.lots),
                room: logs.room,
                data: { logs },
            }))
        } catch (err) {
            if (err instanceof RoomNotFoundError) {
                res.status(404).json({ error: 'Room not found' })
                return
            }
            if (err instanceof RoomAccessDeniedError) {
                res.status(403).json({ error: 'Forbidden' })
                return
            }
            throw err
        }
    },
)

export { router as auctionRoomRouter }
