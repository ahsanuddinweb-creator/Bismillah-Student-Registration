/**
 * BISMILLAH COMPUTER - Training Management
 * Additive module. Uses STUDENT_DATABASE_ID only; never accesses Certificate DB.
 * Requires existing requireAdmin_(), getSheet_(), clean_(), CONFIG from Code.gs.
 */
const TRAINING = {
  sheets: {
    attendance: "Daily Attendance",
    course: "Course Plan",
    aiPlan: "AI Class Plan",
    weekly: "Weekly Exam",
    monthly: "Monthly Exam",
    final: "Final Exam",
    ai: "AI Optional",
    aiExams: "AI Exams",
    results: "Result Sheet",
    settings: "Settings",
    dashboard: "Dashboard"
  },
  attendanceHeaders: ["Date","Registration ID","Day Number","Track","Status","Class Topic","Teacher Note","Recorded At"],
  courseHeaders: ["Day Number","Date","Track","Class Topic","Learning Objective","Practical Task","Homework","Completed","Teacher Note"],
  examHeaders: ["Date","Registration ID","Exam Type","Assessment Name","Component","Full Marks","Obtained Marks","Teacher Note","Recorded At"],
  aiHeaders: ["Registration ID","Participation","AI Start Date","AI End Date","AI Attendance /10","Practical /30","Assignment /20","Project /30","Final AI Assessment /10","AI Total /100","AI Grade","AI Certificate Record","Notes","Updated At"],
  resultHeaders: ["Registration ID","Student Name","Attendance /10","Weekly /20","Monthly /30","Final /40","Main Total /100","Percentage","Grade","Main Result","AI Participation","AI Attendance /10","AI Practical /30","AI Assignment /20","AI Project /30","AI Final /10","AI Total /100","AI Grade","Updated At"],
  settingsHeaders: ["Setting","Value","Description"]
};

function trainingDb_() {
  const id = PropertiesService.getScriptProperties().getProperty("STUDENT_DATABASE_ID");
  if (!id) throw new Error("Student Database পাওয়া যায়নি। আগে setupSystem() চালান।");
  return SpreadsheetApp.openById(id);
}

function setupTrainingManagement(token) {
  requireAdmin_(token);
  return setupTrainingManagement_();
}

/** Run once from Apps Script editor only if needed; admin web action uses setupTrainingManagement(token). */
function setupTrainingManagement_() {
  const ss = trainingDb_();
  const definitions = [
    [TRAINING.sheets.attendance, TRAINING.attendanceHeaders],
    [TRAINING.sheets.course, TRAINING.courseHeaders],
    [TRAINING.sheets.aiPlan, TRAINING.courseHeaders],
    [TRAINING.sheets.weekly, TRAINING.examHeaders],
    [TRAINING.sheets.monthly, TRAINING.examHeaders],
    [TRAINING.sheets.final, TRAINING.examHeaders],
    [TRAINING.sheets.ai, TRAINING.aiHeaders],
    [TRAINING.sheets.aiExams, TRAINING.examHeaders],
    [TRAINING.sheets.results, TRAINING.resultHeaders],
    [TRAINING.sheets.settings, TRAINING.settingsHeaders],
    [TRAINING.sheets.dashboard, ["Metric","Value"]]
  ];
  definitions.forEach(([name, headers]) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1,1,1,headers.length).setValues([headers]);
      sh.setFrozenRows(1);
      sh.getRange(1,1,1,headers.length).setFontWeight("bold").setBackground("#0F766E").setFontColor("#FFFFFF");
      sh.autoResizeColumns(1, headers.length);
    } else {
      const current = sh.getRange(1,1,1,Math.max(sh.getLastColumn(),headers.length)).getDisplayValues()[0];
      headers.forEach((h,i) => {
        if (!current[i]) sh.getRange(1,i+1).setValue(h);
      });
    }
  });

  const settings = ss.getSheetByName(TRAINING.sheets.settings);
  if (settings.getLastRow() < 2) {
    settings.getRange(2,1,7,3).setValues([
      ["MAIN_PASS_MARK",40,"মূল কোর্সের পাস নম্বর (১০০-এর মধ্যে)"],
      ["WEEKLY_EXAM_COUNT",12,"প্রস্তাবিত সাপ্তাহিক পরীক্ষা সংখ্যা; প্রয়োজনমতো পরিবর্তন করুন"],
      ["MAIN_ATTENDANCE_WEIGHT",10,"মূল কোর্স উপস্থিতির ওজন"],
      ["MAIN_WEEKLY_WEIGHT",20,"সাপ্তাহিক পরীক্ষার ওজন"],
      ["MAIN_MONTHLY_WEIGHT",30,"মাসিক পরীক্ষার ওজন"],
      ["MAIN_FINAL_WEIGHT",40,"ফাইনাল পরীক্ষার ওজন"],
      ["AI_OPTIONAL_MAX",100,"ঐচ্ছিক AI ফলাফল; মূল ফলাফলে যোগ হবে না"],
      ["MONTHLY_EXAM_COUNT",3,"প্রতি মাসে একটি করে মোট ৩টি মাসিক পরীক্ষা"]
    ]);
  }

  const course = ss.getSheetByName(TRAINING.sheets.course);
  if (course.getLastRow() < 2) {
    const rows = [];
    for (let d=1; d<=90; d++) rows.push([d,"","MAIN","","","","","No",""]);
    course.getRange(2,1,rows.length,TRAINING.courseHeaders.length).setValues(rows);
  }
  const aiPlan = ss.getSheetByName(TRAINING.sheets.aiPlan);
  if (aiPlan.getLastRow() < 2) {
    const rows = [];
    for (let d=91; d<=120; d++) rows.push([d,"","AI","","","","","No",""]);
    aiPlan.getRange(2,1,rows.length,TRAINING.courseHeaders.length).setValues(rows);
  }
  refreshTrainingResults_();
  return {success:true, spreadsheetUrl:ss.getUrl(), sheets:definitions.map(x=>x[0])};
}

function trainingStudentIds_() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2,1,last-1,2).getDisplayValues()
    .filter(r => r[0] && r[1])
    .map(r => ({id:r[0],name:r[1]}));
}

function recordAttendance(token, entry) {
  requireAdmin_(token);
  entry = entry || {};
  const id = clean_(entry.registrationId,60);
  const track = clean_(entry.track,10).toUpperCase();
  const status = clean_(entry.status,20);
  const day = Number(entry.dayNumber);
  const date = clean_(entry.date,20);
  if (!id || !date || !["MAIN","AI"].includes(track) || !["Present","Absent","Late","Leave"].includes(status)) {
    throw new Error("তারিখ, Registration ID, Track ও সঠিক উপস্থিতির অবস্থা দিন।");
  }
  if (!trainingStudentIds_().some(s=>s.id===id)) throw new Error("শিক্ষার্থী পাওয়া যায়নি।");
  const sh = trainingDb_().getSheetByName(TRAINING.sheets.attendance);
  const topic = clean_(entry.topic,200);
  const note = clean_(entry.note,300);
  const row = [date,id,day || "",track,status,topic,note,new Date()];
  const last=sh.getLastRow();
  if(last>=2){
    const data=sh.getRange(2,1,last-1,4).getDisplayValues();
    const idx=data.findIndex(r=>r[0]===date && r[1]===id && r[3]===track);
    if(idx>=0) sh.getRange(idx+2,1,1,row.length).setValues([row]);
    else sh.appendRow(row);
  } else sh.appendRow(row);
  refreshTrainingResults_();
  return {success:true};
}

function recordTrainingExam(token, entry) {
  requireAdmin_(token);
  entry=entry||{};
  const id=clean_(entry.registrationId,60);
  const type=clean_(entry.examType,20).toUpperCase();
  const name=clean_(entry.assessmentName,120);
  const component=clean_(entry.component,80);
  const full=Number(entry.fullMarks), obtained=Number(entry.obtainedMarks);
  const date=clean_(entry.date,20);
  if(!id || !date || !name || !["WEEKLY","MONTHLY","FINAL","AI"].includes(type) ||
     !Number.isFinite(full) || full<=0 || !Number.isFinite(obtained) || obtained<0 || obtained>full) {
    throw new Error("পরীক্ষার তথ্য ও নম্বর সঠিকভাবে দিন।");
  }
  if(!trainingStudentIds_().some(s=>s.id===id)) throw new Error("শিক্ষার্থী পাওয়া যায়নি।");
  const sheetName=type==="WEEKLY"?TRAINING.sheets.weekly:type==="MONTHLY"?TRAINING.sheets.monthly:type==="FINAL"?TRAINING.sheets.final:TRAINING.sheets.aiExams;
  trainingDb_().getSheetByName(sheetName).appendRow([date,id,type,name,component,full,obtained,clean_(entry.note,300),new Date()]);
  refreshTrainingResults_();
  return {success:true};
}

function setAiParticipation(token, entry) {
  requireAdmin_(token);
  entry=entry||{};
  const id=clean_(entry.registrationId,60);
  const participation=clean_(entry.participation,30);
  if(!id || !["Enrolled","Not Interested","Completed"].includes(participation)) throw new Error("শিক্ষার্থী ও AI অংশগ্রহণের অবস্থা নির্বাচন করুন।");
  if(!trainingStudentIds_().some(s=>s.id===id)) throw new Error("শিক্ষার্থী পাওয়া যায়নি।");
  const sh=trainingDb_().getSheetByName(TRAINING.sheets.ai);
  const last=sh.getLastRow();
  const ids=last>=2?sh.getRange(2,1,last-1,1).getDisplayValues().flat():[];
  const row=[id,participation,clean_(entry.startDate,20),clean_(entry.endDate,20),"","","","","","","",clean_(entry.certificateRecord,100),clean_(entry.notes,300),new Date()];
  const idx=ids.indexOf(id);
  if(idx>=0) sh.getRange(idx+2,1,1,row.length).setValues([row]);
  else sh.appendRow(row);
  refreshTrainingResults_();
  return {success:true};
}

function averagePercent_(rows, predicate) {
  const selected=rows.filter(predicate);
  if(!selected.length) return 0;
  const valid=selected.filter(r=>Number(r[5])>0 && Number(r[6])>=0);
  if(!valid.length) return 0;
  return valid.reduce((sum,r)=>sum+(Number(r[6])/Number(r[5])*100),0)/valid.length;
}
function weightedComponent_(rows, component, weight) {
  const found=rows.filter(r=>String(r[4]).toLowerCase()===component.toLowerCase());
  return found.length ? found.reduce((s,r)=>s+(Number(r[6])/Number(r[5])*100),0)/found.length*weight/100 : 0;
}
function gradeFor_(mark) {
  if(mark>=80)return "A+";
  if(mark>=70)return "A";
  if(mark>=60)return "A-";
  if(mark>=50)return "B";
  if(mark>=40)return "C";
  if(mark>=33)return "D";
  return "F";
}

function refreshTrainingResults(token) {
  requireAdmin_(token);
  return refreshTrainingResults_();
}
function refreshTrainingResults_() {
  const ss=trainingDb_();
  const students=trainingStudentIds_();
  const attSh=ss.getSheetByName(TRAINING.sheets.attendance);
  const weeklySh=ss.getSheetByName(TRAINING.sheets.weekly);
  const monthlySh=ss.getSheetByName(TRAINING.sheets.monthly);
  const finalSh=ss.getSheetByName(TRAINING.sheets.final);
  const aiSh=ss.getSheetByName(TRAINING.sheets.ai);
  const resultSh=ss.getSheetByName(TRAINING.sheets.results);
  const read=sh=>sh.getLastRow()<2?[]:sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getValues();
  const attendance=read(attSh), weekly=read(weeklySh), monthly=read(monthlySh), finals=read(finalSh), aiRows=read(aiSh);
  const settings=ss.getSheetByName(TRAINING.sheets.settings);
  const settingRows=settings.getLastRow()<2?[]:settings.getRange(2,1,settings.getLastRow()-1,2).getValues();
  const setting=Object.fromEntries(settingRows.map(r=>[String(r[0]),Number(r[1])]));
  const passMark=Number.isFinite(setting.MAIN_PASS_MARK)?setting.MAIN_PASS_MARK:40;
  const out=students.map(s=>{
    const a=attendance.filter(r=>String(r[1])===s.id && String(r[3])==="MAIN");
    const attended=a.reduce((sum,r)=>sum+(r[4]==="Present"?1:r[4]==="Late"?0.5:0),0);
    const attendanceMark=attended/90*10;
    const w=weekly.filter(r=>String(r[1])===s.id);
    const m=monthly.filter(r=>String(r[1])===s.id);
    const f=finals.filter(r=>String(r[1])===s.id);
    const weeklyMark=averagePercent_(w,()=>true)*0.20;
    const monthlyMark=averagePercent_(m,()=>true)*0.30;
    const finalFull=f.reduce((sum,r)=>sum+Number(r[5]||0),0);
    const finalObt=f.reduce((sum,r)=>sum+Number(r[6]||0),0);
    const finalMark=finalFull?finalObt/finalFull*40:0;
    const total=attendanceMark+weeklyMark+monthlyMark+finalMark;
    const ai=aiRows.find(r=>String(r[0])===s.id);
    const aiPart=ai?String(ai[1]):"Not Participated";
    const aiAtt=attendance.filter(r=>String(r[1])===s.id && String(r[3])==="AI");
    const aiAttendance=aiPart==="Not Interested"||aiPart==="Not Participated"?0:aiAtt.reduce((sum,r)=>sum+(r[4]==="Present"?1:r[4]==="Late"?0.5:0),0)/30*10;
    const aiExamRows=read(ss.getSheetByName(TRAINING.sheets.aiExams)).filter(r=>String(r[1])===s.id);
    const aiPractical=weightedComponent_(aiExamRows,"Practical Task",30);
    const aiAssignment=weightedComponent_(aiExamRows,"Assignment",20);
    const aiProject=weightedComponent_(aiExamRows,"AI Project",30);
    const aiFinal=weightedComponent_(aiExamRows,"Final AI Assessment",10);
    const aiTotal=aiPart==="Not Interested"||aiPart==="Not Participated"?0:aiAttendance+aiPractical+aiAssignment+aiProject+aiFinal;
    const requiredWeekly=Number.isFinite(setting.WEEKLY_EXAM_COUNT)?setting.WEEKLY_EXAM_COUNT:12;
    const requiredMonthly=Number.isFinite(setting.MONTHLY_EXAM_COUNT)?setting.MONTHLY_EXAM_COUNT:3;
    const complete=a.length>=90 && w.length>=requiredWeekly && m.length>=requiredMonthly && f.length>0;
    const mainResult=complete?(total>=passMark?"Pass":"Fail"):(a.length||w.length||m.length||f.length?"In Progress":"Not Started");
    return [s.id,s.name,round2_(attendanceMark),round2_(weeklyMark),round2_(monthlyMark),round2_(finalMark),round2_(total),round2_(total)+"%",gradeFor_(total),mainResult,aiPart,round2_(aiAttendance),round2_(aiPractical),round2_(aiAssignment),round2_(aiProject),round2_(aiFinal),aiPart==="Not Interested"||aiPart==="Not Participated"?"":round2_(aiTotal),aiPart==="Not Interested"||aiPart==="Not Participated"?"":gradeFor_(aiTotal),new Date()];
  });
  if(resultSh.getLastRow()>1) resultSh.getRange(2,1,resultSh.getLastRow()-1,TRAINING.resultHeaders.length).clearContent();
  if(out.length) resultSh.getRange(2,1,out.length,TRAINING.resultHeaders.length).setValues(out);
  return {success:true,students:out.length};
}
function round2_(n){return Math.round((Number(n)||0)*100)/100;}

function getTrainingOverview(token) {
  requireAdmin_(token);
  const ss=trainingDb_();
  const students=trainingStudentIds_();
  const att=ss.getSheetByName(TRAINING.sheets.attendance);
  const exams=[TRAINING.sheets.weekly,TRAINING.sheets.monthly,TRAINING.sheets.final,TRAINING.sheets.aiExams].map(n=>ss.getSheetByName(n));
  const ai=ss.getSheetByName(TRAINING.sheets.ai);
  const count=sh=>Math.max(0,sh.getLastRow()-1);
  return {totalStudents:students.length,attendanceEntries:count(att),examEntries:exams.reduce((s,x)=>s+count(x),0),aiParticipants:ai.getLastRow()<2?0:ai.getRange(2,2,ai.getLastRow()-1,1).getDisplayValues().flat().filter(x=>x==="Enrolled"||x==="Completed").length};
}

function getTrainingStudents(token) {
  requireAdmin_(token);
  return trainingStudentIds_();
}


function getTrainingResults(token) {
  requireAdmin_(token);
  const sh=trainingDb_().getSheetByName(TRAINING.sheets.results);
  if(sh.getLastRow()<2) return [];
  return sh.getRange(2,1,sh.getLastRow()-1,TRAINING.resultHeaders.length).getDisplayValues();
}
