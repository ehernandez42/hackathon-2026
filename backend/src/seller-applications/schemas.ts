import { z } from 'zod'

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

export const SellerApplicationStatusSchema = z.enum(['pending', 'approved', 'rejected'])

export const SubmitSellerApplicationSchema = z.object({
    full_name: z.string().trim().min(1, 'Full name is required'),
    date_of_birth: z.string().regex(isoDatePattern, 'Date of birth must be in YYYY-MM-DD format'),
    address_line1: z.string().trim().min(1, 'Address line 1 is required'),
    address_line2: z.string().trim().max(255, 'Address line 2 must be 255 characters or fewer').optional(),
    city: z.string().trim().min(1, 'City is required'),
    state: z.string().trim().min(1, 'State is required'),
    postal_code: z.string().trim().min(1, 'Postal code is required'),
    country: z.string().trim().min(1, 'Country is required'),
    phone: z.string().trim().min(7, 'Phone number must be at least 7 characters'),
    attested_name: z.string().trim().min(1, 'Attested name is required'),
    accepted_terms: z.literal(true, { error: 'Terms must be accepted' }),
})

export const RejectSellerApplicationSchema = z.object({
    reason: z.string().trim().max(1000, 'Reason must be 1000 characters or fewer').optional(),
})

export type SubmitSellerApplicationInput = z.infer<typeof SubmitSellerApplicationSchema>
export type RejectSellerApplicationInput = z.infer<typeof RejectSellerApplicationSchema>
export type SellerApplicationStatusInput = z.infer<typeof SellerApplicationStatusSchema>
