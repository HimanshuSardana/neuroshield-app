# Caregiver/Patient dual-dashboard + pairing + test tracking

Created: 2026-08-21T21:01:26.054Z

## Tasks

- [x] Backend: add pairing_code to users, create patient_links + test_sessions tables in schema.ts
- [x] Backend: generate unique pairing code on register + lazy-generate in /me
- [x] Backend: auth middleware (JWT bearer) + /me, /patients, /patients/link, /patients/:id, /tests routes
- [x] Backend: migration SQL + journal entry + apply to capstone.db
- [x] Mobile lib/api.ts: auth token header, pairingCode on User, getMe/getPatients/linkPatient/getPatient/recordTest
- [x] Mobile AuthContext: inject token into api on load/login/logout
- [x] Mobile: role-aware main index (patient vs CaregiverDashboard)
- [x] Mobile: CaregiverDashboard (patient list + Add Patient + empty/loading states)
- [x] Mobile: patients/[id] detail (last test date + recent tests)
- [x] Mobile: patients/add (pairing code input + link)
- [x] Mobile: profile pairing-code section with QR bottom sheet (patients only)
- [x] Mobile: record test on Start in devices/[id] session
- [x] Mobile: hide Devices tab for caregivers in (main) layout
- [ ] Typecheck backend + mobile, apply migration, verify

---
*Last updated: 2026-08-21T21:13:59.742Z*
