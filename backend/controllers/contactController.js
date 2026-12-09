import contactModel from '../models/contactModel.js'
import sendEmail from '../utils/sendEmail.js'
import { cleanEmail, isValidEmail, isValidPhone, escapeHtml } from '../utils/validators.js'
import {
    categorizeQuery,
    getDepartmentForCategory,
    generateTicketId
} from '../utils/queryHelpers.js'

const submitContact = async (req, res) => {
    try {
        const { name, phone, subject, message, category: explicitCategory } = req.body || {}
        const email = cleanEmail(req.body?.email)
        const cleanName = String(name || '').trim()
        const cleanPhone = String(phone || '').trim()
        const cleanSubject = String(subject || '').trim()
        const cleanMsg = String(message || '').trim()

        // 1. Validate required fields
        if (!cleanName || !email || !cleanPhone || !cleanSubject || !cleanMsg) {
            return res.status(400).json({
                success: false,
                message: 'Please fill all required fields (name, email, phone, subject, message).'
            })
        }

        if (cleanName.length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Name must be at least 2 characters long.'
            })
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid email address.'
            })
        }

        if (!isValidPhone(cleanPhone)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid phone number (10 to 15 digits).'
            })
        }

        if (cleanSubject.length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Subject must be at least 2 characters long.'
            })
        }

        if (cleanMsg.length > 3000) {
            return res.status(400).json({
                success: false,
                message: 'Message is too long (maximum 3000 characters).'
            })
        }

        const submittedAt = new Date()

        // 2. Automated Smart Categorization and Department Routing
        const category = categorizeQuery(cleanSubject, cleanMsg, explicitCategory)
        const department = getDepartmentForCategory(category)
        const ticketId = generateTicketId()

        // Priority heuristics: payment or medical urgency triggers High priority
        let priority = 'Medium'
        if (category === 'Payment and Refund Support' || category === 'Medical/Clinical Queries') {
            priority = 'High'
        }
        if (/urgent|emergency|critical|immediate/i.test(`${cleanSubject} ${cleanMsg}`)) {
            priority = 'Urgent'
        }

        // 3. Save query in MongoDB first — never lose a query regardless of email availability
        const contactDoc = await contactModel.create({
            ticketId,
            name: cleanName,
            email,
            phone: cleanPhone,
            subject: cleanSubject,
            message: cleanMsg,
            category,
            department,
            priority,
            status: 'New',
            submittedAt,
            activityLog: [
                {
                    action: 'created',
                    fromStatus: '',
                    toStatus: 'New',
                    actorId: '',
                    actorName: cleanName,
                    actorRole: 'user',
                    timestamp: submittedAt,
                    reason: `Inquiry submitted via public portal (Auto-categorized as "${category}", routed to "${department}")`
                }
            ],
            emailDeliveryStatus: 'Pending',
            deliveryError: ''
        })

        // 4. Outbound Email Delivery
        const receiver = process.env.CONTACT_RECEIVER || process.env.EMAIL_USER || 'n08806934@gmail.com'
        const hasEmailCreds = Boolean(process.env.EMAIL_USER && (process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS))

        let emailSent = false
        let emailDeliveryStatus = 'Pending'
        let deliveryError = ''

        if (!hasEmailCreds) {
            emailDeliveryStatus = 'Unconfigured'
            deliveryError = 'EMAIL_USER or EMAIL_PASSWORD environment variables are not configured on the server.'
            console.warn('[Contact] Outbound email skipped: SMTP credentials not configured.')
        } else {
            const formattedDate = submittedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })

            // A. Admin notification email
            const adminHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
                <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); color: #ffffff; padding: 22px 28px; text-align: center;">
                    <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Prescripto Support Desk</h1>
                    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">New Patient Query • ${escapeHtml(ticketId)}</p>
                </div>
                <div style="padding: 24px 28px;">
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px; font-size: 13px; line-height: 1.6;">
                        <p style="margin: 0 0 6px;"><strong>Ticket ID:</strong> <span style="color: #4f46e5; font-weight: bold;">${escapeHtml(ticketId)}</span></p>
                        <p style="margin: 0 0 6px;"><strong>Category:</strong> ${escapeHtml(category)}</p>
                        <p style="margin: 0 0 6px;"><strong>Department:</strong> ${escapeHtml(department)}</p>
                        <p style="margin: 0 0 6px;"><strong>Priority:</strong> ${escapeHtml(priority)}</p>
                        <p style="margin: 0 0 6px;"><strong>Patient Name:</strong> ${escapeHtml(cleanName)}</p>
                        <p style="margin: 0 0 6px;"><strong>Email:</strong> ${escapeHtml(email)}</p>
                        <p style="margin: 0 0 6px;"><strong>Phone:</strong> ${escapeHtml(cleanPhone)}</p>
                        <p style="margin: 0;"><strong>Submission Time:</strong> ${escapeHtml(formattedDate)} (IST)</p>
                    </div>
                    <h3 style="font-size: 14px; color: #1e293b; margin: 0 0 8px;">Query Message:</h3>
                    <div style="background-color: #f1f5f9; border-left: 4px solid #4f46e5; padding: 14px 16px; border-radius: 4px; font-size: 14px; color: #334155; line-height: 1.6; white-space: pre-wrap;">
                        ${escapeHtml(cleanMsg)}
                    </div>
                </div>
            </div>`

            // B. User acknowledgement email
            const userHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
                <div style="background: linear-gradient(135deg, #4f46e5 0%, #3730a3 100%); color: #ffffff; padding: 22px 28px; text-align: center;">
                    <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Prescripto Healthcare</h1>
                    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Inquiry Received • Ticket #${escapeHtml(ticketId)}</p>
                </div>
                <div style="padding: 24px 28px;">
                    <p style="margin: 0 0 12px; font-size: 15px; color: #1e293b;">Hello <strong>${escapeHtml(cleanName)}</strong>,</p>
                    <p style="margin: 0 0 16px; font-size: 14px; color: #475569; line-height: 1.6;">
                        Thank you for reaching out to Prescripto. We have securely received your inquiry and registered it in our support desk. A representative from our <strong>${escapeHtml(department)}</strong> team will review your query.
                    </p>
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 13px; line-height: 1.6;">
                        <p style="margin: 0 0 6px;"><strong>Ticket Reference:</strong> <span style="color: #4f46e5; font-weight: bold;">${escapeHtml(ticketId)}</span></p>
                        <p style="margin: 0 0 6px;"><strong>Category:</strong> ${escapeHtml(category)}</p>
                        <p style="margin: 0 0 6px;"><strong>Assigned Department:</strong> ${escapeHtml(department)}</p>
                        <p style="margin: 0;"><strong>Status:</strong> Under Review</p>
                    </div>
                    <p style="margin: 0 0 8px; font-size: 13px; color: #64748b;">
                        Please quote your Ticket ID <strong>${escapeHtml(ticketId)}</strong> for any follow-up communication.
                    </p>
                </div>
            </div>`

            try {
                // Send to clinic admin
                const adminResult = await sendEmail(
                    receiver,
                    `[${ticketId}] New ${category} Query: ${cleanSubject}`,
                    `New Query #${ticketId}\nFrom: ${cleanName} (${email})\nCategory: ${category}\nMessage:\n${cleanMsg}`,
                    { rawSubject: true, replyTo: email, html: adminHtml }
                )

                // Send acknowledgement to patient
                await sendEmail(
                    email,
                    `[${ticketId}] We have received your query: ${cleanSubject}`,
                    `Hello ${cleanName},\n\nWe have received your query (Ticket ID: ${ticketId}). Our ${department} team is reviewing it.\n\nSubject: ${cleanSubject}\n\nPrescripto Support`,
                    { rawSubject: true, html: userHtml }
                ).catch(err => console.warn('[Contact] Patient ack email notice:', err.message))

                if (adminResult.sent) {
                    emailSent = true
                    emailDeliveryStatus = 'Delivered'
                    deliveryError = ''
                } else {
                    emailSent = false
                    emailDeliveryStatus = 'Failed'
                    deliveryError = adminResult.reason || 'Outbound email delivery failed'
                }
            } catch (emailError) {
                emailSent = false
                emailDeliveryStatus = 'Failed'
                deliveryError = emailError.message || 'SMTP transport error'
                console.error('[Contact] Email notification exception:', emailError)
            }
        }

        // 5. Update contact record with final delivery status
        await contactModel.findByIdAndUpdate(contactDoc._id, {
            emailDeliveryStatus,
            deliveryError
        })

        // 6. Return response with Ticket ID and classification
        return res.status(201).json({
            success: true,
            ticketId,
            category,
            department,
            priority,
            emailSent,
            emailDeliveryStatus,
            message: `Your query has been recorded under Ticket ID #${ticketId}. Our ${department} team will assist you shortly.`
        })
    } catch (error) {
        console.error('Contact Error:', error)
        res.status(500).json({
            success: false,
            message: 'Failed to submit your query. Please try again.'
        })
    }
}

export { submitContact }
