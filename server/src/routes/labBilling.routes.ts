import { Router } from 'express'
import * as bill from '../controllers/billing.controller.js'
import * as lab from '../controllers/lab.controller.js'
import { requireAuth } from '../middleware/auth.js'

const r = Router()
// Laboratory
r.get('/lab/tests', lab.listTests)
r.post('/lab/tests', requireAuth('admin', 'lab'), lab.createTest)
r.patch('/lab/tests/:id', requireAuth('admin', 'lab'), lab.updateTest)
r.get('/lab/orders', requireAuth(), lab.listOrders)
r.post('/lab/orders', requireAuth('doctor', 'receptionist', 'admin'), lab.createOrders)
r.get('/lab/orders/:id', requireAuth(), lab.getOrder)
r.patch('/lab/orders/:id/status', requireAuth('lab', 'admin'), lab.updateOrderStatus)
r.patch('/lab/orders/:id/results', requireAuth('lab', 'admin'), lab.saveResults)

// Billing
r.get('/invoices', requireAuth('patient', 'receptionist', 'admin'), bill.listInvoices)
r.post('/invoices', requireAuth('receptionist', 'admin'), bill.createInvoice)
r.get('/invoices/:id', requireAuth('patient', 'receptionist', 'admin'), bill.getInvoice)
r.post('/invoices/:id/pay', requireAuth('patient', 'receptionist', 'admin'), bill.payInvoice)
r.patch('/invoices/:id/cancel', requireAuth('receptionist', 'admin'), bill.cancelInvoice)
export default r
