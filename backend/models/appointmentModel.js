import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'doctor',
            required: true
        },

        // date looks like "2026-11-05", time looks like "14:30"
        date: {
            type: String,
            required: true
        },
        time: {
            type: String,
            required: true
        },

        // Why the patient is visiting (optional)
        reason: {
            type: String,
            default: ''
        },
        chiefComplaint: {
            type: String,
            default: ''
        },

        amount: {
            type: Number,
            default: 0
        },
        consultationFee: {
            type: Number,
            default: 0
        },
        convenienceFee: {
            type: Number,
            default: 0
        },

        // Primary appointment status
        status: {
            type: String,
            enum: [
                'Upcoming',
                'Confirmed',
                'Awaiting Attendance Confirmation',
                'Checked In',
                'In Progress',
                'Completed',
                'Patient No-Show',
                'Doctor/Clinic No-Show',
                'Cancelled',
                'Rescheduled',
                'Disputed',
                'Request Pending',
                'Accepted',
                'Rejected',
                'Waiting for Doctor',
                'Waiting for Patient',
                // Legacy statuses
                'Pending',
                'No-Show'
            ],
            default: 'Pending'
        },
        isInstant: {
            type: Boolean,
            default: false
        },
        instantRequestStatus: {
            type: String,
            enum: ['none', 'pending', 'accepted', 'rejected', 'expired', 'cancelled'],
            default: 'none'
        },
        instantRequestExpiresAt: {
            type: Date,
            default: null
        },
        instantRequestRejectedReason: {
            type: String,
            default: ''
        },
        preferredLanguage: {
            type: String,
            default: 'English'
        },
        doctorEarningsAmount: {
            type: Number,
            default: 0
        },
        platformCommissionAmount: {
            type: Number,
            default: 0
        },
        cancelled: {
            type: Boolean,
            default: false
        },
        cancelledBy: {
            type: String,
            enum: ['patient', 'doctor', 'admin', 'system', ''],
            default: ''
        },
        statusNote: {
            type: String,      // reason given by doctor, admin, or patient
            default: ''
        },
        attendanceStatus: {
            type: String,
            enum: ['unconfirmed', 'checked_in', 'in_progress', 'completed', 'patient_no_show', 'doctor_no_show', 'disputed'],
            default: 'unconfirmed'
        },
        unresolvedFlag: {
            type: Boolean,
            default: false
        },
        unresolvedFlagAt: {
            type: Date,
            default: null
        },
        attendanceNote: {
            type: String,
            default: ''
        },
        patientJoinedAt: {
            type: Date,
            default: null
        },
        doctorJoinedAt: {
            type: Date,
            default: null
        },
        videoCallConnected: {
            type: Boolean,
            default: false
        },
        // Complete immutable audit log of status transitions
        statusHistory: [
            {
                previousStatus: {
                    type: String,
                    default: ''
                },
                newStatus: {
                    type: String,
                    required: true
                },
                changedBy: {
                    role: {
                        type: String,
                        enum: ['patient', 'doctor', 'staff', 'admin', 'system'],
                        default: 'system'
                    },
                    id: {
                        type: mongoose.Schema.Types.ObjectId,
                        default: null
                    },
                    name: {
                        type: String,
                        default: ''
                    }
                },
                changedAt: {
                    type: Date,
                    default: Date.now
                },
                reason: {
                    type: String,
                    default: ''
                },
                attendanceEvent: {
                    type: String,
                    default: ''
                }
            }
        ],
        // Patient issue report / attendance dispute details
        dispute: {
            isDisputed: {
                type: Boolean,
                default: false
            },
            reportedBy: {
                type: String,
                default: ''
            },
            reportedAt: {
                type: Date,
                default: null
            },
            issueType: {
                type: String,
                enum: [
                    'attended_consultation',
                    'did_not_attend',
                    'doctor_unavailable',
                    'clinic_closed',
                    'online_not_connected',
                    'other',
                    ''
                ],
                default: ''
            },
            patientComment: {
                type: String,
                default: ''
            },
            resolutionStatus: {
                type: String,
                enum: [
                    'pending',
                    'resolved_completed',
                    'resolved_no_show',
                    'resolved_clinic_unavailable',
                    'resolved_refunded',
                    'rejected',
                    ''
                ],
                default: ''
            },
            resolvedBy: {
                role: {
                    type: String,
                    default: ''
                },
                id: {
                    type: mongoose.Schema.Types.ObjectId,
                    default: null
                },
                name: {
                    type: String,
                    default: ''
                }
            },
            resolvedAt: {
                type: Date,
                default: null
            },
            resolutionNote: {
                type: String,
                default: ''
            }
        },
        rescheduleCount: {
            type: Number,
            default: 0
        },

        // Consultation Mode: Offline (Visit Clinic) vs Online (Video Consultation) vs AI (AI Health Assistant Consultation)
        consultationType: {
            type: String,
            enum: ['offline', 'online', 'ai'],
            default: 'offline'
        },
        aiSessionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'ai_consultation',
            default: null
        },
        consultationFee: {
            type: Number,
            default: 0
        },
        clinicAddress: {
            type: String,
            default: ''
        },
        videoRoomId: {
            type: String,
            default: ''
        },
        videoRoomToken: {
            type: String,
            default: ''
        },
        checkInTime: {
            type: Date,
            default: null
        },
        consultationStartedAt: {
            type: Date,
            default: null
        },
        consultationEndedAt: {
            type: Date,
            default: null
        },
        payAtClinic: {
            type: Boolean,
            default: false
        },
        isPayAtClinic: {
            type: Boolean,
            default: false
        },
        prescriptionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'patient_prescription',
            default: null
        },

        // Only exists while the time slot is taken. A unique index on it
        // makes double booking impossible (see below).
        slotKey: {
            type: String
        },

        // Used on the day of the visit for the clinic queue
        queueStatus: {
            type: String,
            enum: ['Not arrived', 'Waiting', 'In consultation', 'Done'],
            default: 'Not arrived'
        },

        // Online payment (filled by the payment feature)
        paymentStatus: {
            type: String,
            enum: ['Unpaid', 'Paid', 'Failed', 'Refund pending', 'Refunded', 'Pay at Clinic'],
            default: 'Unpaid'
        },
        paymentOrderId: {
            type: String,
            default: ''
        },
        paymentId: {
            type: String,
            default: ''
        },
        paymentDate: {
            type: Date,
            default: null
        },
        paymentMethod: {
            type: String,
            default: ''
        },
        paymentSignature: {
            type: String,
            default: ''
        },
        receiptNumber: {
            type: String,
            default: ''
        },
        transactionDetails: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        // Set when the 24-hour patient reminder notification/email is sent
        // (cleared automatically if the appointment is rescheduled)
        reminder24hSentAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
)

// Two appointments can never have the same slotKey.
// "sparse" means appointments without a slotKey (cancelled ones) are ignored.
appointmentSchema.index({ slotKey: 1 }, { unique: true, sparse: true })

appointmentSchema.index({ doctorId: 1, date: 1 })
appointmentSchema.index({ userId: 1, createdAt: -1 })
appointmentSchema.index({ status: 1, date: 1, reminder24hSentAt: 1 })

const appointmentModel =
    mongoose.models.appointment ||
    mongoose.model('appointment', appointmentSchema)

export default appointmentModel
