import { z } from 'zod'

export const JoinRoomSchema = z.object({
    screen_name: z.string().trim().min(1, 'Screen name is required').max(100, 'Screen name must be at most 100 characters'),
})

export const PlaceBidSchema = z.object({
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a valid decimal number').optional(),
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
