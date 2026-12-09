import mongoose from 'mongoose'
import {
    VERIFICATION_STATUSES,
    BOOKING_AVAILABILITY_STATES
} from '../utils/constants.js'

// One working period in the week, for example Monday 09:00 - 13:00
const workingHoursSchema = new mongoose.Schema(
    {
        day: {
            type: Number,    // 0 = Sunday ... 6 = Saturday
            min: 0,
            max: 6,
            required: true
        },
        startTime: {
            type: String,    // "09:00"
            required: true
        },
        endTime: {
            type: String,    // "13:00"
            required: true
        }
    },
    { _id: false }
)

const geoPointSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },
        coordinates: {
            type: [Number], // [longitude, latitude]
            default: undefined
        }
    },
    { _id: false }
)

const doctorSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: false,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: false
        },
        image: {
            type: String,
            default: ''
        },
        speciality: {
            type: String,
            required: true,
            trim: true
        },
        degree: {
            type: String,
            default: ''
        },
        experience: {
            type: String,
            default: ''
        },
        experienceYears: {
            type: Number,
            default: 0
        },
        about: {
            type: String,
            default: ''
        },
        fees: {
            type: Number,
            default: 0
        },
        serviceType: {
            type: String,
            enum: ['online_only', 'offline_only', 'both'],
            default: 'both'
        },
        isOnlineOnly: {
            type: Boolean,
            default: false
        },
        onlineConsentGiven: {
            type: Boolean,
            default: false
        },
        onlineConsentDate: {
            type: Date,
            default: null
        },
        isOnlineConsultationEnabled: {
            type: Boolean,
            default: false
        },
        onlineConsultationStatus: {
            type: String,
            enum: ['disabled', 'pending_approval', 'approved', 'rejected', 'suspended'],
            default: 'disabled'
        },
        verificationDocuments: [
            {
                title: { type: String, default: '' },
                url: { type: String, default: '' },
                verifiedAt: { type: Date, default: null }
            }
        ],
        languages: {
            type: [String],
            default: ['English', 'Hindi']
        },
        liveAvailabilityStatus: {
            type: String,
            enum: [
                'online_now',
                'available_today',
                'next_available_slot',
                'busy',
                'offline',
                'temporarily_unavailable'
            ],
            default: 'offline'
        },
        lastActiveAt: {
            type: Date,
            default: null
        },
        currentConsultationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'appointment',
            default: null
        },
        earnings: {
            totalEarnings: {
                type: Number,
                default: 0
            },
            onlineEarnings: {
                type: Number,
                default: 0
            },
            offlineEarnings: {
                type: Number,
                default: 0
            },
            totalConsultations: {
                type: Number,
                default: 0
            }
        },
        // Fixed monthly salary paid by Admin (INR) and % commission kept by Admin from consultation fees
        monthlySalary: {
            type: Number,
            default: 0,
            min: 0
        },
        salaryConfiguredByAdmin: {
            type: Boolean,
            default: false
        },
        platformCommissionPercent: {
            type: Number,
            default: 10,
            min: 0,
            max: 100
        },
        consultationModes: {
            offline: {
                enabled: {
                    type: Boolean,
                    default: true
                },
                fee: {
                    type: Number,
                    default: 500
                },
                allowPayAtClinic: {
                    type: Boolean,
                    default: true
                }
            },
            online: {
                enabled: {
                    type: Boolean,
                    default: false
                },
                fee: {
                    type: Number,
                    default: 500
                },
                approvalStatus: {
                    type: String,
                    enum: ['disabled', 'pending_approval', 'approved', 'rejected', 'suspended'],
                    default: 'disabled'
                },
                rejectionReason: {
                    type: String,
                    default: ''
                },
                requestedAt: {
                    type: Date,
                    default: null
                },
                approvedAt: {
                    type: Date,
                    default: null
                },
                availableDays: {
                    type: [String],
                    default: []
                },
                availableSlots: {
                    type: [String],
                    default: []
                },
                slotDuration: {
                    type: Number,
                    default: 30
                },
                maxPerSlot: {
                    type: Number,
                    default: 1
                },
                instantConsultationEnabled: {
                    type: Boolean,
                    default: true
                },
                instructions: {
                    type: String,
                    default: ''
                }
            }
        },
        phone: {
            type: String,
            default: ''
        },

        // Old address field. Still used for doctors who have no hospital.
        address: {
            line1: {
                type: String,
                default: ''
            },
            line2: {
                type: String,
                default: ''
            }
        },

        // Structured Indian clinic location fields
        clinicAddress: {
            type: String,
            default: ''
        },
        city: {
            type: String,
            default: '',
            trim: true
        },
        district: {
            type: String,
            default: '',
            trim: true
        },
        state: {
            type: String,
            default: '',
            trim: true
        },
        pinCode: {
            type: String,
            default: '',
            trim: true
        },
        latitude: {
            type: Number,
            default: null
        },
        longitude: {
            type: Number,
            default: null
        },
        location: {
            type: geoPointSchema,
            default: undefined
        },

        // Primary specialty and list of all sub-specialties
        specialties: {
            type: [String],
            default: []
        },

        // Practice locations / hospital affiliations
        practiceLocations: [
            {
                hospitalId: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: 'hospital',
                    default: null
                },
                hospitalName: {
                    type: String,
                    default: ''
                },
                address: {
                    type: String,
                    default: ''
                },
                city: {
                    type: String,
                    default: ''
                },
                district: {
                    type: String,
                    default: ''
                },
                state: {
                    type: String,
                    default: ''
                },
                pinCode: {
                    type: String,
                    default: ''
                },
                coordinates: {
                    type: [Number], // [lng, lat]
                    default: undefined
                },
                consultationFee: {
                    type: Number,
                    default: null
                },
                days: {
                    type: [String],
                    default: []
                },
                timings: {
                    type: String,
                    default: ''
                }
            }
        ],

        // The hospital or clinic where the doctor practices
        hospitalId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'hospital',
            default: null
        },

        // Medical Council / NMC registration details (verifiable)
        registrationNumber: {
            type: String,
            default: '',
            trim: true
        },
        medicalCouncil: {
            type: String,
            default: '',
            trim: true
        },
        registrationDetails: {
            registrationNumber: {
                type: String,
                default: '',
                trim: true
            },
            medicalCouncil: {
                type: String,
                default: '',
                trim: true
            },
            registrationYear: {
                type: Number,
                default: null
            }
        },

        source: {
            type: String,
            enum: ['prescripto', 'verified_registry', 'osm', 'abdm', 'abdm_hpr', 'nmc_nmr', 'manual'],
            default: 'prescripto'
        },
        profileCategory: {
            type: String,
            enum: ['prescripto_registered', 'external_discovered'],
            default: 'prescripto_registered'
        },
        hasJoinedPrescripto: {
            type: Boolean,
            default: true
        },
        onboardingOrigin: {
            type: String,
            enum: ['seeded', 'admin_added', 'self_registered', 'external_discovered', 'claimed'],
            default: 'admin_added'
        },
        bookingConsentGiven: {
            type: Boolean,
            default: true
        },
        bookingConsentDate: {
            type: Date,
            default: null
        },
        termsAccepted: {
            type: Boolean,
            default: true
        },
        termsAcceptedAt: {
            type: Date,
            default: null
        },
        externalSourceId: {
            type: String,
            default: '',
            trim: true
        },
        externalRegistrySource: {
            type: String,
            default: '',
            trim: true
        },
        hprId: {
            type: String,
            default: '',
            trim: true
        },
        nmrUid: {
            type: String,
            default: '',
            trim: true
        },
        systemOfMedicine: {
            type: String,
            default: 'Modern Medicine',
            trim: true
        },
        lastSyncedAt: {
            type: Date,
            default: null
        },
        lastCheckedDate: {
            type: Date,
            default: null
        },
        verificationSource: {
            type: String,
            default: '',
            trim: true
        },
        verificationDate: {
            type: Date,
            default: null
        },
        verificationNotes: {
            type: String,
            default: ''
        },
        claimStatus: {
            type: String,
            enum: ['unclaimed', 'claim_pending', 'claimed', 'rejected'],
            default: 'claimed'
        },
        conflictFlag: {
            type: Boolean,
            default: false
        },
        conflictDetails: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        rawExternalPayload: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        status: {
            type: String,
            enum: ['active', 'inactive'],
            default: 'active'
        },

        // Doctors who register themselves start as 'pending' / 'Pending Verification' and the admin approves them.
        approvalStatus: {
            type: String,
            enum: ['pending', 'approved', 'rejected'],
            default: 'approved'
        },
        approvalNote: {
            type: String,
            default: ''
        },
        verificationStatus: {
            type: String,
            enum: VERIFICATION_STATUSES,
            default: 'Verified'
        },
        sourceReference: {
            type: String,
            default: ''
        },
        lastVerifiedDate: {
            type: Date,
            default: null
        },

        // Explicit appointment acceptance & availability state
        available: {
            type: Boolean,
            default: true
        },
        bookingStatus: {
            type: String,
            enum: BOOKING_AVAILABILITY_STATES,
            default: 'accepting'
        },

        // Verified patient rating metrics (computed only from genuine patient ratings)
        ratingAverage: {
            type: Number,
            default: 0
        },
        ratingCount: {
            type: Number,
            default: 0
        },

        // Weekly working hours, minutes per patient and days of leave.
        // If availability is empty the default (Mon-Sat 10:00-17:00) is used.
        availability: {
            type: [workingHoursSchema],
            default: undefined
        },
        slotDuration: {
            type: Number,
            default: 30
        },
        unavailableDates: {
            type: [String],     // ["2026-11-10", "2026-11-11"]
            default: []
        }
    },
    {
        timestamps: true
    }
)

doctorSchema.pre('save', function syncDoctorFields() {
    if (this.experience && (!this.experienceYears || this.isModified('experience'))) {
        const match = String(this.experience).match(/(\d+(\.\d+)?)/)
        this.experienceYears = match ? Number(match[1]) : 0
    }

    if (
        typeof this.latitude === 'number' &&
        Number.isFinite(this.latitude) &&
        typeof this.longitude === 'number' &&
        Number.isFinite(this.longitude)
    ) {
        this.location = {
            type: 'Point',
            coordinates: [this.longitude, this.latitude]
        }
    } else if (
        this.location &&
        Array.isArray(this.location.coordinates) &&
        this.location.coordinates.length === 2
    ) {
        this.longitude = this.location.coordinates[0]
        this.latitude = this.location.coordinates[1]
    } else {
        this.location = undefined
    }

    if (this.speciality && (!this.specialties || this.specialties.length === 0)) {
        this.specialties = [this.speciality]
    }

    if (this.registrationNumber && !this.registrationDetails?.registrationNumber) {
        this.registrationDetails = {
            ...(this.registrationDetails || {}),
            registrationNumber: this.registrationNumber,
            medicalCouncil: this.medicalCouncil || ''
        }
    } else if (this.registrationDetails?.registrationNumber && !this.registrationNumber) {
        this.registrationNumber = this.registrationDetails.registrationNumber
        if (this.registrationDetails.medicalCouncil && !this.medicalCouncil) {
            this.medicalCouncil = this.registrationDetails.medicalCouncil
        }
    }

    if (this.isModified('approvalStatus')) {
        if (this.approvalStatus === 'pending') this.verificationStatus = 'Pending Verification'
        else if (this.approvalStatus === 'rejected') this.verificationStatus = 'Inactive'
        else if (this.approvalStatus === 'approved' && this.verificationStatus === 'Pending Verification') {
            this.verificationStatus = 'Verified'
        }
    }

    if (!this.available && this.bookingStatus === 'accepting') {
        this.bookingStatus = 'temporarily_unavailable'
    } else if (this.available && this.bookingStatus === 'temporarily_unavailable' && this.isModified('available')) {
        this.bookingStatus = 'accepting'
    }

    if (this.serviceType === 'online_only' || this.isOnlineOnly) {
        this.isOnlineOnly = true
        this.serviceType = 'online_only'
        if (this.consultationModes?.offline) {
            this.consultationModes.offline.enabled = false
        }
    } else if (this.serviceType === 'offline_only') {
        this.isOnlineOnly = false
        if (this.consultationModes?.online) {
            this.consultationModes.online.enabled = false
        }
    }

    if (!this.consultationModes) {
        this.consultationModes = { offline: { enabled: true }, online: { enabled: false } }
    }
    if (!this.consultationModes.online) {
        this.consultationModes.online = { enabled: false, approvalStatus: 'disabled' }
    }

    // Sync online consultation fields
    if (this.isModified('isOnlineConsultationEnabled')) {
        this.consultationModes.online.enabled = Boolean(this.isOnlineConsultationEnabled)
    } else if (this.consultationModes?.online?.enabled !== undefined) {
        this.isOnlineConsultationEnabled = Boolean(this.consultationModes.online.enabled)
    }

    if (this.isModified('onlineConsultationStatus')) {
        this.consultationModes.online.approvalStatus = this.onlineConsultationStatus
    } else if (this.consultationModes?.online?.approvalStatus) {
        this.onlineConsultationStatus = this.consultationModes.online.approvalStatus
    }

    if (this.onlineConsentGiven && !this.onlineConsentDate) {
        this.onlineConsentDate = new Date()
    }

    // Omit empty email so partial unique index never collides on external profiles without email
    if (this.email === '' || this.email === null) {
        this.email = undefined
    }

    // Strict safety invariant: external discovered profiles that have NOT joined Prescripto
    // must NEVER have login credentials, booking consent, or active appointment slots.
    if (this.profileCategory === 'external_discovered' && !this.hasJoinedPrescripto) {
        this.password = undefined
        this.bookingConsentGiven = false
        this.termsAccepted = false
        this.available = false
        this.bookingStatus = 'unconfirmed'
        this.liveAvailabilityStatus = 'offline'
        if (this.consultationModes?.offline) this.consultationModes.offline.enabled = false
        if (this.consultationModes?.online) this.consultationModes.online.enabled = false
    }
})

doctorSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } })
doctorSchema.index({ profileCategory: 1, hasJoinedPrescripto: 1 })
doctorSchema.index({ externalSourceId: 1 }, { sparse: true })
doctorSchema.index({ hprId: 1 }, { sparse: true })
doctorSchema.index({ registrationNumber: 1 }, { sparse: true })

doctorSchema.index({ location: '2dsphere' }, { sparse: true })
doctorSchema.index({ serviceType: 1, liveAvailabilityStatus: 1 })
doctorSchema.index({ 'consultationModes.online.approvalStatus': 1, 'consultationModes.online.enabled': 1 })
doctorSchema.index({ state: 1, district: 1, city: 1, speciality: 1 })
doctorSchema.index({ state: 1, city: 1, speciality: 1 })
doctorSchema.index({ district: 1, speciality: 1 })
doctorSchema.index({ city: 1, speciality: 1 })
doctorSchema.index({ pinCode: 1, speciality: 1 })
doctorSchema.index({ pinCode: 1, approvalStatus: 1 })
doctorSchema.index({ status: 1, approvalStatus: 1 })

const doctorModel =
    mongoose.models.doctor ||
    mongoose.model('doctor', doctorSchema)

export default doctorModel
