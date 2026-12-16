/**
 * BISMILLAH COMPUTER - Student Registration System
 * Google Apps Script backend. No certificate-system dependencies.
 *
 * First-time setup:
 * 1. Run setupSystem() once from the Apps Script editor.
 * 2. In Project Settings > Script properties, add ADMIN_PASSWORD.
 * 3. Deploy as Web app: Execute as Me; access: Anyone.
 */
const CONFIG = {
  SHEET_NAME: "Students",
  HEADERS: [
    "Registration ID", "Student Name", "Father/Guardian Name",
    "Phone", "Address", "Education", "Course", "Duration",
    "Notes", "Status", "Created At", "Updated At",
    "Date of Birth", "Gender", "Birth Registration No", "Nationality",
    "Email", "Mother Name", "Guardian Phone", "Occupation",
    "Permanent Address", "Admission Date", "Emergency Phone"
  ],
  SESSION_SECONDS: 21600
};

function setupSystem() {
  const props = PropertiesService.getScriptProperties();
  let spreadsheetId = props.getProperty("STUDENT_DATABASE_ID");
  let ss;

  if (spreadsheetId) {
    ss = SpreadsheetApp.openById(spreadsheetId);
  } else {
    ss = SpreadsheetApp.create("Bismillah Computer Student Database");
    spreadsheetId = ss.getId();
    props.setProperty("STUDENT_DATABASE_ID", spreadsheetId);
  }

  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, CONFIG.HEADERS.length).setValues([CONFIG.HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, CONFIG.HEADERS.length).setFontWeight("bold");
  }

  // Add new columns safely; existing student records and columns remain unchanged.
  const existingHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), CONFIG.HEADERS.length)).getDisplayValues()[0];
  CONFIG.HEADERS.forEach((header, i) => {
    if (existingHeaders[i] !== header) sheet.getRange(1, i + 1).setValue(header);
  });
  sheet.setFrozenRows(1);

  const adminPassword = props.getProperty("ADMIN_PASSWORD");
  Logger.log("Student database ready: " + ss.getUrl());
  Logger.log(adminPassword
    ? "Admin password property is configured."
    : "IMPORTANT: Add ADMIN_PASSWORD in Project Settings > Script properties.");
  return ss.getUrl();
}

function doGet(e) {
  const page = e && e.parameter && e.parameter.page === "training" ? "Training" : "Index";
  const title = page === "Training" ? "Bismillah Computer | Training Management" : "Bismillah Computer | Student Registration";
  return HtmlService.createHtmlOutputFromFile(page)
    .setTitle(title)
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function login(password) {
  const expected = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  if (!expected) throw new Error("Admin password সেট করা হয়নি। Apps Script Project Settings থেকে ADMIN_PASSWORD যোগ করুন।");
  if (String(password || "") !== expected) throw new Error("ভুল পাসওয়ার্ড।");

  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put("student_admin_" + token, "1", CONFIG.SESSION_SECONDS);
  return { token: token, expiresIn: CONFIG.SESSION_SECONDS };
}

function logout(token) {
  if (token) CacheService.getScriptCache().remove("student_admin_" + token);
  return true;
}

function requireAdmin_(token) {
  if (!token || CacheService.getScriptCache().get("student_admin_" + token) !== "1") {
    throw new Error("সেশন শেষ হয়েছে। আবার Login করুন।");
  }
}

function getSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty("STUDENT_DATABASE_ID");
  if (!id) throw new Error("প্রথমে setupSystem() চালান।");
  const sheet = SpreadsheetApp.openById(id).getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error("Students শিট পাওয়া যায়নি।");
  return sheet;
}

function clean_(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

function createStudent(token, input) {
  requireAdmin_(token);
  input = input || {};
  const studentName = clean_(input.name, 100);
  const phone = clean_(input.phone, 30);
  const course = clean_(input.course, 100);
  if (!studentName || !phone || !course) {
    throw new Error("শিক্ষার্থীর নাম, মোবাইল নম্বর ও কোর্স আবশ্যক।");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_();
    const id = "BCSR-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd") +
      "-" + Utilities.getUuid().slice(0, 6).toUpperCase();
    const now = new Date();
    sheet.appendRow([
      id, studentName, clean_(input.guardian, 100), phone,
      clean_(input.address, 300), clean_(input.education, 100),
      course, clean_(input.duration, 50), clean_(input.notes, 500),
      "Pending", now, now,
      clean_(input.dob, 20), clean_(input.gender, 30),
      clean_(input.birthRegNo, 30), clean_(input.nationality, 50),
      clean_(input.email, 120), clean_(input.mother, 100),
      clean_(input.guardianPhone, 30), clean_(input.occupation, 80),
      clean_(input.permanentAddress, 300), clean_(input.admissionDate, 20),
      clean_(input.emergencyPhone, 30)
    ]);
    return { success: true, registrationId: id };
  } finally {
    lock.releaseLock();
  }
}

function listStudents(token, searchText) {
  requireAdmin_(token);
  const sheet = getSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const rows = sheet.getRange(2, 1, last - 1, CONFIG.HEADERS.length).getValues();
  const q = clean_(searchText, 100).toLowerCase();
  return rows.reverse().filter(row => !q || row.slice(0, 10).join(" ").toLowerCase().includes(q))
    .slice(0, 500).map(row => ({
      id: String(row[0]), name: String(row[1]), guardian: String(row[2]),
      phone: String(row[3]), address: String(row[4]), education: String(row[5]),
      course: String(row[6]), duration: String(row[7]), notes: String(row[8]),
      status: String(row[9]), dob: String(row[12] || ""), gender: String(row[13] || ""), birthRegNo: String(row[14] || ""), nationality: String(row[15] || ""), email: String(row[16] || ""), mother: String(row[17] || ""), guardianPhone: String(row[18] || ""), occupation: String(row[19] || ""), permanentAddress: String(row[20] || ""), admissionDate: String(row[21] || ""), emergencyPhone: String(row[22] || "")
    }));
}

function updateStudent(token, id, input) {
  requireAdmin_(token);
  const sheet = getSheet_();
  const last = sheet.getLastRow();
  if (last < 2) throw new Error("কোনো Registration পাওয়া যায়নি।");
  const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues().flat();
  const index = ids.indexOf(String(id));
  if (index < 0) throw new Error("Registration ID পাওয়া যায়নি।");

  input = input || {};
  const rowNumber = index + 2;
  const old = sheet.getRange(rowNumber, 1, 1, CONFIG.HEADERS.length).getValues()[0];
  const name = clean_(input.name, 100);
  const phone = clean_(input.phone, 30);
  const course = clean_(input.course, 100);
  if (!name || !phone || !course) throw new Error("নাম, মোবাইল নম্বর ও কোর্স আবশ্যক।");

  old[1] = name;
  old[2] = clean_(input.guardian, 100);
  old[3] = phone;
  old[4] = clean_(input.address, 300);
  old[5] = clean_(input.education, 100);
  old[6] = course;
  old[7] = clean_(input.duration, 50);
  old[8] = clean_(input.notes, 500);
  old[9] = clean_(input.status, 30) || "Pending";
  old[11] = new Date();
  old[12] = clean_(input.dob, 20);
  old[13] = clean_(input.gender, 30);
  old[14] = clean_(input.birthRegNo, 30);
  old[15] = clean_(input.nationality, 50);
  old[16] = clean_(input.email, 120);
  old[17] = clean_(input.mother, 100);
  old[18] = clean_(input.guardianPhone, 30);
  old[19] = clean_(input.occupation, 80);
  old[20] = clean_(input.permanentAddress, 300);
  old[21] = clean_(input.admissionDate, 20);
  old[22] = clean_(input.emergencyPhone, 30);
  sheet.getRange(rowNumber, 1, 1, CONFIG.HEADERS.length).setValues([old]);
  return { success: true };
}
