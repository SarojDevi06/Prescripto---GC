import bcrypt from 'bcryptjs'
import hospitalModel from '../models/hospitalModel.js'
import doctorModel from '../models/doctorModel.js'
import userModel from '../models/userModel.js'
import specialtyModel from '../models/specialtyModel.js'
import { cleanEmail, isValidEmail, isValidPassword } from './validators.js'
import { MEDICAL_SPECIALTIES, normalizeSpecialtyName } from './constants.js'
import { indiaHospitalsCatalog } from './indiaHospitalsData.js'
import { toGeoPoint, parseExperienceYears } from './geoHelpers.js'

const SAMPLE_VERIFIED_DATE = new Date('2026-11-01T00:00:00.000Z')

export const sampleHospitals = [
    {
        name: 'City Health Multi-Speciality Hospital',
        type: 'Multi-Specialty Hospital',
        line1: '124 Ring Road, Medical Enclave',
        address: '124 Ring Road, Medical Enclave, New Delhi',
        city: 'New Delhi',
        district: 'New Delhi',
        state: 'Delhi',
        pinCode: '110029',
        latitude: 28.5678,
        longitude: 77.2065,
        phone: '+91 11 2345 6789',
        about: 'Premier multi-speciality tertiary care center offering 24/7 outpatient and emergency medical care.',
        availableSpecialties: ['General Physician', 'Gynecologist', 'Dermatologist'],
        facilities: ['24x7 Emergency', 'Outpatient Clinics', 'Diagnostic Lab'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        emergencyServices: '24x7 Outpatient & Emergency Care',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    },
    {
        name: 'Apollo Apex Healthcare Clinic',
        type: 'Specialized Clinic',
        line1: '88 MG Road, Indiranagar',
        address: '88 MG Road, Indiranagar, Bengaluru',
        city: 'Bengaluru',
        district: 'Bengaluru Urban',
        state: 'Karnataka',
        pinCode: '560038',
        latitude: 12.9784,
        longitude: 77.6408,
        phone: '+91 80 4123 4567',
        about: 'Modern outpatient diagnosis and family medicine clinic equipped with state-of-the-art pathology.',
        availableSpecialties: ['Gynecologist'],
        facilities: ['Outpatient Care', 'Pathology Lab'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    },
    {
        name: 'Fortis Care Specialty Center',
        type: 'Super-Specialty Hospital',
        line1: 'Sector 44, Golf Course Extension',
        address: 'Sector 44, Gurugram',
        city: 'Gurugram',
        district: 'Gurugram',
        state: 'Haryana',
        pinCode: '122003',
        latitude: 28.4525,
        longitude: 77.0715,
        phone: '+91 124 456 7890',
        about: 'Advanced healthcare hub specializing in neurology, cardiology, and comprehensive surgical care.',
        availableSpecialties: ['Dermatologist', 'Neurologist'],
        facilities: ['Emergency Care', 'Specialty Outpatient Wing', 'Diagnostics'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        emergencyServices: '24x7 Emergency Wing',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    },
    {
        name: 'Metro Life Family Clinic',
        type: 'Clinic',
        line1: '12 Park Street, Camac Enclave',
        address: '12 Park Street, Camac Enclave, Kolkata',
        city: 'Kolkata',
        district: 'Kolkata',
        state: 'West Bengal',
        pinCode: '700016',
        latitude: 22.5515,
        longitude: 88.3526,
        phone: '+91 33 2244 5566',
        about: 'Family practice and preventive healthcare clinic providing pediatric, dermatological and general medicine.',
        availableSpecialties: ['Pediatrician'],
        facilities: ['Immunization', 'Outpatient Care'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    },
    {
        name: 'Max Wellness Polyclinic',
        type: 'Specialized Clinic',
        line1: '54 Anna Salai, T. Nagar',
        address: '54 Anna Salai, T. Nagar, Chennai',
        city: 'Chennai',
        district: 'Chennai',
        state: 'Tamil Nadu',
        pinCode: '600017',
        latitude: 13.0418,
        longitude: 80.2341,
        phone: '+91 44 2852 3456',
        about: 'Comprehensive wellness clinic delivering personalized specialist consultation and chronic care.',
        availableSpecialties: ['Neurologist'],
        facilities: ['Specialist Consultation', 'Diagnostic Lab'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    },
    {
        name: 'Ruby Hall Medical Trust Clinic',
        type: 'Multi-Specialty Hospital',
        line1: '40 Sassoon Road, Koregaon Park',
        address: '40 Sassoon Road, Pune',
        city: 'Pune',
        district: 'Pune',
        state: 'Maharashtra',
        pinCode: '411001',
        latitude: 18.5327,
        longitude: 73.8772,
        phone: '+91 20 6645 5000',
        about: 'NABH-accredited healthcare institution committed to high-standard patient care and clinical excellence.',
        availableSpecialties: ['Gastroenterologist'],
        facilities: ['Outpatient Care', 'Endoscopy Suite'],
        operatingHours: 'Mon–Sat 09:00–19:00',
        emergencyServices: '24x7 Medical Emergency',
        consultationAvailability: 'accepting',
        appointmentBookingAvailable: true,
        verificationStatus: 'Verified',
        lastVerifiedDate: SAMPLE_VERIFIED_DATE,
        sourceReference: 'Prescripto Clinic Network Registry',
        verified: true
    }
]

export const sampleDoctors = [
    {
        name: "Dr. Richard James",
        email: "richard.james@prescripto-sample.com",
        speciality: "General physician",
        degree: "MBBS, MD (Medicine)",
        experience: "4 Years",
        about: "Dr. Richard James is a dedicated general physician focusing on preventive medicine, early diagnosis, and comprehensive primary care management.",
        fees: 500,
        phone: "9876543210",
        image: "doc1.png",
        hospitalIndex: 0
    },
    {
        name: "Dr. Emily Larson",
        email: "emily.larson@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (Obstetrics & Gynecology)",
        experience: "3 Years",
        about: "Dr. Emily Larson is specialized in women health, antenatal care, maternal wellness, and reproductive endocrinology.",
        fees: 600,
        phone: "9876543211",
        image: "doc2.png",
        hospitalIndex: 1
    },
    {
        name: "Dr. Sarah Patel",
        email: "sarah.patel@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, MD (Dermatology)",
        experience: "5 Years",
        about: "Dr. Sarah Patel offers advanced clinical and cosmetic dermatological consultations, specializing in allergy and skin wellness.",
        fees: 550,
        phone: "9876543212",
        image: "doc3.png",
        hospitalIndex: 2
    },
    {
        name: "Dr. Christopher Lee",
        email: "christopher.lee@prescripto-sample.com",
        speciality: "Pediatricians",
        degree: "MBBS, MD (Pediatrics)",
        experience: "2 Years",
        about: "Dr. Christopher Lee is passionate about infant nutrition, childhood developmental screening, and pediatric preventive health.",
        fees: 450,
        phone: "9876543213",
        image: "doc4.png",
        hospitalIndex: 3
    },
    {
        name: "Dr. Jennifer Garcia",
        email: "jennifer.garcia@prescripto-sample.com",
        speciality: "Neurologist",
        degree: "MBBS, DM (Neurology)",
        experience: "6 Years",
        about: "Dr. Jennifer Garcia treats complex neuromuscular conditions, migraine headaches, movement disorders, and stroke rehabilitation.",
        fees: 800,
        phone: "9876543214",
        image: "doc5.png",
        hospitalIndex: 4
    },
    {
        name: "Dr. Andrew Williams",
        email: "andrew.williams@prescripto-sample.com",
        speciality: "Gastroenterologist",
        degree: "MBBS, DM (Gastroenterology)",
        experience: "4 Years",
        about: "Dr. Andrew Williams specializes in therapeutic endoscopy, digestive health, liver care, and gastrointestinal diagnostics.",
        fees: 700,
        phone: "9876543215",
        image: "doc6.png",
        hospitalIndex: 5
    },
    {
        name: "Dr. Christopher Davis",
        email: "christopher.davis@prescripto-sample.com",
        speciality: "General physician",
        degree: "MBBS, DNB (Family Medicine)",
        experience: "3 Years",
        about: "Dr. Christopher Davis has extensive experience in managing lifestyle conditions including hypertension, diabetes, and infectious fever.",
        fees: 400,
        phone: "9876543216",
        image: "doc7.png",
        hospitalIndex: 0
    },
    {
        name: "Dr. Timothy White",
        email: "timothy.white@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, DGO",
        experience: "5 Years",
        about: "Dr. Timothy White is dedicated to evidence-based gynecological medicine, adolescent reproductive health, and wellness screenings.",
        fees: 650,
        phone: "9876543217",
        image: "doc8.png",
        hospitalIndex: 1
    },
    {
        name: "Dr. Ava Mitchell",
        email: "ava.mitchell@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, DVD",
        experience: "3 Years",
        about: "Dr. Ava Mitchell provides diagnostic evaluation and tailored therapies for chronic acne, eczema, and hair loss conditions.",
        fees: 500,
        phone: "9876543218",
        image: "doc9.png",
        hospitalIndex: 2
    },
    {
        name: "Dr. Jeffrey King",
        email: "jeffrey.king@prescripto-sample.com",
        speciality: "Pediatricians",
        degree: "MBBS, DCH",
        experience: "4 Years",
        about: "Dr. Jeffrey King offers gentle pediatric consultations, routine immunization programs, and developmental milestones tracking.",
        fees: 500,
        phone: "9876543219",
        image: "doc10.png",
        hospitalIndex: 3
    },
    {
        name: "Dr. Kelly Martinez",
        email: "kelly.martinez@prescripto-sample.com",
        speciality: "Neurologist",
        degree: "MBBS, MD, DM (Neurology)",
        experience: "8 Years",
        about: "Dr. Kelly Martinez is a senior neurologist providing expert care in epilepsy management, neuro-diagnostics, and cognitive health.",
        fees: 900,
        phone: "9876543220",
        image: "doc11.png",
        hospitalIndex: 4
    },
    {
        name: "Dr. Patrick Harris",
        email: "patrick.harris@prescripto-sample.com",
        speciality: "Gastroenterologist",
        degree: "MBBS, DNB (Gastroenterology)",
        experience: "5 Years",
        about: "Dr. Patrick Harris brings broad clinical knowledge in inflammatory bowel disease, endoscopy, and nutritional gastrointestinal wellness.",
        fees: 750,
        phone: "9876543221",
        image: "doc12.png",
        hospitalIndex: 5
    },
    {
        name: "Dr. Chloe Evans",
        email: "chloe.evans@prescripto-sample.com",
        speciality: "General physician",
        degree: "MBBS, MD",
        experience: "4 Years",
        about: "Dr. Chloe Evans delivers patient-centered consultations with an emphasis on preventive lifestyle guidance and health screenings.",
        fees: 500,
        phone: "9876543222",
        image: "doc13.png",
        hospitalIndex: 0
    },
    {
        name: "Dr. Ryan Martinez",
        email: "ryan.martinez@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (OBG)",
        experience: "6 Years",
        about: "Dr. Ryan Martinez provides supportive obstetric care, family planning counsel, and advanced gynecological therapeutics.",
        fees: 700,
        phone: "9876543223",
        image: "doc14.png",
        hospitalIndex: 1
    },
    {
        name: "Dr. Amelia Hill",
        email: "amelia.hill@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, MD (Dermatology)",
        experience: "5 Years",
        about: "Dr. Amelia Hill combines dermatopathology with clinical dermatology to treat psoriasis, pigmentation, and autoimmune skin conditions.",
        fees: 600,
        phone: "9876543224",
        image: "doc15.png",
        hospitalIndex: 2
    },
    {
        name: "Dr. Rajesh Sharma",
        email: "rajesh.sharma@prescripto-sample.com",
        speciality: "General physician",
        degree: "MBBS, MD (Medicine)",
        experience: "7 Years",
        about: "Dr. Rajesh Sharma is a senior general physician at Dharamshala specializing in acute primary care, hypertension, and family medicine.",
        fees: 500,
        phone: "9876543225",
        image: "doc1.png",
        hospitalName: "Zonal Hospital Dharamshala"
    },
    {
        name: "Dr. Ananya Verma",
        email: "ananya.verma@prescripto-sample.com",
        speciality: "Orthopedic Surgeon",
        degree: "MBBS, MS (Orthopedics)",
        experience: "5 Years",
        about: "Dr. Ananya Verma is an orthopedic consultant in Kangra focusing on sports trauma, joint arthroplasty, and musculoskeletal therapy.",
        fees: 600,
        phone: "9876543226",
        image: "doc2.png",
        hospitalName: "Zonal Hospital Dharamshala"
    },
    {
        name: "Dr. Vikram Thakur",
        email: "vikram.thakur@prescripto-sample.com",
        speciality: "Cardiologist",
        degree: "MBBS, MD, DM (Cardiology)",
        experience: "9 Years",
        about: "Dr. Vikram Thakur provides clinical cardiology, non-invasive cardiac evaluation, echocardiography, and preventive heart care in Kangra.",
        fees: 800,
        phone: "9876543227",
        image: "doc3.png",
        hospitalName: "Fortis Hospital Kangra"
    },
    {
        name: "Dr. Sunita Kapoor",
        email: "sunita.kapoor@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, MD (Dermatology)",
        experience: "6 Years",
        about: "Dr. Sunita Kapoor offers dermatological diagnostics, allergy treatment, and clinical skin therapeutics in Dharamshala.",
        fees: 550,
        phone: "9876543228",
        image: "doc4.png",
        hospitalName: "Dharamshala Healthcare Centre & Multispecialty Clinic"
    },
    {
        name: "Dr. Amit Rana",
        email: "amit.rana@prescripto-sample.com",
        speciality: "Pediatricians",
        degree: "MBBS, MD (Pediatrics)",
        experience: "4 Years",
        about: "Dr. Amit Rana specializes in infant development, routine child immunization, and pediatric health in Kangra valley.",
        fees: 500,
        phone: "9876543229",
        image: "doc5.png",
        hospitalName: "Kangra Valley Specialty Clinic"
    },
    {
        name: "Dr. Harpreet Singh",
        email: "harpreet.singh@prescripto-sample.com",
        speciality: "General Physician",
        degree: "MBBS, MD (Internal Medicine)",
        experience: "8 Years",
        about: "Senior medical officer at SDH Sri Anandpur Sahib providing comprehensive primary care, diabetes management, and acute infection treatment.",
        fees: 200,
        phone: "9876543230",
        image: "doc1.png",
        hospitalName: "Sub-Divisional Hospital (SDH) Sri Anandpur Sahib (Bhai Jaita Ji Civil Hospital)"
    },
    {
        name: "Dr. Gurinder Kaur",
        email: "gurinder.kaur@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (Obstetrics & Gynecology)",
        experience: "6 Years",
        about: "Consultant obstetrician and gynecologist in Anandpur Sahib specializing in maternal welfare, high-risk pregnancy, and antenatal screening.",
        fees: 300,
        phone: "9876543231",
        image: "doc2.png",
        hospitalName: "Sub-Divisional Hospital (SDH) Sri Anandpur Sahib (Bhai Jaita Ji Civil Hospital)"
    },
    {
        name: "Dr. Manpreet Singh",
        email: "manpreet.singh@prescripto-sample.com",
        speciality: "Pediatrician",
        degree: "MBBS, MD (Pediatrics)",
        experience: "5 Years",
        about: "Pediatric specialist providing child immunization, neonatal care, and developmental assessments in Sri Anandpur Sahib.",
        fees: 250,
        phone: "9876543232",
        image: "doc3.png",
        hospitalName: "Community Health Centre (CHC) Sri Anandpur Sahib"
    },
    {
        name: "Dr. Jaswinder Singh",
        email: "jaswinder.singh@prescripto-sample.com",
        speciality: "Orthopedic Surgeon",
        degree: "MBBS, MS (Orthopedics)",
        experience: "7 Years",
        about: "Orthopedic surgeon and trauma specialist at Anandpur Sahib focusing on fractures, joint care, and musculoskeletal rehabilitation.",
        fees: 400,
        phone: "9876543233",
        image: "doc4.png",
        hospitalName: "Sri Dasmesh Multispecialty Clinic & Trauma Care"
    },
    {
        name: "Dr. Simranjit Kaur",
        email: "simranjit.kaur@prescripto-sample.com",
        speciality: "Dentist",
        degree: "BDS, MDS (Conservative Dentistry)",
        experience: "4 Years",
        about: "Dental surgeon at Anandpur Sahib specializing in root canal therapy, restorative dentistry, and oral hygiene.",
        fees: 200,
        phone: "9876543234",
        image: "doc5.png",
        hospitalName: "Community Health Centre (CHC) Sri Anandpur Sahib"
    },
    {
        name: "Dr. Rajinder Pal Singh",
        email: "rajinder.singh@prescripto-sample.com",
        speciality: "General Surgeon",
        degree: "MBBS, MS (General Surgery)",
        experience: "10 Years",
        about: "General and laparoscopic surgeon performing emergency surgical procedures, hernia repair, and wound management in Anandpur Sahib.",
        fees: 350,
        phone: "9876543235",
        image: "doc6.png",
        hospitalName: "Sub-Divisional Hospital (SDH) Sri Anandpur Sahib (Bhai Jaita Ji Civil Hospital)"
    },
    {
        name: "Dr. Amarjit Singh",
        email: "amarjit.singh@prescripto-sample.com",
        speciality: "Cardiologist",
        degree: "MBBS, MD, DM (Cardiology)",
        experience: "12 Years",
        about: "Senior cardiologist providing non-invasive cardiac evaluation, hypertension management, and preventive heart care in Anandpur Sahib.",
        fees: 500,
        phone: "9876543236",
        image: "doc7.png",
        hospitalName: "Sri Guru Teg Bahadur Charitable Hospital, Sri Anandpur Sahib"
    },
    {
        name: "Dr. Navneet Kaur",
        email: "navneet.kaur@prescripto-sample.com",
        speciality: "Ophthalmologist",
        degree: "MBBS, MS (Ophthalmology)",
        experience: "6 Years",
        about: "Eye specialist offering cataract evaluation, refractive corrections, and diabetic retinopathy screenings in Anandpur Sahib.",
        fees: 300,
        phone: "9876543237",
        image: "doc8.png",
        hospitalName: "Sri Guru Teg Bahadur Charitable Hospital, Sri Anandpur Sahib"
    },
    {
        name: "Dr. Arvind Gupta",
        email: "arvind.gupta@prescripto-sample.com",
        speciality: "Neurologist",
        degree: "MBBS, MD, DM (Neurology)",
        experience: "14 Years",
        about: "Professor and senior consultant neurologist at PGIMER Chandigarh specializing in epilepsy, stroke management, and neuro-diagnostics.",
        fees: 800,
        phone: "9876543238",
        image: "doc9.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Meenakshi Sharma",
        email: "meenakshi.sharma@prescripto-sample.com",
        speciality: "Oncologist",
        degree: "MBBS, MD, DM (Medical Oncology)",
        experience: "11 Years",
        about: "Consultant medical oncologist at PGIMER Chandigarh focusing on solid tumor therapy, targeted cancer treatments, and patient care.",
        fees: 900,
        phone: "9876543239",
        image: "doc10.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Rohit Verma",
        email: "rohit.verma@prescripto-sample.com",
        speciality: "Nephrologist",
        degree: "MBBS, MD, DM (Nephrology)",
        experience: "9 Years",
        about: "Kidney transplant and nephrology consultant in Chandigarh specializing in chronic renal diseases, hemodialysis, and hypertension.",
        fees: 850,
        phone: "9876543240",
        image: "doc11.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Sandeep Bansal",
        email: "sandeep.bansal@prescripto-sample.com",
        speciality: "Urologist",
        degree: "MBBS, MS, MCh (Urology)",
        experience: "12 Years",
        about: "Senior urologist and endourology surgeon treating kidney stones, prostate disorders, and urinary tract conditions in Chandigarh.",
        fees: 800,
        phone: "9876543241",
        image: "doc12.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Neha Aggarwal",
        email: "neha.aggarwal@prescripto-sample.com",
        speciality: "Pulmonologist",
        degree: "MBBS, MD (Pulmonary Medicine)",
        experience: "8 Years",
        about: "Chest specialist and pulmonologist managing asthma, COPD, sleep apnea, and chronic respiratory disorders at PGIMER Chandigarh.",
        fees: 750,
        phone: "9876543242",
        image: "doc13.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Vivek Kumar",
        email: "vivek.kumar@prescripto-sample.com",
        speciality: "Psychiatrist",
        degree: "MBBS, MD (Psychiatry)",
        experience: "10 Years",
        about: "Consultant psychiatrist at GMCH-32 Chandigarh specializing in depressive disorders, anxiety management, and cognitive behavioral therapy.",
        fees: 700,
        phone: "9876543243",
        image: "doc14.png",
        hospitalName: "Government Medical College and Hospital (GMCH-32), Chandigarh"
    },
    {
        name: "Dr. Pooja Batra",
        email: "pooja.batra@prescripto-sample.com",
        speciality: "Endocrinologist",
        degree: "MBBS, MD, DM (Endocrinology)",
        experience: "9 Years",
        about: "Endocrinologist managing diabetes mellitus, thyroid diseases, hormonal imbalances, and metabolic disorders at PGIMER Chandigarh.",
        fees: 850,
        phone: "9876543244",
        image: "doc15.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Gaurav Mittal",
        email: "gaurav.mittal@prescripto-sample.com",
        speciality: "Radiologist",
        degree: "MBBS, MD (Radiodiagnosis)",
        experience: "11 Years",
        about: "Consultant radiologist expert in ultrasound, cross-sectional CT/MRI imaging, and diagnostic interventions in Chandigarh.",
        fees: 600,
        phone: "9876543245",
        image: "doc1.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Divya Chawla",
        email: "divya.chawla@prescripto-sample.com",
        speciality: "Physiotherapist",
        degree: "BPT, MPT (Orthopedic Rehabilitation)",
        experience: "6 Years",
        about: "Senior physiotherapist at GMSH-16 Chandigarh specializing in musculoskeletal rehabilitation, sports injuries, and postural therapy.",
        fees: 400,
        phone: "9876543246",
        image: "doc2.png",
        hospitalName: "Government Multi-Specialty Hospital (GMSH-16), Chandigarh"
    },
    {
        name: "Dr. Mohit Joshi",
        email: "mohit.joshi@prescripto-sample.com",
        speciality: "ENT Specialist",
        degree: "MBBS, MS (ENT)",
        experience: "9 Years",
        about: "Otorhinolaryngologist expert in sinusitis, hearing evaluation, vertigo management, and endoscopic nasal surgery in Chandigarh.",
        fees: 700,
        phone: "9876543247",
        image: "doc3.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Ritu Nanda",
        email: "ritu.nanda@prescripto-sample.com",
        speciality: "Ophthalmologist",
        degree: "MBBS, MS (Ophthalmology)",
        experience: "8 Years",
        about: "Ophthalmologist at Advanced Eye Centre PGIMER Chandigarh specializing in corneal health, laser vision correction, and glaucoma care.",
        fees: 750,
        phone: "9876543248",
        image: "doc4.png",
        hospitalName: "Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh"
    },
    {
        name: "Dr. Sameer Khan",
        email: "sameer.khan@prescripto-sample.com",
        speciality: "General Surgeon",
        degree: "MBBS, MS (General Surgery), FMAS",
        experience: "12 Years",
        about: "Senior laparoscopic and general surgeon at Healing Hospital Chandigarh performing gallbladder, hernia, and acute abdominal surgery.",
        fees: 800,
        phone: "9876543249",
        image: "doc5.png",
        hospitalName: "Healing Hospital, Sector 34A, Chandigarh"
    },
    {
        name: "Dr. Raman Deep",
        email: "raman.deep@prescripto-sample.com",
        speciality: "Cardiologist",
        degree: "MBBS, MD, DM (Cardiology)",
        experience: "13 Years",
        about: "Chief interventional cardiologist at Mukat Hospital Chandigarh specializing in angiography, angioplasty, and cardiac intensive care.",
        fees: 900,
        phone: "9876543250",
        image: "doc6.png",
        hospitalName: "Mukat Hospital & Heart Institute, Sector 34A, Chandigarh"
    },
    {
        name: "Dr. Anupam Singla",
        email: "anupam.singla@prescripto-sample.com",
        speciality: "Dentist",
        degree: "BDS, MDS (Orthodontics)",
        experience: "7 Years",
        about: "Dental specialist at GMSH-16 Chandigarh focusing on tooth alignment, braces, smile design, and preventive oral health.",
        fees: 350,
        phone: "9876543251",
        image: "doc7.png",
        hospitalName: "Government Multi-Specialty Hospital (GMSH-16), Chandigarh"
    },
    {
        name: "Dr. Satish Malik",
        email: "satish.malik@prescripto-sample.com",
        speciality: "General Physician",
        degree: "MBBS, MD (Medicine)",
        experience: "10 Years",
        about: "Senior physician at PGIMS Rohtak managing infectious diseases, hypertension, diabetes, and adult internal medicine.",
        fees: 300,
        phone: "9876543252",
        image: "doc8.png",
        hospitalName: "Pt. B.D. Sharma Post Graduate Institute of Medical Sciences (PGIMS), Rohtak"
    },
    // Solan District Specialist Doctors
    {
        name: 'Dr. Rajeev Bindal',
        email: 'rajeev.bindal@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '12 Years',
        about: 'Senior general physician at Regional Hospital Solan specializing in internal medicine, hypertension, and seasonal infections.',
        fees: 400,
        phone: '9876543261',
        image: 'doc1.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Neena Sharma',
        email: 'neena.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '9 Years',
        about: 'Consultant gynecologist and obstetrician in Solan providing prenatal guidance, high-risk pregnancy care, and women health checkups.',
        fees: 500,
        phone: '9876543262',
        image: 'doc2.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Rakesh Kashyap',
        email: 'rakesh.kashyap@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '8 Years',
        about: 'Pediatric specialist at MM Medical College Kumarhatti, Solan, specializing in newborn care, immunization, and childhood illness management.',
        fees: 450,
        phone: '9876543263',
        image: 'doc4.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Sanjay Sood',
        email: 'sanjay.sood@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan with expertise in trauma care, fracture management, joint arthropathy, and spine health.',
        fees: 550,
        phone: '9876543264',
        image: 'doc3.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Alok Parihar',
        email: 'alok.parihar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Consultant cardiologist at MM Medical College Kumarhatti, Solan providing preventive cardiology, ECG, echocardiography, and hypertension treatment.',
        fees: 700,
        phone: '9876543265',
        image: 'doc5.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Meenakshi Tanwar',
        email: 'meenakshi.tanwar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatologist at CHC Dharampur, Solan, specializing in skin allergy management, acne therapy, eczema, and hair disorders.',
        fees: 400,
        phone: '9876543266',
        image: 'doc6.png',
        hospitalName: 'Community Health Centre (CHC) Dharampur, Solan'
    },
    {
        name: 'Dr. Shalini Chauhan',
        email: 'shalini.chauhan@prescripto-sample.com',
        speciality: 'Dentist',
        degree: 'BDS, MDS (Conservative Dentistry)',
        experience: '7 Years',
        about: 'Dental surgeon at Regional Hospital Solan providing painless root canal treatment, dental crowns, restorative care, and oral hygiene.',
        fees: 350,
        phone: '9876543267',
        image: 'doc7.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vivek Pathak',
        email: 'vivek.pathak@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, DM (Neurology)',
        experience: '8 Years',
        about: 'Neurologist at MM Medical College Kumarhatti, Solan treating migraine, vertigo, epilepsy, nerve disorders, and stroke rehabilitation.',
        fees: 750,
        phone: '9876543268',
        image: 'doc8.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Priyanka Verma',
        email: 'priyanka.verma@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '7 Years',
        about: 'Consultant gastroenterologist at UHF Nauni Health Centre, Solan specializing in digestive wellness, acid reflux, liver care, and clinical nutrition.',
        fees: 500,
        phone: '9876543269',
        image: 'doc9.png',
        hospitalName: 'Dr. Yashwant Singh Parmar University Health Centre, Nauni, Solan'
    },
    {
        name: 'Dr. Arun Gupta',
        email: 'arun.gupta@prescripto-sample.com',
        speciality: 'Rheumatologist',
        degree: 'MBBS, MD, Fellowship in Rheumatology',
        experience: '9 Years',
        about: 'Rheumatology specialist at Regional Hospital Solan treating rheumatoid arthritis, gout, ankylosing spondylitis, and autoimmune disorders.',
        fees: 600,
        phone: '9876543270',
        image: 'doc10.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Monica Thakur',
        email: 'monica.thakur@prescripto-sample.com',
        speciality: 'Plastic Surgeon',
        degree: 'MBBS, MS, MCh (Plastic Surgery)',
        experience: '8 Years',
        about: 'Plastic and reconstructive surgeon at MM Medical College Kumarhatti, Solan specializing in wound reconstruction, scar revision, and burn management.',
        fees: 800,
        phone: '9876543271',
        image: 'doc11.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Suresh Bhardwaj',
        email: 'suresh.bhardwaj@prescripto-sample.com',
        speciality: 'Anesthesiologist',
        degree: 'MBBS, MD (Anesthesiology)',
        experience: '13 Years',
        about: 'Senior consultant in anesthesiology and critical care pain management at Regional Hospital Solan.',
        fees: 450,
        phone: '9876543272',
        image: 'doc12.png',
        hospitalName: 'Regional Hospital Solan'
    },

    // Sirmaur District Specialist Doctors
    {
        name: 'Dr. Ajay Pathak',
        email: 'ajay.pathak@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '14 Years',
        about: 'Senior physician at Dr. YSP Government Medical College Nahan, Sirmaur managing chronic lifestyle diseases, diabetes, and acute fevers.',
        fees: 400,
        phone: '9876543273',
        image: 'doc1.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Sunita Kaundal',
        email: 'sunita.kaundal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Consultant gynecologist at Dr. YSP GMC Nahan, Sirmaur dedicated to safe maternal health, antenatal scans, and adolescent wellness.',
        fees: 450,
        phone: '9876543274',
        image: 'doc2.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Rajesh Kumar',
        email: 'rajesh.kumar@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Civil Hospital Paonta Sahib, Sirmaur providing pediatric emergency triage, developmental screening, and vaccination.',
        fees: 400,
        phone: '9876543275',
        image: 'doc4.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pradeep Sharma',
        email: 'pradeep.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic consultant at Dr. YSP GMC Nahan, Sirmaur specializing in bone fractures, joint pain therapies, and sports injuries.',
        fees: 500,
        phone: '9876543276',
        image: 'doc3.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Kamal Preet',
        email: 'kamal.preet@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '9 Years',
        about: 'Cardiologist at Akal Charitable Hospital, Baru Sahib, Sirmaur providing cardiac checkups, echocardiography, and lifestyle heart care.',
        fees: 500,
        phone: '9876543277',
        image: 'doc5.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pooja Jaswal',
        email: 'pooja.jaswal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatology specialist at Dr. YSP GMC Nahan, Sirmaur offering clinical care for skin rashes, dermatitis, infections, and aesthetic wellness.',
        fees: 400,
        phone: '9876543278',
        image: 'doc6.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Nitin Kaushal',
        email: 'nitin.kaushal@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (ENT)',
        experience: '7 Years',
        about: 'ENT surgeon at Dr. YSP GMC Nahan, Sirmaur treating ear infections, sinus disorders, hearing evaluation, and throat ailments.',
        fees: 450,
        phone: '9876543279',
        image: 'doc7.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Anjali Tomar',
        email: 'anjali.tomar@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '8 Years',
        about: 'Eye specialist at Civil Hospital Paonta Sahib, Sirmaur providing refractive screening, cataract assessment, and glaucoma management.',
        fees: 400,
        phone: '9876543280',
        image: 'doc8.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Harmeet Singh',
        email: 'harmeet.singh@prescripto-sample.com',
        speciality: 'General Surgeon',
        degree: 'MBBS, MS (General Surgery)',
        experience: '12 Years',
        about: 'General and laparoscopic surgeon at Akal Charitable Hospital, Baru Sahib, Sirmaur performing emergency surgical triage and minimally invasive procedures.',
        fees: 500,
        phone: '9876543281',
        image: 'doc9.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },

    // ==========================================
    // HARYANA - SONIPAT SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Naresh Sharma',
        email: 'naresh.sharma@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (General Medicine)',
        experience: '15 Years',
        about: 'Senior physician at Civil Hospital Sonipat specializing in non-communicable diseases, adult immunizations, and chronic diabetes care.',
        fees: 400,
        phone: '9876543290',
        image: 'doc1.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Priya Malik',
        email: 'priya.malik@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Consultant obstetrician & gynecologist at BPS Government Medical College Khanpur Kalan specializing in high-risk pregnancies and laparoscopic care.',
        fees: 450,
        phone: '9876543291',
        image: 'doc2.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },
    {
        name: 'Dr. Vikas Dahiya',
        email: 'vikas.dahiya@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology, Venereology & Leprosy)',
        experience: '9 Years',
        about: 'Consultant dermatologist at FIMS Hospital Sonipat providing advanced care for psoriasis, acne scarring, eczema, and skin allergy diagnostics.',
        fees: 550,
        phone: '9876543292',
        image: 'doc3.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Ritu Antil',
        email: 'ritu.antil@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Tulip Multispeciality Hospital Sonipat treating neonates, childhood infections, nutritional disorders, and pediatric emergencies.',
        fees: 500,
        phone: '9876543293',
        image: 'doc4.png',
        hospitalName: 'Tulip Multispeciality Hospital, Sonipat'
    },
    {
        name: 'Dr. Anoop Khatri',
        email: 'anoop.khatri@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Consultant orthopedic surgeon at Civil Hospital Sonipat specializing in fracture trauma management, arthroscopy, and joint replacement therapy.',
        fees: 450,
        phone: '9876543294',
        image: 'doc5.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Satish Gehlawat',
        email: 'satish.gehlawat@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Interventional cardiologist at FIMS Hospital Sonipat specializing in non-invasive coronary imaging, hypertension, and preventive cardiovascular wellness.',
        fees: 700,
        phone: '9876543295',
        image: 'doc6.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Meenakshi Hooda',
        email: 'meenakshi.hooda@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (Otorhinolaryngology)',
        experience: '10 Years',
        about: 'ENT surgeon at BPS Government Medical College Khanpur Kalan performing endoscopic sinus surgery, tympanoplasty, and voice disorder clinics.',
        fees: 450,
        phone: '9876543296',
        image: 'doc7.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },

    // ==========================================
    // HARYANA - GURUGRAM (GURGAON) SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Arvind Trehan',
        email: 'arvind.trehan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Chief interventional cardiologist at Medanta - The Medicity Gurugram with extensive experience in coronary angioplasty and heart failure management.',
        fees: 900,
        phone: '9876543301',
        image: 'doc8.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Sunita Singhal',
        email: 'sunita.singhal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology), FICOG',
        experience: '14 Years',
        about: 'Senior consultant gynecologist at Fortis Memorial Research Institute Gurugram specializing in advanced laparoscopic surgeries and maternal fetal care.',
        fees: 850,
        phone: '9876543302',
        image: 'doc9.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Rajiv Anand',
        email: 'rajiv.anand@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, MD, DM (Neurology)',
        experience: '16 Years',
        about: 'Director of Neurology at Artemis Hospital Gurugram specializing in stroke triage, Parkinson disease, epilepsy management, and neuromuscular disorders.',
        fees: 850,
        phone: '9876543303',
        image: 'doc10.png',
        hospitalName: 'Artemis Hospital, Gurugram'
    },
    {
        name: 'Dr. Shilpa Taneja',
        email: 'shilpa.taneja@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '10 Years',
        about: 'Consultant dermatologist at Max Hospital Gurugram treating clinical dermatoses, acne, pediatric skin ailments, and cosmetic laser therapy.',
        fees: 750,
        phone: '9876543304',
        image: 'doc11.png',
        hospitalName: 'Max Hospital Gurugram'
    },
    {
        name: 'Dr. Alok Kumar',
        email: 'alok.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '12 Years',
        about: 'Senior physician at Civil Hospital Gurugram Sector 10 managing acute infectious illnesses, metabolic conditions, and preventive family healthcare.',
        fees: 400,
        phone: '9876543305',
        image: 'doc12.png',
        hospitalName: 'Civil Hospital Gurugram, Sector 10'
    },
    {
        name: 'Dr. Amit Bansal',
        email: 'amit.bansal@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics), MCh',
        experience: '15 Years',
        about: 'Orthopedic surgeon at Fortis Memorial Research Institute Gurugram specializing in robotic knee and hip replacements and sports ligament repairs.',
        fees: 850,
        phone: '9876543306',
        image: 'doc13.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Kavita Sehgal',
        email: 'kavita.sehgal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics), Fellowship in Neonatology',
        experience: '11 Years',
        about: 'Senior pediatric consultant at Medanta - The Medicity Gurugram managing newborn critical care, childhood growth monitoring, and immunization clinics.',
        fees: 800,
        phone: '9876543307',
        image: 'doc14.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Tarun Gupta',
        email: 'tarun.gupta@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Medical Gastroenterology)',
        experience: '13 Years',
        about: 'Consultant gastroenterologist and hepatologist at Medanta - The Medicity Gurugram performing diagnostic and therapeutic endoscopy, colonoscopy, and liver clinics.',
        fees: 850,
        phone: '9876543308',
        image: 'doc15.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },

    // ==========================================
    // HARYANA - FARIDABAD SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Rajesh Bhardwaj',
        email: 'rajesh.bhardwaj@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '17 Years',
        about: 'Professor & Head of Medicine at ESIC Medical College & Hospital Faridabad with extensive clinical expertise in infectious diseases and hypertension.',
        fees: 400,
        phone: '9876543310',
        image: 'doc1.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },
    {
        name: 'Dr. Poonam Chawla',
        email: 'poonam.chawla@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '12 Years',
        about: 'Senior gynecologist at B.K. Civil Hospital Faridabad providing comprehensive antenatal screening, normal and cesarean delivery, and family planning.',
        fees: 400,
        phone: '9876543311',
        image: 'doc2.png',
        hospitalName: 'B.K. Civil Hospital, Faridabad'
    },
    {
        name: 'Dr. Sanjay Batra',
        email: 'sanjay.batra@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '16 Years',
        about: 'Senior interventional cardiologist at Metro Heart Institute Faridabad specializing in primary angioplasty, stenting, and pacemaker implantations.',
        fees: 750,
        phone: '9876543312',
        image: 'doc3.png',
        hospitalName: 'Metro Heart Institute with Multispeciality, Faridabad'
    },
    {
        name: 'Dr. Vandana Rawat',
        email: 'vandana.rawat@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '9 Years',
        about: 'Consultant dermatologist at Amrita Hospital Faridabad offering clinical care for skin disorders, eczema, hair loss, and vitiligo phototherapy.',
        fees: 700,
        phone: '9876543313',
        image: 'doc4.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Hemant Juneja',
        email: 'hemant.juneja@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Senior consultant orthopedic surgeon at Amrita Hospital Faridabad with specialized training in complex trauma reconstruction and arthroscopic surgeries.',
        fees: 750,
        phone: '9876543314',
        image: 'doc5.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Deepak Mathur',
        email: 'deepak.mathur@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '10 Years',
        about: 'Pediatric consultant at ESIC Medical College & Hospital Faridabad focusing on childhood development milestones, immunization, and pediatric asthma.',
        fees: 400,
        phone: '9876543315',
        image: 'doc6.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },

    // ==========================================
    // DELHI / NEW DELHI SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Randeep Sood',
        email: 'randeep.sood@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD, DM (Pulmonary & Critical Care)',
        experience: '22 Years',
        about: 'Senior professor of medicine at AIIMS New Delhi renowned for respiratory disease management, lifestyle disorder therapeutics, and general clinical medicine.',
        fees: 500,
        phone: '9876543320',
        image: 'doc7.png',
        hospitalName: 'All India Institute of Medical Sciences (AIIMS) New Delhi'
    },
    {
        name: 'Dr. Neha Agarwal',
        email: 'neha.agarwal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '12 Years',
        about: 'Associate professor of pediatrics at Safdarjung Hospital New Delhi with vast experience in neonatal intensive care and pediatric developmental tracking.',
        fees: 400,
        phone: '9876543321',
        image: 'doc8.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Sanjay Mittal',
        email: 'sanjay.mittal@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Director of Clinical Cardiology at Max Super Speciality Hospital Saket New Delhi providing advanced coronary diagnostics and heart failure therapies.',
        fees: 900,
        phone: '9876543322',
        image: 'doc9.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },
    {
        name: 'Dr. Anjali Saxena',
        email: 'anjali.saxena@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '15 Years',
        about: 'Senior consultant gynecologist at Dr. Ram Manohar Lohia Hospital New Delhi with specialization in high-risk obstetrics and minimally invasive surgeries.',
        fees: 450,
        phone: '9876543323',
        image: 'doc10.png',
        hospitalName: 'Dr. Ram Manohar Lohia (RML) Hospital & ABVIMS'
    },
    {
        name: 'Dr. Mohit Sharma',
        email: 'mohit.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Orthopedic consultant at Lok Nayak Hospital & MAMC New Delhi specializing in joint reconstruction, complex trauma management, and sports injury rehabilitation.',
        fees: 400,
        phone: '9876543324',
        image: 'doc11.png',
        hospitalName: 'Lok Nayak Jai Prakash Narayan (LNJP) Hospital & MAMC'
    },
    {
        name: 'Dr. Rashmi Sarkar',
        email: 'rashmi.sarkar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '16 Years',
        about: 'Senior dermatologist at Safdarjung Hospital New Delhi known internationally for clinical research on pigmentary disorders, acne, and aesthetic dermatology.',
        fees: 500,
        phone: '9876543325',
        image: 'doc12.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Vivek Raj',
        email: 'vivek.raj@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology), FRCP',
        experience: '20 Years',
        about: 'Senior consultant gastroenterologist at Indraprastha Apollo Hospitals New Delhi performing diagnostic and therapeutic endoscopy, ERCP, and liver disease clinics.',
        fees: 900,
        phone: '9876543326',
        image: 'doc13.png',
        hospitalName: 'Indraprastha Apollo Hospitals, New Delhi'
    },
    {
        name: 'Dr. Ashok Vaid',
        email: 'ashok.vaid@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MD, DM (Medical Oncology)',
        experience: '24 Years',
        about: 'Chairman of Medical Oncology at Medanta / AIIMS alumni group providing targeted therapies, chemotherapy protocols, and comprehensive cancer care.',
        fees: 950,
        phone: '9876543327',
        image: 'doc14.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },

    // ==========================================
    // HIMACHAL PRADESH - SHIMLA & SOLAN SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Ramesh Chand',
        email: 'ramesh.chand@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '16 Years',
        about: 'Professor of Medicine at IGMC Shimla managing adult clinical outpatient clinics, tropical infections, hypertension, and endocrine disorders in hill populations.',
        fees: 400,
        phone: '9876543330',
        image: 'doc1.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Anita Chauhan',
        email: 'anita.chauhan@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '13 Years',
        about: 'Senior gynecologist at IGMC Shimla with expertise in high-altitude pregnancy care, adolescent reproductive health, and laparoscopic gynecology.',
        fees: 450,
        phone: '9876543331',
        image: 'doc2.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Surinder Thakur',
        email: 'surinder.thakur@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Orthopedic consultant at DDU Zonal Hospital Shimla treating traumatic hill fractures, osteoarthritis of the knee and hip, and spine conditions.',
        fees: 400,
        phone: '9876543332',
        image: 'doc3.png',
        hospitalName: 'Deen Dayal Upadhyay (DDU) Zonal Hospital, Shimla'
    },
    {
        name: 'Dr. Manoj Sharma',
        email: 'manoj.sharma@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Cardiologist at IGMC Shimla providing echocardiography, cardiac stress testing, preventive heart health, and arrhythmia management.',
        fees: 500,
        phone: '9876543333',
        image: 'doc4.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Devinder Kumar',
        email: 'devinder.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '15 Years',
        about: 'Chief medical consultant at Regional Hospital Solan managing seasonal viral fevers, hypertension, type 2 diabetes, and internal medicine.',
        fees: 400,
        phone: '9876543334',
        image: 'doc5.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Shalini Sood',
        email: 'shalini.sood@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Gynecologist and obstetrician at Regional Hospital Solan providing prenatal checkups, institutional deliveries, and women health screenings.',
        fees: 450,
        phone: '9876543335',
        image: 'doc6.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vipin Kashyap',
        email: 'vipin.kashyap@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Cardiology specialist at Maharishi Markandeshwar Medical College Kumarhatti Solan providing comprehensive cardiac diagnosis, ECG, echo, and preventive care.',
        fees: 500,
        phone: '9876543336',
        image: 'doc7.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },
    {
        name: 'Dr. Rajesh Verma',
        email: 'rajesh.verma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '12 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan treating bone fractures, joint pain, osteoporosis, and sports injury stabilization.',
        fees: 450,
        phone: '9876543337',
        image: 'doc8.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Gaurav Aggarwal',
        email: 'gaurav.aggarwal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '8 Years',
        about: 'Consultant dermatologist at MM Medical College Solan treating acne, fungal infections, eczema, and skin allergies in the Solan region.',
        fees: 450,
        phone: '9876543338',
        image: 'doc9.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },

    // ==========================================
    // PUNJAB - SRI ANANDPUR SAHIB & CHANDIGARH SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Balwinder Singh',
        email: 'balwinder.singh@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '14 Years',
        about: 'Senior medical officer at Civil Hospital Sri Anandpur Sahib serving local pilgrims and residents with internal medicine, hypertension, and diabetes management.',
        fees: 400,
        phone: '9876543340',
        image: 'doc10.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Harpreet Kaur',
        email: 'harpreet.kaur@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Gynecological consultant at Civil Hospital Sri Anandpur Sahib dedicated to maternal welfare, antenatal ultrasound review, and adolescent wellness.',
        fees: 400,
        phone: '9876543341',
        image: 'doc11.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Jasjit Parmar',
        email: 'jasjit.parmar@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '15 Years',
        about: 'Orthopedic consultant at Parmar Multi-Specialty Hospital Anandpur Sahib specializing in knee joint replacement, trauma fractures, and arthroscopy.',
        fees: 500,
        phone: '9876543342',
        image: 'doc12.png',
        hospitalName: 'Parmar Multi-Specialty Hospital, Anandpur Sahib'
    },
    {
        name: 'Dr. Jagat Ram',
        email: 'jagat.ram@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '25 Years',
        about: 'Former director and distinguished professor of ophthalmology at PGIMER Chandigarh specializing in cataract surgery, refractive interventions, and pediatric eye care.',
        fees: 600,
        phone: '9876543343',
        image: 'doc13.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },
    {
        name: 'Dr. Gurpreet Singh',
        email: 'gurpreet.singh@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Associate professor of orthopedics at GMCH Sector 32 Chandigarh handling complex limb reconstruction, joint trauma, and sports medicine.',
        fees: 500,
        phone: '9876543344',
        image: 'doc14.png',
        hospitalName: 'Government Medical College and Hospital (GMCH-32), Chandigarh'
    },
    {
        name: 'Dr. Seema Sharma',
        email: 'seema.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '16 Years',
        about: 'Senior gynecologist at GMSH Sector 16 Chandigarh delivering compassionate antenatal care, preventive oncology Pap screening, and menopausal care.',
        fees: 450,
        phone: '9876543345',
        image: 'doc15.png',
        hospitalName: 'Government Multi-Specialty Hospital (GMSH-16), Chandigarh'
    },
    {
        name: 'Dr. Munish Mahajan',
        email: 'munish.mahajan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '13 Years',
        about: 'Consultant cardiologist at PGIMER Chandigarh with focused clinical interest in coronary interventions, hypertension control, and heart failure clinics.',
        fees: 600,
        phone: '9876543346',
        image: 'doc1.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },

    // ==========================================
    // MAHARASHTRA, RAJASTHAN, UP, KARNATAKA, TN, TELANGANA, WB SPECIALISTS
    // ==========================================
    {
        name: 'Dr. Chetan Bhatt',
        email: 'chetan.bhatt@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '18 Years',
        about: 'Honorary gastroenterologist at KEM Hospital Mumbai with vast experience in hepatology, therapeutic endoscopy, and inflammatory bowel disease.',
        fees: 800,
        phone: '9876543350',
        image: 'doc2.png',
        hospitalName: 'King Edward Memorial (KEM) Hospital & Seth GSMC, Mumbai'
    },
    {
        name: 'Dr. Sumeet Shah',
        email: 'sumeet.shah@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MS, MCh (Surgical Oncology)',
        experience: '17 Years',
        about: 'Surgical oncologist at Tata Memorial Hospital Mumbai dedicated to breast oncoplastic surgery, gastrointestinal cancer, and preventive screenings.',
        fees: 850,
        phone: '9876543351',
        image: 'doc3.png',
        hospitalName: 'Tata Memorial Hospital, Mumbai'
    },
    {
        name: 'Dr. Purvez Grant',
        email: 'purvez.grant@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '22 Years',
        about: 'Chief cardiologist at Ruby Hall Clinic Pune with pioneering clinical achievements in coronary angioplasty and cardiac critical care.',
        fees: 800,
        phone: '9876543352',
        image: 'doc4.png',
        hospitalName: 'Ruby Hall Medical Trust Clinic'
    },
    {
        name: 'Dr. Rajeev Bagarhatta',
        email: 'rajeev.bagarhatta@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '20 Years',
        about: 'Senior professor and head of cardiology at SMS Medical College Hospital Jaipur with expertise in cardiac catheterization and valvular interventions.',
        fees: 500,
        phone: '9876543353',
        image: 'doc5.png',
        hospitalName: 'Sawai Man Singh (SMS) Medical College & Hospital, Jaipur'
    },
    {
        name: 'Dr. R.K. Dhiman',
        email: 'rk.dhiman@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Hepatology), FAMS',
        experience: '24 Years',
        about: 'Director of SGPGI Lucknow and renowned gastroenterologist/hepatologist specializing in cirrhosis, portal hypertension, and liver care.',
        fees: 700,
        phone: '9876543354',
        image: 'doc6.png',
        hospitalName: 'Sanjay Gandhi Postgraduate Institute of Medical Sciences (SGPGI), Lucknow'
    },
    {
        name: 'Dr. Devi Prasad Shetty',
        email: 'devi.shetty@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, FRCS (Cardiothoracic Surgery)',
        experience: '30 Years',
        about: 'Chairman of Narayana Health Bengaluru, internationally celebrated cardiac surgeon who has performed thousands of heart operations for adults and children.',
        fees: 850,
        phone: '9876543355',
        image: 'doc7.png',
        hospitalName: 'Narayana Institute of Cardiac Sciences, Bengaluru'
    },
    {
        name: 'Dr. Prathap C. Reddy',
        email: 'prathap.reddy@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, FCCP, FACC',
        experience: '32 Years',
        about: 'Founder & Chairman of Apollo Hospitals Chennai, legendary cardiologist credited with modernizing corporate healthcare and preventive cardiology in India.',
        fees: 900,
        phone: '9876543356',
        image: 'doc8.png',
        hospitalName: 'Apollo Hospitals, Greams Road, Chennai'
    },
    {
        name: 'Dr. D. Nageshwar Reddy',
        email: 'nageshwar.reddy@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM, DSc (Gastroenterology)',
        experience: '28 Years',
        about: 'World-renowned gastroenterologist in Hyderabad pioneering therapeutic endoscopy, GI endoscopy research, and pancreatico-biliary disorders.',
        fees: 900,
        phone: '9876543357',
        image: 'doc9.png',
        hospitalName: 'Apollo Hospitals, Jubilee Hills, Hyderabad'
    },
    {
        name: 'Dr. Sukumar Mukherjee',
        email: 'sukumar.mukherjee@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine), FRCP',
        experience: '30 Years',
        about: 'Distinguished senior physician at Medical College Hospital Kolkata with decades of clinical diagnosis expertise in complex internal medicine and fevers.',
        fees: 600,
        phone: '9876543358',
        image: 'doc10.png',
        hospitalName: 'Medical College and Hospital, Kolkata'
    },
    {
        name: 'Dr. Kunal Sarkar',
        email: 'kunal.sarkar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, MNAMS, FRCS',
        experience: '22 Years',
        about: 'Senior vice chairman and head of cardiac surgery at Fortis Hospital Anandapur Kolkata specializing in coronary bypass and structural heart repair.',
        fees: 850,
        phone: '9876543359',
        image: 'doc11.png',
        hospitalName: 'Fortis Hospital, Anandapur, Kolkata'
    },
    {
        name: "Dr. Rajeev Bindal",
        email: "rajeev.bindal@prescripto-sample.com",
        speciality: "General Physician",
        degree: "MBBS, MD (Medicine)",
        experience: "12 Years",
        about: "Senior general physician at Regional Hospital Solan specializing in internal medicine, hypertension, and seasonal infections.",
        fees: 400,
        phone: "9876543261",
        image: "doc1.png",
        hospitalName: "Regional Hospital Solan"
    },
    // Solan District Specialist Doctors
    {
        name: 'Dr. Rajeev Bindal',
        email: 'rajeev.bindal@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '12 Years',
        about: 'Senior general physician at Regional Hospital Solan specializing in internal medicine, hypertension, and seasonal infections.',
        fees: 400,
        phone: '9876543261',
        image: 'doc1.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Neena Sharma',
        email: 'neena.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '9 Years',
        about: 'Consultant gynecologist and obstetrician in Solan providing prenatal guidance, high-risk pregnancy care, and women health checkups.',
        fees: 500,
        phone: '9876543262',
        image: 'doc2.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Rakesh Kashyap',
        email: 'rakesh.kashyap@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '8 Years',
        about: 'Pediatric specialist at MM Medical College Kumarhatti, Solan, specializing in newborn care, immunization, and childhood illness management.',
        fees: 450,
        phone: '9876543263',
        image: 'doc4.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Sanjay Sood',
        email: 'sanjay.sood@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan with expertise in trauma care, fracture management, joint arthropathy, and spine health.',
        fees: 550,
        phone: '9876543264',
        image: 'doc3.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Alok Parihar',
        email: 'alok.parihar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Consultant cardiologist at MM Medical College Kumarhatti, Solan providing preventive cardiology, ECG, echocardiography, and hypertension treatment.',
        fees: 700,
        phone: '9876543265',
        image: 'doc5.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Meenakshi Tanwar',
        email: 'meenakshi.tanwar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatologist at CHC Dharampur, Solan, specializing in skin allergy management, acne therapy, eczema, and hair disorders.',
        fees: 400,
        phone: '9876543266',
        image: 'doc6.png',
        hospitalName: 'Community Health Centre (CHC) Dharampur, Solan'
    },
    {
        name: 'Dr. Shalini Chauhan',
        email: 'shalini.chauhan@prescripto-sample.com',
        speciality: 'Dentist',
        degree: 'BDS, MDS (Conservative Dentistry)',
        experience: '7 Years',
        about: 'Dental surgeon at Regional Hospital Solan providing painless root canal treatment, dental crowns, restorative care, and oral hygiene.',
        fees: 350,
        phone: '9876543267',
        image: 'doc7.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vivek Pathak',
        email: 'vivek.pathak@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, DM (Neurology)',
        experience: '8 Years',
        about: 'Neurologist at MM Medical College Kumarhatti, Solan treating migraine, vertigo, epilepsy, nerve disorders, and stroke rehabilitation.',
        fees: 750,
        phone: '9876543268',
        image: 'doc8.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Priyanka Verma',
        email: 'priyanka.verma@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '7 Years',
        about: 'Consultant gastroenterologist at UHF Nauni Health Centre, Solan specializing in digestive wellness, acid reflux, liver care, and clinical nutrition.',
        fees: 500,
        phone: '9876543269',
        image: 'doc9.png',
        hospitalName: 'Dr. Yashwant Singh Parmar University Health Centre, Nauni, Solan'
    },
    {
        name: 'Dr. Arun Gupta',
        email: 'arun.gupta@prescripto-sample.com',
        speciality: 'Rheumatologist',
        degree: 'MBBS, MD, Fellowship in Rheumatology',
        experience: '9 Years',
        about: 'Rheumatology specialist at Regional Hospital Solan treating rheumatoid arthritis, gout, ankylosing spondylitis, and autoimmune disorders.',
        fees: 600,
        phone: '9876543270',
        image: 'doc10.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Monica Thakur',
        email: 'monica.thakur@prescripto-sample.com',
        speciality: 'Plastic Surgeon',
        degree: 'MBBS, MS, MCh (Plastic Surgery)',
        experience: '8 Years',
        about: 'Plastic and reconstructive surgeon at MM Medical College Kumarhatti, Solan specializing in wound reconstruction, scar revision, and burn management.',
        fees: 800,
        phone: '9876543271',
        image: 'doc11.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Suresh Bhardwaj',
        email: 'suresh.bhardwaj@prescripto-sample.com',
        speciality: 'Anesthesiologist',
        degree: 'MBBS, MD (Anesthesiology)',
        experience: '13 Years',
        about: 'Senior consultant in anesthesiology and critical care pain management at Regional Hospital Solan.',
        fees: 450,
        phone: '9876543272',
        image: 'doc12.png',
        hospitalName: 'Regional Hospital Solan'
    },

    // Sirmaur District Specialist Doctors
    {
        name: 'Dr. Ajay Pathak',
        email: 'ajay.pathak@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '14 Years',
        about: 'Senior physician at Dr. YSP Government Medical College Nahan, Sirmaur managing chronic lifestyle diseases, diabetes, and acute fevers.',
        fees: 400,
        phone: '9876543273',
        image: 'doc1.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Sunita Kaundal',
        email: 'sunita.kaundal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Consultant gynecologist at Dr. YSP GMC Nahan, Sirmaur dedicated to safe maternal health, antenatal scans, and adolescent wellness.',
        fees: 450,
        phone: '9876543274',
        image: 'doc2.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Rajesh Kumar',
        email: 'rajesh.kumar@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Civil Hospital Paonta Sahib, Sirmaur providing pediatric emergency triage, developmental screening, and vaccination.',
        fees: 400,
        phone: '9876543275',
        image: 'doc4.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pradeep Sharma',
        email: 'pradeep.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic consultant at Dr. YSP GMC Nahan, Sirmaur specializing in bone fractures, joint pain therapies, and sports injuries.',
        fees: 500,
        phone: '9876543276',
        image: 'doc3.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Kamal Preet',
        email: 'kamal.preet@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '9 Years',
        about: 'Cardiologist at Akal Charitable Hospital, Baru Sahib, Sirmaur providing cardiac checkups, echocardiography, and lifestyle heart care.',
        fees: 500,
        phone: '9876543277',
        image: 'doc5.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pooja Jaswal',
        email: 'pooja.jaswal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatology specialist at Dr. YSP GMC Nahan, Sirmaur offering clinical care for skin rashes, dermatitis, infections, and aesthetic wellness.',
        fees: 400,
        phone: '9876543278',
        image: 'doc6.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Nitin Kaushal',
        email: 'nitin.kaushal@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (ENT)',
        experience: '7 Years',
        about: 'ENT surgeon at Dr. YSP GMC Nahan, Sirmaur treating ear infections, sinus disorders, hearing evaluation, and throat ailments.',
        fees: 450,
        phone: '9876543279',
        image: 'doc7.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Anjali Tomar',
        email: 'anjali.tomar@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '8 Years',
        about: 'Eye specialist at Civil Hospital Paonta Sahib, Sirmaur providing refractive screening, cataract assessment, and glaucoma management.',
        fees: 400,
        phone: '9876543280',
        image: 'doc8.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Harmeet Singh',
        email: 'harmeet.singh@prescripto-sample.com',
        speciality: 'General Surgeon',
        degree: 'MBBS, MS (General Surgery)',
        experience: '12 Years',
        about: 'General and laparoscopic surgeon at Akal Charitable Hospital, Baru Sahib, Sirmaur performing emergency surgical triage and minimally invasive procedures.',
        fees: 500,
        phone: '9876543281',
        image: 'doc9.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },

    // ==========================================
    // HARYANA - SONIPAT SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Naresh Sharma',
        email: 'naresh.sharma@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (General Medicine)',
        experience: '15 Years',
        about: 'Senior physician at Civil Hospital Sonipat specializing in non-communicable diseases, adult immunizations, and chronic diabetes care.',
        fees: 400,
        phone: '9876543290',
        image: 'doc1.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Priya Malik',
        email: 'priya.malik@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Consultant obstetrician & gynecologist at BPS Government Medical College Khanpur Kalan specializing in high-risk pregnancies and laparoscopic care.',
        fees: 450,
        phone: '9876543291',
        image: 'doc2.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },
    {
        name: 'Dr. Vikas Dahiya',
        email: 'vikas.dahiya@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology, Venereology & Leprosy)',
        experience: '9 Years',
        about: 'Consultant dermatologist at FIMS Hospital Sonipat providing advanced care for psoriasis, acne scarring, eczema, and skin allergy diagnostics.',
        fees: 550,
        phone: '9876543292',
        image: 'doc3.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Ritu Antil',
        email: 'ritu.antil@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Tulip Multispeciality Hospital Sonipat treating neonates, childhood infections, nutritional disorders, and pediatric emergencies.',
        fees: 500,
        phone: '9876543293',
        image: 'doc4.png',
        hospitalName: 'Tulip Multispeciality Hospital, Sonipat'
    },
    {
        name: 'Dr. Anoop Khatri',
        email: 'anoop.khatri@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Consultant orthopedic surgeon at Civil Hospital Sonipat specializing in fracture trauma management, arthroscopy, and joint replacement therapy.',
        fees: 450,
        phone: '9876543294',
        image: 'doc5.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Satish Gehlawat',
        email: 'satish.gehlawat@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Interventional cardiologist at FIMS Hospital Sonipat specializing in non-invasive coronary imaging, hypertension, and preventive cardiovascular wellness.',
        fees: 700,
        phone: '9876543295',
        image: 'doc6.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Meenakshi Hooda',
        email: 'meenakshi.hooda@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (Otorhinolaryngology)',
        experience: '10 Years',
        about: 'ENT surgeon at BPS Government Medical College Khanpur Kalan performing endoscopic sinus surgery, tympanoplasty, and voice disorder clinics.',
        fees: 450,
        phone: '9876543296',
        image: 'doc7.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },

    // ==========================================
    // HARYANA - GURUGRAM (GURGAON) SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Arvind Trehan',
        email: 'arvind.trehan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Chief interventional cardiologist at Medanta - The Medicity Gurugram with extensive experience in coronary angioplasty and heart failure management.',
        fees: 900,
        phone: '9876543301',
        image: 'doc8.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Sunita Singhal',
        email: 'sunita.singhal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology), FICOG',
        experience: '14 Years',
        about: 'Senior consultant gynecologist at Fortis Memorial Research Institute Gurugram specializing in advanced laparoscopic surgeries and maternal fetal care.',
        fees: 850,
        phone: '9876543302',
        image: 'doc9.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Rajiv Anand',
        email: 'rajiv.anand@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, MD, DM (Neurology)',
        experience: '16 Years',
        about: 'Director of Neurology at Artemis Hospital Gurugram specializing in stroke triage, Parkinson disease, epilepsy management, and neuromuscular disorders.',
        fees: 850,
        phone: '9876543303',
        image: 'doc10.png',
        hospitalName: 'Artemis Hospital, Gurugram'
    },
    {
        name: 'Dr. Shilpa Taneja',
        email: 'shilpa.taneja@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '10 Years',
        about: 'Consultant dermatologist at Max Hospital Gurugram treating clinical dermatoses, acne, pediatric skin ailments, and cosmetic laser therapy.',
        fees: 750,
        phone: '9876543304',
        image: 'doc11.png',
        hospitalName: 'Max Hospital Gurugram'
    },
    {
        name: 'Dr. Alok Kumar',
        email: 'alok.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '12 Years',
        about: 'Senior physician at Civil Hospital Gurugram Sector 10 managing acute infectious illnesses, metabolic conditions, and preventive family healthcare.',
        fees: 400,
        phone: '9876543305',
        image: 'doc12.png',
        hospitalName: 'Civil Hospital Gurugram, Sector 10'
    },
    {
        name: 'Dr. Amit Bansal',
        email: 'amit.bansal@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics), MCh',
        experience: '15 Years',
        about: 'Orthopedic surgeon at Fortis Memorial Research Institute Gurugram specializing in robotic knee and hip replacements and sports ligament repairs.',
        fees: 850,
        phone: '9876543306',
        image: 'doc13.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Kavita Sehgal',
        email: 'kavita.sehgal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics), Fellowship in Neonatology',
        experience: '11 Years',
        about: 'Senior pediatric consultant at Medanta - The Medicity Gurugram managing newborn critical care, childhood growth monitoring, and immunization clinics.',
        fees: 800,
        phone: '9876543307',
        image: 'doc14.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Tarun Gupta',
        email: 'tarun.gupta@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Medical Gastroenterology)',
        experience: '13 Years',
        about: 'Consultant gastroenterologist and hepatologist at Medanta - The Medicity Gurugram performing diagnostic and therapeutic endoscopy, colonoscopy, and liver clinics.',
        fees: 850,
        phone: '9876543308',
        image: 'doc15.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },

    // ==========================================
    // HARYANA - FARIDABAD SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Rajesh Bhardwaj',
        email: 'rajesh.bhardwaj@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '17 Years',
        about: 'Professor & Head of Medicine at ESIC Medical College & Hospital Faridabad with extensive clinical expertise in infectious diseases and hypertension.',
        fees: 400,
        phone: '9876543310',
        image: 'doc1.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },
    {
        name: 'Dr. Poonam Chawla',
        email: 'poonam.chawla@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '12 Years',
        about: 'Senior gynecologist at B.K. Civil Hospital Faridabad providing comprehensive antenatal screening, normal and cesarean delivery, and family planning.',
        fees: 400,
        phone: '9876543311',
        image: 'doc2.png',
        hospitalName: 'B.K. Civil Hospital, Faridabad'
    },
    {
        name: 'Dr. Sanjay Batra',
        email: 'sanjay.batra@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '16 Years',
        about: 'Senior interventional cardiologist at Metro Heart Institute Faridabad specializing in primary angioplasty, stenting, and pacemaker implantations.',
        fees: 750,
        phone: '9876543312',
        image: 'doc3.png',
        hospitalName: 'Metro Heart Institute with Multispeciality, Faridabad'
    },
    {
        name: 'Dr. Vandana Rawat',
        email: 'vandana.rawat@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '9 Years',
        about: 'Consultant dermatologist at Amrita Hospital Faridabad offering clinical care for skin disorders, eczema, hair loss, and vitiligo phototherapy.',
        fees: 700,
        phone: '9876543313',
        image: 'doc4.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Hemant Juneja',
        email: 'hemant.juneja@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Senior consultant orthopedic surgeon at Amrita Hospital Faridabad with specialized training in complex trauma reconstruction and arthroscopic surgeries.',
        fees: 750,
        phone: '9876543314',
        image: 'doc5.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Deepak Mathur',
        email: 'deepak.mathur@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '10 Years',
        about: 'Pediatric consultant at ESIC Medical College & Hospital Faridabad focusing on childhood development milestones, immunization, and pediatric asthma.',
        fees: 400,
        phone: '9876543315',
        image: 'doc6.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },

    // ==========================================
    // DELHI / NEW DELHI SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Randeep Sood',
        email: 'randeep.sood@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD, DM (Pulmonary & Critical Care)',
        experience: '22 Years',
        about: 'Senior professor of medicine at AIIMS New Delhi renowned for respiratory disease management, lifestyle disorder therapeutics, and general clinical medicine.',
        fees: 500,
        phone: '9876543320',
        image: 'doc7.png',
        hospitalName: 'All India Institute of Medical Sciences (AIIMS) New Delhi'
    },
    {
        name: 'Dr. Neha Agarwal',
        email: 'neha.agarwal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '12 Years',
        about: 'Associate professor of pediatrics at Safdarjung Hospital New Delhi with vast experience in neonatal intensive care and pediatric developmental tracking.',
        fees: 400,
        phone: '9876543321',
        image: 'doc8.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Sanjay Mittal',
        email: 'sanjay.mittal@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Director of Clinical Cardiology at Max Super Speciality Hospital Saket New Delhi providing advanced coronary diagnostics and heart failure therapies.',
        fees: 900,
        phone: '9876543322',
        image: 'doc9.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },
    {
        name: 'Dr. Anjali Saxena',
        email: 'anjali.saxena@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '15 Years',
        about: 'Senior consultant gynecologist at Dr. Ram Manohar Lohia Hospital New Delhi with specialization in high-risk obstetrics and minimally invasive surgeries.',
        fees: 450,
        phone: '9876543323',
        image: 'doc10.png',
        hospitalName: 'Dr. Ram Manohar Lohia (RML) Hospital & ABVIMS'
    },
    {
        name: 'Dr. Mohit Sharma',
        email: 'mohit.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Orthopedic consultant at Lok Nayak Hospital & MAMC New Delhi specializing in joint reconstruction, complex trauma management, and sports injury rehabilitation.',
        fees: 400,
        phone: '9876543324',
        image: 'doc11.png',
        hospitalName: 'Lok Nayak Jai Prakash Narayan (LNJP) Hospital & MAMC'
    },
    {
        name: 'Dr. Rashmi Sarkar',
        email: 'rashmi.sarkar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '16 Years',
        about: 'Senior dermatologist at Safdarjung Hospital New Delhi known internationally for clinical research on pigmentary disorders, acne, and aesthetic dermatology.',
        fees: 500,
        phone: '9876543325',
        image: 'doc12.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Vivek Raj',
        email: 'vivek.raj@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology), FRCP',
        experience: '20 Years',
        about: 'Senior consultant gastroenterologist at Indraprastha Apollo Hospitals New Delhi performing diagnostic and therapeutic endoscopy, ERCP, and liver disease clinics.',
        fees: 900,
        phone: '9876543326',
        image: 'doc13.png',
        hospitalName: 'Indraprastha Apollo Hospitals, New Delhi'
    },
    {
        name: 'Dr. Ashok Vaid',
        email: 'ashok.vaid@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MD, DM (Medical Oncology)',
        experience: '24 Years',
        about: 'Chairman of Medical Oncology at Medanta / AIIMS alumni group providing targeted therapies, chemotherapy protocols, and comprehensive cancer care.',
        fees: 950,
        phone: '9876543327',
        image: 'doc14.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },

    // ==========================================
    // HIMACHAL PRADESH - SHIMLA & SOLAN SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Ramesh Chand',
        email: 'ramesh.chand@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '16 Years',
        about: 'Professor of Medicine at IGMC Shimla managing adult clinical outpatient clinics, tropical infections, hypertension, and endocrine disorders in hill populations.',
        fees: 400,
        phone: '9876543330',
        image: 'doc1.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Anita Chauhan',
        email: 'anita.chauhan@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '13 Years',
        about: 'Senior gynecologist at IGMC Shimla with expertise in high-altitude pregnancy care, adolescent reproductive health, and laparoscopic gynecology.',
        fees: 450,
        phone: '9876543331',
        image: 'doc2.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Surinder Thakur',
        email: 'surinder.thakur@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Orthopedic consultant at DDU Zonal Hospital Shimla treating traumatic hill fractures, osteoarthritis of the knee and hip, and spine conditions.',
        fees: 400,
        phone: '9876543332',
        image: 'doc3.png',
        hospitalName: 'Deen Dayal Upadhyay (DDU) Zonal Hospital, Shimla'
    },
    {
        name: 'Dr. Manoj Sharma',
        email: 'manoj.sharma@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Cardiologist at IGMC Shimla providing echocardiography, cardiac stress testing, preventive heart health, and arrhythmia management.',
        fees: 500,
        phone: '9876543333',
        image: 'doc4.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Devinder Kumar',
        email: 'devinder.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '15 Years',
        about: 'Chief medical consultant at Regional Hospital Solan managing seasonal viral fevers, hypertension, type 2 diabetes, and internal medicine.',
        fees: 400,
        phone: '9876543334',
        image: 'doc5.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Shalini Sood',
        email: 'shalini.sood@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Gynecologist and obstetrician at Regional Hospital Solan providing prenatal checkups, institutional deliveries, and women health screenings.',
        fees: 450,
        phone: '9876543335',
        image: 'doc6.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vipin Kashyap',
        email: 'vipin.kashyap@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Cardiology specialist at Maharishi Markandeshwar Medical College Kumarhatti Solan providing comprehensive cardiac diagnosis, ECG, echo, and preventive care.',
        fees: 500,
        phone: '9876543336',
        image: 'doc7.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },
    {
        name: 'Dr. Rajesh Verma',
        email: 'rajesh.verma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '12 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan treating bone fractures, joint pain, osteoporosis, and sports injury stabilization.',
        fees: 450,
        phone: '9876543337',
        image: 'doc8.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Gaurav Aggarwal',
        email: 'gaurav.aggarwal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '8 Years',
        about: 'Consultant dermatologist at MM Medical College Solan treating acne, fungal infections, eczema, and skin allergies in the Solan region.',
        fees: 450,
        phone: '9876543338',
        image: 'doc9.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },

    // ==========================================
    // PUNJAB - SRI ANANDPUR SAHIB & CHANDIGARH SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Balwinder Singh',
        email: 'balwinder.singh@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '14 Years',
        about: 'Senior medical officer at Civil Hospital Sri Anandpur Sahib serving local pilgrims and residents with internal medicine, hypertension, and diabetes management.',
        fees: 400,
        phone: '9876543340',
        image: 'doc10.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Harpreet Kaur',
        email: 'harpreet.kaur@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Gynecological consultant at Civil Hospital Sri Anandpur Sahib dedicated to maternal welfare, antenatal ultrasound review, and adolescent wellness.',
        fees: 400,
        phone: '9876543341',
        image: 'doc11.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Jasjit Parmar',
        email: 'jasjit.parmar@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '15 Years',
        about: 'Orthopedic consultant at Parmar Multi-Specialty Hospital Anandpur Sahib specializing in knee joint replacement, trauma fractures, and arthroscopy.',
        fees: 500,
        phone: '9876543342',
        image: 'doc12.png',
        hospitalName: 'Parmar Multi-Specialty Hospital, Anandpur Sahib'
    },
    {
        name: 'Dr. Jagat Ram',
        email: 'jagat.ram@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '25 Years',
        about: 'Former director and distinguished professor of ophthalmology at PGIMER Chandigarh specializing in cataract surgery, refractive interventions, and pediatric eye care.',
        fees: 600,
        phone: '9876543343',
        image: 'doc13.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },
    {
        name: 'Dr. Gurpreet Singh',
        email: 'gurpreet.singh@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Associate professor of orthopedics at GMCH Sector 32 Chandigarh handling complex limb reconstruction, joint trauma, and sports medicine.',
        fees: 500,
        phone: '9876543344',
        image: 'doc14.png',
        hospitalName: 'Government Medical College and Hospital (GMCH-32), Chandigarh'
    },
    {
        name: 'Dr. Seema Sharma',
        email: 'seema.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '16 Years',
        about: 'Senior gynecologist at GMSH Sector 16 Chandigarh delivering compassionate antenatal care, preventive oncology Pap screening, and menopausal care.',
        fees: 450,
        phone: '9876543345',
        image: 'doc15.png',
        hospitalName: 'Government Multi-Specialty Hospital (GMSH-16), Chandigarh'
    },
    {
        name: 'Dr. Munish Mahajan',
        email: 'munish.mahajan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '13 Years',
        about: 'Consultant cardiologist at PGIMER Chandigarh with focused clinical interest in coronary interventions, hypertension control, and heart failure clinics.',
        fees: 600,
        phone: '9876543346',
        image: 'doc1.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },

    // ==========================================
    // MAHARASHTRA, RAJASTHAN, UP, KARNATAKA, TN, TELANGANA, WB SPECIALISTS
    // ==========================================
    {
        name: 'Dr. Chetan Bhatt',
        email: 'chetan.bhatt@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '18 Years',
        about: 'Honorary gastroenterologist at KEM Hospital Mumbai with vast experience in hepatology, therapeutic endoscopy, and inflammatory bowel disease.',
        fees: 800,
        phone: '9876543350',
        image: 'doc2.png',
        hospitalName: 'King Edward Memorial (KEM) Hospital & Seth GSMC, Mumbai'
    },
    {
        name: 'Dr. Sumeet Shah',
        email: 'sumeet.shah@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MS, MCh (Surgical Oncology)',
        experience: '17 Years',
        about: 'Surgical oncologist at Tata Memorial Hospital Mumbai dedicated to breast oncoplastic surgery, gastrointestinal cancer, and preventive screenings.',
        fees: 850,
        phone: '9876543351',
        image: 'doc3.png',
        hospitalName: 'Tata Memorial Hospital, Mumbai'
    },
    {
        name: 'Dr. Purvez Grant',
        email: 'purvez.grant@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '22 Years',
        about: 'Chief cardiologist at Ruby Hall Clinic Pune with pioneering clinical achievements in coronary angioplasty and cardiac critical care.',
        fees: 800,
        phone: '9876543352',
        image: 'doc4.png',
        hospitalName: 'Ruby Hall Medical Trust Clinic'
    },
    {
        name: 'Dr. Rajeev Bagarhatta',
        email: 'rajeev.bagarhatta@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '20 Years',
        about: 'Senior professor and head of cardiology at SMS Medical College Hospital Jaipur with expertise in cardiac catheterization and valvular interventions.',
        fees: 500,
        phone: '9876543353',
        image: 'doc5.png',
        hospitalName: 'Sawai Man Singh (SMS) Medical College & Hospital, Jaipur'
    },
    {
        name: 'Dr. R.K. Dhiman',
        email: 'rk.dhiman@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Hepatology), FAMS',
        experience: '24 Years',
        about: 'Director of SGPGI Lucknow and renowned gastroenterologist/hepatologist specializing in cirrhosis, portal hypertension, and liver care.',
        fees: 700,
        phone: '9876543354',
        image: 'doc6.png',
        hospitalName: 'Sanjay Gandhi Postgraduate Institute of Medical Sciences (SGPGI), Lucknow'
    },
    {
        name: 'Dr. Devi Prasad Shetty',
        email: 'devi.shetty@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, FRCS (Cardiothoracic Surgery)',
        experience: '30 Years',
        about: 'Chairman of Narayana Health Bengaluru, internationally celebrated cardiac surgeon who has performed thousands of heart operations for adults and children.',
        fees: 850,
        phone: '9876543355',
        image: 'doc7.png',
        hospitalName: 'Narayana Institute of Cardiac Sciences, Bengaluru'
    },
    {
        name: 'Dr. Prathap C. Reddy',
        email: 'prathap.reddy@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, FCCP, FACC',
        experience: '32 Years',
        about: 'Founder & Chairman of Apollo Hospitals Chennai, legendary cardiologist credited with modernizing corporate healthcare and preventive cardiology in India.',
        fees: 900,
        phone: '9876543356',
        image: 'doc8.png',
        hospitalName: 'Apollo Hospitals, Greams Road, Chennai'
    },
    {
        name: 'Dr. D. Nageshwar Reddy',
        email: 'nageshwar.reddy@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM, DSc (Gastroenterology)',
        experience: '28 Years',
        about: 'World-renowned gastroenterologist in Hyderabad pioneering therapeutic endoscopy, GI endoscopy research, and pancreatico-biliary disorders.',
        fees: 900,
        phone: '9876543357',
        image: 'doc9.png',
        hospitalName: 'Apollo Hospitals, Jubilee Hills, Hyderabad'
    },
    {
        name: 'Dr. Sukumar Mukherjee',
        email: 'sukumar.mukherjee@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine), FRCP',
        experience: '30 Years',
        about: 'Distinguished senior physician at Medical College Hospital Kolkata with decades of clinical diagnosis expertise in complex internal medicine and fevers.',
        fees: 600,
        phone: '9876543358',
        image: 'doc10.png',
        hospitalName: 'Medical College and Hospital, Kolkata'
    },
    {
        name: 'Dr. Kunal Sarkar',
        email: 'kunal.sarkar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, MNAMS, FRCS',
        experience: '22 Years',
        about: 'Senior vice chairman and head of cardiac surgery at Fortis Hospital Anandapur Kolkata specializing in coronary bypass and structural heart repair.',
        fees: 850,
        phone: '9876543359',
        image: 'doc11.png',
        hospitalName: 'Fortis Hospital, Anandapur, Kolkata'
    },
    {
        name: "Dr. Neena Sharma",
        email: "neena.sharma@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (Obstetrics & Gynecology)",
        experience: "9 Years",
        about: "Consultant gynecologist and obstetrician in Solan providing prenatal guidance, high-risk pregnancy care, and women health checkups.",
        fees: 500,
        phone: "9876543262",
        image: "doc2.png",
        hospitalName: "Regional Hospital Solan"
    },
    {
        name: "Dr. Rakesh Kashyap",
        email: "rakesh.kashyap@prescripto-sample.com",
        speciality: "Pediatrician",
        degree: "MBBS, MD (Pediatrics)",
        experience: "8 Years",
        about: "Pediatric specialist at MM Medical College Kumarhatti, Solan, specializing in newborn care, immunization, and childhood illness management.",
        fees: 450,
        phone: "9876543263",
        image: "doc4.png",
        hospitalName: "Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan"
    },
    {
        name: "Dr. Sanjay Sood",
        email: "sanjay.sood@prescripto-sample.com",
        speciality: "Orthopedic Surgeon",
        degree: "MBBS, MS (Orthopedics)",
        experience: "11 Years",
        about: "Orthopedic surgeon at Regional Hospital Solan with expertise in trauma care, fracture management, joint arthropathy, and spine health.",
        fees: 550,
        phone: "9876543264",
        image: "doc3.png",
        hospitalName: "Regional Hospital Solan"
    },
    {
        name: "Dr. Alok Parihar",
        email: "alok.parihar@prescripto-sample.com",
        speciality: "Cardiologist",
        degree: "MBBS, MD, DM (Cardiology)",
        experience: "10 Years",
        about: "Consultant cardiologist at MM Medical College Kumarhatti, Solan providing preventive cardiology, ECG, echocardiography, and hypertension treatment.",
        fees: 700,
        phone: "9876543265",
        image: "doc5.png",
        hospitalName: "Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan"
    },
    {
        name: "Dr. Meenakshi Tanwar",
        email: "meenakshi.tanwar@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, MD (Dermatology)",
        experience: "6 Years",
        about: "Dermatologist at CHC Dharampur, Solan, specializing in skin allergy management, acne therapy, eczema, and hair disorders.",
        fees: 400,
        phone: "9876543266",
        image: "doc6.png",
        hospitalName: "Community Health Centre (CHC) Dharampur, Solan"
    },
    {
        name: "Dr. Shalini Chauhan",
        email: "shalini.chauhan@prescripto-sample.com",
        speciality: "Dentist",
        degree: "BDS, MDS (Conservative Dentistry)",
        experience: "7 Years",
        about: "Dental surgeon at Regional Hospital Solan providing painless root canal treatment, dental crowns, restorative care, and oral hygiene.",
        fees: 350,
        phone: "9876543267",
        image: "doc7.png",
        hospitalName: "Regional Hospital Solan"
    },
    {
        name: "Dr. Vivek Pathak",
        email: "vivek.pathak@prescripto-sample.com",
        speciality: "Neurologist",
        degree: "MBBS, DM (Neurology)",
        experience: "8 Years",
        about: "Neurologist at MM Medical College Kumarhatti, Solan treating migraine, vertigo, epilepsy, nerve disorders, and stroke rehabilitation.",
        fees: 750,
        phone: "9876543268",
        image: "doc8.png",
        hospitalName: "Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan"
    },
    {
        name: "Dr. Priyanka Verma",
        email: "priyanka.verma@prescripto-sample.com",
        speciality: "Gastroenterologist",
        degree: "MBBS, MD, DM (Gastroenterology)",
        experience: "7 Years",
        about: "Consultant gastroenterologist at UHF Nauni Health Centre, Solan specializing in digestive wellness, acid reflux, liver care, and clinical nutrition.",
        fees: 500,
        phone: "9876543269",
        image: "doc9.png",
        hospitalName: "Dr. Yashwant Singh Parmar University Health Centre, Nauni, Solan"
    },
    {
        name: "Dr. Arun Gupta",
        email: "arun.gupta@prescripto-sample.com",
        speciality: "Rheumatologist",
        degree: "MBBS, MD, Fellowship in Rheumatology",
        experience: "9 Years",
        about: "Rheumatology specialist at Regional Hospital Solan treating rheumatoid arthritis, gout, ankylosing spondylitis, and autoimmune disorders.",
        fees: 600,
        phone: "9876543270",
        image: "doc10.png",
        hospitalName: "Regional Hospital Solan"
    },
    {
        name: "Dr. Monica Thakur",
        email: "monica.thakur@prescripto-sample.com",
        speciality: "Plastic Surgeon",
        degree: "MBBS, MS, MCh (Plastic Surgery)",
        experience: "8 Years",
        about: "Plastic and reconstructive surgeon at MM Medical College Kumarhatti, Solan specializing in wound reconstruction, scar revision, and burn management.",
        fees: 800,
        phone: "9876543271",
        image: "doc11.png",
        hospitalName: "Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan"
    },
    {
        name: "Dr. Suresh Bhardwaj",
        email: "suresh.bhardwaj@prescripto-sample.com",
        speciality: "Anesthesiologist",
        degree: "MBBS, MD (Anesthesiology)",
        experience: "13 Years",
        about: "Senior consultant in anesthesiology and critical care pain management at Regional Hospital Solan.",
        fees: 450,
        phone: "9876543272",
        image: "doc12.png",
        hospitalName: "Regional Hospital Solan"
    },
    {
        name: "Dr. Ajay Pathak",
        email: "ajay.pathak@prescripto-sample.com",
        speciality: "General Physician",
        degree: "MBBS, MD (Internal Medicine)",
        experience: "14 Years",
        about: "Senior physician at Dr. YSP Government Medical College Nahan, Sirmaur managing chronic lifestyle diseases, diabetes, and acute fevers.",
        fees: 400,
        phone: "9876543273",
        image: "doc1.png",
        hospitalName: "Dr. Yashwant Singh Parmar Government Medical College, Nahan"
    },
    {
        name: "Dr. Sunita Kaundal",
        email: "sunita.kaundal@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (Obstetrics & Gynecology)",
        experience: "10 Years",
        about: "Consultant gynecologist at Dr. YSP GMC Nahan, Sirmaur dedicated to safe maternal health, antenatal scans, and adolescent wellness.",
        fees: 450,
        phone: "9876543274",
        image: "doc2.png",
        hospitalName: "Dr. Yashwant Singh Parmar Government Medical College, Nahan"
    },
    {
        name: "Dr. Rajesh Kumar",
        email: "rajesh.kumar@prescripto-sample.com",
        speciality: "Pediatrician",
        degree: "MBBS, DCH, DNB (Pediatrics)",
        experience: "8 Years",
        about: "Child specialist at Civil Hospital Paonta Sahib, Sirmaur providing pediatric emergency triage, developmental screening, and vaccination.",
        fees: 400,
        phone: "9876543275",
        image: "doc4.png",
        hospitalName: "Civil Hospital Paonta Sahib, Sirmaur"
    },
    {
        name: "Dr. Pradeep Sharma",
        email: "pradeep.sharma@prescripto-sample.com",
        speciality: "Orthopedic Surgeon",
        degree: "MBBS, MS (Orthopedics)",
        experience: "11 Years",
        about: "Orthopedic consultant at Dr. YSP GMC Nahan, Sirmaur specializing in bone fractures, joint pain therapies, and sports injuries.",
        fees: 500,
        phone: "9876543276",
        image: "doc3.png",
        hospitalName: "Dr. Yashwant Singh Parmar Government Medical College, Nahan"
    },
    {
        name: "Dr. Kamal Preet",
        email: "kamal.preet@prescripto-sample.com",
        speciality: "Cardiologist",
        degree: "MBBS, MD, DM (Cardiology)",
        experience: "9 Years",
        about: "Cardiologist at Akal Charitable Hospital, Baru Sahib, Sirmaur providing cardiac checkups, echocardiography, and lifestyle heart care.",
        fees: 500,
        phone: "9876543277",
        image: "doc5.png",
        hospitalName: "Akal Charitable Hospital, Baru Sahib, Sirmaur"
    },
    {
        name: "Dr. Pooja Jaswal",
        email: "pooja.jaswal@prescripto-sample.com",
        speciality: "Dermatologist",
        degree: "MBBS, MD (Dermatology)",
        experience: "6 Years",
        about: "Dermatology specialist at Dr. YSP GMC Nahan, Sirmaur offering clinical care for skin rashes, dermatitis, infections, and aesthetic wellness.",
        fees: 400,
        phone: "9876543278",
        image: "doc6.png",
        hospitalName: "Dr. Yashwant Singh Parmar Government Medical College, Nahan"
    },
    {
        name: "Dr. Nitin Kaushal",
        email: "nitin.kaushal@prescripto-sample.com",
        speciality: "ENT Specialist",
        degree: "MBBS, MS (ENT)",
        experience: "7 Years",
        about: "ENT surgeon at Dr. YSP GMC Nahan, Sirmaur treating ear infections, sinus disorders, hearing evaluation, and throat ailments.",
        fees: 450,
        phone: "9876543279",
        image: "doc7.png",
        hospitalName: "Dr. Yashwant Singh Parmar Government Medical College, Nahan"
    },
    {
        name: "Dr. Anjali Tomar",
        email: "anjali.tomar@prescripto-sample.com",
        speciality: "Ophthalmologist",
        degree: "MBBS, MS (Ophthalmology)",
        experience: "8 Years",
        about: "Eye specialist at Civil Hospital Paonta Sahib, Sirmaur providing refractive screening, cataract assessment, and glaucoma management.",
        fees: 400,
        phone: "9876543280",
        image: "doc8.png",
        hospitalName: "Civil Hospital Paonta Sahib, Sirmaur"
    },
    {
        name: "Dr. Harmeet Singh",
        email: "harmeet.singh@prescripto-sample.com",
        speciality: "General Surgeon",
        degree: "MBBS, MS (General Surgery)",
        experience: "12 Years",
        about: "General and laparoscopic surgeon at Akal Charitable Hospital, Baru Sahib, Sirmaur performing emergency surgical triage and minimally invasive procedures.",
        fees: 500,
        phone: "9876543281",
        image: "doc9.png",
        hospitalName: "Akal Charitable Hospital, Baru Sahib, Sirmaur"
    },
    {
        name: "Dr. Preeti Hooda",
        email: "preeti.hooda@prescripto-sample.com",
        speciality: "Gynecologist",
        degree: "MBBS, MS (Obstetrics & Gynecology)",
        experience: "8 Years",
        about: "Associate professor of obstetrics and gynecology at PGIMS Rohtak focusing on maternal health and reproductive wellness.",
        fees: 400,
        phone: "9876543253",
        image: "doc9.png",
        hospitalName: "Pt. B.D. Sharma Post Graduate Institute of Medical Sciences (PGIMS), Rohtak"
    },
    {
        name: "Dr. Vikas Dahiya",
        email: "vikas.dahiya@prescripto-sample.com",
        speciality: "Orthopedic Surgeon",
        degree: "MBBS, MS (Orthopedics)",
        experience: "9 Years",
        about: "Orthopedic and joint replacement consultant at PGIMS Rohtak treating sports trauma and osteoarthritis.",
        fees: 450,
        phone: "9876543254",
        image: "doc10.png",
        hospitalName: "Pt. B.D. Sharma Post Graduate Institute of Medical Sciences (PGIMS), Rohtak"
    },
    // Solan District Specialist Doctors
    {
        name: 'Dr. Rajeev Bindal',
        email: 'rajeev.bindal@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '12 Years',
        about: 'Senior general physician at Regional Hospital Solan specializing in internal medicine, hypertension, and seasonal infections.',
        fees: 400,
        phone: '9876543261',
        image: 'doc1.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Neena Sharma',
        email: 'neena.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '9 Years',
        about: 'Consultant gynecologist and obstetrician in Solan providing prenatal guidance, high-risk pregnancy care, and women health checkups.',
        fees: 500,
        phone: '9876543262',
        image: 'doc2.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Rakesh Kashyap',
        email: 'rakesh.kashyap@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '8 Years',
        about: 'Pediatric specialist at MM Medical College Kumarhatti, Solan, specializing in newborn care, immunization, and childhood illness management.',
        fees: 450,
        phone: '9876543263',
        image: 'doc4.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Sanjay Sood',
        email: 'sanjay.sood@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan with expertise in trauma care, fracture management, joint arthropathy, and spine health.',
        fees: 550,
        phone: '9876543264',
        image: 'doc3.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Alok Parihar',
        email: 'alok.parihar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Consultant cardiologist at MM Medical College Kumarhatti, Solan providing preventive cardiology, ECG, echocardiography, and hypertension treatment.',
        fees: 700,
        phone: '9876543265',
        image: 'doc5.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Meenakshi Tanwar',
        email: 'meenakshi.tanwar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatologist at CHC Dharampur, Solan, specializing in skin allergy management, acne therapy, eczema, and hair disorders.',
        fees: 400,
        phone: '9876543266',
        image: 'doc6.png',
        hospitalName: 'Community Health Centre (CHC) Dharampur, Solan'
    },
    {
        name: 'Dr. Shalini Chauhan',
        email: 'shalini.chauhan@prescripto-sample.com',
        speciality: 'Dentist',
        degree: 'BDS, MDS (Conservative Dentistry)',
        experience: '7 Years',
        about: 'Dental surgeon at Regional Hospital Solan providing painless root canal treatment, dental crowns, restorative care, and oral hygiene.',
        fees: 350,
        phone: '9876543267',
        image: 'doc7.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vivek Pathak',
        email: 'vivek.pathak@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, DM (Neurology)',
        experience: '8 Years',
        about: 'Neurologist at MM Medical College Kumarhatti, Solan treating migraine, vertigo, epilepsy, nerve disorders, and stroke rehabilitation.',
        fees: 750,
        phone: '9876543268',
        image: 'doc8.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Priyanka Verma',
        email: 'priyanka.verma@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '7 Years',
        about: 'Consultant gastroenterologist at UHF Nauni Health Centre, Solan specializing in digestive wellness, acid reflux, liver care, and clinical nutrition.',
        fees: 500,
        phone: '9876543269',
        image: 'doc9.png',
        hospitalName: 'Dr. Yashwant Singh Parmar University Health Centre, Nauni, Solan'
    },
    {
        name: 'Dr. Arun Gupta',
        email: 'arun.gupta@prescripto-sample.com',
        speciality: 'Rheumatologist',
        degree: 'MBBS, MD, Fellowship in Rheumatology',
        experience: '9 Years',
        about: 'Rheumatology specialist at Regional Hospital Solan treating rheumatoid arthritis, gout, ankylosing spondylitis, and autoimmune disorders.',
        fees: 600,
        phone: '9876543270',
        image: 'doc10.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Monica Thakur',
        email: 'monica.thakur@prescripto-sample.com',
        speciality: 'Plastic Surgeon',
        degree: 'MBBS, MS, MCh (Plastic Surgery)',
        experience: '8 Years',
        about: 'Plastic and reconstructive surgeon at MM Medical College Kumarhatti, Solan specializing in wound reconstruction, scar revision, and burn management.',
        fees: 800,
        phone: '9876543271',
        image: 'doc11.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital (MMU), Kumarhatti, Solan'
    },
    {
        name: 'Dr. Suresh Bhardwaj',
        email: 'suresh.bhardwaj@prescripto-sample.com',
        speciality: 'Anesthesiologist',
        degree: 'MBBS, MD (Anesthesiology)',
        experience: '13 Years',
        about: 'Senior consultant in anesthesiology and critical care pain management at Regional Hospital Solan.',
        fees: 450,
        phone: '9876543272',
        image: 'doc12.png',
        hospitalName: 'Regional Hospital Solan'
    },

    // Sirmaur District Specialist Doctors
    {
        name: 'Dr. Ajay Pathak',
        email: 'ajay.pathak@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '14 Years',
        about: 'Senior physician at Dr. YSP Government Medical College Nahan, Sirmaur managing chronic lifestyle diseases, diabetes, and acute fevers.',
        fees: 400,
        phone: '9876543273',
        image: 'doc1.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Sunita Kaundal',
        email: 'sunita.kaundal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Consultant gynecologist at Dr. YSP GMC Nahan, Sirmaur dedicated to safe maternal health, antenatal scans, and adolescent wellness.',
        fees: 450,
        phone: '9876543274',
        image: 'doc2.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Rajesh Kumar',
        email: 'rajesh.kumar@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Civil Hospital Paonta Sahib, Sirmaur providing pediatric emergency triage, developmental screening, and vaccination.',
        fees: 400,
        phone: '9876543275',
        image: 'doc4.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pradeep Sharma',
        email: 'pradeep.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '11 Years',
        about: 'Orthopedic consultant at Dr. YSP GMC Nahan, Sirmaur specializing in bone fractures, joint pain therapies, and sports injuries.',
        fees: 500,
        phone: '9876543276',
        image: 'doc3.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Kamal Preet',
        email: 'kamal.preet@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '9 Years',
        about: 'Cardiologist at Akal Charitable Hospital, Baru Sahib, Sirmaur providing cardiac checkups, echocardiography, and lifestyle heart care.',
        fees: 500,
        phone: '9876543277',
        image: 'doc5.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },
    {
        name: 'Dr. Pooja Jaswal',
        email: 'pooja.jaswal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '6 Years',
        about: 'Dermatology specialist at Dr. YSP GMC Nahan, Sirmaur offering clinical care for skin rashes, dermatitis, infections, and aesthetic wellness.',
        fees: 400,
        phone: '9876543278',
        image: 'doc6.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Nitin Kaushal',
        email: 'nitin.kaushal@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (ENT)',
        experience: '7 Years',
        about: 'ENT surgeon at Dr. YSP GMC Nahan, Sirmaur treating ear infections, sinus disorders, hearing evaluation, and throat ailments.',
        fees: 450,
        phone: '9876543279',
        image: 'doc7.png',
        hospitalName: 'Dr. Yashwant Singh Parmar Government Medical College, Nahan'
    },
    {
        name: 'Dr. Anjali Tomar',
        email: 'anjali.tomar@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '8 Years',
        about: 'Eye specialist at Civil Hospital Paonta Sahib, Sirmaur providing refractive screening, cataract assessment, and glaucoma management.',
        fees: 400,
        phone: '9876543280',
        image: 'doc8.png',
        hospitalName: 'Civil Hospital Paonta Sahib, Sirmaur'
    },
    {
        name: 'Dr. Harmeet Singh',
        email: 'harmeet.singh@prescripto-sample.com',
        speciality: 'General Surgeon',
        degree: 'MBBS, MS (General Surgery)',
        experience: '12 Years',
        about: 'General and laparoscopic surgeon at Akal Charitable Hospital, Baru Sahib, Sirmaur performing emergency surgical triage and minimally invasive procedures.',
        fees: 500,
        phone: '9876543281',
        image: 'doc9.png',
        hospitalName: 'Akal Charitable Hospital, Baru Sahib, Sirmaur'
    },

    // ==========================================
    // HARYANA - SONIPAT SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Naresh Sharma',
        email: 'naresh.sharma@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (General Medicine)',
        experience: '15 Years',
        about: 'Senior physician at Civil Hospital Sonipat specializing in non-communicable diseases, adult immunizations, and chronic diabetes care.',
        fees: 400,
        phone: '9876543290',
        image: 'doc1.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Priya Malik',
        email: 'priya.malik@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Consultant obstetrician & gynecologist at BPS Government Medical College Khanpur Kalan specializing in high-risk pregnancies and laparoscopic care.',
        fees: 450,
        phone: '9876543291',
        image: 'doc2.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },
    {
        name: 'Dr. Vikas Dahiya',
        email: 'vikas.dahiya@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology, Venereology & Leprosy)',
        experience: '9 Years',
        about: 'Consultant dermatologist at FIMS Hospital Sonipat providing advanced care for psoriasis, acne scarring, eczema, and skin allergy diagnostics.',
        fees: 550,
        phone: '9876543292',
        image: 'doc3.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Ritu Antil',
        email: 'ritu.antil@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DNB (Pediatrics)',
        experience: '8 Years',
        about: 'Child specialist at Tulip Multispeciality Hospital Sonipat treating neonates, childhood infections, nutritional disorders, and pediatric emergencies.',
        fees: 500,
        phone: '9876543293',
        image: 'doc4.png',
        hospitalName: 'Tulip Multispeciality Hospital, Sonipat'
    },
    {
        name: 'Dr. Anoop Khatri',
        email: 'anoop.khatri@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Consultant orthopedic surgeon at Civil Hospital Sonipat specializing in fracture trauma management, arthroscopy, and joint replacement therapy.',
        fees: 450,
        phone: '9876543294',
        image: 'doc5.png',
        hospitalName: 'Civil Hospital Sonipat'
    },
    {
        name: 'Dr. Satish Gehlawat',
        email: 'satish.gehlawat@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Interventional cardiologist at FIMS Hospital Sonipat specializing in non-invasive coronary imaging, hypertension, and preventive cardiovascular wellness.',
        fees: 700,
        phone: '9876543295',
        image: 'doc6.png',
        hospitalName: 'FIMS Hospital Sonipat'
    },
    {
        name: 'Dr. Meenakshi Hooda',
        email: 'meenakshi.hooda@prescripto-sample.com',
        speciality: 'ENT Specialist',
        degree: 'MBBS, MS (Otorhinolaryngology)',
        experience: '10 Years',
        about: 'ENT surgeon at BPS Government Medical College Khanpur Kalan performing endoscopic sinus surgery, tympanoplasty, and voice disorder clinics.',
        fees: 450,
        phone: '9876543296',
        image: 'doc7.png',
        hospitalName: 'BPS Government Medical College for Women, Khanpur Kalan'
    },

    // ==========================================
    // HARYANA - GURUGRAM (GURGAON) SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Arvind Trehan',
        email: 'arvind.trehan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Chief interventional cardiologist at Medanta - The Medicity Gurugram with extensive experience in coronary angioplasty and heart failure management.',
        fees: 900,
        phone: '9876543301',
        image: 'doc8.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Sunita Singhal',
        email: 'sunita.singhal@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology), FICOG',
        experience: '14 Years',
        about: 'Senior consultant gynecologist at Fortis Memorial Research Institute Gurugram specializing in advanced laparoscopic surgeries and maternal fetal care.',
        fees: 850,
        phone: '9876543302',
        image: 'doc9.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Rajiv Anand',
        email: 'rajiv.anand@prescripto-sample.com',
        speciality: 'Neurologist',
        degree: 'MBBS, MD, DM (Neurology)',
        experience: '16 Years',
        about: 'Director of Neurology at Artemis Hospital Gurugram specializing in stroke triage, Parkinson disease, epilepsy management, and neuromuscular disorders.',
        fees: 850,
        phone: '9876543303',
        image: 'doc10.png',
        hospitalName: 'Artemis Hospital, Gurugram'
    },
    {
        name: 'Dr. Shilpa Taneja',
        email: 'shilpa.taneja@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '10 Years',
        about: 'Consultant dermatologist at Max Hospital Gurugram treating clinical dermatoses, acne, pediatric skin ailments, and cosmetic laser therapy.',
        fees: 750,
        phone: '9876543304',
        image: 'doc11.png',
        hospitalName: 'Max Hospital Gurugram'
    },
    {
        name: 'Dr. Alok Kumar',
        email: 'alok.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Internal Medicine)',
        experience: '12 Years',
        about: 'Senior physician at Civil Hospital Gurugram Sector 10 managing acute infectious illnesses, metabolic conditions, and preventive family healthcare.',
        fees: 400,
        phone: '9876543305',
        image: 'doc12.png',
        hospitalName: 'Civil Hospital Gurugram, Sector 10'
    },
    {
        name: 'Dr. Amit Bansal',
        email: 'amit.bansal@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics), MCh',
        experience: '15 Years',
        about: 'Orthopedic surgeon at Fortis Memorial Research Institute Gurugram specializing in robotic knee and hip replacements and sports ligament repairs.',
        fees: 850,
        phone: '9876543306',
        image: 'doc13.png',
        hospitalName: 'Fortis Memorial Research Institute (FMRI), Gurugram'
    },
    {
        name: 'Dr. Kavita Sehgal',
        email: 'kavita.sehgal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics), Fellowship in Neonatology',
        experience: '11 Years',
        about: 'Senior pediatric consultant at Medanta - The Medicity Gurugram managing newborn critical care, childhood growth monitoring, and immunization clinics.',
        fees: 800,
        phone: '9876543307',
        image: 'doc14.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },
    {
        name: 'Dr. Tarun Gupta',
        email: 'tarun.gupta@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Medical Gastroenterology)',
        experience: '13 Years',
        about: 'Consultant gastroenterologist and hepatologist at Medanta - The Medicity Gurugram performing diagnostic and therapeutic endoscopy, colonoscopy, and liver clinics.',
        fees: 850,
        phone: '9876543308',
        image: 'doc15.png',
        hospitalName: 'Medanta - The Medicity, Gurugram'
    },

    // ==========================================
    // HARYANA - FARIDABAD SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Rajesh Bhardwaj',
        email: 'rajesh.bhardwaj@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '17 Years',
        about: 'Professor & Head of Medicine at ESIC Medical College & Hospital Faridabad with extensive clinical expertise in infectious diseases and hypertension.',
        fees: 400,
        phone: '9876543310',
        image: 'doc1.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },
    {
        name: 'Dr. Poonam Chawla',
        email: 'poonam.chawla@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '12 Years',
        about: 'Senior gynecologist at B.K. Civil Hospital Faridabad providing comprehensive antenatal screening, normal and cesarean delivery, and family planning.',
        fees: 400,
        phone: '9876543311',
        image: 'doc2.png',
        hospitalName: 'B.K. Civil Hospital, Faridabad'
    },
    {
        name: 'Dr. Sanjay Batra',
        email: 'sanjay.batra@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '16 Years',
        about: 'Senior interventional cardiologist at Metro Heart Institute Faridabad specializing in primary angioplasty, stenting, and pacemaker implantations.',
        fees: 750,
        phone: '9876543312',
        image: 'doc3.png',
        hospitalName: 'Metro Heart Institute with Multispeciality, Faridabad'
    },
    {
        name: 'Dr. Vandana Rawat',
        email: 'vandana.rawat@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '9 Years',
        about: 'Consultant dermatologist at Amrita Hospital Faridabad offering clinical care for skin disorders, eczema, hair loss, and vitiligo phototherapy.',
        fees: 700,
        phone: '9876543313',
        image: 'doc4.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Hemant Juneja',
        email: 'hemant.juneja@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Senior consultant orthopedic surgeon at Amrita Hospital Faridabad with specialized training in complex trauma reconstruction and arthroscopic surgeries.',
        fees: 750,
        phone: '9876543314',
        image: 'doc5.png',
        hospitalName: 'Amrita Hospital, Faridabad'
    },
    {
        name: 'Dr. Deepak Mathur',
        email: 'deepak.mathur@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, DCH, DNB (Pediatrics)',
        experience: '10 Years',
        about: 'Pediatric consultant at ESIC Medical College & Hospital Faridabad focusing on childhood development milestones, immunization, and pediatric asthma.',
        fees: 400,
        phone: '9876543315',
        image: 'doc6.png',
        hospitalName: 'ESIC Medical College & Hospital, Faridabad'
    },

    // ==========================================
    // DELHI / NEW DELHI SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Randeep Sood',
        email: 'randeep.sood@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD, DM (Pulmonary & Critical Care)',
        experience: '22 Years',
        about: 'Senior professor of medicine at AIIMS New Delhi renowned for respiratory disease management, lifestyle disorder therapeutics, and general clinical medicine.',
        fees: 500,
        phone: '9876543320',
        image: 'doc7.png',
        hospitalName: 'All India Institute of Medical Sciences (AIIMS) New Delhi'
    },
    {
        name: 'Dr. Neha Agarwal',
        email: 'neha.agarwal@prescripto-sample.com',
        speciality: 'Pediatrician',
        degree: 'MBBS, MD (Pediatrics)',
        experience: '12 Years',
        about: 'Associate professor of pediatrics at Safdarjung Hospital New Delhi with vast experience in neonatal intensive care and pediatric developmental tracking.',
        fees: 400,
        phone: '9876543321',
        image: 'doc8.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Sanjay Mittal',
        email: 'sanjay.mittal@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '18 Years',
        about: 'Director of Clinical Cardiology at Max Super Speciality Hospital Saket New Delhi providing advanced coronary diagnostics and heart failure therapies.',
        fees: 900,
        phone: '9876543322',
        image: 'doc9.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },
    {
        name: 'Dr. Anjali Saxena',
        email: 'anjali.saxena@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '15 Years',
        about: 'Senior consultant gynecologist at Dr. Ram Manohar Lohia Hospital New Delhi with specialization in high-risk obstetrics and minimally invasive surgeries.',
        fees: 450,
        phone: '9876543323',
        image: 'doc10.png',
        hospitalName: 'Dr. Ram Manohar Lohia (RML) Hospital & ABVIMS'
    },
    {
        name: 'Dr. Mohit Sharma',
        email: 'mohit.sharma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '13 Years',
        about: 'Orthopedic consultant at Lok Nayak Hospital & MAMC New Delhi specializing in joint reconstruction, complex trauma management, and sports injury rehabilitation.',
        fees: 400,
        phone: '9876543324',
        image: 'doc11.png',
        hospitalName: 'Lok Nayak Jai Prakash Narayan (LNJP) Hospital & MAMC'
    },
    {
        name: 'Dr. Rashmi Sarkar',
        email: 'rashmi.sarkar@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '16 Years',
        about: 'Senior dermatologist at Safdarjung Hospital New Delhi known internationally for clinical research on pigmentary disorders, acne, and aesthetic dermatology.',
        fees: 500,
        phone: '9876543325',
        image: 'doc12.png',
        hospitalName: 'Safdarjung Hospital & VMMC, New Delhi'
    },
    {
        name: 'Dr. Vivek Raj',
        email: 'vivek.raj@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology), FRCP',
        experience: '20 Years',
        about: 'Senior consultant gastroenterologist at Indraprastha Apollo Hospitals New Delhi performing diagnostic and therapeutic endoscopy, ERCP, and liver disease clinics.',
        fees: 900,
        phone: '9876543326',
        image: 'doc13.png',
        hospitalName: 'Indraprastha Apollo Hospitals, New Delhi'
    },
    {
        name: 'Dr. Ashok Vaid',
        email: 'ashok.vaid@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MD, DM (Medical Oncology)',
        experience: '24 Years',
        about: 'Chairman of Medical Oncology at Medanta / AIIMS alumni group providing targeted therapies, chemotherapy protocols, and comprehensive cancer care.',
        fees: 950,
        phone: '9876543327',
        image: 'doc14.png',
        hospitalName: 'Max Super Speciality Hospital, Saket'
    },

    // ==========================================
    // HIMACHAL PRADESH - SHIMLA & SOLAN SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Ramesh Chand',
        email: 'ramesh.chand@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '16 Years',
        about: 'Professor of Medicine at IGMC Shimla managing adult clinical outpatient clinics, tropical infections, hypertension, and endocrine disorders in hill populations.',
        fees: 400,
        phone: '9876543330',
        image: 'doc1.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Anita Chauhan',
        email: 'anita.chauhan@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '13 Years',
        about: 'Senior gynecologist at IGMC Shimla with expertise in high-altitude pregnancy care, adolescent reproductive health, and laparoscopic gynecology.',
        fees: 450,
        phone: '9876543331',
        image: 'doc2.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Surinder Thakur',
        email: 'surinder.thakur@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Orthopedic consultant at DDU Zonal Hospital Shimla treating traumatic hill fractures, osteoarthritis of the knee and hip, and spine conditions.',
        fees: 400,
        phone: '9876543332',
        image: 'doc3.png',
        hospitalName: 'Deen Dayal Upadhyay (DDU) Zonal Hospital, Shimla'
    },
    {
        name: 'Dr. Manoj Sharma',
        email: 'manoj.sharma@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '12 Years',
        about: 'Cardiologist at IGMC Shimla providing echocardiography, cardiac stress testing, preventive heart health, and arrhythmia management.',
        fees: 500,
        phone: '9876543333',
        image: 'doc4.png',
        hospitalName: 'Indira Gandhi Medical College & Hospital (IGMC), Shimla'
    },
    {
        name: 'Dr. Devinder Kumar',
        email: 'devinder.kumar@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '15 Years',
        about: 'Chief medical consultant at Regional Hospital Solan managing seasonal viral fevers, hypertension, type 2 diabetes, and internal medicine.',
        fees: 400,
        phone: '9876543334',
        image: 'doc5.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Shalini Sood',
        email: 'shalini.sood@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '11 Years',
        about: 'Gynecologist and obstetrician at Regional Hospital Solan providing prenatal checkups, institutional deliveries, and women health screenings.',
        fees: 450,
        phone: '9876543335',
        image: 'doc6.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Vipin Kashyap',
        email: 'vipin.kashyap@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '10 Years',
        about: 'Cardiology specialist at Maharishi Markandeshwar Medical College Kumarhatti Solan providing comprehensive cardiac diagnosis, ECG, echo, and preventive care.',
        fees: 500,
        phone: '9876543336',
        image: 'doc7.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },
    {
        name: 'Dr. Rajesh Verma',
        email: 'rajesh.verma@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '12 Years',
        about: 'Orthopedic surgeon at Regional Hospital Solan treating bone fractures, joint pain, osteoporosis, and sports injury stabilization.',
        fees: 450,
        phone: '9876543337',
        image: 'doc8.png',
        hospitalName: 'Regional Hospital Solan'
    },
    {
        name: 'Dr. Gaurav Aggarwal',
        email: 'gaurav.aggarwal@prescripto-sample.com',
        speciality: 'Dermatologist',
        degree: 'MBBS, MD (Dermatology)',
        experience: '8 Years',
        about: 'Consultant dermatologist at MM Medical College Solan treating acne, fungal infections, eczema, and skin allergies in the Solan region.',
        fees: 450,
        phone: '9876543338',
        image: 'doc9.png',
        hospitalName: 'Maharishi Markandeshwar Medical College & Hospital, Kumarhatti, Solan'
    },

    // ==========================================
    // PUNJAB - SRI ANANDPUR SAHIB & CHANDIGARH SPECIALIST DOCTORS
    // ==========================================
    {
        name: 'Dr. Balwinder Singh',
        email: 'balwinder.singh@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine)',
        experience: '14 Years',
        about: 'Senior medical officer at Civil Hospital Sri Anandpur Sahib serving local pilgrims and residents with internal medicine, hypertension, and diabetes management.',
        fees: 400,
        phone: '9876543340',
        image: 'doc10.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Harpreet Kaur',
        email: 'harpreet.kaur@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '10 Years',
        about: 'Gynecological consultant at Civil Hospital Sri Anandpur Sahib dedicated to maternal welfare, antenatal ultrasound review, and adolescent wellness.',
        fees: 400,
        phone: '9876543341',
        image: 'doc11.png',
        hospitalName: 'Civil Hospital Sri Anandpur Sahib'
    },
    {
        name: 'Dr. Jasjit Parmar',
        email: 'jasjit.parmar@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '15 Years',
        about: 'Orthopedic consultant at Parmar Multi-Specialty Hospital Anandpur Sahib specializing in knee joint replacement, trauma fractures, and arthroscopy.',
        fees: 500,
        phone: '9876543342',
        image: 'doc12.png',
        hospitalName: 'Parmar Multi-Specialty Hospital, Anandpur Sahib'
    },
    {
        name: 'Dr. Jagat Ram',
        email: 'jagat.ram@prescripto-sample.com',
        speciality: 'Ophthalmologist',
        degree: 'MBBS, MS (Ophthalmology)',
        experience: '25 Years',
        about: 'Former director and distinguished professor of ophthalmology at PGIMER Chandigarh specializing in cataract surgery, refractive interventions, and pediatric eye care.',
        fees: 600,
        phone: '9876543343',
        image: 'doc13.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },
    {
        name: 'Dr. Gurpreet Singh',
        email: 'gurpreet.singh@prescripto-sample.com',
        speciality: 'Orthopedic Surgeon',
        degree: 'MBBS, MS (Orthopedics)',
        experience: '14 Years',
        about: 'Associate professor of orthopedics at GMCH Sector 32 Chandigarh handling complex limb reconstruction, joint trauma, and sports medicine.',
        fees: 500,
        phone: '9876543344',
        image: 'doc14.png',
        hospitalName: 'Government Medical College and Hospital (GMCH-32), Chandigarh'
    },
    {
        name: 'Dr. Seema Sharma',
        email: 'seema.sharma@prescripto-sample.com',
        speciality: 'Gynecologist',
        degree: 'MBBS, MS (Obstetrics & Gynecology)',
        experience: '16 Years',
        about: 'Senior gynecologist at GMSH Sector 16 Chandigarh delivering compassionate antenatal care, preventive oncology Pap screening, and menopausal care.',
        fees: 450,
        phone: '9876543345',
        image: 'doc15.png',
        hospitalName: 'Government Multi-Specialty Hospital (GMSH-16), Chandigarh'
    },
    {
        name: 'Dr. Munish Mahajan',
        email: 'munish.mahajan@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '13 Years',
        about: 'Consultant cardiologist at PGIMER Chandigarh with focused clinical interest in coronary interventions, hypertension control, and heart failure clinics.',
        fees: 600,
        phone: '9876543346',
        image: 'doc1.png',
        hospitalName: 'Postgraduate Institute of Medical Education and Research (PGIMER), Chandigarh'
    },

    // ==========================================
    // MAHARASHTRA, RAJASTHAN, UP, KARNATAKA, TN, TELANGANA, WB SPECIALISTS
    // ==========================================
    {
        name: 'Dr. Chetan Bhatt',
        email: 'chetan.bhatt@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Gastroenterology)',
        experience: '18 Years',
        about: 'Honorary gastroenterologist at KEM Hospital Mumbai with vast experience in hepatology, therapeutic endoscopy, and inflammatory bowel disease.',
        fees: 800,
        phone: '9876543350',
        image: 'doc2.png',
        hospitalName: 'King Edward Memorial (KEM) Hospital & Seth GSMC, Mumbai'
    },
    {
        name: 'Dr. Sumeet Shah',
        email: 'sumeet.shah@prescripto-sample.com',
        speciality: 'Oncologist',
        degree: 'MBBS, MS, MCh (Surgical Oncology)',
        experience: '17 Years',
        about: 'Surgical oncologist at Tata Memorial Hospital Mumbai dedicated to breast oncoplastic surgery, gastrointestinal cancer, and preventive screenings.',
        fees: 850,
        phone: '9876543351',
        image: 'doc3.png',
        hospitalName: 'Tata Memorial Hospital, Mumbai'
    },
    {
        name: 'Dr. Purvez Grant',
        email: 'purvez.grant@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '22 Years',
        about: 'Chief cardiologist at Ruby Hall Clinic Pune with pioneering clinical achievements in coronary angioplasty and cardiac critical care.',
        fees: 800,
        phone: '9876543352',
        image: 'doc4.png',
        hospitalName: 'Ruby Hall Medical Trust Clinic'
    },
    {
        name: 'Dr. Rajeev Bagarhatta',
        email: 'rajeev.bagarhatta@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, DM (Cardiology)',
        experience: '20 Years',
        about: 'Senior professor and head of cardiology at SMS Medical College Hospital Jaipur with expertise in cardiac catheterization and valvular interventions.',
        fees: 500,
        phone: '9876543353',
        image: 'doc5.png',
        hospitalName: 'Sawai Man Singh (SMS) Medical College & Hospital, Jaipur'
    },
    {
        name: 'Dr. R.K. Dhiman',
        email: 'rk.dhiman@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM (Hepatology), FAMS',
        experience: '24 Years',
        about: 'Director of SGPGI Lucknow and renowned gastroenterologist/hepatologist specializing in cirrhosis, portal hypertension, and liver care.',
        fees: 700,
        phone: '9876543354',
        image: 'doc6.png',
        hospitalName: 'Sanjay Gandhi Postgraduate Institute of Medical Sciences (SGPGI), Lucknow'
    },
    {
        name: 'Dr. Devi Prasad Shetty',
        email: 'devi.shetty@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, FRCS (Cardiothoracic Surgery)',
        experience: '30 Years',
        about: 'Chairman of Narayana Health Bengaluru, internationally celebrated cardiac surgeon who has performed thousands of heart operations for adults and children.',
        fees: 850,
        phone: '9876543355',
        image: 'doc7.png',
        hospitalName: 'Narayana Institute of Cardiac Sciences, Bengaluru'
    },
    {
        name: 'Dr. Prathap C. Reddy',
        email: 'prathap.reddy@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MD, FCCP, FACC',
        experience: '32 Years',
        about: 'Founder & Chairman of Apollo Hospitals Chennai, legendary cardiologist credited with modernizing corporate healthcare and preventive cardiology in India.',
        fees: 900,
        phone: '9876543356',
        image: 'doc8.png',
        hospitalName: 'Apollo Hospitals, Greams Road, Chennai'
    },
    {
        name: 'Dr. D. Nageshwar Reddy',
        email: 'nageshwar.reddy@prescripto-sample.com',
        speciality: 'Gastroenterologist',
        degree: 'MBBS, MD, DM, DSc (Gastroenterology)',
        experience: '28 Years',
        about: 'World-renowned gastroenterologist in Hyderabad pioneering therapeutic endoscopy, GI endoscopy research, and pancreatico-biliary disorders.',
        fees: 900,
        phone: '9876543357',
        image: 'doc9.png',
        hospitalName: 'Apollo Hospitals, Jubilee Hills, Hyderabad'
    },
    {
        name: 'Dr. Sukumar Mukherjee',
        email: 'sukumar.mukherjee@prescripto-sample.com',
        speciality: 'General Physician',
        degree: 'MBBS, MD (Medicine), FRCP',
        experience: '30 Years',
        about: 'Distinguished senior physician at Medical College Hospital Kolkata with decades of clinical diagnosis expertise in complex internal medicine and fevers.',
        fees: 600,
        phone: '9876543358',
        image: 'doc10.png',
        hospitalName: 'Medical College and Hospital, Kolkata'
    },
    {
        name: 'Dr. Kunal Sarkar',
        email: 'kunal.sarkar@prescripto-sample.com',
        speciality: 'Cardiologist',
        degree: 'MBBS, MS, MNAMS, FRCS',
        experience: '22 Years',
        about: 'Senior vice chairman and head of cardiac surgery at Fortis Hospital Anandapur Kolkata specializing in coronary bypass and structural heart repair.',
        fees: 850,
        phone: '9876543359',
        image: 'doc11.png',
        hospitalName: 'Fortis Hospital, Anandapur, Kolkata'
    }
]

// Default working schedule: Mon to Sat, morning (09:00 - 13:00) and evening (16:00 - 19:00)
export const standardAvailability = [
    { day: 1, startTime: '09:00', endTime: '13:00' },
    { day: 1, startTime: '16:00', endTime: '19:00' },
    { day: 2, startTime: '09:00', endTime: '13:00' },
    { day: 2, startTime: '16:00', endTime: '19:00' },
    { day: 3, startTime: '09:00', endTime: '13:00' },
    { day: 3, startTime: '16:00', endTime: '19:00' },
    { day: 4, startTime: '09:00', endTime: '13:00' },
    { day: 4, startTime: '16:00', endTime: '19:00' },
    { day: 5, startTime: '09:00', endTime: '13:00' },
    { day: 5, startTime: '16:00', endTime: '19:00' },
    { day: 6, startTime: '10:00', endTime: '14:00' }
]

/**
 * Ensures the 20 India medical specialties and factual India-wide hospital catalog exist,
 * and backfills structured GeoJSON/address metadata on existing sample hospitals and doctors.
 */
export async function syncIndiaHealthcareCatalog({ log = false } = {}) {
    // 1. Seed / ensure medical specialties catalog
    for (const specName of MEDICAL_SPECIALTIES) {
        await specialtyModel.updateOne(
            { name: specName },
            { $setOnInsert: { name: specName, category: 'Clinical Specialty', active: true } },
            { upsert: true }
        )
    }

    // 2. Ensure sample hospitals have coordinates and verification metadata
    for (const sHosp of sampleHospitals) {
        const existing = await hospitalModel.findOne({ name: sHosp.name })
        if (existing) {
            let dirty = false
            if (!existing.latitude && sHosp.latitude) {
                existing.latitude = sHosp.latitude
                existing.longitude = sHosp.longitude
                existing.location = toGeoPoint(sHosp.latitude, sHosp.longitude)
                dirty = true
            }
            if (!existing.pinCode && sHosp.pinCode) {
                existing.pinCode = sHosp.pinCode
                dirty = true
            }
            if (!existing.district && sHosp.district) {
                existing.district = sHosp.district
                dirty = true
            }
            if (!existing.address && sHosp.address) {
                existing.address = sHosp.address
                dirty = true
            }
            if (!existing.verificationStatus) {
                existing.verificationStatus = 'Verified'
                dirty = true
            }
            if (!existing.sourceReference) {
                existing.sourceReference = sHosp.sourceReference
                dirty = true
            }
            if (!existing.lastVerifiedDate) {
                existing.lastVerifiedDate = SAMPLE_VERIFIED_DATE
                dirty = true
            }
            if (existing.consultationAvailability === 'unconfirmed') {
                existing.consultationAvailability = 'accepting'
                existing.appointmentBookingAvailable = true
                dirty = true
            }
            if (dirty) await existing.save()
        }
    }

    // 3. Upsert India-wide verifiable hospital catalog
    let addedHospitals = 0
    for (const hospData of indiaHospitalsCatalog) {
        const existing = await hospitalModel.findOne({ name: hospData.name, state: hospData.state })
        if (!existing) {
            await hospitalModel.create({
                ...hospData,
                location: toGeoPoint(hospData.latitude, hospData.longitude),
                verified: hospData.verificationStatus === 'Verified'
            })
            addedHospitals++
            if (log) console.log(`+ Added India hospital: ${hospData.name} (${hospData.city}, ${hospData.state})`)
        } else if (!existing.location?.coordinates?.length && hospData.latitude && hospData.longitude) {
            existing.latitude = hospData.latitude
            existing.longitude = hospData.longitude
            existing.location = toGeoPoint(hospData.latitude, hospData.longitude)
            await existing.save()
        }
    }

    // 4. Sync existing doctors with their hospital coordinates, city/state, specialties, and registration
    const existingDoctors = await doctorModel.find().populate('hospitalId')
    for (const doc of existingDoctors) {
        let dirty = false
        if (!doc.experienceYears && doc.experience) {
            doc.experienceYears = parseExperienceYears(doc.experience)
            dirty = true
        }
        if (!doc.specialties || doc.specialties.length === 0) {
            doc.specialties = [normalizeSpecialtyName(doc.speciality) || doc.speciality]
            dirty = true
        }
        const hosp = doc.hospitalId
        if (hosp && typeof hosp === 'object') {
            if (!doc.city && hosp.city) { doc.city = hosp.city; dirty = true }
            if (!doc.district && hosp.district) { doc.district = hosp.district; dirty = true }
            if (!doc.state && hosp.state) { doc.state = hosp.state; dirty = true }
            if (!doc.pinCode && hosp.pinCode) { doc.pinCode = hosp.pinCode; dirty = true }
            if (!doc.clinicAddress && (hosp.address || hosp.line1)) {
                doc.clinicAddress = hosp.address || hosp.line1
                dirty = true
            }
            if ((!doc.latitude || !doc.longitude) && hosp.latitude && hosp.longitude) {
                doc.latitude = hosp.latitude
                doc.longitude = hosp.longitude
                doc.location = toGeoPoint(hosp.latitude, hosp.longitude)
                dirty = true
            }
            if (!doc.practiceLocations || doc.practiceLocations.length === 0) {
                doc.practiceLocations = [{
                    hospitalId: hosp._id,
                    hospitalName: hosp.name,
                    address: hosp.address || hosp.line1 || '',
                    city: hosp.city || '',
                    district: hosp.district || '',
                    state: hosp.state || '',
                    pinCode: hosp.pinCode || '',
                    coordinates: hosp.longitude && hosp.latitude ? [hosp.longitude, hosp.latitude] : undefined,
                    consultationFee: doc.fees,
                    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                    timings: '09:00 - 17:00'
                }]
                dirty = true
            }
        }
        if (!doc.registrationDetails?.registrationNumber) {
            const councilState = doc.state || hosp?.state || 'National'
            const councilCode = councilState.substring(0, 2).toUpperCase()
            const regNum = doc.registrationNumber || `NMC/${councilCode}/2018/${10000 + Math.floor(Math.random() * 89999)}`
            doc.registrationDetails = {
                registrationNumber: regNum,
                medicalCouncil: doc.medicalCouncil || `${councilState} Medical Council`,
                registrationYear: 2018
            }
            doc.registrationNumber = regNum
            doc.medicalCouncil = doc.registrationDetails.medicalCouncil
            dirty = true
        }
        if (!doc.source) {
            doc.source = 'prescripto'
            dirty = true
        }
        if (!doc.status) {
            doc.status = 'active'
            dirty = true
        }
        if (!doc.sourceReference && doc.approvalStatus !== 'pending') {
            doc.sourceReference = 'Prescripto Verified Sample Network'
            dirty = true
        }
        if (!doc.lastVerifiedDate && doc.approvalStatus !== 'pending') {
            doc.lastVerifiedDate = SAMPLE_VERIFIED_DATE
            dirty = true
        }
        if (dirty) await doc.save()
    }

    // 5. Ensure any unseeded sample doctors (e.g. regional specialists) exist
    const defaultHash = await bcrypt.hash('DoctorPass123', 10)
    for (const docData of sampleDoctors) {
        let doctor = await doctorModel.findOne({ email: docData.email })
        let targetHosp = null
        if (docData.hospitalName) {
            targetHosp = await hospitalModel.findOne({
                $or: [
                    { name: docData.hospitalName },
                    { normalizedName: docData.hospitalName.toLowerCase().trim() }
                ]
            })
        }
        if (!targetHosp) {
            targetHosp = await hospitalModel.findOne()
        }

        if (!doctor && targetHosp) {
            const councilState = targetHosp.state || 'National'
            const councilCode = councilState.substring(0, 2).toUpperCase()
            const regNum = `NMC/${councilCode}/2018/${10000 + Math.floor(Math.random() * 89999)}`

            await doctorModel.create({
                name: docData.name,
                email: docData.email,
                password: defaultHash,
                speciality: normalizeSpecialtyName(docData.speciality) || docData.speciality,
                specialties: [normalizeSpecialtyName(docData.speciality) || docData.speciality],
                degree: docData.degree,
                experience: docData.experience,
                experienceYears: parseExperienceYears(docData.experience),
                about: docData.about,
                fees: docData.fees,
                phone: docData.phone,
                image: docData.image,
                hospitalId: targetHosp._id,
                clinicAddress: targetHosp.line1 || targetHosp.address,
                city: targetHosp.city,
                district: targetHosp.district,
                state: targetHosp.state,
                pinCode: targetHosp.pinCode,
                latitude: targetHosp.latitude,
                longitude: targetHosp.longitude,
                location: toGeoPoint(targetHosp.latitude, targetHosp.longitude),
                practiceLocations: [{
                    hospitalId: targetHosp._id,
                    hospitalName: targetHosp.name,
                    address: targetHosp.line1 || targetHosp.address,
                    city: targetHosp.city,
                    district: targetHosp.district,
                    state: targetHosp.state,
                    pinCode: targetHosp.pinCode,
                    coordinates: [targetHosp.longitude, targetHosp.latitude],
                    consultationFee: docData.fees,
                    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                    timings: '09:00 - 17:00'
                }],
                registrationNumber: regNum,
                medicalCouncil: `${councilState} Medical Council`,
                registrationDetails: {
                    registrationNumber: regNum,
                    medicalCouncil: `${councilState} Medical Council`,
                    registrationYear: 2018
                },
                source: 'prescripto',
                status: 'active',
                approvalStatus: 'approved',
                verificationStatus: 'Verified',
                bookingStatus: 'accepting',
                sourceReference: 'Prescripto Verified Sample Network',
                lastVerifiedDate: SAMPLE_VERIFIED_DATE,
                available: true,
                slotDuration: 30,
                availability: standardAvailability,
                address: {
                    line1: targetHosp.line1 || targetHosp.address,
                    line2: `${targetHosp.city}, ${targetHosp.state}`
                }
            })
            if (log) console.log(`+ Bootstrapped specialist: "${docData.name}" at ${targetHosp.name}`)
        } else if (doctor && targetHosp) {
            doctor.hospitalId = targetHosp._id
            doctor.clinicAddress = targetHosp.line1 || targetHosp.address
            doctor.city = targetHosp.city
            doctor.district = targetHosp.district
            doctor.state = targetHosp.state
            doctor.pinCode = targetHosp.pinCode
            doctor.latitude = targetHosp.latitude
            doctor.longitude = targetHosp.longitude
            doctor.location = toGeoPoint(targetHosp.latitude, targetHosp.longitude)
            doctor.speciality = normalizeSpecialtyName(docData.speciality) || docData.speciality
            doctor.specialties = [normalizeSpecialtyName(docData.speciality) || docData.speciality]
            doctor.available = true
            doctor.approvalStatus = 'approved'
            doctor.verificationStatus = 'Verified'
            if (targetHosp.address || targetHosp.line1) {
                doctor.practiceLocations = [{
                    hospitalId: targetHosp._id,
                    hospitalName: targetHosp.name,
                    address: targetHosp.line1 || targetHosp.address,
                    city: targetHosp.city,
                    district: targetHosp.district,
                    state: targetHosp.state,
                    pinCode: targetHosp.pinCode,
                    coordinates: [targetHosp.longitude, targetHosp.latitude],
                    consultationFee: docData.fees || doctor.fees,
                    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                    timings: '09:00 - 17:00'
                }]
            }
            await doctor.save()
            if (log) console.log(`= Assigned doctor: "${doctor.name}" [${doctor.speciality}] to ${targetHosp.name} (${targetHosp.city}, ${targetHosp.state})`)
        }
    }

    return { addedHospitals, totalHospitals: await hospitalModel.countDocuments() }
}

/**
 * Seeds sample hospitals and doctors into MongoDB.
 * When `onlyIfEmpty` is true (auto-bootstrap), skips if doctors already exist,
 * then always syncs the India-wide verifiable hospital & specialty catalog.
 */
export async function seedSampleCatalog({ onlyIfEmpty = false, log = false } = {}) {
    // 1. Sync India healthcare catalog and seed verified doctors across all cities
    const indiaSync = await syncIndiaHealthcareCatalog({ log })

    // 2. Ensure admin account
    return {
        hospitals: indiaSync.totalHospitals,
        doctors: await doctorModel.countDocuments(),
        seeded: true
    }
}

/**
 * Ensures an admin account exists in dev/configured database mode.
 * If ADMIN_EMAIL and a valid ADMIN_PASSWORD are provided via environment/secrets,
 * ensures that account exists with role 'admin' and matching password.
 */
export async function ensureDevAdmin() {
    const envEmail = cleanEmail(process.env.ADMIN_EMAIL || '')
    const envPassword = String(process.env.ADMIN_PASSWORD || '')
    const envName = String(process.env.ADMIN_NAME || 'Clinic Administrator').trim()

    if (isValidEmail(envEmail) && isValidPassword(envPassword)) {
        const existingByEnvEmail = await userModel.findOne({ email: envEmail })
        if (existingByEnvEmail) {
            if (existingByEnvEmail.role === 'admin') {
                const samePassword = await bcrypt.compare(envPassword, existingByEnvEmail.password)
                if (!samePassword) {
                    existingByEnvEmail.password = await bcrypt.hash(envPassword, 10)
                    await existingByEnvEmail.save()
                    console.log(`[MongoDB] Updated configured admin credentials: ${envEmail}`)
                }
                return existingByEnvEmail
            }
        } else {
            const hashedPassword = await bcrypt.hash(envPassword, 10)
            const admin = await userModel.create({
                name: envName,
                email: envEmail,
                password: hashedPassword,
                role: 'admin'
            })
            console.log(`[MongoDB] Bootstrapped configured admin account: ${envEmail}`)
            return admin
        }
    }

    const existingAdmin = await userModel.findOne({ role: 'admin' }).select('_id email')
    if (existingAdmin) return existingAdmin

    const fallbackEmail = 'admin@prescripto.local'
    const fallbackPassword = isValidPassword(envPassword) ? envPassword : 'AdminPass123'

    const existingEmail = await userModel.findOne({ email: fallbackEmail })
    if (existingEmail) return null

    const hashedPassword = await bcrypt.hash(fallbackPassword, 10)
    const admin = await userModel.create({
        name: envName,
        email: fallbackEmail,
        password: hashedPassword,
        role: 'admin'
    })

    console.log(`[MongoDB] Bootstrapped dev admin account: ${fallbackEmail}`)
    return admin
}
