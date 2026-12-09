import mongoose from 'mongoose'
import {
    HOSPITAL_TYPES,
    VERIFICATION_STATUSES,
    BOOKING_AVAILABILITY_STATES
} from '../utils/constants.js'

const reviewSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },
        patientName: {
            type: String,
            required: true,
            trim: true
        },
        rating: {
            type: Number,
            min: 1,
            max: 5,
            required: true
        },
        comment: {
            type: String,
            default: '',
            maxlength: 600
        },
        verifiedVisit: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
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

// A hospital, clinic, medical college, CHC/PHC, diagnostic centre, or private clinic.
// Doctors point to their hospital with doctor.hospitalId.
const hospitalSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        normalizedName: {
            type: String,
            default: '',
            trim: true
        },
        country: {
            type: String,
            default: 'India',
            trim: true
        },
        type: {
            type: String,
            enum: HOSPITAL_TYPES,
            default: 'Clinic'
        },
        sector: {
            type: String,
            enum: ['Government', 'Private', 'Trust/NGO'],
            default: 'Government'
        },
        line1: {
            type: String,
            default: ''
        },
        address: {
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
        phone: {
            type: String,
            default: ''
        },
        email: {
            type: String,
            default: ''
        },
        image: {
            type: String,
            default: ''
        },
        website: {
            type: String,
            default: ''
        },
        about: {
            type: String,
            default: ''
        },
        availableSpecialties: {
            type: [String],
            default: []
        },
        facilities: {
            type: [String],
            default: []
        },
        consultationAvailability: {
            type: String,
            enum: BOOKING_AVAILABILITY_STATES,
            default: 'unconfirmed'
        },
        operatingHours: {
            type: String,
            default: ''
        },
        emergencyServices: {
            type: String,
            default: ''
        },
        appointmentBookingAvailable: {
            type: Boolean,
            default: false
        },
        // Explicit verification lifecycle & data provenance
        verificationStatus: {
            type: String,
            enum: VERIFICATION_STATUSES,
            default: 'Verified'
        },
        lastVerifiedDate: {
            type: Date,
            default: null
        },
        sourceReference: {
            type: String,
            default: ''
        },
        source: {
            type: String,
            enum: ['manual', 'verified_catalog', 'osm', 'gov'],
            default: 'verified_catalog'
        },
        sourceId: {
            type: String,
            default: ''
        },
        lastFetchedAt: {
            type: Date,
            default: null
        },
        reviews: {
            type: [reviewSchema],
            default: []
        },
        // Legacy boolean flag preserved for backward compatibility
        verified: {
            type: Boolean,
            default: true
        },
        // Hospital Description & Categorization
        category: {
            type: String,
            default: '',
            trim: true
        },
        areaServed: {
            type: String,
            default: '',
            trim: true
        },
        mainServices: {
            type: [String],
            default: []
        },
        // Detailed Operating Hours & Timings
        opdTimings: {
            type: String,
            default: '',
            trim: true
        },
        emergencyTimings: {
            type: String,
            default: '',
            trim: true
        },
        hospitalOpeningHours: {
            type: String,
            default: '',
            trim: true
        },
        weeklyClosingDays: {
            type: [String],
            default: []
        },
        departmentTimings: {
            type: [{
                department: { type: String, trim: true },
                timings: { type: String, trim: true }
            }],
            default: []
        },
        // Emergency Services Verification
        has24x7Emergency: {
            type: Boolean,
            default: false
        },
        hasAmbulance: {
            type: Boolean,
            default: false
        },
        hasTraumaCare: {
            type: Boolean,
            default: false
        },
        hasIcu: {
            type: Boolean,
            default: false
        },
        hasEmergencyWard: {
            type: Boolean,
            default: false
        },
        hasBloodBank: {
            type: Boolean,
            default: false
        },
        emergencyHelpline: {
            type: String,
            default: '',
            trim: true
        },
        emergencyDetails: {
            type: [String],
            default: []
        },
        // Facilities & Diagnostics Verification
        diagnostics: {
            type: [String],
            default: []
        },
        hasOperationTheatre: {
            type: Boolean,
            default: false
        },
        hasPharmacy: {
            type: Boolean,
            default: false
        },
        hasMaternityChildCare: {
            type: Boolean,
            default: false
        },
        // Additional Hospital Metrics & Accreditation
        totalBeds: {
            type: Number,
            default: null
        },
        icuBeds: {
            type: Number,
            default: null
        },
        departments: {
            type: [String],
            default: []
        },
        governmentSchemes: {
            type: [String],
            default: []
        },
        isAyushmanEmpaneled: {
            type: Boolean,
            default: false
        },
        hfrId: {
            type: String,
            default: '',
            trim: true
        },
        registrationNumber: {
            type: String,
            default: '',
            trim: true
        },
        // Data Provenance & Source Metadata
        sourceName: {
            type: String,
            default: '',
            trim: true
        },
        sourceUrl: {
            type: String,
            default: '',
            trim: true
        },
        completenessScore: {
            type: Number,
            default: 0
        },
        missingFields: {
            type: [String],
            default: []
        },
        // Automated Periodic Sync & Conflict Management
        lastSyncedAt: {
            type: Date,
            default: null
        },
        syncStatus: {
            type: String,
            enum: ['idle', 'syncing', 'synced', 'conflict', 'failed', 'pending_review'],
            default: 'idle'
        },
        conflictFlag: {
            type: Boolean,
            default: false
        },
        conflicts: {
            type: [{
                field: { type: String, required: true },
                currentValue: { type: mongoose.Schema.Types.Mixed },
                proposedValue: { type: mongoose.Schema.Types.Mixed },
                source: { type: String },
                sourceUrl: { type: String },
                detectedAt: { type: Date, default: Date.now },
                status: { type: String, enum: ['pending', 'resolved', 'ignored'], default: 'pending' }
            }],
            default: []
        },
        updateHistory: {
            type: [{
                field: { type: String, required: true },
                oldValue: { type: mongoose.Schema.Types.Mixed },
                newValue: { type: mongoose.Schema.Types.Mixed },
                source: { type: String },
                sourceUrl: { type: String },
                updatedBy: { type: String, default: 'system_enrichment' },
                updatedAt: { type: Date, default: Date.now }
            }],
            default: []
        }
    },
    {
        timestamps: true
    }
)

hospitalSchema.pre('save', function syncHospitalFields() {
    if (this.name) {
        this.normalizedName = this.name.toLowerCase().trim()
    }
    if (!this.country) {
        this.country = 'India'
    }

    if (!this.sector) {
        const lowerName = (this.name || '').toLowerCase()
        const lowerType = (this.type || '').toLowerCase()
        if (
            lowerName.includes('civil') ||
            lowerName.includes('govt') ||
            lowerName.includes('government') ||
            lowerName.includes('aiims') ||
            lowerName.includes('pgimer') ||
            lowerName.includes('gmch') ||
            lowerName.includes('esic') ||
            lowerName.includes('chc') ||
            lowerName.includes('phc') ||
            lowerName.includes('community health') ||
            lowerName.includes('primary health') ||
            lowerName.includes('zonal hospital') ||
            lowerName.includes('district hospital') ||
            lowerName.includes('sub-divisional') ||
            lowerType.includes('government') ||
            lowerType.includes('community') ||
            lowerType.includes('primary')
        ) {
            this.sector = 'Government'
        } else {
            this.sector = 'Private'
        }
    }

    if (!this.line1 && this.address) {
        this.line1 = this.address
    } else if (!this.address && this.line1) {
        this.address = this.line1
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

    // Synchronize category with type if not specified
    if (!this.category) {
        if (this.type && this.type !== 'Hospital' && this.type !== 'Clinic') {
            this.category = this.type
        } else {
            const lowerName = (this.name || '').toLowerCase()
            if (lowerName.includes('district hospital') || lowerName.includes('zonal hospital')) {
                this.category = 'District Hospital'
            } else if (lowerName.includes('civil hospital')) {
                this.category = 'Civil Hospital'
            } else if (lowerName.includes('medical college') || lowerName.includes('aiims') || lowerName.includes('pgimer')) {
                this.category = 'Medical College Hospital'
            } else if (lowerName.includes('sub-divisional') || lowerName.includes('sub divisional')) {
                this.category = 'Sub-Divisional Hospital'
            } else if (lowerName.includes('chc') || lowerName.includes('community health')) {
                this.category = 'Community Health Centre'
            } else if (lowerName.includes('phc') || lowerName.includes('primary health')) {
                this.category = 'Primary Health Centre'
            } else if (lowerName.includes('multi-special') || lowerName.includes('multispecial')) {
                this.category = 'Multi-Speciality Hospital'
            } else if (lowerName.includes('super-special') || lowerName.includes('superspecial')) {
                this.category = 'Super-Specialty Hospital'
            } else {
                this.category = this.type || 'General Hospital'
            }
        }
    }

    // Bidirectional sync for source reference & sourceName
    if (this.sourceName && !this.sourceReference) {
        this.sourceReference = this.sourceName
    } else if (this.sourceReference && !this.sourceName) {
        this.sourceName = this.sourceReference
    }

    // Compute completeness score & missing fields
    const missing = []
    let score = 0

    // 1. Contact Phone (10%)
    if (this.phone && this.phone.trim()) score += 10; else missing.push('phone')
    // 2. Email Address (5%)
    if (this.email && this.email.trim()) score += 5; else missing.push('email')
    // 3. Official Website (10%)
    if (this.website && this.website.trim()) score += 10; else missing.push('website')
    // 4. Description/About (10%)
    if (this.about && this.about.trim().length > 15) score += 10; else missing.push('about')
    // 5. Operating Hours / OPD Timings (10%)
    if ((this.opdTimings && this.opdTimings.trim()) || (this.operatingHours && this.operatingHours.trim())) score += 10; else missing.push('opdTimings')
    // 6. Emergency Services (10%)
    if ((this.emergencyServices && this.emergencyServices.trim()) || (this.emergencyTimings && this.emergencyTimings.trim()) || this.has24x7Emergency) score += 10; else missing.push('emergencyServices')
    // 7. Facilities (10%)
    if (Array.isArray(this.facilities) && this.facilities.length > 0) score += 10; else missing.push('facilities')
    // 8. Departments & Specialties (10%)
    if ((Array.isArray(this.availableSpecialties) && this.availableSpecialties.length > 0) || (Array.isArray(this.departments) && this.departments.length > 0)) score += 10; else missing.push('departments')
    // 9. Bed Capacity (10%)
    if (typeof this.totalBeds === 'number' && this.totalBeds > 0) score += 10; else missing.push('totalBeds')
    // 10. Government Schemes / PM-JAY (5%)
    if ((Array.isArray(this.governmentSchemes) && this.governmentSchemes.length > 0) || this.isAyushmanEmpaneled) score += 5; else missing.push('governmentSchemes')
    // 11. Geo coordinates (5%)
    if (typeof this.latitude === 'number' && typeof this.longitude === 'number') score += 5; else missing.push('coordinates')
    // 12. Full Address & PIN code (5%)
    if ((this.address || this.line1) && this.pinCode) score += 5; else missing.push('pinCode')

    this.completenessScore = Math.min(100, score)
    this.missingFields = missing

    // Keep verified boolean aligned with verificationStatus
    if (this.verificationStatus === 'Verified' || this.verificationStatus === 'Partially Verified') {
        this.verified = true
    } else {
        this.verified = false
    }
})

hospitalSchema.index({ location: '2dsphere' }, { sparse: true })
hospitalSchema.index({ name: 1 })
hospitalSchema.index({ verified: 1, name: 1 })
hospitalSchema.index({ verified: 1, verificationStatus: 1, name: 1 })
hospitalSchema.index({ state: 1, city: 1, verificationStatus: 1 })
hospitalSchema.index({ state: 1, city: 1, availableSpecialties: 1 })
hospitalSchema.index({ verified: 1, state: 1, city: 1, availableSpecialties: 1 })
hospitalSchema.index({ availableSpecialties: 1, state: 1, city: 1 })
hospitalSchema.index({ district: 1, pinCode: 1 })
hospitalSchema.index({ normalizedName: 1 })
hospitalSchema.index({ sourceId: 1 }, { sparse: true })
hospitalSchema.index({ source: 1 })
hospitalSchema.index({ conflictFlag: 1 })
hospitalSchema.index({ syncStatus: 1 })
hospitalSchema.index({ completenessScore: 1 })
hospitalSchema.index({ hfrId: 1 }, { sparse: true })

const hospitalModel =
    mongoose.models.hospital ||
    mongoose.model('hospital', hospitalSchema)

export default hospitalModel
