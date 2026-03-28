import nodemailer from 'nodemailer'
import { config } from '../config'

const transporter = nodemailer.createTransport({
    host: config.email.host,
    port: config.email.port,
    auth: config.email.user
        ? { user: config.email.user, pass: config.email.password }
        : undefined,
})

export async function sendPasswordResetEmail(
    toEmail: string,
    rawToken: string,
): Promise<void> {
    const resetUrl = new URL(`${config.frontendUrl}/reset-password`)
    resetUrl.searchParams.set('token', rawToken)
    resetUrl.searchParams.set('email', toEmail)

    await transporter.sendMail({
        from: config.email.from,
        to: toEmail,
        subject: 'Reset your password',
        text: `You requested a password reset. Use the link below (valid for 1 hour):\n\n${resetUrl.toString()}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `<p>You requested a password reset. Click the link below (valid for 1 hour):</p>
               <p><a href="${resetUrl.toString()}">Reset password</a></p>
               <p>If you did not request this, you can safely ignore this email.</p>`,
    })
}
