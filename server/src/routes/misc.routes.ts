import { Router } from 'express'
import * as c from '../controllers/misc.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { upload, uploadImage } from '../middleware/upload.js'

const r = Router()
// Notifications (each user sees only their own)
r.get('/notifications', requireAuth(), c.listNotifications)
r.patch('/notifications/read-all', requireAuth(), c.markAllRead)
r.patch('/notifications/:id/read', requireAuth(), c.markRead)
r.delete('/notifications/:id', requireAuth(), c.deleteNotification)

// Analytics dashboards
r.get('/analytics/admin', requireAuth('admin'), c.adminAnalytics)
r.get('/analytics/doctor', requireAuth('doctor'), c.doctorAnalytics)
r.get('/analytics/reception', requireAuth('receptionist', 'admin'), c.receptionAnalytics)
r.get('/analytics/lab', requireAuth('lab', 'admin'), c.labAnalytics)
r.get('/audit-logs', requireAuth('admin'), c.listAuditLogs)

// Clinic settings
r.get('/settings', c.getSettings)
r.patch('/settings', requireAuth('admin'), c.updateSettings)

// Files -> Cloudinary (multipart/form-data, field name "file")
r.post('/uploads', requireAuth(), upload.single('file'), c.uploadFile)

// AI modules -> Python FastAPI service
r.post('/ai/symptom-check', requireAuth(), c.symptomCheck)
r.get('/ai/symptom-checks', requireAuth('patient'), c.symptomHistory)
r.post('/ai/ocr', requireAuth('doctor'), uploadImage.single('file'), c.ocr)

// Administration
r.get('/system/status', requireAuth('admin'), c.systemStatus)
r.post('/system/reset-demo', requireAuth('admin'), c.resetDemo)
export default r
