/**
 * Sends the "reset your password" email with Nodemailer.
 * Configure SMTP_* in .env (for Gmail: an App Password from myaccount.google.com/apppasswords).
 * Without SMTP settings the API returns the reset token instead, so the flow still works in a demo.
 */
import nodemailer from 'nodemailer'
import { config, smtpEnabled } from '../config/env.js'

const transporter = smtpEnabled
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    })
  : null

export function mailEnabled(): boolean {
  return Boolean(transporter)
}

export async function sendResetEmail(to: string, name: string, link: string): Promise<void> {
  if (!transporter) return
  await transporter.sendMail({
    from: config.smtp.from,
    to,
    subject: 'Reset your MediConnect password',
    text: `Hi ${name},\n\nUse this link to set a new password (valid for 30 minutes):\n${link}\n\nIf you did not ask for this, ignore this email.\n\nMediConnect`,
    html: `<p>Hi ${name},</p><p>Use the button below to set a new password. The link is valid for 30 minutes.</p>
<p><a href="${link}" style="background:#0f7a5c;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Reset password</a></p>
<p style="color:#64748b;font-size:13px">If you did not ask for this, you can ignore this email.</p>`,
  })
}
