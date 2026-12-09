import 'dotenv/config'
import mongoose from 'mongoose'
import hospitalModel from '../models/hospitalModel.js'
import { bulkEnrichAllHospitals } from '../services/hospitalEnrichmentService.js'

async function main() {
    try {
        console.log('[Enrichment Script] Connecting to MongoDB Atlas...')
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('[Enrichment Script] Connected successfully.')

        const totalHospitals = await hospitalModel.countDocuments()
        console.log(`[Enrichment Script] Total hospitals in database before enrichment: ${totalHospitals}`)

        console.log('[Enrichment Script] Starting bulk enrichment across all existing hospitals in India...')
        const startTime = Date.now()
        const report = await bulkEnrichAllHospitals({ force: false })
        const durationSec = ((Date.now() - startTime) / 1000).toFixed(1)

        console.log('\n======================================================')
        console.log('HOSPITAL DATA ENRICHMENT AUDIT REPORT')
        console.log('======================================================')
        console.log(`Total Hospitals Checked: ${report.totalHospitalsChecked}`)
        console.log(`Total Hospitals Successfully Enriched: ${report.totalHospitalsSuccessfullyEnriched}`)
        console.log(`Total Fully Verified: ${report.totalFullyVerified}`)
        console.log(`Total Partially Verified: ${report.totalPartiallyVerified}`)
        console.log(`Total Pending Admin Review (Conflicts): ${report.totalPendingAdminVerification}`)
        console.log(`Time taken: ${durationSec}s`)
        console.log('\nSources Used:')
        report.sourcesUsed.forEach(s => console.log(`  - ${s}`))
        console.log('\nTop Fields Updated:')
        Object.entries(report.fieldsUpdated)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15)
            .forEach(([field, count]) => console.log(`  - ${field}: ${count} records`))

        // Sample check of Solan and Patiala hospitals
        console.log('\n--- SAMPLE INSPECTION: DISTRICT SOLAN (HIMACHAL PRADESH) ---')
        const solanHospitals = await hospitalModel.find({
            $or: [{ city: /solan/i }, { district: /solan/i }]
        }).limit(3)
        solanHospitals.forEach(h => {
            console.log(`\n• ${h.name} (${h.category || h.type})`)
            console.log(`  Contact Phone: ${h.phone || 'Information not available'}`)
            console.log(`  Official Website: ${h.website || 'Information not available'}`)
            console.log(`  OPD Timings: ${h.opdTimings || 'Information not available'}`)
            console.log(`  Emergency: ${h.emergencyTimings || 'Information not available'}`)
            console.log(`  24x7 Emergency: ${h.has24x7Emergency} | ICU: ${h.hasIcu} | Total Beds: ${h.totalBeds}`)
            console.log(`  Schemes: ${h.governmentSchemes?.join(', ') || 'None'}`)
            console.log(`  Source: ${h.sourceName} | Verified: ${h.lastVerifiedDate?.toISOString().slice(0, 10)} | Status: ${h.verificationStatus}`)
            console.log(`  Completeness Score: ${h.completenessScore}%`)
        })

        // Sample check of Punjab hospital
        console.log('\n--- SAMPLE INSPECTION: PATIALA / BATHINDA (PUNJAB) ---')
        const punjabHospitals = await hospitalModel.find({
            $or: [{ name: /rajindra/i }, { name: /aiims bathinda/i }]
        }).limit(2)
        punjabHospitals.forEach(h => {
            console.log(`\n• ${h.name} (${h.category || h.type})`)
            console.log(`  Contact Phone: ${h.phone || 'Information not available'}`)
            console.log(`  Official Website: ${h.website || 'Information not available'}`)
            console.log(`  OPD Timings: ${h.opdTimings || 'Information not available'}`)
            console.log(`  Emergency: ${h.emergencyTimings || 'Information not available'}`)
            console.log(`  Total Beds: ${h.totalBeds} | ICU Beds: ${h.icuBeds}`)
            console.log(`  Source: ${h.sourceName} | Status: ${h.verificationStatus}`)
        })

        await mongoose.disconnect()
        console.log('\n[Enrichment Script] Finished and disconnected.')
        process.exit(0)
    } catch (err) {
        console.error('[Enrichment Script] Error:', err)
        process.exit(1)
    }
}

main()
