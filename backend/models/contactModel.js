import mongoose from 'mongoose'
import {
    QUERY_CATEGORIES,
    QUERY_DEPARTMENTS,
    QUERY_STATUSES,
    QUERY_PRIORITIES,
    generateTicketId
} from '../utils/queryHelpers.js'

const replySchema = new mongoose.Schema({
    senderRole: {
        type: String,
        enum: ['user', 'admin', 'staff'],
        required: true
    },
    senderName: {
        type: String,
        required: true
    },
    senderId: {
        type: String,
        default: ''
    },
    message: {
        type: String,
        required: true
    },
    sentAt: {
        type: Date,
        default: Date.now
    },
    emailSent: {
        type: Boolean,
        default: false
    }
})

const internalNoteSchema = new mongoose.Schema({
    authorId: {
        type: String,
        required: true
    },
    authorName: {
        type: String,
        required: true
    },
    authorRole: {
        type: String,
        required: true
    },
    note: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
})

const activityLogSchema = new mongoose.Schema({
    action: {
        type: String,
        required: true
    },
    fromStatus: {
        type: String,
        default: ''
    },
    toStatus: {
        type: String,
        default: ''
    },
    actorId: {
        type: String,
        default: ''
    },
    actorName: {
        type: String,
        required: true
    },
    actorRole: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    reason: {
        type: String,
        default: ''
    }
})

const contactSchema = new mongoose.Schema(
    {
        ticketId: {
            type: String,
            default: generateTicketId,
            index: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true
        },

        phone: {
            type: String,
            required: true,
            trim: true
        },

        subject: {
            type: String,
            required: true,
            trim: true
        },

        message: {
            type: String,
            required: true
        },

        category: {
            type: String,
            enum: QUERY_CATEGORIES,
            default: 'General Queries and Feedback',
            index: true
        },

        department: {
            type: String,
            enum: QUERY_DEPARTMENTS,
            default: 'General Support',
            index: true
        },

        priority: {
            type: String,
            enum: QUERY_PRIORITIES,
            default: 'Medium',
            index: true
        },

        status: {
            type: String,
            enum: QUERY_STATUSES,
            default: 'New',
            index: true
        },

        assignedTo: {
            staffId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'staff',
                default: null
            },
            name: {
                type: String,
                default: ''
            },
            email: {
                type: String,
                default: ''
            },
            role: {
                type: String,
                default: ''
            },
            assignedAt: {
                type: Date,
                default: null
            },
            assignedBy: {
                type: String,
                default: ''
            }
        },

        replies: {
            type: [replySchema],
            default: []
        },

        internalNotes: {
            type: [internalNoteSchema],
            default: []
        },

        activityLog: {
            type: [activityLogSchema],
            default: []
        },

        deadline: {
            type: Date,
            default: null
        },

        escalation: {
            isEscalated: {
                type: Boolean,
                default: false
            },
            escalatedAt: {
                type: Date,
                default: null
            },
            escalatedBy: {
                type: String,
                default: ''
            },
            reason: {
                type: String,
                default: ''
            },
            targetDepartment: {
                type: String,
                default: ''
            }
        },

        resolvedAt: {
            type: Date,
            default: null
        },

        resolvedBy: {
            type: String,
            default: ''
        },

        investigationFindings: {
            type: String,
            default: ''
        },

        resolutionSummary: {
            type: String,
            default: ''
        },

        closedAt: {
            type: Date,
            default: null
        },

        closedBy: {
            type: String,
            default: ''
        },

        submittedAt: {
            type: Date,
            default: Date.now
        },

        emailDeliveryStatus: {
            type: String,
            enum: ['Delivered', 'Pending', 'Failed', 'Unconfigured'],
            default: 'Pending'
        },

        deliveryError: {
            type: String,
            default: ''
        }
    },
    {
        timestamps: true
    }
)

contactSchema.index({ status: 1, department: 1 })
contactSchema.index({ 'assignedTo.staffId': 1, status: 1 })
contactSchema.index({ createdAt: -1 })

const contactModel =
    mongoose.models.contact ||
    mongoose.model('contact', contactSchema)

export default contactModel
