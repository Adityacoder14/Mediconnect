/** Electronic medical records */
import { Router } from 'express'
import * as c from '../controllers/clinical.controller.js'
import { requireAuth } from '../middleware/auth.js'

const r = Router()
r.get('/vitals', requireAuth('patient', 'doctor', 'receptionist', 'admin'), c.listVitals)
r.post('/vitals', requireAuth('patient', 'doctor', 'receptionist'), c.addVitals)
r.delete('/vitals/:id', requireAuth('patient'), c.deleteVitals)

r.get('/consultations', requireAuth('patient', 'doctor', 'admin'), c.listConsultations)

r.get('/prescriptions', requireAuth('patient', 'doctor', 'admin'), c.listPrescriptions)
r.get('/prescriptions/verify/:code', c.verifyPrescription) // public: QR code check
r.get('/prescriptions/:id', requireAuth(), c.getPrescription)
r.post('/prescriptions', requireAuth('doctor'), c.createPrescription)

r.get('/medicine-intakes', requireAuth('patient'), c.listIntakes)
r.post('/medicine-intakes/toggle', requireAuth('patient'), c.toggleIntake)
export default r
