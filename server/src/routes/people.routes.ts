/** Users (admin), departments, doctors, patients and the public landing-page numbers */
import { Router } from 'express'
import * as c from '../controllers/people.controller.js'
import { requireAuth } from '../middleware/auth.js'

const r = Router()

// Users - administrator only
r.get('/users', requireAuth('admin'), c.listUsers)
r.post('/users', requireAuth('admin'), c.createUser)
r.patch('/users/:id', requireAuth('admin'), c.updateUser)
r.patch('/users/:id/status', requireAuth('admin'), c.setUserStatus)
r.post('/users/:id/reset-password', requireAuth('admin'), c.resetUserPassword)
r.delete('/users/:id', requireAuth('admin'), c.deleteUser)

// Departments - anyone can read (booking page), admin manages
r.get('/departments', c.listDepartments)
r.post('/departments', requireAuth('admin'), c.createDepartment)
r.patch('/departments/:id', requireAuth('admin'), c.updateDepartment)
r.delete('/departments/:id', requireAuth('admin'), c.deleteDepartment)

// Doctors - "/doctors/me" must come before "/doctors/:id"
r.get('/doctors', c.listDoctors)
r.get('/doctors/me', requireAuth('doctor'), c.getMyDoctor)
r.patch('/doctors/me/schedule', requireAuth('doctor'), c.updateMySchedule)
r.get('/doctors/:id', c.getDoctor)
r.get('/doctors/:id/slots', c.doctorSlots)
r.get('/doctors/:id/reviews', c.doctorReviews)
r.patch('/doctors/:id', requireAuth('admin'), c.updateDoctor)

// Patients
r.get('/patients', requireAuth('doctor', 'receptionist', 'admin', 'lab'), c.listPatients)
r.post('/patients', requireAuth('receptionist', 'admin'), c.createPatient)
r.get('/patients/me', requireAuth('patient'), c.getMyPatient)
r.get('/patients/me/record', requireAuth('patient'), c.getMyRecord)
r.get('/patients/:id', requireAuth(), c.getPatient)
r.get('/patients/:id/record', requireAuth(), c.getPatientRecord)
r.patch('/patients/:id', requireAuth('doctor', 'receptionist', 'admin'), c.updatePatient)

r.get('/public/stats', c.publicStats)
export default r
