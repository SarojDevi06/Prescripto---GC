import 'dotenv/config'
import mongoose from 'mongoose'
import doctorModel from '../models/doctorModel.js'
import hospitalModel from '../models/hospitalModel.js'
import { approvedDoctorFilter, hospitalFields, getReliabilityMap, toDoctorResponse } from '../utils/doctorHelpers.js'

async function check() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected successfully!');

  // Check hospitals
  const hospitals = await hospitalModel.find({});
  console.log('\n--- HOSPITALS (' + hospitals.length + ') ---');
  hospitals.forEach((h, i) => {
    console.log(`${i+1}. [${h._id}] "${h.name}" | type: ${h.type} | city: ${h.city} | verified: ${h.verified}`);
  });

  // Check all doctors
  const allDoctors = await doctorModel.find({});
  console.log('\n--- ALL DOCTORS IN DB (' + allDoctors.length + ') ---');
  allDoctors.forEach((d, i) => {
    console.log(`${i+1}. [${d._id}] "${d.name}" | spec: ${d.speciality} | avail: ${d.available} | approval: ${d.approvalStatus} | hospId: ${d.hospitalId}`);
  });

  // Check approved available doctors (what /api/doctor/list queries)
  const approvedAvailable = await doctorModel.find({ available: true, ...approvedDoctorFilter }).populate('hospitalId', hospitalFields);
  console.log('\n--- MATCHING /api/doctor/list QUERY (' + approvedAvailable.length + ') ---');
  approvedAvailable.forEach((d, i) => {
    console.log(`${i+1}. "${d.name}" | hospital: ${d.hospitalId?.name || 'none'}`);
  });

  await mongoose.disconnect();
}

check().catch(console.error);
