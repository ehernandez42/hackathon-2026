import { z } from 'zod'

export const RegisterSchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    email: z.email('Invalid email address'),
    role: z.enum(['user', 'auctioneer'], { error: 'Role must be one of: user, auctioneer' }),
    password: z.string().min(8, 'Password must be at least 8 characters'),
})

export const LoginSchema = z.object({
    email: z.email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
})

export const ForgotPasswordSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
})

export const ResetPasswordSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    token: z.string().min(1, 'Token is required'),
    new_password: z.string().min(8, 'Password must be at least 8 characters'),
})

export type RegisterInput = z.infer<typeof RegisterSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>
