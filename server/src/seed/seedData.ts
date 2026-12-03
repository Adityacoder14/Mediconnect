/**
 * Static demo data used by seed.ts: departments, doctors, patients,
 * lab tests and typical cases per department.
 * All people and data here are fictional.
 */
import type { Department, Gender, LabTest, Medicine } from '../shared/types.js'

export const CLINIC = {
  clinicName: 'MediConnect Multispeciality Clinic',
  tagline: 'Care that remembers you',
  address: '14 Model Colony Road, Shivajinagar, Pune, Maharashtra 411016',
  phone: '+91 20 4000 1234',
  email: 'care@mediconnect.demo',
  gstin: '27ABCDE1234F1Z5',
  taxPercent: 0,
  defaultSlotMinutes: 20,
  currency: 'INR',
}

export const DEPARTMENTS: Department[] = [
  { id: 'dep_gen', name: 'General Medicine', specialistTitle: 'General Physician', icon: 'Stethoscope', isActive: true, description: 'Fever, infections, diabetes, blood pressure and everyday health problems.' },
  { id: 'dep_card', name: 'Cardiology', specialistTitle: 'Cardiologist', icon: 'HeartPulse', isActive: true, description: 'Heart health, chest pain, blood pressure and cholesterol.' },
  { id: 'dep_derm', name: 'Dermatology', specialistTitle: 'Dermatologist', icon: 'Sparkles', isActive: true, description: 'Skin, hair and nail problems, allergies and acne.' },
  { id: 'dep_ortho', name: 'Orthopedics', specialistTitle: 'Orthopedic Surgeon', icon: 'Bone', isActive: true, description: 'Bones, joints, back pain and sports injuries.' },
  { id: 'dep_ped', name: 'Pediatrics', specialistTitle: 'Pediatrician', icon: 'Baby', isActive: true, description: 'Care for babies, children and teenagers, including vaccines.' },
  { id: 'dep_ent', name: 'ENT', specialistTitle: 'ENT Specialist', icon: 'Ear', isActive: true, description: 'Ear, nose and throat: sinus, tonsils, hearing and allergies.' },
  { id: 'dep_neuro', name: 'Neurology', specialistTitle: 'Neurologist', icon: 'Brain', isActive: true, description: 'Headaches, migraine, seizures, nerve pain and stroke care.' },
  { id: 'dep_gyn', name: 'Gynecology', specialistTitle: 'Gynecologist', icon: 'HeartHandshake', isActive: true, description: "Women's health, periods, PCOS and pregnancy care." },
  { id: 'dep_gastro', name: 'Gastroenterology', specialistTitle: 'Gastroenterologist', icon: 'UtensilsCrossed', isActive: true, description: 'Stomach, liver and digestion problems.' },
  { id: 'dep_pulmo', name: 'Pulmonology', specialistTitle: 'Pulmonologist', icon: 'Wind', isActive: true, description: 'Asthma, cough, breathing problems and lung infections.' },
  { id: 'dep_endo', name: 'Endocrinology', specialistTitle: 'Endocrinologist', icon: 'Droplets', isActive: true, description: 'Diabetes, thyroid and hormone disorders.' },
  { id: 'dep_psych', name: 'Psychiatry', specialistTitle: 'Psychiatrist', icon: 'Smile', isActive: true, description: 'Anxiety, depression, sleep and emotional wellbeing.' },
  { id: 'dep_eye', name: 'Ophthalmology', specialistTitle: 'Ophthalmologist', icon: 'Eye', isActive: true, description: 'Eye infections, vision problems and eye check-ups.' },
  { id: 'dep_uro', name: 'Urology', specialistTitle: 'Urologist', icon: 'Droplet', isActive: true, description: 'Kidney stones, urinary infections and prostate problems.' },
]

export interface DoctorSeed {
  id: string
  name: string
  email: string
  phone: string
  departmentId: string
  specialization: string
  qualification: string
  experienceYears: number
  fee: number
  room: string
  videoConsult: boolean
  languages: string[]
  bio: string
  /** weekdays (0 = Sun) and sessions */
  days: number[]
  sessions: { start: string; end: string }[]
  slotMinutes: number
  weight: number
}

export const DOCTOR_SEEDS: DoctorSeed[] = [
  { id: 'd_ananya', name: 'Dr. Ananya Sharma', email: 'doctor@mediconnect.demo', phone: '9822001101', departmentId: 'dep_gen', specialization: 'General Physician', qualification: 'MBBS, MD (Internal Medicine)', experienceYears: 11, fee: 500, room: '101', videoConsult: true, languages: ['English', 'Hindi', 'Marathi'], bio: 'Internal medicine specialist with a focus on infections, diabetes and blood pressure. Believes in explaining every prescription.', days: [0, 1, 2, 3, 4, 5, 6], sessions: [{ start: '09:00', end: '13:00' }, { start: '17:00', end: '20:00' }], slotMinutes: 20, weight: 26 },
  { id: 'd_suresh', name: 'Dr. Suresh Pawar', email: 'suresh.pawar@mediconnect.demo', phone: '9822001102', departmentId: 'dep_gen', specialization: 'General Physician', qualification: 'MBBS, DNB (Family Medicine)', experienceYears: 17, fee: 400, room: '102', videoConsult: false, languages: ['English', 'Marathi', 'Hindi'], bio: 'Family physician caring for patients of all ages for over 15 years.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '10:00', end: '14:00' }], slotMinutes: 15, weight: 14 },
  { id: 'd_rohan', name: 'Dr. Rohan Mehta', email: 'rohan.mehta@mediconnect.demo', phone: '9822001103', departmentId: 'dep_card', specialization: 'Cardiologist', qualification: 'MBBS, MD, DM (Cardiology)', experienceYears: 14, fee: 900, room: '201', videoConsult: true, languages: ['English', 'Hindi', 'Gujarati'], bio: 'Interventional cardiologist. Special interest in hypertension and preventive heart care.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '10:00', end: '13:00' }, { start: '18:00', end: '20:00' }], slotMinutes: 20, weight: 8 },
  { id: 'd_priya', name: 'Dr. Priya Nair', email: 'priya.nair@mediconnect.demo', phone: '9822001104', departmentId: 'dep_derm', specialization: 'Dermatologist', qualification: 'MBBS, MD (Dermatology)', experienceYears: 8, fee: 700, room: '202', videoConsult: true, languages: ['English', 'Malayalam', 'Hindi'], bio: 'Treats skin infections, acne, allergies and hair fall. Offers video follow-ups.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '11:00', end: '14:00' }, { start: '17:00', end: '19:00' }], slotMinutes: 20, weight: 7 },
  { id: 'd_arjun', name: 'Dr. Arjun Kulkarni', email: 'arjun.kulkarni@mediconnect.demo', phone: '9822001105', departmentId: 'dep_ortho', specialization: 'Orthopedic Surgeon', qualification: 'MBBS, MS (Orthopaedics)', experienceYears: 12, fee: 800, room: '203', videoConsult: false, languages: ['English', 'Marathi'], bio: 'Joint pain, sports injuries and spine care. Prefers exercise-first treatment plans.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '09:30', end: '13:30' }], slotMinutes: 20, weight: 7 },
  { id: 'd_sneha', name: 'Dr. Sneha Patil', email: 'sneha.patil@mediconnect.demo', phone: '9822001106', departmentId: 'dep_ped', specialization: 'Pediatrician', qualification: 'MBBS, MD (Paediatrics)', experienceYears: 9, fee: 600, room: '104', videoConsult: true, languages: ['English', 'Marathi', 'Hindi'], bio: 'Child specialist: growth, vaccination and common childhood illnesses.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '10:00', end: '13:00' }, { start: '17:00', end: '19:00' }], slotMinutes: 20, weight: 6 },
  { id: 'd_vikram', name: 'Dr. Vikram Rao', email: 'vikram.rao@mediconnect.demo', phone: '9822001107', departmentId: 'dep_ent', specialization: 'ENT Specialist', qualification: 'MBBS, MS (ENT)', experienceYears: 15, fee: 650, room: '105', videoConsult: false, languages: ['English', 'Kannada', 'Hindi'], bio: 'Sinus, tonsil, ear and allergy problems in adults and children.', days: [1, 3, 5, 6], sessions: [{ start: '10:00', end: '14:00' }], slotMinutes: 20, weight: 5 },
  { id: 'd_kavita', name: 'Dr. Kavita Joshi', email: 'kavita.joshi@mediconnect.demo', phone: '9822001108', departmentId: 'dep_neuro', specialization: 'Neurologist', qualification: 'MBBS, MD, DM (Neurology)', experienceYears: 13, fee: 1000, room: '301', videoConsult: true, languages: ['English', 'Hindi', 'Marathi'], bio: 'Headache and migraine clinic, epilepsy and nerve disorders.', days: [1, 2, 4, 5], sessions: [{ start: '11:00', end: '14:00' }, { start: '17:00', end: '19:00' }], slotMinutes: 30, weight: 4 },
  { id: 'd_meera', name: 'Dr. Meera Iyer', email: 'meera.iyer@mediconnect.demo', phone: '9822001109', departmentId: 'dep_gyn', specialization: 'Gynecologist', qualification: 'MBBS, MS (Obstetrics & Gynaecology)', experienceYears: 16, fee: 800, room: '302', videoConsult: true, languages: ['English', 'Tamil', 'Hindi'], bio: "Women's health across every stage of life, PCOS and pregnancy care.", days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '10:00', end: '13:00' }], slotMinutes: 20, weight: 5 },
  { id: 'd_sameer', name: 'Dr. Sameer Deshpande', email: 'sameer.deshpande@mediconnect.demo', phone: '9822001110', departmentId: 'dep_gastro', specialization: 'Gastroenterologist', qualification: 'MBBS, MD, DM (Gastroenterology)', experienceYears: 10, fee: 900, room: '303', videoConsult: false, languages: ['English', 'Marathi'], bio: 'Acidity, liver disease and digestive disorders.', days: [2, 4, 6], sessions: [{ start: '10:00', end: '14:00' }], slotMinutes: 20, weight: 4 },
  { id: 'd_farhan', name: 'Dr. Farhan Qureshi', email: 'farhan.qureshi@mediconnect.demo', phone: '9822001111', departmentId: 'dep_pulmo', specialization: 'Pulmonologist', qualification: 'MBBS, MD (Pulmonary Medicine)', experienceYears: 9, fee: 750, room: '304', videoConsult: true, languages: ['English', 'Hindi', 'Urdu'], bio: 'Asthma, COPD, TB and long-term cough care.', days: [1, 3, 5], sessions: [{ start: '11:00', end: '14:00' }, { start: '17:00', end: '19:00' }], slotMinutes: 20, weight: 4 },
  { id: 'd_neha', name: 'Dr. Neha Gupta', email: 'neha.gupta@mediconnect.demo', phone: '9822001112', departmentId: 'dep_endo', specialization: 'Endocrinologist', qualification: 'MBBS, MD, DM (Endocrinology)', experienceYears: 7, fee: 850, room: '305', videoConsult: true, languages: ['English', 'Hindi'], bio: 'Diabetes and thyroid specialist with a focus on lifestyle change.', days: [1, 2, 3, 4, 5], sessions: [{ start: '10:00', end: '13:00' }], slotMinutes: 20, weight: 5 },
  { id: 'd_aditya', name: 'Dr. Aditya Bhosale', email: 'aditya.bhosale@mediconnect.demo', phone: '9822001113', departmentId: 'dep_psych', specialization: 'Psychiatrist', qualification: 'MBBS, MD (Psychiatry)', experienceYears: 8, fee: 900, room: '306', videoConsult: true, languages: ['English', 'Marathi', 'Hindi'], bio: 'Anxiety, depression and sleep problems. Confidential video sessions available.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '16:00', end: '20:00' }], slotMinutes: 30, weight: 3 },
  { id: 'd_ritu', name: 'Dr. Ritu Kapoor', email: 'ritu.kapoor@mediconnect.demo', phone: '9822001114', departmentId: 'dep_eye', specialization: 'Ophthalmologist', qualification: 'MBBS, MS (Ophthalmology)', experienceYears: 11, fee: 600, room: '106', videoConsult: false, languages: ['English', 'Hindi', 'Punjabi'], bio: 'Eye infections, vision tests and diabetic eye check-ups.', days: [1, 2, 3, 4, 5, 6], sessions: [{ start: '10:00', end: '13:00' }], slotMinutes: 15, weight: 4 },
  { id: 'd_manish', name: 'Dr. Manish Agarwal', email: 'manish.agarwal@mediconnect.demo', phone: '9822001115', departmentId: 'dep_uro', specialization: 'Urologist', qualification: 'MBBS, MS, MCh (Urology)', experienceYears: 18, fee: 950, room: '307', videoConsult: false, languages: ['English', 'Hindi'], bio: 'Kidney stones, urinary infections and prostate care.', days: [2, 4, 6], sessions: [{ start: '11:00', end: '14:00' }], slotMinutes: 20, weight: 3 },
]

export interface PatientSeed {
  id: string
  name: string
  email: string
  phone: string
  gender: Gender
  dob: string
  bloodGroup: string
  address: string
  allergies: string[]
  chronic: string[]
  heightCm: number
  contact: { name: string; phone: string; relation: string }
  /** typical blood pressure and weight, used for generated vitals */
  bp: [number, number]
  weightKg: number
}

export const PATIENT_SEEDS: PatientSeed[] = [
  { id: 'p_rahul', name: 'Rahul Verma', email: 'patient@mediconnect.demo', phone: '9876500001', gender: 'male', dob: '1991-03-14', bloodGroup: 'B+', address: 'Flat 302, Shanti Heights, Kothrud, Pune 411038', allergies: ['Penicillin'], chronic: ['Hypertension (stage 1)'], heightCm: 176, contact: { name: 'Nisha Verma', phone: '9876500002', relation: 'Wife' }, bp: [140, 90], weightKg: 81 },
  { id: 'p_aisha', name: 'Aisha Khan', email: 'aisha.khan@mail.demo', phone: '9876500003', gender: 'female', dob: '1998-07-22', bloodGroup: 'O+', address: 'Camp, Pune 411001', allergies: [], chronic: [], heightCm: 160, contact: { name: 'Salma Khan', phone: '9876500004', relation: 'Mother' }, bp: [112, 74], weightKg: 54 },
  { id: 'p_sunita', name: 'Sunita Rao', email: 'sunita.rao@mail.demo', phone: '9876500005', gender: 'female', dob: '1974-01-09', bloodGroup: 'A+', address: 'Aundh, Pune 411007', allergies: ['Sulfa drugs'], chronic: ['Type 2 diabetes'], heightCm: 158, contact: { name: 'Prakash Rao', phone: '9876500006', relation: 'Husband' }, bp: [128, 82], weightKg: 68 },
  { id: 'p_mohan', name: 'Mohan Lal', email: 'mohan.lal@mail.demo', phone: '9876500007', gender: 'male', dob: '1959-11-30', bloodGroup: 'B+', address: 'Sadashiv Peth, Pune 411030', allergies: [], chronic: ['Hypertension', 'Coronary artery disease'], heightCm: 168, contact: { name: 'Anil Lal', phone: '9876500008', relation: 'Son' }, bp: [146, 90], weightKg: 74 },
  { id: 'p_kavya', name: 'Kavya Reddy', email: 'kavya.reddy@mail.demo', phone: '9876500009', gender: 'female', dob: '2018-05-16', bloodGroup: 'O+', address: 'Baner, Pune 411045', allergies: ['Peanuts'], chronic: [], heightCm: 124, contact: { name: 'Srinivas Reddy', phone: '9876500010', relation: 'Father' }, bp: [100, 64], weightKg: 24 },
  { id: 'p_imran', name: 'Imran Shaikh', email: 'imran.shaikh@mail.demo', phone: '9876500011', gender: 'male', dob: '1985-02-12', bloodGroup: 'AB+', address: 'Kondhwa, Pune 411048', allergies: ['Dust'], chronic: ['Bronchial asthma'], heightCm: 172, contact: { name: 'Rukhsar Shaikh', phone: '9876500012', relation: 'Wife' }, bp: [122, 80], weightKg: 77 },
  { id: 'p_deepa', name: 'Deepa Kulkarni', email: 'deepa.kulkarni@mail.demo', phone: '9876500013', gender: 'female', dob: '1990-09-03', bloodGroup: 'A-', address: 'Karve Nagar, Pune 411052', allergies: [], chronic: ['Hypothyroidism'], heightCm: 162, contact: { name: 'Mandar Kulkarni', phone: '9876500014', relation: 'Husband' }, bp: [116, 76], weightKg: 66 },
  { id: 'p_arvind', name: 'Arvind Singh', email: 'arvind.singh@mail.demo', phone: '9876500015', gender: 'male', dob: '1981-06-25', bloodGroup: 'O-', address: 'Viman Nagar, Pune 411014', allergies: [], chronic: [], heightCm: 180, contact: { name: 'Pooja Singh', phone: '9876500016', relation: 'Wife' }, bp: [126, 84], weightKg: 86 },
  { id: 'p_neha', name: 'Neha Jain', email: 'neha.jain@mail.demo', phone: '9876500017', gender: 'female', dob: '2002-12-11', bloodGroup: 'B+', address: 'Deccan Gymkhana, Pune 411004', allergies: [], chronic: ['Migraine'], heightCm: 157, contact: { name: 'Rakesh Jain', phone: '9876500018', relation: 'Father' }, bp: [110, 70], weightKg: 52 },
  { id: 'p_ganesh', name: 'Ganesh Pawar', email: 'ganesh.pawar@mail.demo', phone: '9876500019', gender: 'male', dob: '1968-04-18', bloodGroup: 'A+', address: 'Hadapsar, Pune 411028', allergies: [], chronic: ['Type 2 diabetes', 'Dyslipidemia'], heightCm: 170, contact: { name: 'Sunanda Pawar', phone: '9876500020', relation: 'Wife' }, bp: [134, 86], weightKg: 79 },
  { id: 'p_fatima', name: 'Fatima Begum', email: 'fatima.begum@mail.demo', phone: '9876500021', gender: 'female', dob: '1963-08-07', bloodGroup: 'B-', address: 'Bhawani Peth, Pune 411042', allergies: ['Ibuprofen'], chronic: ['Knee osteoarthritis'], heightCm: 155, contact: { name: 'Sameer Begum', phone: '9876500022', relation: 'Son' }, bp: [138, 86], weightKg: 70 },
  { id: 'p_rohit', name: 'Rohit Bansal', email: 'rohit.bansal@mail.demo', phone: '9876500023', gender: 'male', dob: '1996-10-02', bloodGroup: 'O+', address: 'Wakad, Pune 411057', allergies: [], chronic: [], heightCm: 174, contact: { name: 'Meena Bansal', phone: '9876500024', relation: 'Mother' }, bp: [118, 78], weightKg: 72 },
  { id: 'p_priyanka', name: 'Priyanka Das', email: 'priyanka.das@mail.demo', phone: '9876500025', gender: 'female', dob: '1995-03-28', bloodGroup: 'AB-', address: 'Kharadi, Pune 411014', allergies: [], chronic: ['PCOS'], heightCm: 163, contact: { name: 'Sourav Das', phone: '9876500026', relation: 'Husband' }, bp: [114, 74], weightKg: 64 },
  { id: 'p_vijay', name: 'Vijay Kumar', email: 'vijay.kumar@mail.demo', phone: '9876500027', gender: 'male', dob: '1977-01-19', bloodGroup: 'B+', address: 'Pimpri, Pune 411018', allergies: [], chronic: ['GERD'], heightCm: 169, contact: { name: 'Lata Kumar', phone: '9876500028', relation: 'Wife' }, bp: [130, 84], weightKg: 81 },
  { id: 'p_lakshmi', name: 'Lakshmi Menon', email: 'lakshmi.menon@mail.demo', phone: '9876500029', gender: 'female', dob: '1987-07-14', bloodGroup: 'O+', address: 'Kalyani Nagar, Pune 411006', allergies: [], chronic: [], heightCm: 161, contact: { name: 'Ravi Menon', phone: '9876500030', relation: 'Husband' }, bp: [118, 76], weightKg: 60 },
  { id: 'p_siddharth', name: 'Siddharth Joshi', email: 'siddharth.joshi@mail.demo', phone: '9876500031', gender: 'male', dob: '2007-02-21', bloodGroup: 'A+', address: 'Erandwane, Pune 411004', allergies: [], chronic: [], heightCm: 178, contact: { name: 'Vinay Joshi', phone: '9876500032', relation: 'Father' }, bp: [116, 74], weightKg: 66 },
  { id: 'p_ayesha', name: 'Ayesha Siddiqui', email: 'ayesha.siddiqui@mail.demo', phone: '9876500033', gender: 'female', dob: '1999-11-05', bloodGroup: 'B+', address: 'Kondhwa, Pune 411048', allergies: [], chronic: [], heightCm: 159, contact: { name: 'Farah Siddiqui', phone: '9876500034', relation: 'Sister' }, bp: [110, 72], weightKg: 55 },
  { id: 'p_manoj', name: 'Manoj Yadav', email: 'manoj.yadav@mail.demo', phone: '9876500035', gender: 'male', dob: '1971-09-09', bloodGroup: 'O+', address: 'Chinchwad, Pune 411033', allergies: [], chronic: ['Hypertension'], heightCm: 171, contact: { name: 'Sita Yadav', phone: '9876500036', relation: 'Wife' }, bp: [142, 92], weightKg: 83 },
  { id: 'p_pallavi', name: 'Pallavi Gokhale', email: 'pallavi.gokhale@mail.demo', phone: '9876500037', gender: 'female', dob: '1982-04-30', bloodGroup: 'A+', address: 'Bavdhan, Pune 411021', allergies: [], chronic: [], heightCm: 164, contact: { name: 'Ajit Gokhale', phone: '9876500038', relation: 'Husband' }, bp: [120, 80], weightKg: 63 },
  { id: 'p_harsh', name: 'Harsh Thakur', email: 'harsh.thakur@mail.demo', phone: '9876500039', gender: 'male', dob: '2004-06-12', bloodGroup: 'AB+', address: 'Hinjewadi, Pune 411057', allergies: [], chronic: [], heightCm: 182, contact: { name: 'Rekha Thakur', phone: '9876500040', relation: 'Mother' }, bp: [118, 76], weightKg: 70 },
  { id: 'p_anjali', name: 'Anjali Mishra', email: 'anjali.mishra@mail.demo', phone: '9876500041', gender: 'female', dob: '1993-01-27', bloodGroup: 'O-', address: 'Magarpatta, Pune 411013', allergies: ['Latex'], chronic: [], heightCm: 166, contact: { name: 'Alok Mishra', phone: '9876500042', relation: 'Husband' }, bp: [112, 72], weightKg: 58 },
  { id: 'p_ramesh', name: 'Ramesh Iyer', email: 'ramesh.iyer@mail.demo', phone: '9876500043', gender: 'male', dob: '1955-12-03', bloodGroup: 'B+', address: 'Model Colony, Pune 411016', allergies: [], chronic: ['Type 2 diabetes', 'Chronic kidney disease (stage 2)'], heightCm: 165, contact: { name: 'Gita Iyer', phone: '9876500044', relation: 'Wife' }, bp: [140, 84], weightKg: 71 },
  { id: 'p_sneha_k', name: 'Sneha Kapoor', email: 'sneha.kapoor@mail.demo', phone: '9876500045', gender: 'female', dob: '2000-08-19', bloodGroup: 'A+', address: 'Koregaon Park, Pune 411001', allergies: [], chronic: ['Acne'], heightCm: 160, contact: { name: 'Neeraj Kapoor', phone: '9876500046', relation: 'Brother' }, bp: [108, 70], weightKg: 53 },
  { id: 'p_yash', name: 'Yash Malhotra', email: 'yash.malhotra@mail.demo', phone: '9876500047', gender: 'male', dob: '2014-03-08', bloodGroup: 'O+', address: 'Aundh, Pune 411007', allergies: [], chronic: [], heightCm: 148, contact: { name: 'Kiran Malhotra', phone: '9876500048', relation: 'Mother' }, bp: [104, 66], weightKg: 38 },
  { id: 'p_aarav', name: 'Aarav Joshi', email: 'aarav.joshi@mail.demo', phone: '9876500049', gender: 'male', dob: '2021-01-15', bloodGroup: 'B+', address: 'Kothrud, Pune 411038', allergies: [], chronic: [], heightCm: 106, contact: { name: 'Shruti Joshi', phone: '9876500050', relation: 'Mother' }, bp: [96, 60], weightKg: 17 },
  { id: 'p_ishita', name: 'Ishita Kulkarni', email: 'ishita.kulkarni@mail.demo', phone: '9876500051', gender: 'female', dob: '2016-10-21', bloodGroup: 'A+', address: 'Warje, Pune 411058', allergies: [], chronic: [], heightCm: 132, contact: { name: 'Amit Kulkarni', phone: '9876500052', relation: 'Father' }, bp: [100, 64], weightKg: 28 },
]

export const STAFF_SEEDS = [
  { id: 'u_admin', name: 'Nikhil Deshmukh', email: 'admin@mediconnect.demo', phone: '9822000001', role: 'admin' as const },
  { id: 'u_pooja', name: 'Pooja Shinde', email: 'reception@mediconnect.demo', phone: '9822000002', role: 'receptionist' as const },
  { id: 'u_anil', name: 'Anil Jadhav', email: 'anil.jadhav@mediconnect.demo', phone: '9822000003', role: 'receptionist' as const },
  { id: 'u_kiran', name: 'Kiran More', email: 'lab@mediconnect.demo', phone: '9822000004', role: 'lab' as const },
  { id: 'u_swati', name: 'Swati Gaikwad', email: 'swati.gaikwad@mediconnect.demo', phone: '9822000005', role: 'lab' as const },
]

export const LAB_TESTS: LabTest[] = [
  { id: 't_cbc', code: 'CBC', name: 'Complete blood count (CBC)', category: 'Haematology', price: 350, sampleType: 'Blood (EDTA)', turnaroundHours: 6, isActive: true, parameters: [
    { name: 'Haemoglobin', unit: 'g/dL', refLow: 12, refHigh: 16.5 },
    { name: 'Total WBC count', unit: '/µL', refLow: 4000, refHigh: 11000 },
    { name: 'Platelet count', unit: 'lakh/µL', refLow: 1.5, refHigh: 4.5 },
    { name: 'RBC count', unit: 'million/µL', refLow: 4.2, refHigh: 5.9 },
    { name: 'Haematocrit (PCV)', unit: '%', refLow: 36, refHigh: 50 },
  ] },
  { id: 't_lipid', code: 'LIPID', name: 'Lipid profile', category: 'Biochemistry', price: 600, sampleType: 'Blood (serum), fasting', turnaroundHours: 12, isActive: true, parameters: [
    { name: 'Total cholesterol', unit: 'mg/dL', refLow: 125, refHigh: 200 },
    { name: 'LDL cholesterol', unit: 'mg/dL', refHigh: 100 },
    { name: 'HDL cholesterol', unit: 'mg/dL', refLow: 40 },
    { name: 'Triglycerides', unit: 'mg/dL', refHigh: 150 },
    { name: 'VLDL cholesterol', unit: 'mg/dL', refLow: 5, refHigh: 40 },
  ] },
  { id: 't_hba1c', code: 'HBA1C', name: 'HbA1c (glycated haemoglobin)', category: 'Diabetes', price: 450, sampleType: 'Blood (EDTA)', turnaroundHours: 12, isActive: true, parameters: [
    { name: 'HbA1c', unit: '%', refLow: 4, refHigh: 5.6 },
    { name: 'Estimated average glucose', unit: 'mg/dL', refLow: 70, refHigh: 117 },
  ] },
  { id: 't_fbs', code: 'FBS', name: 'Fasting blood sugar', category: 'Diabetes', price: 100, sampleType: 'Blood (fluoride), fasting', turnaroundHours: 4, isActive: true, parameters: [
    { name: 'Fasting blood sugar', unit: 'mg/dL', refLow: 70, refHigh: 100 },
  ] },
  { id: 't_ppbs', code: 'PPBS', name: 'Post-meal blood sugar', category: 'Diabetes', price: 100, sampleType: 'Blood (fluoride)', turnaroundHours: 4, isActive: true, parameters: [
    { name: 'Post-prandial blood sugar', unit: 'mg/dL', refLow: 70, refHigh: 140 },
  ] },
  { id: 't_tft', code: 'TFT', name: 'Thyroid profile (T3, T4, TSH)', category: 'Hormones', price: 550, sampleType: 'Blood (serum)', turnaroundHours: 24, isActive: true, parameters: [
    { name: 'T3 (total)', unit: 'ng/dL', refLow: 80, refHigh: 200 },
    { name: 'T4 (total)', unit: 'µg/dL', refLow: 5.1, refHigh: 14.1 },
    { name: 'TSH', unit: 'µIU/mL', refLow: 0.27, refHigh: 4.2 },
  ] },
  { id: 't_lft', code: 'LFT', name: 'Liver function test', category: 'Biochemistry', price: 700, sampleType: 'Blood (serum)', turnaroundHours: 12, isActive: true, parameters: [
    { name: 'Total bilirubin', unit: 'mg/dL', refLow: 0.3, refHigh: 1.2 },
    { name: 'SGOT (AST)', unit: 'U/L', refHigh: 40 },
    { name: 'SGPT (ALT)', unit: 'U/L', refHigh: 41 },
    { name: 'Alkaline phosphatase', unit: 'U/L', refLow: 44, refHigh: 147 },
    { name: 'Albumin', unit: 'g/dL', refLow: 3.5, refHigh: 5.2 },
  ] },
  { id: 't_kft', code: 'KFT', name: 'Kidney function test', category: 'Biochemistry', price: 650, sampleType: 'Blood (serum)', turnaroundHours: 12, isActive: true, parameters: [
    { name: 'Blood urea', unit: 'mg/dL', refLow: 17, refHigh: 43 },
    { name: 'Serum creatinine', unit: 'mg/dL', refLow: 0.6, refHigh: 1.3 },
    { name: 'Uric acid', unit: 'mg/dL', refLow: 3.5, refHigh: 7.2 },
    { name: 'Sodium', unit: 'mmol/L', refLow: 136, refHigh: 145 },
    { name: 'Potassium', unit: 'mmol/L', refLow: 3.5, refHigh: 5.1 },
  ] },
  { id: 't_urine', code: 'URINE', name: 'Urine routine and microscopy', category: 'Clinical pathology', price: 200, sampleType: 'Urine (midstream)', turnaroundHours: 4, isActive: true, parameters: [
    { name: 'Colour', unit: '', refText: 'Pale yellow' },
    { name: 'Protein', unit: '', refText: 'Nil' },
    { name: 'Glucose', unit: '', refText: 'Nil' },
    { name: 'Pus cells', unit: '/hpf', refLow: 0, refHigh: 5 },
    { name: 'Red blood cells', unit: '/hpf', refLow: 0, refHigh: 2 },
  ] },
  { id: 't_vitd', code: 'VITD', name: 'Vitamin D (25-OH)', category: 'Vitamins', price: 1200, sampleType: 'Blood (serum)', turnaroundHours: 24, isActive: true, parameters: [
    { name: '25-OH Vitamin D', unit: 'ng/mL', refLow: 30, refHigh: 100 },
  ] },
  { id: 't_b12', code: 'VITB12', name: 'Vitamin B12', category: 'Vitamins', price: 900, sampleType: 'Blood (serum)', turnaroundHours: 24, isActive: true, parameters: [
    { name: 'Vitamin B12', unit: 'pg/mL', refLow: 211, refHigh: 911 },
  ] },
  { id: 't_dengue', code: 'DENGUE', name: 'Dengue NS1 antigen and IgM', category: 'Serology', price: 600, sampleType: 'Blood (serum)', turnaroundHours: 6, isActive: true, parameters: [
    { name: 'NS1 antigen', unit: '', refText: 'Negative' },
    { name: 'Dengue IgM', unit: '', refText: 'Negative' },
  ] },
  { id: 't_malaria', code: 'MALARIA', name: 'Malaria antigen (rapid)', category: 'Serology', price: 400, sampleType: 'Blood (EDTA)', turnaroundHours: 2, isActive: true, parameters: [
    { name: 'P. vivax antigen', unit: '', refText: 'Negative' },
    { name: 'P. falciparum antigen', unit: '', refText: 'Negative' },
  ] },
  { id: 't_widal', code: 'WIDAL', name: 'Widal test (typhoid)', category: 'Serology', price: 300, sampleType: 'Blood (serum)', turnaroundHours: 6, isActive: true, parameters: [
    { name: 'S. Typhi O', unit: 'titre', refText: 'Below 1:80' },
    { name: 'S. Typhi H', unit: 'titre', refText: 'Below 1:80' },
  ] },
  { id: 't_crp', code: 'CRP', name: 'C-reactive protein (CRP)', category: 'Biochemistry', price: 500, sampleType: 'Blood (serum)', turnaroundHours: 6, isActive: true, parameters: [
    { name: 'C-reactive protein', unit: 'mg/L', refHigh: 6 },
  ] },
  { id: 't_xray', code: 'XRAY-CHEST', name: 'Chest X-ray (PA view)', category: 'Radiology', price: 450, sampleType: 'Imaging', turnaroundHours: 3, isActive: true, parameters: [
    { name: 'Impression', unit: '', refText: 'No abnormality detected' },
  ] },
]

export interface CaseTemplate {
  complaint: string
  symptoms: string[]
  diagnosis: string
  notes: string
  medicines: Medicine[]
  advice: string
  labs?: string[]
  /** parameter name -> abnormal direction to generate */
  abnormal?: Record<string, 'high' | 'low' | 'positive'>
}

const m = (name: string, dosage: string, frequency: string, duration: string, instructions = 'After food'): Medicine => ({ name, dosage, frequency, duration, instructions })

export const CASES: Record<string, CaseTemplate[]> = {
  dep_gen: [
    { complaint: 'Fever and body ache for 3 days', symptoms: ['Fever', 'Body ache', 'Headache'], diagnosis: 'Acute viral fever', notes: 'Throat mildly congested. Chest clear. No rash.', medicines: [m('Paracetamol', '650 mg', '1-1-1 (Thrice daily)', '3 days'), m('Cetirizine', '10 mg', '0-0-1 (Once daily, night)', '5 days', 'At bedtime')], advice: 'Drink plenty of fluids and rest. Return if fever lasts more than 3 days.', labs: ['CBC'] },
    { complaint: 'Loose motions and vomiting since yesterday', symptoms: ['Loose motions', 'Vomiting', 'Stomach pain'], diagnosis: 'Acute gastroenteritis', notes: 'Mild dehydration. Abdomen soft, non-tender.', medicines: [m('ORS', '1 sachet', 'After every loose stool', '3 days', 'With plenty of water'), m('Ondansetron', '4 mg', '1-0-1 (Twice daily)', '2 days', 'Before food'), m('Racecadotril', '100 mg', '1-1-1 (Thrice daily)', '3 days')], advice: 'Light home food, avoid outside food and milk for 3 days.' },
    { complaint: 'Sore throat, cold and cough', symptoms: ['Sore throat', 'Runny nose', 'Cough'], diagnosis: 'Upper respiratory tract infection', notes: 'Pharynx congested. No tonsillar exudate.', medicines: [m('Levocetirizine', '5 mg', '0-0-1 (Once daily, night)', '5 days', 'At bedtime'), m('Paracetamol', '500 mg', 'SOS (When needed)', '3 days'), m('Dextromethorphan', '10 ml', '1-1-1 (Thrice daily)', '5 days')], advice: 'Steam inhalation twice daily. Warm salt-water gargles.' },
    { complaint: 'High fever for 6 days with weakness', symptoms: ['Fever', 'Weakness', 'Loss of appetite'], diagnosis: 'Enteric fever (typhoid)', notes: 'Coated tongue. Mild abdominal tenderness.', medicines: [m('Azithromycin', '500 mg', '1-0-0 (Once daily, morning)', '7 days'), m('Paracetamol', '650 mg', '1-1-1 (Thrice daily)', '5 days')], advice: 'Boiled water only. Soft diet. Complete the antibiotic course.', labs: ['WIDAL', 'CBC'], abnormal: { 'S. Typhi O': 'positive' } },
    { complaint: 'Routine diabetes follow-up', symptoms: ['Increased thirst', 'Tiredness'], diagnosis: 'Type 2 diabetes mellitus', notes: 'Sugars above target. Feet examined, sensation intact.', medicines: [m('Metformin', '500 mg', '1-0-1 (Twice daily)', '30 days'), m('Glimepiride', '1 mg', '1-0-0 (Once daily, morning)', '30 days', 'Before food')], advice: 'Avoid sweets and white rice. Walk 30 minutes after dinner.', labs: ['HBA1C', 'FBS'], abnormal: { HbA1c: 'high', 'Estimated average glucose': 'high', 'Fasting blood sugar': 'high' } },
    { complaint: 'Headache and high BP readings at home', symptoms: ['Headache', 'Dizziness'], diagnosis: 'Essential hypertension', notes: 'BP high on two readings. No chest pain.', medicines: [m('Amlodipine', '5 mg', '1-0-0 (Once daily, morning)', '30 days'), m('Telmisartan', '40 mg', '1-0-0 (Once daily, morning)', '30 days')], advice: 'Reduce salt. Walk daily. Check BP twice a week.', labs: ['KFT'] },
    { complaint: 'Tiredness and joint pain for weeks', symptoms: ['Tiredness', 'Joint pain'], diagnosis: 'Vitamin D deficiency', notes: 'Generalised bone tenderness. Advised sunlight exposure.', medicines: [m('Cholecalciferol (Vitamin D3)', '60000 IU', 'Once a week', '8 weeks'), m('Calcium + Vitamin D3', '500 mg', '0-1-0 (Once daily, afternoon)', '30 days')], advice: '20 minutes of morning sunlight daily.', labs: ['VITD'], abnormal: { '25-OH Vitamin D': 'low' } },
    { complaint: 'Fever with severe body ache and rash', symptoms: ['Fever', 'Body ache', 'Rash'], diagnosis: 'Dengue fever (NS1 positive)', notes: 'Petechial rash on forearms. Tourniquet test positive.', medicines: [m('Paracetamol', '650 mg', '1-1-1 (Thrice daily)', '5 days')], advice: 'Avoid ibuprofen and aspirin. 3 litres of fluids daily. Repeat platelet count in 48 hours.', labs: ['DENGUE', 'CBC'], abnormal: { 'NS1 antigen': 'positive', 'Platelet count': 'low' } },
    { complaint: 'Weakness and breathlessness on climbing stairs', symptoms: ['Weakness', 'Pale skin'], diagnosis: 'Iron deficiency anaemia', notes: 'Conjunctival pallor present.', medicines: [m('Ferrous Ascorbate', '100 mg', '0-1-0 (Once daily, afternoon)', '90 days'), m('Folic Acid', '5 mg', '1-0-0 (Once daily, morning)', '30 days')], advice: 'Iron-rich diet: leafy greens, dates, jaggery. Repeat CBC after 6 weeks.', labs: ['CBC'], abnormal: { Haemoglobin: 'low' } },
  ],
  dep_card: [
    { complaint: 'High blood pressure readings', symptoms: ['Headache', 'Dizziness'], diagnosis: 'Essential hypertension', notes: 'ECG normal sinus rhythm.', medicines: [m('Telmisartan', '40 mg', '1-0-0 (Once daily, morning)', '30 days')], advice: 'Low-salt diet, daily walk, home BP log.', labs: ['LIPID', 'KFT'], abnormal: { 'LDL cholesterol': 'high' } },
    { complaint: 'High cholesterol on routine check-up', symptoms: [], diagnosis: 'Dyslipidaemia', notes: 'Family history of heart disease.', medicines: [m('Atorvastatin', '10 mg', '0-0-1 (Once daily, night)', '90 days')], advice: 'Cut fried food. 150 minutes of exercise a week.', labs: ['LIPID'], abnormal: { 'Total cholesterol': 'high', 'LDL cholesterol': 'high', Triglycerides: 'high' } },
    { complaint: 'Chest heaviness on exertion', symptoms: ['Chest pain', 'Breathlessness'], diagnosis: 'Stable angina', notes: 'TMT advised. Pain settles with rest.', medicines: [m('Aspirin', '75 mg', '0-1-0 (Once daily, afternoon)', '30 days'), m('Atorvastatin', '40 mg', '0-0-1 (Once daily, night)', '30 days'), m('Metoprolol', '25 mg', '1-0-0 (Once daily, morning)', '30 days')], advice: 'Avoid heavy exertion. Come to emergency if chest pain lasts more than 10 minutes.', labs: ['LIPID'] },
    { complaint: 'Palpitations at night', symptoms: ['Palpitations', 'Anxiety'], diagnosis: 'Palpitations, likely anxiety related', notes: 'ECG and echo normal.', medicines: [m('Propranolol', '10 mg', 'SOS (When needed)', '15 days')], advice: 'Limit tea and coffee. Regular sleep.', labs: ['TFT'] },
  ],
  dep_derm: [
    { complaint: 'Itchy red ring-shaped patches', symptoms: ['Itching', 'Red patches'], diagnosis: 'Tinea corporis (ringworm)', notes: 'Annular scaly plaques over groin and waist.', medicines: [m('Luliconazole', '1% cream', 'Apply twice daily', '4 weeks', 'Apply on affected area'), m('Itraconazole', '200 mg', '1-0-0 (Once daily, morning)', '14 days'), m('Levocetirizine', '5 mg', '0-0-1 (Once daily, night)', '14 days', 'At bedtime')], advice: 'Keep skin folds dry. Wear loose cotton clothes. Do not share towels.' },
    { complaint: 'Pimples on face', symptoms: ['Acne'], diagnosis: 'Acne vulgaris (grade 2)', notes: 'Comedones with a few papules.', medicines: [m('Adapalene', '0.1% gel', 'Apply at night', '8 weeks', 'Apply on affected area'), m('Clindamycin', '1% gel', 'Apply twice daily', '8 weeks', 'Apply on affected area')], advice: 'Wash face twice daily with a gentle cleanser. Do not squeeze pimples.' },
    { complaint: 'Raised itchy welts after a meal', symptoms: ['Hives', 'Itching'], diagnosis: 'Acute urticaria', notes: 'No lip or throat swelling.', medicines: [m('Fexofenadine', '120 mg', '1-0-0 (Once daily, morning)', '14 days')], advice: 'Note new foods. Go to emergency if lips or throat swell.' },
  ],
  dep_ortho: [
    { complaint: 'Lower back pain after lifting', symptoms: ['Back pain', 'Stiffness'], diagnosis: 'Acute lumbar strain', notes: 'Paraspinal spasm. SLR negative.', medicines: [m('Aceclofenac', '100 mg', '1-0-1 (Twice daily)', '5 days'), m('Thiocolchicoside', '4 mg', '1-0-1 (Twice daily)', '5 days'), m('Pantoprazole', '40 mg', '1-0-0 (Once daily, morning)', '5 days', 'Before food')], advice: 'Hot fomentation. Avoid lifting heavy weights. Back exercises after pain settles.' },
    { complaint: 'Knee pain while climbing stairs', symptoms: ['Joint pain', 'Stiffness'], diagnosis: 'Osteoarthritis of both knees', notes: 'Crepitus present. X-ray shows joint space narrowing.', medicines: [m('Paracetamol', '650 mg', '1-0-1 (Twice daily)', '10 days'), m('Glucosamine', '1500 mg', '1-0-0 (Once daily, morning)', '60 days')], advice: 'Quadriceps exercises daily. Weight reduction. Avoid squatting.', labs: ['VITD'], abnormal: { '25-OH Vitamin D': 'low' } },
    { complaint: 'Ankle twisted while playing', symptoms: ['Joint pain', 'Swollen joints'], diagnosis: 'Grade 1 ankle sprain', notes: 'Lateral ligament tenderness. No bony tenderness.', medicines: [m('Ibuprofen', '400 mg', '1-0-1 (Twice daily)', '5 days')], advice: 'Rest, ice, compression bandage and leg elevation for 3 days.' },
  ],
  dep_ped: [
    { complaint: 'Cold and fever for 2 days', symptoms: ['Fever', 'Runny nose', 'Cough'], diagnosis: 'Viral upper respiratory infection', notes: 'Active and playful. Chest clear.', medicines: [m('Paracetamol syrup', '250 mg/5 ml, 5 ml', 'SOS (When needed)', '3 days'), m('Cetirizine syrup', '5 mg/5 ml, 2.5 ml', '0-0-1 (Once daily, night)', '5 days', 'At bedtime')], advice: 'Plenty of fluids. Saline nose drops. Return if breathing is fast.' },
    { complaint: 'Ear pain and fever', symptoms: ['Ear pain', 'Fever'], diagnosis: 'Acute otitis media', notes: 'Right ear drum bulging and red.', medicines: [m('Amoxicillin syrup', '250 mg/5 ml, 5 ml', '1-1-1 (Thrice daily)', '5 days'), m('Paracetamol syrup', '250 mg/5 ml, 5 ml', 'SOS (When needed)', '3 days')], advice: 'Keep ear dry. Complete the antibiotic course.' },
    { complaint: 'Loose motions since morning', symptoms: ['Loose motions'], diagnosis: 'Acute gastroenteritis (no dehydration)', notes: 'Well hydrated.', medicines: [m('ORS', '1 sachet in 1 litre water', 'After every loose stool', '3 days', 'With plenty of water'), m('Zinc', '20 mg', '1-0-0 (Once daily, morning)', '14 days')], advice: 'Continue breastfeeding or normal diet. Watch for dry mouth or less urine.' },
  ],
  dep_ent: [
    { complaint: 'Blocked nose and facial pain', symptoms: ['Blocked nose', 'Pain around eyes or cheeks'], diagnosis: 'Acute maxillary sinusitis', notes: 'Maxillary tenderness. Purulent discharge.', medicines: [m('Amoxicillin + Clavulanic Acid', '625 mg', '1-0-1 (Twice daily)', '5 days'), m('Xylometazoline Nasal Drops', '0.1%, 2 drops', '1-0-1 (Twice daily)', '5 days', 'In each nostril')], advice: 'Steam inhalation 3 times a day.' },
    { complaint: 'Painful swallowing and fever', symptoms: ['Sore throat', 'Fever'], diagnosis: 'Acute tonsillitis', notes: 'Enlarged tonsils with exudate.', medicines: [m('Azithromycin', '500 mg', '1-0-0 (Once daily, morning)', '3 days'), m('Paracetamol', '650 mg', '1-1-1 (Thrice daily)', '3 days')], advice: 'Warm salt-water gargles. Soft food.' },
    { complaint: 'Sneezing every morning', symptoms: ['Sneezing', 'Runny nose', 'Itchy or watery eyes'], diagnosis: 'Allergic rhinitis', notes: 'Pale, boggy nasal mucosa.', medicines: [m('Fluticasone Nasal Spray', '50 mcg, 2 sprays', '1-0-0 (Once daily, morning)', '30 days', 'In each nostril'), m('Montelukast', '10 mg', '0-0-1 (Once daily, night)', '14 days', 'At bedtime')], advice: 'Avoid dust. Wash bedsheets weekly in hot water.' },
  ],
  dep_neuro: [
    { complaint: 'One-sided headache with nausea', symptoms: ['Headache', 'Nausea', 'Sensitivity to light'], diagnosis: 'Migraine without aura', notes: 'Neurological examination normal.', medicines: [m('Naproxen', '500 mg', 'SOS (When needed)', '10 days'), m('Flunarizine', '10 mg', '0-0-1 (Once daily, night)', '30 days', 'At bedtime')], advice: 'Keep a headache diary. Regular sleep and meals. Limit screen time.' },
    { complaint: 'Spinning sensation on turning in bed', symptoms: ['Dizziness', 'Nausea'], diagnosis: 'Benign paroxysmal positional vertigo', notes: 'Dix-Hallpike positive on the right. Epley manoeuvre done.', medicines: [m('Betahistine', '16 mg', '1-0-1 (Twice daily)', '7 days')], advice: 'Get up slowly. Avoid sudden head movements.' },
    { complaint: 'Burning and tingling in feet', symptoms: ['Tingling in hands or feet', 'Numbness'], diagnosis: 'Peripheral neuropathy', notes: 'Reduced vibration sense in both feet.', medicines: [m('Methylcobalamin', '1500 mcg', '1-0-0 (Once daily, morning)', '30 days'), m('Pregabalin', '75 mg', '0-0-1 (Once daily, night)', '30 days', 'At bedtime')], advice: 'Check feet daily. Control blood sugar.', labs: ['VITB12', 'HBA1C'], abnormal: { 'Vitamin B12': 'low' } },
  ],
  dep_gyn: [
    { complaint: 'Irregular periods and weight gain', symptoms: ['Irregular periods', 'Weight gain'], diagnosis: 'Polycystic ovary syndrome', notes: 'Ultrasound shows polycystic ovaries.', medicines: [m('Metformin', '500 mg', '1-0-1 (Twice daily)', '60 days')], advice: 'Regular exercise and a balanced diet. Track periods.', labs: ['TFT', 'FBS'] },
    { complaint: 'Burning urination for 2 days', symptoms: ['Burning while passing urine', 'Frequent urination'], diagnosis: 'Uncomplicated urinary tract infection', notes: 'Suprapubic tenderness. No fever.', medicines: [m('Nitrofurantoin', '100 mg', '1-0-1 (Twice daily)', '5 days')], advice: 'Drink 3 litres of water daily.', labs: ['URINE'], abnormal: { 'Pus cells': 'high' } },
    { complaint: 'Painful periods', symptoms: ['Painful periods'], diagnosis: 'Primary dysmenorrhoea', notes: 'Pelvic examination normal.', medicines: [m('Mefenamic Acid', '500 mg', 'SOS (When needed)', '3 days')], advice: 'Hot water bag and light exercise.' },
  ],
  dep_gastro: [
    { complaint: 'Burning in chest after meals', symptoms: ['Heartburn or acidity', 'Bloating'], diagnosis: 'Gastro-oesophageal reflux disease', notes: 'Epigastric tenderness.', medicines: [m('Pantoprazole', '40 mg', '1-0-0 (Once daily, morning)', '14 days', 'Before breakfast'), m('Sucralfate', '10 ml', '1-1-1 (Thrice daily)', '7 days', 'Before food')], advice: 'Small meals. No lying down for 2 hours after eating. Less tea and spicy food.' },
    { complaint: 'Bloating and changing bowel habits', symptoms: ['Bloating', 'Stomach pain'], diagnosis: 'Irritable bowel syndrome', notes: 'No red-flag signs.', medicines: [m('Mebeverine', '135 mg', '1-0-1 (Twice daily)', '14 days', 'Before food')], advice: 'Food diary. Regular meals with fibre.' },
    { complaint: 'Abnormal liver test on check-up', symptoms: [], diagnosis: 'Non-alcoholic fatty liver disease', notes: 'Ultrasound: grade 1 fatty liver.', medicines: [m('Vitamin E', '400 mg', '1-0-0 (Once daily, morning)', '60 days')], advice: 'Lose 5 to 10% body weight. Avoid alcohol and sugary drinks.', labs: ['LFT'], abnormal: { 'SGPT (ALT)': 'high', 'SGOT (AST)': 'high' } },
  ],
  dep_pulmo: [
    { complaint: 'Wheezing and breathlessness at night', symptoms: ['Wheezing', 'Shortness of breath'], diagnosis: 'Bronchial asthma (moderate persistent)', notes: 'Bilateral wheeze. PEFR reduced.', medicines: [m('Budesonide + Formoterol Inhaler', '200/6 mcg, 2 puffs', '1-0-1 (Twice daily)', '30 days', 'Rinse mouth after use'), m('Montelukast', '10 mg', '0-0-1 (Once daily, night)', '30 days', 'At bedtime'), m('Salbutamol Inhaler', '100 mcg, 2 puffs', 'SOS (When needed)', '30 days', 'During breathlessness')], advice: 'Avoid dust and smoke. Carry the reliever inhaler.' },
    { complaint: 'Cough with phlegm for a week', symptoms: ['Cough with phlegm', 'Chest tightness'], diagnosis: 'Acute bronchitis', notes: 'Scattered rhonchi.', medicines: [m('Ambroxol', '30 mg', '1-1-1 (Thrice daily)', '5 days'), m('Levocetirizine', '5 mg', '0-0-1 (Once daily, night)', '5 days', 'At bedtime')], advice: 'Steam inhalation. Avoid smoke.', labs: ['XRAY-CHEST', 'CRP'] },
  ],
  dep_endo: [
    { complaint: 'Diabetes review', symptoms: ['Increased thirst', 'Frequent urination'], diagnosis: 'Type 2 diabetes mellitus, uncontrolled', notes: 'Dietary lapses during festivals.', medicines: [m('Metformin', '1000 mg', '1-0-1 (Twice daily)', '30 days'), m('Sitagliptin', '100 mg', '1-0-0 (Once daily, morning)', '30 days')], advice: 'Carbohydrate counting. Walk after meals.', labs: ['HBA1C', 'KFT'], abnormal: { HbA1c: 'high', 'Estimated average glucose': 'high' } },
    { complaint: 'Weight gain and feeling cold', symptoms: ['Weight gain', 'Feeling cold all the time', 'Tiredness'], diagnosis: 'Primary hypothyroidism', notes: 'Dry skin, slow reflexes.', medicines: [m('Levothyroxine', '50 mcg', '1-0-0 (Once daily, morning)', '60 days', 'Empty stomach')], advice: 'Take the tablet 30 minutes before breakfast. Repeat TSH after 6 weeks.', labs: ['TFT'], abnormal: { TSH: 'high' } },
  ],
  dep_psych: [
    { complaint: 'Constant worry and poor sleep', symptoms: ['Feeling anxious or nervous', 'Trouble sleeping'], diagnosis: 'Generalised anxiety disorder', notes: 'No suicidal thoughts. Supportive family.', medicines: [m('Escitalopram', '10 mg', '0-0-1 (Once daily, night)', '30 days')], advice: 'Breathing exercises daily. Limit caffeine. Follow up in 4 weeks.' },
    { complaint: 'Difficulty falling asleep', symptoms: ['Trouble sleeping'], diagnosis: 'Insomnia', notes: 'Late-night screen use.', medicines: [m('Melatonin', '3 mg', '0-0-1 (Once daily, night)', '14 days', 'At bedtime')], advice: 'Fixed sleep time. No screens 1 hour before bed.' },
  ],
  dep_eye: [
    { complaint: 'Red eyes with discharge', symptoms: ['Red eyes', 'Sticky eye discharge'], diagnosis: 'Acute bacterial conjunctivitis', notes: 'Both eyes. Vision normal.', medicines: [m('Moxifloxacin Eye Drops', '0.5%, 1 drop', '1-1-1-1 (Four times daily)', '5 days', 'In both eyes')], advice: 'Wash hands often. Do not share towels.' },
    { complaint: 'Eye strain while working on laptop', symptoms: ['Blurred vision', 'Headache'], diagnosis: 'Refractive error with digital eye strain', notes: 'Vision 6/9 both eyes. Glasses prescribed.', medicines: [m('Carboxymethylcellulose Eye Drops', '0.5%, 1 drop', '1-1-1 (Thrice daily)', '30 days', 'In both eyes')], advice: '20-20-20 rule: every 20 minutes, look 20 feet away for 20 seconds.' },
  ],
  dep_uro: [
    { complaint: 'Sudden pain in right side of back', symptoms: ['Pain in the side or lower back', 'Blood in urine'], diagnosis: 'Right ureteric calculus (6 mm)', notes: 'Ultrasound: 6 mm stone in right ureter.', medicines: [m('Tamsulosin', '0.4 mg', '0-0-1 (Once daily, night)', '14 days', 'At bedtime'), m('Diclofenac', '50 mg', 'SOS (When needed)', '5 days')], advice: 'Drink 3 litres of water daily. Come back for fever or vomiting.', labs: ['KFT', 'URINE'], abnormal: { 'Red blood cells': 'high' } },
    { complaint: 'Frequent and burning urination', symptoms: ['Frequent urination', 'Burning while passing urine'], diagnosis: 'Lower urinary tract infection', notes: 'No fever. Renal angle non-tender.', medicines: [m('Nitrofurantoin', '100 mg', '1-0-1 (Twice daily)', '5 days')], advice: 'Drink plenty of water.', labs: ['URINE'], abnormal: { 'Pus cells': 'high' } },
  ],
}

export const REVIEW_COMMENTS: Record<number, string[]> = {
  5: ['Explained everything clearly and patiently.', 'Felt better within two days. Very caring doctor.', 'Listened carefully and did not rush.', 'Excellent advice, and the follow-up call was helpful.'],
  4: ['Good consultation, slight wait at reception.', 'Thorough check-up. Clinic was clean and well organised.', 'Helpful doctor; medicines worked well.'],
  3: ['Consultation was fine but the waiting time was long.', 'Okay experience. Would have liked more explanation.'],
}
