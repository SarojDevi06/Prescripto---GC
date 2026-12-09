import nodemailer from 'nodemailer'

let cachedTransporter = null
let cachedCredKey = ''
let invalidAuthCredKey = ''

const getNormalizedCredentials = () => {
    const user = String(process.env.EMAIL_USER || '').trim()
    const rawPass = String(process.env.EMAIL_PASSWORD || '').trim()
    const compactPass = rawPass.replace(/\s+/g, '')
    // Google App Passwords are 16 characters and are often pasted with spaces every 4 chars
    const pass = compactPass.length === 16 ? compactPass : rawPass
    return { user, pass }
}

// Sends an email. If email is not configured or SMTP auth is rejected, it fails gracefully
// without breaking appointments/reminders or spamming repeated login failures.
const sendEmail = async (to, subject, text, options = {}) => {
    const { user, pass } = getNormalizedCredentials()
    const recipient = String(to || '').trim()

    if (!user || !pass || !recipient) {
        return { sent: false, skipped: true }
    }

    // example.com is reserved for tests and examples, nobody owns it
    if (recipient.endsWith('@example.com')) {
        return { sent: false, skipped: true }
    }

    const credKey = `${user}:${pass}`
    if (invalidAuthCredKey === credKey) {
        return { sent: false, skipped: true, reason: 'auth_invalid' }
    }

    try {
        if (!cachedTransporter || cachedCredKey !== credKey) {
            cachedTransporter = nodemailer.createTransport({
                service: 'gmail',
                auth: { user, pass }
            })
            cachedCredKey = credKey
        }

        const mailOptions = {
            from: user,
            to: recipient,
            subject: options.rawSubject ? subject : `Prescripto: ${subject}`,
            text
        }

        if (options.html) mailOptions.html = options.html
        if (options.replyTo) mailOptions.replyTo = options.replyTo

        await cachedTransporter.sendMail(mailOptions)
        return { sent: true }
    } catch (error) {
        const isAuthError =
            error?.code === 'EAUTH' ||
            error?.responseCode === 535 ||
            /535|Username and Password not accepted|Invalid login/i.test(String(error?.message || ''))

        if (isAuthError) {
            invalidAuthCredKey = credKey
            cachedTransporter = null
            console.warn('[Email] Gmail SMTP rejected EMAIL_USER/EMAIL_PASSWORD (use a 16-character Google App Password). Outbound email delivery paused until credentials are updated.')
            return { sent: false, reason: 'auth_failed' }
        }

        console.warn('Email delivery skipped:', error.message)
        return { sent: false, reason: 'send_error' }
    }
}

export default sendEmail
