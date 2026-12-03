/**
 * The mock backend: registers every route once.
 * The Express server implements the same routes in server/src/routes/*.routes.ts.
 */
import { registerAppointmentRoutes } from './routes/appointments'
import { registerAuthRoutes } from './routes/auth'
import { registerClinicalRoutes } from './routes/clinical'
import { registerLabBillingRoutes } from './routes/labBilling'
import { registerMiscRoutes } from './routes/misc'
import { registerPeopleRoutes } from './routes/people'

let registered = false

export function ensureRoutes(): void {
  if (registered) return
  registerAuthRoutes()
  registerPeopleRoutes()
  registerAppointmentRoutes()
  registerClinicalRoutes()
  registerLabBillingRoutes()
  registerMiscRoutes()
  registered = true
}

export { dispatch } from './router'
