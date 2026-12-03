# MediConnect REST API contract

The Express server (`server/src/routes/*.routes.ts`) implements these endpoints with MongoDB.
The frontend's mock backend (`client/src/mock/routes/*.ts`) answers the *same* paths with the same
request bodies and response shapes (types in `client/src/types/index.ts` and `server/src/shared/types.ts`),
so the frontend switches between them with `VITE_USE_MOCK=true/false`.

- Base URL: `/api` (e.g. `http://localhost:5000/api`)
- Auth: `Authorization: Bearer <JWT>` on every non-public route
- Errors: HTTP status + JSON `{ "message": "Human readable reason" }`
  (400 invalid input, 401 not logged in, 403 wrong role, 404 not found, 409 conflict)
- Roles: `patient`, `doctor`, `receptionist`, `lab`, `admin`

## Auth
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /auth/register | public | Patient sign-up `{name,email,phone,password,gender,dob}` → `{token,user}` |
| POST | /auth/login | public | `{email,password}` → `{token,user}` |
| POST | /auth/google | public | `{credential}` (Google ID token) → `{token,user}` |
| GET | /auth/me | any | `{user, patient?, doctor?}` |
| PATCH | /auth/me | any | Update profile, patient or doctor details |
| POST | /auth/change-password | any | `{currentPassword,newPassword}` |
| POST | /auth/forgot-password | public | Sends reset email (mock returns the token) |
| POST | /auth/reset-password | public | `{token,password}` |
| POST | /auth/logout | any | Audit log entry |

## People
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | /users | admin | List (`?role&q&status`) / create user (+ doctor profile) |
| PATCH | /users/:id | admin | Edit name, email, phone |
| PATCH | /users/:id/status | admin | `{isActive}` |
| POST | /users/:id/reset-password | admin | Sets temporary password |
| DELETE | /users/:id | admin | Only users without records |
| GET | /departments | public | All departments |
| POST/PATCH/DELETE | /departments(/:id) | admin | Manage departments |
| GET | /doctors | public | `?departmentId&q` |
| GET | /doctors/me | doctor | Own profile |
| GET | /doctors/:id | public | One doctor |
| GET | /doctors/:id/slots?date= | public | Free/booked slots for a day |
| GET | /doctors/:id/reviews | public | Patient ratings |
| PATCH | /doctors/me/schedule | doctor | Weekly hours, slot length, leaves, video |
| PATCH | /doctors/:id | admin | Fee, department, qualification... |
| GET | /patients | staff | `?q&mine=1` |
| POST | /patients | receptionist, admin | Register walk-in → `{patient,tempPassword}` |
| GET | /patients/me, /patients/me/record | patient | Own profile / full EMR |
| GET | /patients/:id, /patients/:id/record | staff | Profile / full EMR |
| PATCH | /patients/:id | doctor, receptionist, admin | Allergies, conditions, contact |
| GET | /public/stats | public | Landing page numbers |

## Appointments and queue
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /appointments | role-scoped | `?status&date&from&to&doctorId&patientId&q&sort` |
| GET | /appointments/:id | involved/staff | One appointment |
| POST | /appointments | patient, receptionist, admin | Book (slot is validated, double booking → 409) |
| PATCH | /appointments/:id/status | role rules | `checked_in` (token), `in_consultation`, `cancelled`, `no_show` |
| PATCH | /appointments/:id/reschedule | patient, receptionist, admin | `{date,time}` |
| POST | /appointments/:id/complete | doctor | Vitals + notes + prescription + lab orders + invoice in one call |
| POST | /appointments/:id/rating | patient | `{stars,comment}` |
| GET | /queue | public (names masked) | Live queue per doctor |

## Clinical records
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST | /vitals | patient, doctor, receptionist | Readings (`source` clinic/self) |
| DELETE | /vitals/:id | patient | Own home readings |
| GET | /consultations | patient, doctor, admin | Visit notes |
| GET | /prescriptions | patient, doctor, admin | `?patientId&source&q` |
| GET | /prescriptions/:id | patient, doctor | One prescription |
| POST | /prescriptions | doctor | Typed or OCR (`source:'ocr'`) prescription |
| GET | /prescriptions/verify/:code | public | QR-code verification |
| GET | /medicine-intakes | patient | Doses ticked off |
| POST | /medicine-intakes/toggle | patient | Tick / untick a dose |

## Laboratory
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /lab/tests | public | Test catalogue with reference ranges |
| POST/PATCH | /lab/tests(/:id) | lab, admin | Manage catalogue |
| GET | /lab/orders | role-scoped | `?status&patientId&q&date` |
| GET | /lab/orders/:id | role-scoped | One order |
| POST | /lab/orders | doctor, receptionist, admin | Order tests (+ invoice) |
| PATCH | /lab/orders/:id/status | lab, admin | `sample_collected`, `processing`, `cancelled` |
| PATCH | /lab/orders/:id/results | lab, admin | Values (+ auto flags), remarks, report file |

## Billing
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /invoices | patient (own), receptionist, admin | `?status&patientId&q&from&to` |
| GET | /invoices/:id | same | One invoice |
| POST | /invoices | receptionist, admin | Items, discount, tax |
| POST | /invoices/:id/pay | patient (online), receptionist, admin | `{method, transactionRef?}` |
| PATCH | /invoices/:id/cancel | receptionist, admin | `{reason}` |

## Notifications, analytics, settings, files, AI
| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | /notifications | any | Own notifications |
| PATCH | /notifications/:id/read, /notifications/read-all | any | Mark read |
| DELETE | /notifications/:id | any | Delete |
| GET | /analytics/admin, /doctor, /reception, /lab | that role | Dashboard numbers and charts |
| GET | /audit-logs | admin | `?q&role` |
| GET/PATCH | /settings | public / admin | Clinic profile, tax |
| POST | /uploads | any | multipart `file` → `{url,name,type,size}` (Cloudinary) |
| POST | /ai/symptom-check | any | `{symptoms[],age,gender,durationDays,severity}` → conditions + risk |
| GET | /ai/symptom-checks | patient | History |
| POST | /ai/ocr | doctor | multipart `file` → `{text,confidence,medicines[],detected}` |
| GET | /system/status | admin | Health of MongoDB, AI service, Socket.IO, Cloudinary, SMTP |
| POST | /system/reset-demo | admin | Reload the demo clinic (only when `ALLOW_DEMO_RESET=true`) |
| GET | /health (no `/api` prefix: `/api/health`) | public | `{status:"ok"}` for uptime checks |

## Python AI service (called only by Express)
| Method | Path | Purpose |
|---|---|---|
| GET | /health | OCR engine name, model accuracy, knowledge-base size |
| POST | /predict | Symptom checker: same body as `/api/ai/symptom-check` |
| POST | /ocr | multipart `file` + `binarise` → OCR result |
| GET | /docs | Swagger UI to try the endpoints in the browser |

## Real-time events (Socket.IO)
| Event | Payload | Sent to |
|---|---|---|
| `notification:new` | AppNotification | the user (`user:<id>` room) |
| `queue:updated` | `{doctorId}` | everyone (waiting-room screens, doctors, reception) |
| `appointments:changed` | `{appointmentId, doctorId, patientId}` | involved users + staff |
| `lab:changed`, `invoices:changed`, `records:changed`, `settings:changed`, `doctors:changed`, `patients:changed` | small objects | every open screen (each page re-fetches what it shows) |

The browser connects with `io(VITE_SOCKET_URL, { auth: { token } })`; the server verifies the JWT and joins the socket to the rooms `user:<userId>` and `role:<role>`.
