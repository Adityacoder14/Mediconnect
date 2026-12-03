import { Router } from 'express'
import * as c from '../controllers/appointment.controller.js'
import { requireAuth } from '../middleware/auth.js'

const r = Router()
r.get('/appointments', requireAuth(), c.listAppointments)
r.post('/appointments', requireAuth('patient', 'receptionist', 'admin'), c.bookAppointment)
r.get('/appointments/:id', requireAuth(), c.getAppointment)
r.patch('/appointments/:id/status', requireAuth(), c.updateStatus)
r.patch('/appointments/:id/reschedule', requireAuth('patient', 'receptionist', 'admin'), c.reschedule)
r.post('/appointments/:id/complete', requireAuth('doctor'), c.completeVisit)
r.post('/appointments/:id/rating', requireAuth('patient'), c.rateVisit)
// Public so the waiting-room TV can show it (patient names are masked for non-staff)
r.get('/queue', c.queue)
export default r
