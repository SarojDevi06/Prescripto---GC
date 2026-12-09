import mongoose from 'mongoose'
import auditLogModel from '../models/auditLogModel.js'
import userModel from '../models/userModel.js'

export const logAudit = async ({
    actorId = null,
    actorEmail = '',
    action,
    targetType,
    targetId = '',
    targetName = '',
    summary,
    details = {}
}) => {
    try {
        const validActorId = actorId && mongoose.Types.ObjectId.isValid(actorId) ? actorId : null
        let email = actorEmail
        if (!email && validActorId) {
            const actor = await userModel.findById(validActorId).select('email').lean()
            email = actor?.email || ''
        }

        // Infer targetType from action prefix if omitted
        let resolvedTargetType = targetType
        if (!resolvedTargetType) {
            const prefix = String(action || '').split('.')[0]
            if (['hospital', 'doctor', 'specialty', 'import', 'system', 'query', 'staff'].includes(prefix)) {
                resolvedTargetType = prefix
            } else {
                resolvedTargetType = 'system'
            }
        }

        await auditLogModel.create({
            actorId: validActorId,
            actorEmail: email,
            action,
            targetType: resolvedTargetType,
            targetId: targetId ? String(targetId) : '',
            targetName: String(targetName || '').slice(0, 160),
            summary: String(summary || action).slice(0, 400),
            details
        })
    } catch (error) {
        // Audit logging should never block valid admin operations
        console.warn('Audit log write skipped:', error.message)
    }
}
