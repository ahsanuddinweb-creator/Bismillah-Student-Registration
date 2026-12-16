# Bismillah Computer Student Registration

A separate, admin-only student registration system for BISMILLAH COMPUTER.
This project is independent from the Certificate System and must use a new Google Spreadsheet.

## Features
- Admin-only login
- Register students and generate unique Registration IDs
- Search, view and edit student records
- Separate Google Sheet database created by setup
- No public student application form

## Deploy with Google Apps Script (free quotas apply)
1. Open [Google Apps Script](https://script.google.com/) and create a **new standalone project** named "Bismillah Computer Student Registration".
2. Copy `Code.gs` from this repository into the Apps Script editor.
3. Add an HTML file named **Index** and copy `Index.html` into it.
4. Run `setupSystem()` once and approve the requested Google permissions. This creates a new spreadsheet named **Bismillah Computer Student Database**. It does not access the Certificate System spreadsheet.
5. Copy `TrainingManagement.gs` into the same Apps Script project. Deploying a new version will add the Training Management backend.
6. Add an HTML file named **Training** and copy `Training.html` into it. The training admin page will open at the same Web App URL with `?page=training`.
7. After admin login, click **Setup Sheets** once. It creates attendance, 90-day course plan, 30-day optional AI plan, weekly/monthly/final exam, AI assessment, settings, dashboard and result tabs inside the Student Database. Existing student rows remain in place.
8. Open **Project Settings → Script properties → Add script property**:
   - Property: `ADMIN_PASSWORD`
   - Value: set your chosen admin password privately.
   Never commit the password to this public repository.
9. Deploy → New deployment → Web app:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Open the generated Web app URL. The login screen is for the admin only.

## Important security notes
- Do not make the student spreadsheet public or share it with students.
- Keep the Apps Script project and spreadsheet access limited to the owner.
- The login session expires after 6 hours. Logging out invalidates the session token.
- The public website/repository contains no student records and no password.
- Use only necessary student details. Avoid collecting NID, birth certificate numbers, or other sensitive information unless legally necessary.
- Apps Script and Sheets have free usage quotas and Google may enforce limits.

## Files
- `Code.gs`: server-side Apps Script functions
- `Index.html`: responsive admin dashboard
