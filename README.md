# BISMILLAH COMPUTER — Student Management

Bangla-first student administration app for BISMILLAH COMPUTER.

## Architecture
- Static frontend: `public/`
- Backend: Netlify Functions in `netlify/functions/`
- Database: existing private Google Spreadsheet through Google Sheets API
- Certificate creation and verification remain in the separate Certificate System. This application does not issue certificates.

## Public and admin access
The public homepage only explains that admission must be completed in person. There is no public self-registration. Admin login is available at `/admin`. Protected API routes require a signed, HttpOnly session cookie. Never store admin credentials in browser code or localStorage.

## Netlify environment variables
Set these in the new Netlify project, scoped to **Functions**:
- `ADMIN_PASSWORD`: a strong private admin password.
- `SESSION_SECRET`: a random secret of at least 32 characters.
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`: service-account email.
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`: service-account PEM private key. Preserve newlines or use escaped `\\n`.
- `STUDENT_SPREADSHEET_ID`: existing student database ID: `1uMuN5RsMD07JXdDuaqJ3aGeHTvAV3rDTLZBcwBFgz1E`.

Share the existing spreadsheet with the service-account email as Editor. Do not make the sheet public. Never commit credentials or put them in frontend code. Netlify Functions read secrets server-side only.

## Existing student data
The `Students` tab uses columns A:L:
Registration ID, Student Name, Father/Guardian Name, Phone, Address, Education, Course, Duration, Notes, Status, Created At, Updated At.

The app reads existing rows and appends new rows. Do not delete, clear, reorder, or overwrite existing records.

## Local development
Install dependencies with `npm install`, configure the environment variables in a local ignored `.env` file, then run `npx netlify dev`. Use test data during development.

## Netlify setup
Connect this repository to the separate Netlify project `bismillah-student-management` and use branch `feature/netlify-student-management` for preview review. Publish directory: `public`. Functions directory: `netlify/functions`. No production deployment is authorized by this branch.

## Current implementation scope
- Public in-person admission notice
- Admin login with signed HttpOnly session
- Admin student list and search
- Add student with Registration ID format `BCSR-YYYYMMDD-XXXXXX`
- Google Sheets server-side read/append API

Student edit/status changes, full registration print form, attendance, exams, course plans and results are next implementation stages. Do not use the older Apps Script UI as the Netlify app.
