---
name: MedTrack auth model
description: How login/identity works in MedTrack — shared role accounts, not per-patient logins.
---

MedTrack uses two seeded accounts: `doctor` (role "doctor") and `patient` (role "patient") — not one login per real patient. When logged in as "patient", the UI shows a patient-picker dropdown (see `patient-view.tsx`) so the single patient account can act as/view any patient record.

**Why:** the app models a hospital demo where many patients need a way to log in without provisioning real per-user accounts; a shared patient identity + selector was the simplest way to demo the patient POV.

**How to apply:** any new patient-facing feature (chat, notifications, records) must work through this "pick who you are" pattern rather than assuming `req.session.userId` maps 1:1 to a patient record. Also relevant when explaining login credentials to the user — there are exactly two demo accounts, seeded via `POST /api/auth/seed`.
