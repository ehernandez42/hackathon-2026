import { z } from 'zod'

const CurrencyStringSchema = z.string().regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a valid decimal number')

export const CreateRoomSchema = z.preprocess(
    (value) => value ?? {},
    z.object({
        title: z.string().trim().min(1, 'Title is required').max(255, 'Title must be at most 255 characters').default('Untitled Auction'),
        description: z.string().trim().max(5000, 'Description must be at most 5000 characters').default(''),
        starting_price: CurrencyStringSchema.default('0.00'),
        reserve_price: CurrencyStringSchema.optional(),
        end_time: z.iso.datetime().optional(),
    }),
)

export const AddCardLotSchema = z.object({
    title: z.string().trim().min(1, 'Title is required').max(255, 'Title must be at most 255 characters'),
    player_name: z.string().trim().min(1, 'player_name is required').max(255, 'player_name must be at most 255 characters'),
    card_set: z.string().trim().min(1, 'card_set is required').max(255, 'card_set must be at most 255 characters'),
    year: z.int().min(1800, 'year must be at least 1800').max(3000, 'year must be at most 3000').optional(),
    card_number: z.string().trim().max(64, 'card_number must be at most 64 characters').optional(),
    grader: z.string().trim().max(64, 'grader must be at most 64 characters').optional(),
    grade: z.string().trim().max(64, 'grade must be at most 64 characters').optional(),
    notes: z.string().trim().max(5000, 'notes must be at most 5000 characters').optional(),
    reserve_price: CurrencyStringSchema.optional(),
})

export const JoinRoomSchema = z.object({
    screen_name: z.string().trim().min(1, 'Screen name is required').max(100, 'Screen name must be at most 100 characters'),
})

export const PlaceBidSchema = z.object({
    amount: CurrencyStringSchema.optional(),
    amount_cents: z.int().positive('amount_cents must be a positive integer').optional(),
    source: z.enum(['button', 'typed', 'voice'], { error: 'Source must be one of: button, typed, voice' }),
}).refine((value) => Boolean(value.amount || value.amount_cents), {
    message: 'Either amount or amount_cents is required',
})

export const CloseRoomSchema = z.object({
    winning_bid_id: z.string().uuid('winning_bid_id must be a valid UUID'),
})

export type JoinRoomInput = z.infer<typeof JoinRoomSchema>
export type PlaceBidInput = z.infer<typeof PlaceBidSchema>
export type CloseRoomInput = z.infer<typeof CloseRoomSchema>
export type CreateRoomInput = z.infer<typeof CreateRoomSchema>
export type AddCardLotInput = z.infer<typeof AddCardLotSchema>
