'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const sessions = new Map();

// ---------- helpers ----------
function todayStr(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
const uid = (p) => p + '_' + crypto.randomBytes(6).toString('hex');
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(String(pw), salt, 64).toString('hex') };
}
function verifyPassword(pw, user) {
  try {
    const h = crypto.scryptSync(String(pw), user.salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(user.passwordHash));
  } catch { return false; }
}

// ---------- seed ----------
function seed() {
  const t = todayStr(0);
  const mkUser = (name, email, role, pw, extra = {}) => {
    const { salt, hash } = hashPassword(pw);
    return { id: uid('usr'), name, email, role, salt, passwordHash: hash, ...extra };
  };
  const firstNames = ['Aarav','Ananya','Arjun','Diya','Kabir','Meera','Rohan','Sana','Vihaan','Ishita','Aditya','Kavya','Reyansh','Aisha','Dev','Priya','Yusuf','Naina','Karan','Zoya','Manav','Riya','Imran','Tara','Nikhil','Farhan','Shruti','Ayaan','Neha','Varun','Heena','Sameer','Pooja','Rahul','Anjali','Omar','Kajal','Vivek','Simran','Armaan','Divya','Harsh','Marium','Sahil','Gauri','Bilal','Chhavi','Ritesh','Noor'];
  const lastNames = ['Sharma','Khan','Verma','Singh','Gupta','Ahmed','Yadav','Mishra','Chaudhary','Ali','Tiwari','Raza','Chauhan','Ansari','Pandey','Malik'];
  const classes = [['5','A'],['6','A'],['7','A'],['8','A'],['9','A'],['10','A']];
  const routes = [
    { id:'route_1', name:'Route 1 — Civil Lines', busNo:'UP-21-BT-4521', driver:'Ramesh Kumar', driverPhone:'9812345670', driverId:'drv_1', startPoint:'Civil Lines', endPoint:'Khan Sir\'s AI Academy', fee:1200 },
    { id:'route_2', name:'Route 2 — Station Road', busNo:'UP-21-BT-4522', driver:'Suresh Pal', driverPhone:'9812345671', driverId:'drv_2', startPoint:'Station Road', endPoint:'Khan Sir\'s AI Academy', fee:1000 },
    { id:'route_3', name:'Route 3 — Gandhi Nagar', busNo:'UP-21-BT-4523', driver:'Mohd Salim', driverPhone:'9812345672', driverId:'drv_3', startPoint:'Gandhi Nagar', endPoint:'Khan Sir\'s AI Academy', fee:900 },
  ];
  const drivers = routes.map((r, i) => ({ id:'drv_' + (i + 1), name:r.driver, phone:r.driverPhone,
    licenseNo:'UP21-201' + (5 + i) + '-00' + (1234 + i), status:'active', routeId:r.id, busNo:r.busNo,
    tokenHash:'', tokenCreatedAt:'', lastLocation:null, sharing:false }));
  const students = firstNames.map((fn, i) => {
    const [cn, sec] = classes[i % classes.length];
    const ln = lastNames[i % lastNames.length];
    return {
      id: 'stu_' + (i + 1), admissionNo: 'KS2026' + String(1001 + i), studentCode: 'STU-' + String(i + 1).padStart(3, '0'), name: fn + ' ' + ln,
      className: cn, section: sec, roll: String(Math.floor(i / classes.length) + 1),
      dob: `${2016 - Number(cn) + 5}-0${(i % 9) + 1}-1${i % 9}`, gender: i % 2 ? 'Female' : 'Male',
      parentName: (i % 2 ? 'Mrs. ' : 'Mr. ') + ln, parentPhone: '98' + String(10000000 + i * 137).slice(0, 8),
      parentEmail: 'parent' + (i + 1) + '@example.com', address: 'Moradabad, Uttar Pradesh',
      udise: '0907' + String(1000000 + i * 11), transportRouteId: i % 3 === 0 ? routes[i % 3].id : '',
      status: 'Active', admissionDate: todayStr(-120 - i)
    };
  });
  const staffData = [
    ['Danish Khan','Admin','Director',''],['Fatima Noor','Teacher','Senior Teacher','Mathematics'],
    ['Rajesh Kumar','Teacher','Teacher','Science'],['Priya Singh','Teacher','Teacher','English'],
    ['Imran Sheikh','Teacher','Teacher','Social Science'],['Sunita Devi','Teacher','Teacher','Hindi'],
    ['Amit Verma','Teacher','Teacher','Computer'],['Kavita Rani','Accountant','Accounts Head',''],
    ['Mohd Arif','Staff','Transport In-charge',''],['Rekha Gupta','Staff','Librarian',''],
    ['Sanjay Pal','Staff','Office Assistant',''],['Nazia Bano','Teacher','Teacher','Urdu'],
  ];
  const staff = staffData.map((s, i) => ({
    id: 'stf_' + (i + 1), name: s[0], dept: s[1], designation: s[2], subject: s[3],
    phone: '97' + String(20000000 + i * 211).slice(0, 8), email: s[0].toLowerCase().replace(/[^a-z]+/g, '.') + '@khansirai.cloud',
    joiningDate: todayStr(-400 + i * 17), salary: 28000 + i * 2500, status: 'Active'
  }));
  const feeHeads = [
    { id:'fh_1', name:'Tuition Fee', amount:2500, frequency:'Monthly' },
    { id:'fh_2', name:'Admission Fee', amount:5000, frequency:'One-time' },
    { id:'fh_3', name:'Exam Fee', amount:800, frequency:'Term' },
    { id:'fh_4', name:'Transport Fee', amount:1200, frequency:'Monthly' },
    { id:'fh_5', name:'Computer / AI Lab Fee', amount:600, frequency:'Monthly' },
    { id:'fh_6', name:'Bus Fee', amount:1200, frequency:'Monthly' },
  ];
  const feeDues = students.map((s, i) => {
    const amount = 2500 + Number(s.className) * 150 + (s.transportRouteId ? 1200 : 0) + 600;
    const paidAmount = i % 4 === 0 ? 0 : i % 4 === 1 ? amount : i % 4 === 2 ? Math.round(amount / 2) : amount;
    return { id:'due_' + (i + 1), studentId:s.id, head:'Monthly Fee — ' + t.slice(0,7), amount, penalty: i % 4 === 0 ? 200 : 0,
      dueDate: todayStr(i % 4 === 0 ? -6 : 5), paidAmount, status: paidAmount >= amount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending' };
  });
  const payments = [];
  let rcpt = 1001;
  // today's collection — several payments so dashboard/Genie show real numbers on day 1
  [1,3,7,9,13,15,19,21].forEach((idx, k) => {
    const s = students[idx]; const due = feeDues[idx];
    payments.push({ id: uid('pay'), studentId:s.id, amount: due.amount, penalty: k === 2 ? 200 : 0,
      mode: ['UPI','UPI','Cash','Card','UPI','Cash','UPI','UPI'][k], date:t, receiptNo:'RCPT-' + (rcpt++), head: due.head, note:'Monthly fee' });
  });
  [5,11,17,23,25,27].forEach((idx, k) => {
    const s = students[idx];
    payments.push({ id: uid('pay'), studentId:s.id, amount: feeDues[idx].amount, penalty:0,
      mode: k % 2 ? 'Cash' : 'UPI', date: todayStr(-1 - k), receiptNo:'RCPT-' + (rcpt++), head: feeDues[idx].head, note:'Monthly fee' });
  });
  const attendance = [];
  students.forEach((s, i) => attendance.push({ id: uid('att'), date:t, type:'student', personId:s.id, className:s.className, section:s.section,
    status: i % 11 === 0 ? 'Absent' : i % 13 === 0 ? 'Late' : 'Present' }));
  staff.forEach((s, i) => attendance.push({ id: uid('att'), date:t, type:'staff', personId:s.id, className:'', section:'',
    status: i === 8 ? 'Absent' : 'Present' }));
  // a week of past attendance for % calculations
  for (let d = 1; d <= 6; d++) students.forEach((s, i) => attendance.push({ id: uid('att'), date: todayStr(-d), type:'student',
    personId:s.id, className:s.className, section:s.section, status: (i + d) % 12 === 0 ? 'Absent' : 'Present' }));

  const enquiries = [
    ['Hamza Raza','Mohd Raza','6','New',0,'WhatsApp'],['Anvi Sharma','Rohit Sharma','5','Contacted',-1,'Walk-in'],
    ['Yash Yadav','Sunil Yadav','9','Visit',-2,'Website'],['Mariam Fatima','Abdul Fatima','7','New',-2,'Phone'],
    ['Krishna Gupta','Manoj Gupta','10','Admitted',-5,'Referral'],['Suhana Ali','Shahid Ali','8','Contacted',-3,'Instagram'],
    ['Devansh Tyagi','Alok Tyagi','6','Rejected',-9,'Walk-in'],['Iqra Noor','Faisal Noor','5','Visit',-4,'WhatsApp'],
  ].map((e, i) => ({ id:'enq_' + (i + 1), studentName:e[0], parentName:e[1], phone:'99' + String(30000000 + i * 317).slice(0,8),
    className:e[2], status:e[3], date: todayStr(e[4]), source:e[5], notes:'' }));

  const subjects = ['Mathematics','Science','English','Hindi','Social Science','Computer'];
  const teachers = ['Fatima Noor','Rajesh Kumar','Priya Singh','Sunita Devi','Imran Sheikh','Amit Verma'];
  const timetable = [];
  classes.forEach(([cn, sec]) => ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].forEach((day, di) => {
    subjects.forEach((sub, pi) => timetable.push({ id: uid('tt'), className:cn, section:sec, day, period:String(pi + 1),
      time:['08:00','08:45','09:30','10:30','11:15','12:00'][pi], subject: subjects[(pi + di) % subjects.length], teacher: teachers[(pi + di) % teachers.length] }));
  }));
  const exams = [
    { id:'ex_1', name:'Unit Test 2', className:'10', subject:'Mathematics', date: todayStr(3), maxMarks:50 },
    { id:'ex_2', name:'Unit Test 2', className:'10', subject:'Science', date: todayStr(5), maxMarks:50 },
    { id:'ex_3', name:'Half Yearly', className:'8', subject:'English', date: todayStr(9), maxMarks:100 },
    { id:'ex_4', name:'Unit Test 2', className:'6', subject:'Mathematics', date: todayStr(2), maxMarks:50 },
    { id:'ex_0', name:'Unit Test 1', className:'10', subject:'Mathematics', date: todayStr(-14), maxMarks:50 },
  ];
  const marks = [];
  students.filter(s => s.className === '10').forEach((s, i) => {
    subjects.slice(0, 5).forEach((sub, j) => marks.push({ id: uid('mrk'), examId:'ex_0', examName:'Unit Test 1',
      studentId:s.id, subject:sub, chapter: ({Mathematics:'Quadratic Equations',Science:'Light',English:'Grammar',Hindi:'Path 7','Social Science':'History',Computer:'AI Basics'})[sub] || 'General', marks: 28 + ((i * 7 + j * 5) % 21), maxMarks:50 }));
  });
  const homework = [
    { id:'hw_1', className:'10', section:'A', subject:'Mathematics', title:'Chapter 5 — Quadratic Equations, Q1–10', description:'Solve in your notebook', dueDate: todayStr(1), date:t, teacher:'Fatima Noor' },
    { id:'hw_2', className:'8', section:'A', subject:'Science', title:'Draw diagrams from the Light chapter', description:'', dueDate: todayStr(1), date:t, teacher:'Rajesh Kumar' },
    { id:'hw_3', className:'6', section:'A', subject:'English', title:'Essay: My School (150 words)', description:'', dueDate: todayStr(2), date:t, teacher:'Priya Singh' },
    { id:'hw_4', className:'5', section:'A', subject:'Hindi', title:'Chapter 7 questions and answers', description:'', dueDate: todayStr(1), date: todayStr(-1), teacher:'Sunita Devi' },
  ];
  const onlineClasses = [
    { id:'oc_1', className:'10', subject:'Mathematics', topic:'Quadratic Equations revision', date:t, time:'17:00', link:'https://meet.khansirai.cloud/class10-maths', teacher:'Fatima Noor' },
    { id:'oc_2', className:'8', subject:'Computer', topic:'AI tools introduction', date: todayStr(1), time:'16:00', link:'https://meet.khansirai.cloud/class8-ai', teacher:'Amit Verma' },
  ];
  const books = [
    ['Mathematics Class 10 (NCERT)','NCERT','9788174506344','Textbook',12],['Science Class 10 (NCERT)','NCERT','9788174506436','Textbook',10],
    ['Wings of Fire','A.P.J. Abdul Kalam','9788173711466','Biography',5],['The Discovery of India','Jawaharlal Nehru','9780143031031','History',4],
    ['English Grammar in Use','Raymond Murphy','9781108457651','Reference',8],['AI for Students','Khan Sir\'s AI Academy','-','Computer',15],
    ['Hindi Grammar','Grammar Publications','-','Reference',6],['General Knowledge 2026','Arihant','-','GK',9],
  ].map((b, i) => ({ id:'bk_' + (i + 1), title:b[0], author:b[1], isbn:b[2], category:b[3], copies:b[4], available:b[4] }));
  const issues = [
    { id:'iss_1', bookId:'bk_3', studentId:students[5].id, issueDate: todayStr(-16), dueDate: todayStr(-2), returnDate:'', fine:20, status:'Overdue' },
    { id:'iss_2', bookId:'bk_1', studentId:students[11].id, issueDate: todayStr(-4), dueDate: todayStr(10), returnDate:'', fine:0, status:'Issued' },
    { id:'iss_3', bookId:'bk_6', studentId:students[17].id, issueDate: todayStr(-1), dueDate: todayStr(13), returnDate:'', fine:0, status:'Issued' },
  ];
  issues.forEach(is => { const b = books.find(x => x.id === is.bookId); if (b) b.available = Math.max(0, b.available - 1); });
  const notices = [
    { id:'nt_1', title:'Parent-Teacher Meeting', body:'PTM is this Saturday. All parents are requested to come at 9 AM.', audience:'Parents', date:t },
    { id:'nt_2', title:'Unit Test 2 Schedule', body:'Class 10 Unit Test 2 will start soon. Please collect the timetable from your class teacher.', audience:'Students', date: todayStr(-1) },
    { id:'nt_3', title:'AI Workshop', body:'Free AI workshop for students by Khan Sir\'s AI Academy.', audience:'All', date: todayStr(-3) },
  ];
  const payroll = staff.map((s, i) => ({ id:'pr_' + (i + 1), staffId:s.id, month:t.slice(0,7), base:s.salary,
    allowances:2000, deductions:1000, net:s.salary + 1000, status: i % 3 === 0 ? 'Paid' : 'Pending', date:t }));
  const expenses = [
    { id:'exp_1', title:'Diesel — Bus Route 1', category:'Transport', amount:4500, date:t, note:'' },
    { id:'exp_2', title:'Stationery & printing', category:'Office', amount:2800, date: todayStr(-2), note:'' },
    { id:'exp_3', title:'Electricity bill', category:'Utilities', amount:12400, date: todayStr(-5), note:'' },
  ];
  const adminPw = process.env.ADMIN_PASSWORD || 'admin123';
  const users = [
    mkUser('Danish Khan', 'admin@khansirai.cloud', 'admin', adminPw),
    mkUser('Fatima Noor', 'teacher@khansirai.cloud', 'teacher', 'teacher123', { linkedStaffId:'stf_2', className:'10', section:'A' }),
    mkUser(students[1].parentName, 'parent@khansirai.cloud', 'parent', 'parent123', { linkedStudentId: students[1].id }),
    mkUser(students[1].name, 'student@khansirai.cloud', 'student', 'student123', { linkedStudentId: students[1].id }),
    mkUser('Kavita Rani (Office)', 'office@khansirai.cloud', 'office', 'office123', { linkedStaffId:'stf_8' }),
    mkUser('Danish Khan (Super Admin)', 'super@khansirai.cloud', 'super', 'super123'),
  ];
  const norm = (ph) => '+91' + String(ph).replace(/\D/g, '').slice(-10);
  const guardians = [
    { id:'grd_1', name:students[1].parentName, phone:norm(students[1].parentPhone), studentIds:[students[1].id, students[7].id],
      primaryStudentId:students[1].id, activeStudentId:students[1].id, status:'verified', optOut:false, language:'en', createdVia:'office', createdAt:t },
    { id:'grd_2', name:students[2].parentName, phone:norm(students[2].parentPhone), studentIds:[students[2].id],
      primaryStudentId:students[2].id, activeStudentId:students[2].id, status:'pending-approval', optOut:false, language:'hi', createdVia:'self', createdAt:t },
    { id:'grd_3', name:students[3].parentName, phone:norm(students[3].parentPhone), studentIds:[students[3].id],
      primaryStudentId:students[3].id, activeStudentId:students[3].id, status:'verified', optOut:false, language:'en', createdVia:'office', createdAt:t },
  ];
  const remarks = [
    { id:'rmk_1', studentId:students[1].id, teacher:'Fatima Noor', text:'Good progress in Mathematics. Keep practising word problems daily.', date:t, published:true },
    { id:'rmk_2', studentId:students[7].id, teacher:'Rajesh Kumar', text:'Science diagrams are neat. Revise the Light chapter once more.', date:todayStr(-1), published:true },
  ];
  const schools = [
    { id:'school_1', name:"Khan Sir's AI Academy", slug:'smartschool', subdomain:'smartschool.khansirai.cloud', plan:'AI-Max',
      featureFlags:{ cctvAttendance:false, aiCoach:true, doubtSolver:true, broadcast:true },
      usageCaps:{ students:500, notificationsMonthly:5000 },
      billing:{ perStudentRate:50, graceDays:7, status:'active' }, whatsappInstance:'pending setup', invoices:[], createdAt:t },
  ];
  return {
    settings: { schoolName:"Khan Sir's AI Academy", tagline:'AI Powered School ERP', theme:'#f5b301', academicYear:'2026-27', logoText:'KS',
      upiId:'', upiPayeeName:'', customDomain:'', geofenceEnabled:false, schoolLat:'', schoolLng:'', geofenceRadius:300,
      quietStart:20, quietEnd:8, dailyCap:5, smsFallbackEnabled:false, razorpayKeyId:'', aiModel:'', aiApiUrl:'', aiDailyCap:50,
      whatsappApiUrl:'', smsApiUrl:'',
      branding:{ schoolName:"Khan Sir's AI Academy", tagline:'AI Powered School ERP', logoDataUrl:'',
        primaryColor:'#0a1628', accentColor:'#f5b301' },
      addons:{ whatsapp:{enabled:false}, sms:{enabled:false}, razorpay:{enabled:false}, upi:{enabled:false},
        cctv:{enabled:false}, busGps:{enabled:true}, admissionsCrm:{enabled:true},
        customDomain:{enabled:false}, ai:{enabled:true} },
      planLimitStudents:500, notificationCapMonthly:5000, currentSchoolId:'school_1' },
    users, students, staff, enquiries, feeHeads, feeDues, payments, expenses, attendance,
    timetable, exams, marks, homework, onlineClasses, routes, books, issues, notices,
    messages: [{ id:'msg_1', channel:'WhatsApp', template:'Fee Reminder', recipientGroup:'Parents — Pending Fees',
      body:'Dear Parent, this month\'s fee is pending. Please pay at the earliest. — Khan Sir\'s AI Academy', date:t, status:'Queued (API not connected)' }],
    payroll, receiptSeq: rcpt, guardians, remarks, notifications: [], auditLog: [], schools, drivers, locationTrail: [], aiUsage: {}
  };
}

// ---------- db ----------
let db;
// One-time migration: translate old Hindi seed text in an existing DB to English.
const SEED_TRANSLATIONS = {
  'Notebook me solve karke lao': 'Solve in your notebook',
  'Light chapter ke diagram banao': 'Draw diagrams from the Light chapter',
  'Path 7 ke prashn-uttar': 'Chapter 7 questions and answers',
  'Is Saturday ko PTM hai. Sab parents subah 9 baje aayein.': 'PTM is this Saturday. All parents are requested to come at 9 AM.',
  'Class 10 ka Unit Test 2 jald shuru hoga. Timetable class teacher se lein.': 'Class 10 Unit Test 2 will start soon. Please collect the timetable from your class teacher.',
  'Khan Sir\'s AI Academy ki taraf se students ke liye free AI workshop.': 'Free AI workshop for students by Khan Sir\'s AI Academy.',
  'Assalamualaikum, is mahine ki fees pending hai. Kripya jald jama karein. — Khan Sir\'s AI Academy': 'Dear Parent, this month\'s fee is pending. Please pay at the earliest. — Khan Sir\'s AI Academy'
};
function translateSeedText(node) {
  if (Array.isArray(node)) { let changed = false; for (const item of node) if (translateSeedText(item)) changed = true; return changed; }
  if (node && typeof node === 'object') {
    let changed = false;
    for (const k of Object.keys(node)) {
      if (typeof node[k] === 'string' && SEED_TRANSLATIONS[node[k]]) { node[k] = SEED_TRANSLATIONS[node[k]]; changed = true; }
      else if (translateSeedText(node[k])) changed = true;
    }
    return changed;
  }
  return false;
}
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (translateSeedText(db)) saveDb();
      ensureDb();
      return;
    } catch (e) { console.error('db parse error, reseeding', e.message); }
  }
  db = seed(); saveDb(); ensureDb();
}
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// ---------- extension: guardians, notifications, risk, jobs, AI (rule-based) ----------
const nowIso = () => new Date().toISOString();
function istHour(date = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Kolkata', hour:'2-digit', hour12:false }).format(date)) % 24;
}
function normalizePhone(ph) {
  const d = String(ph || '').replace(/\D/g, '');
  if (!d) return '';
  return '+91' + d.slice(-10);
}
function validPhone(ph) { return /^\+91[6-9]\d{9}$/.test(normalizePhone(ph)); }
function audit(actor, action, detail) {
  if (!Array.isArray(db.auditLog)) db.auditLog = [];
  db.auditLog.unshift({ id: uid('aud'), at: nowIso(), date: todayStr(0),
    actor: actor ? (actor.name + ' (' + actor.role + ')') : 'system', action, detail: String(detail || '') });
  if (db.auditLog.length > 2000) db.auditLog.length = 2000;
}
function mkDemoUser(name, email, role, pw, extra = {}) {
  const { salt, hash } = hashPassword(pw);
  return { id: uid('usr'), name, email, role, salt, passwordHash: hash, ...extra };
}
function ensureDb() {
  let changed = false;
  const set = (obj, k, v) => { if (obj[k] === undefined) { obj[k] = v; changed = true; } };
  db.settings = db.settings || {};
  const defaults = { upiId:'', upiPayeeName:'', customDomain:'', geofenceEnabled:false, schoolLat:'', schoolLng:'', geofenceRadius:300,
    quietStart:20, quietEnd:8, dailyCap:5, smsFallbackEnabled:false, razorpayKeyId:'', aiModel:'', aiApiUrl:'', aiDailyCap:50,
    whatsappApiUrl:'', smsApiUrl:'',
    planLimitStudents:500, notificationCapMonthly:5000, currentSchoolId:'school_1' };
  Object.entries(defaults).forEach(([k, v]) => set(db.settings, k, v));
  // branding migration: build from existing schoolName/tagline/theme, keep mirrors in sync
  if (!db.settings.branding || typeof db.settings.branding !== 'object') {
    db.settings.branding = { schoolName: db.settings.schoolName || "Khan Sir's AI Academy",
      tagline: db.settings.tagline || 'AI Powered School ERP', logoDataUrl: '',
      primaryColor: '#0a1628', accentColor: db.settings.theme || '#f5b301' };
    changed = true;
  }
  const bDef = { schoolName: db.settings.schoolName || "Khan Sir's AI Academy",
    tagline: db.settings.tagline || 'AI Powered School ERP', logoDataUrl: '',
    primaryColor: '#0a1628', accentColor: db.settings.theme || '#f5b301' };
  Object.entries(bDef).forEach(([k, v]) => set(db.settings.branding, k, v));
  // add-ons migration: already-configured integrations start enabled, rest sensible defaults
  if (!db.settings.addons || typeof db.settings.addons !== 'object') { db.settings.addons = {}; changed = true; }
  const sch0 = (db.schools || []).find(x => x.id === db.settings.currentSchoolId) || (db.schools || [])[0];
  const addonDefaults = {
    whatsapp: !!((process.env.WHATSAPP_API_URL || db.settings.whatsappApiUrl) && process.env.WHATSAPP_API_KEY),
    sms: !!(process.env.SMS_API_URL || db.settings.smsApiUrl),
    razorpay: !!(db.settings.razorpayKeyId && process.env.RAZORPAY_KEY_SECRET),
    upi: !!db.settings.upiId,
    cctv: !!(sch0 && sch0.featureFlags && sch0.featureFlags.cctvAttendance),
    busGps: true, admissionsCrm: true,
    customDomain: !!db.settings.customDomain, ai: true,
  };
  Object.entries(addonDefaults).forEach(([k, v]) => {
    if (!db.settings.addons[k] || typeof db.settings.addons[k] !== 'object') {
      db.settings.addons[k] = { enabled: v }; changed = true;
    } else if (db.settings.addons[k].enabled === undefined) {
      db.settings.addons[k].enabled = v; changed = true;
    }
  });
  if (!db.aiUsage || typeof db.aiUsage !== 'object') { db.aiUsage = {}; changed = true; }
  ['guardians','remarks','notifications','auditLog','schools','drivers','locationTrail'].forEach(k => { if (!Array.isArray(db[k])) { db[k] = []; changed = true; } });
  (db.students || []).forEach((s, i) => set(s, 'studentCode', 'STU-' + String(i + 1).padStart(3, '0')));
  const chapterBySubject = { Mathematics:'Quadratic Equations', Science:'Light', English:'Grammar', Hindi:'Path 7', 'Social Science':'History', Computer:'AI Basics' };
  (db.marks || []).forEach(m => set(m, 'chapter', chapterBySubject[m.subject] || 'General'));
  (db.enquiries || []).forEach(e => { set(e, 'stage', e.status || 'New'); set(e, 'source', 'Walk-in'); });
  if (!(db.feeHeads || []).some(h => /bus/i.test(h.name))) {
    db.feeHeads.push({ id:'fh_6', name:'Bus Fee', amount:1200, frequency:'Monthly' }); changed = true;
  }
  const addUser = (email, make) => { if (!db.users.some(u => u.email === email)) { db.users.push(make()); changed = true; } };
  addUser('office@khansirai.cloud', () => mkDemoUser('Kavita Rani (Office)', 'office@khansirai.cloud', 'office', 'office123'));
  addUser('super@khansirai.cloud', () => mkDemoUser('Danish Khan (Super Admin)', 'super@khansirai.cloud', 'super', 'super123'));
  const teacher = db.users.find(u => u.email === 'teacher@khansirai.cloud');
  if (teacher) { set(teacher, 'className', '10'); set(teacher, 'section', 'A'); }
  if (!db.schools.length) {
    db.schools.push({ id:'school_1', name: db.settings.schoolName || "Khan Sir's AI Academy", slug:'smartschool',
      subdomain:'smartschool.khansirai.cloud', plan:'AI-Max',
      featureFlags:{ cctvAttendance:false, aiCoach:true, doubtSolver:true, broadcast:true },
      usageCaps:{ students:500, notificationsMonthly:5000 },
      billing:{ perStudentRate:50, graceDays:7, status:'active' }, whatsappInstance:'pending setup', invoices:[], createdAt: todayStr(0) });
    changed = true;
  }
  if (!db.guardians.length && db.students.length > 7) {
    const s1 = db.students[1], s2 = db.students[7], s3 = db.students[2];
    db.guardians.push(
      { id:'grd_1', name:s1.parentName, phone:normalizePhone(s1.parentPhone), studentIds:[s1.id, s2.id],
        primaryStudentId:s1.id, activeStudentId:s1.id, status:'verified', optOut:false, language:'en', createdVia:'office', createdAt:todayStr(0) },
      { id:'grd_2', name:s3.parentName, phone:normalizePhone(s3.parentPhone), studentIds:[s3.id],
        primaryStudentId:s3.id, activeStudentId:s3.id, status:'pending-approval', optOut:false, language:'hi', createdVia:'self', createdAt:todayStr(0) });
    changed = true;
  }
  // drivers: seed from routes on existing DB, keep route<->driver assignment in sync
  if (!db.drivers.length && (db.routes || []).length) {
    db.routes.forEach((r, i) => {
      const d = { id:'drv_' + (i + 1), name:r.driver || ('Driver ' + (i + 1)), phone:r.driverPhone || '',
        licenseNo:'', status:'active', routeId:r.id, busNo:r.busNo || '',
        tokenHash:'', tokenCreatedAt:'', lastLocation:null, sharing:false };
      db.drivers.push(d); r.driverId = d.id;
    });
    changed = true;
  }
  db.drivers.forEach(d => {
    set(d, 'status', 'active'); set(d, 'sharing', false); set(d, 'tokenHash', '');
    set(d, 'tokenCreatedAt', ''); set(d, 'lastLocation', null); set(d, 'licenseNo', '');
    if (d.routeId) {
      const r = (db.routes || []).find(x => x.id === d.routeId);
      if (r && r.driverId !== d.id) { r.driverId = d.id; r.driver = d.name; r.driverPhone = d.phone; changed = true; }
      if (r && d.busNo !== r.busNo) { d.busNo = r.busNo; changed = true; }
    }
  });
  if (changed) saveDb();
}
function currentSchool() {
  return (db.schools || []).find(s => s.id === db.settings.currentSchoolId) || (db.schools || [])[0] || null;
}
function featureFlag(name) {
  const sch = currentSchool();
  return !sch || !sch.featureFlags || sch.featureFlags[name] !== false;
}
// ---------- add-ons (Super Admin enable/disable) + branding ----------
const ADDON_NAMES = ['whatsapp','sms','razorpay','upi','cctv','busGps','admissionsCrm','customDomain','ai'];
function addonEnabled(name) {
  const a = db.settings.addons && db.settings.addons[name];
  return !!(a && a.enabled);
}
function whatsappApiUrl() { return process.env.WHATSAPP_API_URL || db.settings.whatsappApiUrl || ''; }
function smsApiUrl() { return process.env.SMS_API_URL || db.settings.smsApiUrl || ''; }
function whatsappConnected() { return addonEnabled('whatsapp') && !!whatsappApiUrl() && !!process.env.WHATSAPP_API_KEY; }
function smsFallbackReady() {
  return addonEnabled('sms') && !!db.settings.smsFallbackEnabled && !!smsApiUrl();
}
function branding() {
  const b = db.settings.branding || {};
  return { schoolName: b.schoolName || db.settings.schoolName || "Khan Sir's AI Academy",
    tagline: b.tagline || db.settings.tagline || 'AI Powered School ERP',
    logoDataUrl: b.logoDataUrl || '',
    primaryColor: b.primaryColor || '#0a1628', accentColor: b.accentColor || db.settings.theme || '#f5b301' };
}
function publicBranding() {
  const b = branding();
  return { ...b, logoUrl: b.logoDataUrl || '/logo.jpg' };
}
function syncBrandingMirrors() {
  const b = branding();
  db.settings.schoolName = b.schoolName;
  db.settings.tagline = b.tagline;
  db.settings.theme = b.accentColor;
}
function addonStatus(name, connected) {
  if (!addonEnabled(name)) return { status: 'disabled', statusLabel: 'Disabled' };
  if (connected) return { status: 'connected', statusLabel: 'Connected' };
  return { status: 'setup-pending', statusLabel: 'Enabled — setup pending' };
}
function addonsPayload(user) {
  const sch = currentSchool();
  const wa = { enabled: addonEnabled('whatsapp'), connected: whatsappConnected(),
    apiUrl: db.settings.whatsappApiUrl || '', apiUrlFromEnv: !!process.env.WHATSAPP_API_URL,
    keySet: !!process.env.WHATSAPP_API_KEY,
    webhookUrl: 'https://smartschool.khansirai.cloud/api/whatsapp/inbound',
    note: 'API key sirf server env WHATSAPP_API_KEY me rehti hai (Coolify), yahan kabhi nahi dikhti. ' +
      'Unofficial WhatsApp tools ke liye sirf spare number use karo, main number kabhi nahi (ban risk). ' +
      'Webhook URL apne WhatsApp instance (Evolution) me lagao.' };
  const sms = { enabled: addonEnabled('sms'), connected: addonEnabled('sms') && !!smsApiUrl(),
    apiUrl: db.settings.smsApiUrl || '', apiUrlFromEnv: !!process.env.SMS_API_URL,
    keySet: !!process.env.SMS_API_KEY, fallbackEnabled: !!db.settings.smsFallbackEnabled,
    note: 'SMS API key sirf env SMS_API_KEY me. Fallback ON ho to WhatsApp na jane par SMS jayega.' };
  const razorpay = { enabled: addonEnabled('razorpay'),
    connected: addonEnabled('razorpay') && !!db.settings.razorpayKeyId && !!process.env.RAZORPAY_KEY_SECRET,
    keyId: db.settings.razorpayKeyId || '', keyIdSet: !!db.settings.razorpayKeyId,
    secretSet: !!process.env.RAZORPAY_KEY_SECRET,
    note: 'Key ID yahan daalo, secret sirf server env RAZORPAY_KEY_SECRET me (Coolify).' };
  const upi = { enabled: addonEnabled('upi'), connected: addonEnabled('upi') && !!db.settings.upiId,
    upiId: db.settings.upiId || '', payeeName: db.settings.upiPayeeName || '',
    note: 'UPI ID set ho to fees messages me UPI pay link jata hai.' };
  const cctv = { enabled: addonEnabled('cctv'), connected: false,
    note: 'CCTV / face-recognition attendance: camera system school me alag se setup hota hai. ' +
      'Enable karne se sirf flag ON hota hai, camera connect nahi hota.' };
  const busGps = { enabled: addonEnabled('busGps'), connected: addonEnabled('busGps'), ready: addonEnabled('busGps'),
    sharing: db.drivers.filter(d => d.sharing).length, drivers: db.drivers.length,
    note: 'Driver mobile GPS: Transport me driver assign karo, Copy Driver Link driver ko bhejo, ' +
      'driver mobile par link khol kar Start Sharing dabaye — live location map par dikhegi. ' +
      'School lat/lng Settings me ho to bus school ke paas aane par parents ko alert jayega.' };
  const admissionsCrm = { enabled: addonEnabled('admissionsCrm'), connected: addonEnabled('admissionsCrm'),
    note: 'Enquiries pipeline with source/stage is live in Admissions. Disable karne par Admissions band ho jayega.' };
  const customDomain = { enabled: addonEnabled('customDomain'), connected: false,
    domain: db.settings.customDomain || '',
    note: 'Domain yahan likho, phir DNS me CNAME/A record server ki taraf lagao aur Coolify me domain add karo. ' +
      'DNS verify hone tak status setup pending rahega.' };
  const ai = { enabled: addonEnabled('ai'), connected: addonEnabled('ai') && aiConfigured(),
    model: aiConfig().model, url: aiConfig().url, keySet: !!process.env.AI_API_KEY,
    dailyCapPerUser: Number(db.settings.aiDailyCap) || 50,
    note: 'Real AI (free model). Key sirf server env AI_API_KEY me rehti hai — DB/UI me kabhi nahi dikhti. ' +
      'Disable karne par Genie sirf rule-based data jawab dega, LLM call zero.' };
  const out = { whatsapp: wa, sms, razorpay, upi, cctv, cctvAttendance: cctv, busGps,
    admissionsCrm, customDomain, ai,
    plan: sch ? sch.plan : '-', featureFlags: sch ? sch.featureFlags : {},
    canManage: !!(user && user.role === 'super') };
  ADDON_NAMES.forEach(n => Object.assign(out[n], addonStatus(n, out[n].connected)));
  out.cctvAttendance = out.cctv;
  return out;
}
function studentByCode(code) {
  const c = String(code || '').trim().toUpperCase();
  return db.students.find(s => (s.studentCode || '').toUpperCase() === c || (s.admissionNo || '').toUpperCase() === c || s.id.toUpperCase() === c);
}
function attendancePct(studentId) {
  const rows = db.attendance.filter(a => a.type === 'student' && a.personId === studentId);
  if (!rows.length) return { pct: null, total: 0, present: 0, absent: 0, late: 0, last: null };
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  return { pct: Math.round(rows.filter(a => a.status !== 'Absent').length / rows.length * 100),
    total: rows.length, present: rows.filter(a => a.status === 'Present').length,
    absent: rows.filter(a => a.status === 'Absent').length, late: rows.filter(a => a.status === 'Late').length,
    last: sorted[0] };
}
function marksSummary(studentId) {
  const rows = db.marks.filter(m => m.studentId === studentId);
  if (!rows.length) return { avg: null, rows, weak: [] };
  const avg = Math.round(rows.reduce((a, m) => a + m.marks / m.maxMarks * 100, 0) / rows.length);
  const weak = rows.filter(m => m.marks / m.maxMarks < 0.6)
    .sort((a, b) => a.marks / a.maxMarks - b.marks / b.maxMarks)
    .map(m => ({ subject: m.subject, chapter: m.chapter || 'General', pct: Math.round(m.marks / m.maxMarks * 100) }));
  return { avg, rows, weak };
}
function feeForStudent(studentId) {
  const dues = db.feeDues.filter(d => d.studentId === studentId);
  const total = dues.reduce((a, d) => a + d.amount + (d.penalty || 0), 0);
  const paid = dues.reduce((a, d) => a + (d.paidAmount || 0), 0);
  const open = dues.filter(d => d.status !== 'Paid').sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  return { dues, total, paid, balance: Math.max(0, total - paid), dueDate: open ? open.dueDate : null, open };
}
function upiLink(student, amount) {
  const upi = db.settings.upiId;
  if (!addonEnabled('upi') || !upi || !(amount > 0)) return '';
  return 'upi://pay?pa=' + encodeURIComponent(upi) + '&pn=' +
    encodeURIComponent(db.settings.upiPayeeName || branding().schoolName) +
    '&am=' + amount + '&cu=INR&tn=' + encodeURIComponent('Fees ' + student.name + ' ' + (student.studentCode || ''));
}
function riskFor(student) {
  const att = attendancePct(student.id), mk = marksSummary(student.id), fee = feeForStudent(student.id);
  let score = 0; const reasons = [];
  if (att.pct !== null && att.pct < 75) { score += 40; reasons.push('Attendance ' + att.pct + '% (below 75%)'); }
  else if (att.pct !== null && att.pct < 85) { score += 20; reasons.push('Attendance ' + att.pct + '% (below 85%)'); }
  if (mk.avg !== null && mk.avg < 40) { score += 40; reasons.push('Marks average ' + mk.avg + '% (below 40%)'); }
  else if (mk.avg !== null && mk.avg < 60) { score += 20; reasons.push('Marks average ' + mk.avg + '% (below 60%)'); }
  if (fee.balance > 0 && fee.dueDate && fee.dueDate < todayStr(0)) { score += 20; reasons.push('Fees overdue ' + money(fee.balance) + ' since ' + fee.dueDate); }
  score = Math.min(100, score);
  const zone = (score >= 60 || (att.pct !== null && att.pct < 70) || (mk.avg !== null && mk.avg < 35)) ? 'Red'
    : score >= 30 ? 'Yellow' : 'Green';
  if (!reasons.length) reasons.push('Attendance, marks and fees are on track');
  return { studentId: student.id, name: student.name, className: student.className, section: student.section,
    studentCode: student.studentCode, attendancePct: att.pct, marksAvg: mk.avg, feeBalance: fee.balance,
    weak: mk.weak, score, zone, reasons };
}
function riskRadar() {
  const list = db.students.map(riskFor).sort((a, b) => b.score - a.score);
  return { list, counts: { Red: list.filter(r => r.zone === 'Red').length,
    Yellow: list.filter(r => r.zone === 'Yellow').length, Green: list.filter(r => r.zone === 'Green').length } };
}

// ---------- notification engine ----------
const TEMPLATES = {
  otp:        { en:'{school}: Your OTP is {otp}. Valid for 10 minutes. Do not share it.', hi:'{school}: Aapka OTP {otp} hai. 10 minute ke liye valid hai. Kisi ke saath share na karein.' },
  absent:     { en:'{school}: {student} (Class {class}) is ABSENT today ({date}). Please contact the school office if needed.', hi:'{school}: {student} (Class {class}) aaj ABSENT hai ({date}). Zarurat ho to school office se sampark karein.' },
  late:       { en:'{school}: {student} (Class {class}) reached school LATE today ({date}).', hi:'{school}: {student} (Class {class}) aaj school LATE pahuncha ({date}).' },
  'fee-due':  { en:'{school}: Fees of {student} — balance {balance}, due date {dueDate}. {pay}', hi:'{school}: {student} ki fees — balance {balance}, due date {dueDate}. {pay}' },
  receipt:    { en:'{school}: Fee received for {student}: {amount}. Receipt {receipt}. Thank you!', hi:'{school}: {student} ki fees mil gayi: {amount}. Receipt {receipt}. Dhanyavaad!' },
  homework:   { en:'{school}: Homework for Class {class} {subject}: {title}. Due {dueDate}.', hi:'{school}: Class {class} {subject} homework: {title}. Due {dueDate}.' },
  marks:      { en:'{school}: Marks published for {student}: {detail}.', hi:'{school}: {student} ke marks aa gaye: {detail}.' },
  remark:     { en:'{school}: Teacher remark for {student}: {text}', hi:'{school}: {student} ke liye teacher remark: {text}' },
  notice:     { en:'{school}: {title} — {body}', hi:'{school}: {title} — {body}' },
  risk:       { en:'{school}: Weekly update — {student} needs attention ({zone} zone): {reasons}. Please meet the class teacher.', hi:'{school}: Weekly update — {student} par dhyan dein ({zone} zone): {reasons}. Class teacher se milein.' },
  reportcard: { en:'{school}: Report card of {student} ({exam}) is ready: {link}', hi:'{school}: {student} ka report card ({exam}) ready hai: {link}' },
  exam:       { en:'{school}: Reminder — {exam} for Class {class} {subject} on {date}.', hi:'{school}: Reminder — Class {class} {subject} ka {exam} {date} ko hai.' },
  'bus-near': { en:'{school}: Bus {bus} (driver {driver}) for {student} is near the school now.', hi:'{school}: {student} ki bus {bus} (driver {driver}) school ke paas pahunch gayi hai.' },
  'bus-arrival': { en:'{school}: Bus {bus} for {student} is arriving in about {minutes} minutes. (GPS add-on)', hi:'{school}: {student} ki bus {bus} lagbhag {minutes} minute me aa rahi hai. (GPS add-on)' },
  reply:      { en:'{body}', hi:'{body}' },
};
function renderTemplate(template, lang, vars) {
  const t = TEMPLATES[template] || TEMPLATES.reply;
  let body = t[lang] || t.en;
  const all = { school: branding().schoolName, ...vars };
  Object.entries(all).forEach(([k, v]) => { body = body.split('{' + k + '}').join(String(v ?? '')); });
  return body.replace(/\{[a-zA-Z]+\}/g, '').replace(/\s+/g, ' ').trim();
}
function inQuietHours() {
  const h = istHour(), start = Number(db.settings.quietStart ?? 20), end = Number(db.settings.quietEnd ?? 8);
  return start > end ? (h >= start || h < end) : (h >= start && h < end);
}
function nextMorningIso() {
  const d = new Date(Date.now() + 12 * 3600000);
  return d.toISOString();
}
function displayStatus(n) {
  if (n.status === 'disabled') return 'Disabled by Super Admin';
  if (n.status === 'queued') {
    if (n.channel === 'sms' && !smsApiUrl()) return 'Queued (SMS API not connected)';
    if (n.channel === 'whatsapp' && !(whatsappApiUrl() && process.env.WHATSAPP_API_KEY) && !smsFallbackReady())
      return 'Queued (API not connected)';
    return 'Queued';
  }
  return n.status;
}
function publicNotification(n) { return { ...n, displayStatus: displayStatus(n) }; }
function queueNotification(opts) {
  const { guardian, template, vars = {}, critical = false, dedupeKey, studentId = '', channel = 'whatsapp' } = opts;
  const phone = normalizePhone(opts.phone || (guardian && guardian.phone));
  if (!phone) return { notification: null, skipped: 'no-phone' };
  const key = dedupeKey || uid('dk');
  const existing = db.notifications.find(n => n.dedupeKey === key);
  if (existing) return { notification: existing, deduped: true };
  const lang = (guardian && guardian.language) || opts.lang || 'en';
  let body = opts.body || renderTemplate(template, lang, vars);
  if (template === 'reply' && body && !body.includes(branding().schoolName))
    body = body + '\n— ' + branding().schoolName;
  const n = { id: uid('ntf'), dedupeKey: key, to: phone, guardianId: guardian ? guardian.id : '',
    studentId, template, lang, body, channel, critical: !!critical, status: 'queued',
    attempts: 0, scheduledFor: '', createdAt: nowIso(), date: todayStr(0), sentAt: '', error: '' };
  const channelAddon = channel === 'sms' ? 'sms' : 'whatsapp';
  if (!addonEnabled(channelAddon) && !(channel === 'whatsapp' && smsFallbackReady())) {
    n.status = 'disabled'; n.error = 'Disabled by Super Admin';
  } else if (guardian && guardian.optOut && template !== 'otp') {
    n.status = 'opted-out'; n.error = 'Guardian sent STOP';
  } else if (!critical && inQuietHours()) {
    n.status = 'queued-quiet-hours'; n.scheduledFor = nextMorningIso();
  } else if (!critical) {
    const cap = Number(db.settings.dailyCap ?? 5);
    const todayCount = db.notifications.filter(x => x.to === phone && x.date === todayStr(0) && !x.critical &&
      ['queued','queued-quiet-hours','sent','delivered'].includes(x.status)).length;
    if (todayCount >= cap) { n.status = 'queued-quiet-hours'; n.scheduledFor = nextMorningIso(); n.error = 'Daily cap reached, scheduled for tomorrow'; }
  }
  db.notifications.unshift(n);
  if (n.status === 'queued') processNotification(n).catch(() => {});
  return { notification: n, deduped: false };
}
async function sendViaApi(url, key, n) {
  const r = await fetch(url, { method:'POST',
    headers:{ 'Content-Type':'application/json', ...(key ? { Authorization:'Bearer ' + key } : {}) },
    body: JSON.stringify({ to: n.to, body: n.body, template: n.template, id: n.id }) });
  return r.ok;
}
async function processNotification(n) {
  const isSms = n.channel === 'sms';
  if (!addonEnabled(isSms ? 'sms' : 'whatsapp') && !(n.channel === 'whatsapp' && smsFallbackReady())) {
    n.status = 'disabled'; n.error = 'Disabled by Super Admin'; saveDb(); return n;
  }
  const url = isSms ? smsApiUrl() : whatsappApiUrl();
  const key = isSms ? process.env.SMS_API_KEY : process.env.WHATSAPP_API_KEY;
  const canSend = isSms ? !!url : (addonEnabled('whatsapp') && !!url && !!key);
  if (!canSend) {
    // SMS fallback: WhatsApp not connected but fallback ready -> send by SMS
    if (!isSms && smsFallbackReady()) {
      try {
        if (await sendViaApi(smsApiUrl(), process.env.SMS_API_KEY, n)) {
          n.status = 'sent'; n.sentAt = nowIso(); n.error = ''; n.sentVia = 'sms-fallback'; saveDb(); return n;
        }
      } catch (e) { /* stays queued below */ }
    }
    return n; // stays queued, honest
  }
  if (n.attempts >= 3) { n.status = 'failed'; n.error = 'Max retries reached'; saveDb(); return n; }
  n.attempts++;
  try {
    if (await sendViaApi(url, key, n)) { n.status = 'sent'; n.sentAt = nowIso(); n.error = ''; }
    else { n.status = n.attempts >= 3 ? 'failed' : 'queued'; n.error = 'API error'; }
  } catch (e) { n.status = n.attempts >= 3 ? 'failed' : 'queued'; n.error = 'API unreachable'; }
  if (n.status === 'failed' && !isSms && smsFallbackReady()) {
    try {
      if (await sendViaApi(smsApiUrl(), process.env.SMS_API_KEY, n)) {
        n.status = 'sent'; n.sentAt = nowIso(); n.error = ''; n.sentVia = 'sms-fallback';
      }
    } catch (e) { /* stays failed */ }
  }
  saveDb();
  return n;
}
async function processQueue() {
  const due = db.notifications.filter(n => n.status === 'queued' ||
    (n.status === 'queued-quiet-hours' && !inQuietHours()));
  for (const n of due.slice(0, 50)) { if (n.status === 'queued-quiet-hours') n.status = 'queued'; await processNotification(n); }
  return due.length;
}
function verifiedGuardiansFor(studentId) {
  return db.guardians.filter(g => g.status === 'verified' && g.studentIds.includes(studentId));
}
function notifyStudentGuardians(student, template, vars, opts = {}) {
  let queued = 0, deduped = 0;
  verifiedGuardiansFor(student.id).forEach(g => {
    const r = queueNotification({ guardian: g, template, studentId: student.id,
      vars: { student: student.name, class: student.className + '-' + student.section, date: todayStr(0), ...vars },
      critical: !!opts.critical, channel: opts.channel,
      dedupeKey: opts.dedupePrefix ? opts.dedupePrefix + ':' + g.id : undefined });
    if (r.notification && !r.deduped) queued++; else if (r.deduped) deduped++;
  });
  return { queued, deduped };
}
function notifyClassGuardians(className, section, template, vars, opts = {}) {
  let queued = 0, deduped = 0;
  db.students.filter(s => s.className === String(className) && (!section || s.section === section)).forEach(s => {
    const r = notifyStudentGuardians(s, template, vars, opts);
    queued += r.queued; deduped += r.deduped;
  });
  return { queued, deduped };
}
function issueOtp(guardian) {
  const code = String(crypto.randomInt(100000, 1000000));
  guardian.otpHash = crypto.createHash('sha256').update(guardian.phone + ':' + code).digest('hex');
  guardian.otpExpiry = Date.now() + 10 * 60000;
  guardian.otpAttempts = 0;
  guardian.status = 'pending-otp';
  queueNotification({ guardian, template:'otp', vars:{ otp: code }, critical:true,
    dedupeKey: 'otp:' + guardian.id + ':' + Date.now() });
  return code;
}

// ---------- drivers + mobile GPS ----------
function hashDriverToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
function newDriverToken(driver) {
  const token = crypto.randomBytes(24).toString('hex'); // 48 chars
  driver.tokenHash = hashDriverToken(token);
  driver.tokenCreatedAt = nowIso();
  return token;
}
function driverByToken(token) {
  if (!token || String(token).length < 20) return null;
  const h = hashDriverToken(token);
  return db.drivers.find(d => d.tokenHash && d.tokenHash === h && d.status === 'active') || null;
}
function publicDriver(d, includePhone) {
  const route = db.routes.find(r => r.id === d.routeId);
  const out = { id:d.id, name:d.name, licenseNo:d.licenseNo || '', status:d.status, routeId:d.routeId || '',
    routeName: route ? route.name : '', busNo:d.busNo || (route ? route.busNo : ''),
    sharing:!!d.sharing, lastLocation:d.lastLocation || null, tokenCreatedAt:d.tokenCreatedAt || '',
    hasToken: !!d.tokenHash,
    studentsCount: d.routeId ? db.students.filter(s => s.transportRouteId === d.routeId).length : 0 };
  if (includePhone) out.phone = d.phone || '';
  return out;
}
function syncDriverRoute(driver, routeId) {
  const oldRoute = db.routes.find(r => r.id === driver.routeId);
  if (oldRoute && oldRoute.driverId === driver.id && oldRoute.id !== routeId) oldRoute.driverId = '';
  if (routeId) {
    db.drivers.forEach(d => { if (d.id !== driver.id && d.routeId === routeId) d.routeId = ''; });
    const route = db.routes.find(r => r.id === routeId);
    if (route) { route.driverId = driver.id; route.driver = driver.name; route.driverPhone = driver.phone; driver.busNo = route.busNo; }
  }
  driver.routeId = routeId || '';
}
function driverForRoute(routeId) {
  if (!routeId) return null;
  const route = db.routes.find(r => r.id === routeId);
  return db.drivers.find(d => d.id === (route && route.driverId)) ||
    db.drivers.find(d => d.routeId === routeId) || null;
}
function minutesAgo(iso) {
  if (!iso) return null;
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
}
function busReplyForStudent(s) {
  const head = s.name + ' (Class ' + s.className + '-' + s.section + '): ';
  if (!addonEnabled('busGps')) return head + 'Bus GPS tracking is disabled by Super Admin. Please contact the school office.';
  if (!s.transportRouteId) return head + 'No transport route is assigned. Please contact the school office.';
  const route = db.routes.find(r => r.id === s.transportRouteId);
  const driver = driverForRoute(s.transportRouteId);
  if (!route) return head + 'Transport route not found. Please contact the school office.';
  if (!driver) return head + 'Bus ' + route.busNo + ' (' + route.name + ') — no driver is assigned yet.';
  const loc = driver.lastLocation;
  if (!driver.sharing || !loc)
    return head + 'Bus ' + (driver.busNo || route.busNo) + ' (' + route.name + ', driver ' + driver.name + ') — the driver is not sharing live location right now.' +
      (loc ? ' Last seen ' + minutesAgo(loc.updatedAt) + ' min ago.' : '');
  const mins = minutesAgo(loc.updatedAt);
  return head + 'Bus ' + (driver.busNo || route.busNo) + ' (' + route.name + ', driver ' + driver.name + ') is live' +
    (loc.speedKmh != null ? ', speed ' + Math.round(loc.speedKmh) + ' km/h' : '') +
    ', updated ' + (mins === 0 ? 'just now' : mins + ' min ago') + '.\nLive location: https://maps.google.com/?q=' + loc.lat + ',' + loc.lng;
}
function checkBusArrival(driver) {
  if (!addonEnabled('busGps')) return 0;
  const lat = Number(db.settings.schoolLat), lng = Number(db.settings.schoolLng);
  if (!db.settings.schoolLat || !db.settings.schoolLng || !isFinite(lat) || !isFinite(lng)) return 0;
  if (!driver.routeId || !driver.lastLocation) return 0;
  const radius = Number(db.settings.geofenceRadius) || 500;
  const dist = haversineM(driver.lastLocation.lat, driver.lastLocation.lng, lat, lng);
  if (dist > radius) return 0;
  const route = db.routes.find(r => r.id === driver.routeId);
  let queued = 0;
  db.students.filter(s => s.transportRouteId === driver.routeId).forEach(s => {
    const r = notifyStudentGuardians(s, 'bus-near',
      { bus: driver.busNo || (route && route.busNo) || '', driver: driver.name },
      { critical: true, dedupePrefix: 'bus-near:' + driver.routeId + ':' + todayStr(0) + ':' + s.id });
    queued += r.queued;
  });
  return queued;
}

// ---------- WhatsApp parent commands ----------
function childMenu(guardian) {
  const kids = guardian.studentIds.map(id => db.students.find(s => s.id === id)).filter(Boolean);
  return kids.map((s, i) => `${i + 1}. ${s.name} (Class ${s.className}-${s.section})`).join('\n');
}
function activeChild(guardian) {
  return db.students.find(s => s.id === guardian.activeStudentId) ||
    db.students.find(s => s.id === guardian.studentIds[0]) || null;
}
function pullReply(guardian, cmd) {
  const s = activeChild(guardian);
  if (!s) return 'No child is linked to your number. Please contact the school office.';
  const head = s.name + ' (Class ' + s.className + '-' + s.section + '): ';
  if (cmd === 'homework') {
    const hw = db.homework.filter(h => h.className === s.className && h.section === s.section)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return head + (hw.length ? 'Homework:\n' + hw.map(h => `- ${h.subject}: ${h.title} (due ${h.dueDate})`).join('\n') : 'No homework assigned.');
  }
  if (cmd === 'attendance') {
    const a = attendancePct(s.id);
    return head + `Attendance ${a.pct === null ? 'not recorded yet' : a.pct + '%'} (${a.present} present, ${a.absent} absent, ${a.late} late of ${a.total} days).` +
      (a.last ? ` Last day (${a.last.date}): ${a.last.status}.` : '');
  }
  if (cmd === 'fees') {
    const f = feeForStudent(s.id), link = upiLink(s, f.balance);
    return head + `Fees total ${money(f.total)}, paid ${money(f.paid)}, balance ${money(f.balance)}` +
      (f.dueDate ? `, due date ${f.dueDate}` : '') + '.' + (link ? `\nPay on UPI: ${link}` : '');
  }
  if (cmd === 'report') {
    const mk = marksSummary(s.id), risk = riskFor(s);
    return head + (mk.avg === null ? 'Marks not published yet.' :
      `Marks average ${mk.avg}%. Weak: ${mk.weak.length ? mk.weak.map(w => w.subject + ' (' + w.chapter + ', ' + w.pct + '%)').join(', ') : 'none'}.`) +
      ` Risk zone: ${risk.zone}.`;
  }
  if (cmd === 'remark') {
    const r = db.remarks.filter(x => x.studentId === s.id && x.published !== false)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    return head + (r ? `Latest teacher remark (${r.date}, ${r.teacher}): ${r.text}` : 'No teacher remark yet.');
  }
  if (cmd === 'notices') {
    const notices = [...db.notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    const exams = db.exams.filter(e => e.className === s.className && e.date >= todayStr(0))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
    return head + '\nNotices:\n' + (notices.map(n => `- ${n.title}: ${n.body}`).join('\n') || '- none') +
      '\nUpcoming exams:\n' + (exams.map(e => `- ${e.name} ${e.subject} on ${e.date}`).join('\n') || '- none scheduled');
  }
  if (cmd === 'bus') return busReplyForStudent(s);
  return head + 'Send HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES, BUS or MENU.';
}
function detectCommand(text) {
  const t = ' ' + String(text || '').toLowerCase().trim() + ' ';
  const has = (...w) => w.some(x => t.includes(x));
  if (has(' bus', 'location', 'kahan hai', 'kaha hai', 'driver')) return 'bus';
  if (has(' homework', 'ghar ka kaam', 'home work')) return 'homework';
  if (has(' attendance', 'hazri', 'present', 'absent', 'chhutti')) return 'attendance';
  if (has(' fees', ' fee ', 'balance', 'baki', 'payment', 'pay ')) return 'fees';
  if (has(' report', 'marks', 'result', 'number')) return 'report';
  if (has(' remark', 'teacher ne', 'comment')) return 'remark';
  if (has(' notice', 'holiday', 'exam date', 'exam kab', 'ptm', 'suchna')) return 'notices';
  return null;
}
async function handleWhatsAppInbound(fromRaw, textRaw) {
  const phone = normalizePhone(fromRaw);
  const text = String(textRaw || '').trim();
  const upper = text.toUpperCase();
  let guardian = db.guardians.find(g => g.phone === phone);
  const instructions = `Welcome to ${branding().schoolName} (${branding().tagline}). To register as a parent, send: REGISTER <student code> (example: REGISTER STU-001). The student code is on the ID card / fee receipt.`;
  let reply;
  const regMatch = upper.match(/^REGISTER\s+([A-Z0-9-]+)/);
  if (regMatch) {
    const student = studentByCode(regMatch[1]);
    if (!student) reply = 'Student code not found. Please check the code on the ID card and try again, e.g. REGISTER STU-001.';
    else if (guardian && guardian.status === 'restricted') reply = 'This number is restricted by the school office. Please contact the office.';
    else {
      if (!guardian) {
        guardian = { id: uid('grd'), name: student.parentName || 'Parent', phone, studentIds: [student.id],
          primaryStudentId: student.id, activeStudentId: student.id, status: 'pending-otp',
          optOut: false, language: 'en', createdVia: 'self', createdAt: todayStr(0) };
        db.guardians.unshift(guardian);
      } else if (!guardian.studentIds.includes(student.id)) guardian.studentIds.push(student.id);
      if (guardian.status === 'verified') reply = `${student.name} is linked to your number.\nYour children:\n${childMenu(guardian)}\nSend MENU for options.`;
      else { issueOtp(guardian); reply = `OTP sent on WhatsApp for ${student.name}. Please reply with the 6-digit OTP to verify your number.`; }
      audit(null, 'guardian-register', phone + ' -> ' + student.studentCode);
    }
  } else if (/^\d{6}$/.test(text) && guardian && guardian.status === 'pending-otp') {
    const hash = crypto.createHash('sha256').update(phone + ':' + text).digest('hex');
    if (Date.now() > (guardian.otpExpiry || 0)) reply = 'OTP expired. Send REGISTER <student code> again to get a new OTP.';
    else if (hash !== guardian.otpHash) { guardian.otpAttempts = (guardian.otpAttempts || 0) + 1; reply = 'Wrong OTP. Please check and reply again.'; }
    else {
      guardian.otpHash = ''; guardian.verifiedAt = nowIso();
      if (guardian.createdVia === 'office') {
        guardian.status = 'verified';
        reply = `Number verified. Welcome!\nYour children:\n${childMenu(guardian)}\nSend HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES or MENU.`;
      } else {
        guardian.status = 'pending-approval';
        reply = 'OTP verified. Your registration is sent to the school office for approval. You will get a message once approved.';
      }
      audit(null, 'guardian-otp-verified', phone + ' status=' + guardian.status);
    }
  } else if (upper === 'STOP' && guardian) {
    guardian.optOut = true;
    reply = 'You have opted out of school WhatsApp messages. Send START to opt in again. (OTP messages will still be sent.)';
  } else if (upper === 'START' && guardian) {
    guardian.optOut = false;
    reply = 'You have opted in to school WhatsApp messages.';
  } else if (!guardian || guardian.status !== 'verified') {
    if (guardian && guardian.status === 'pending-approval') reply = 'Your registration is pending school office approval. No student details can be shared before approval.';
    else if (guardian && guardian.status === 'pending-otp') reply = 'Please reply with the 6-digit OTP sent to you, or send REGISTER <student code> again.';
    else if (guardian && guardian.status === 'restricted') reply = 'This number is restricted by the school office. Please contact the office.';
    else reply = instructions;
  } else if (upper === 'MENU' || upper === 'CHILDREN' || upper === 'HELP' || upper === 'HI' || upper === 'HELLO') {
    const s = activeChild(guardian);
    reply = `Your children:\n${childMenu(guardian)}\nActive: ${s ? s.name : '-'}. Reply with a number or SWITCH 2 to change child.\nSend HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES, BUS (live bus location). Send STOP to opt out.`;
  } else if (/^(SWITCH\s*)?[1-9]$/.test(upper)) {
    const idx = Number(upper.replace(/\D/g, '')) - 1;
    const kids = guardian.studentIds.map(id => db.students.find(s => s.id === id)).filter(Boolean);
    if (kids[idx]) { guardian.activeStudentId = kids[idx].id; reply = `Active child: ${kids[idx].name} (Class ${kids[idx].className}-${kids[idx].section}). Send HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES or BUS.`; }
    else reply = 'Invalid choice.\nYour children:\n' + childMenu(guardian);
  } else {
    const cmd = detectCommand(text);
    if (cmd) reply = pullReply(guardian, cmd);
    else if (addonEnabled('ai') && aiConfigured() && !aiCapReached('guardian:' + guardian.id)) {
      const s = activeChild(guardian);
      try {
        const att = attendancePct(s.id), fee = feeForStudent(s.id), mk = marksSummary(s.id);
        const hw = db.homework.filter(h => h.className === s.className && h.section === s.section)
          .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
        const remark = db.remarks.filter(r => r.studentId === s.id && r.published !== false)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
        const childContext = [
          'Child: ' + s.name + ', Class ' + s.className + '-' + s.section,
          'Attendance: ' + (att.pct === null ? 'not recorded' : att.pct + '%') +
            (att.last ? ', last day ' + att.last.date + ': ' + att.last.status : ''),
          'Fees: total ' + money(fee.total) + ', paid ' + money(fee.paid) + ', balance ' + money(fee.balance) +
            (fee.dueDate ? ', due ' + fee.dueDate : ''),
          'Marks average: ' + (mk.avg === null ? 'not published' : mk.avg + '%') +
            (mk.weak.length ? ', weak: ' + mk.weak.map(w => w.subject + ' ' + w.pct + '%').join(', ') : ''),
          'Homework: ' + (hw.map(h => h.subject + ': ' + h.title + ' (due ' + h.dueDate + ')').join('; ') || 'none'),
          'Latest teacher remark: ' + (remark ? remark.text : 'none'),
          'Bus: ' + busReplyForStudent(s),
        ].join('\n');
        reply = await callAI([
          { role: 'system', content: 'You are the WhatsApp assistant of ' + branding().schoolName + ' (' + branding().tagline + ')' +
            ' for a verified parent. Answer ONLY about this parent\'s own child using the data below. ' +
            'Never mention or guess about any other student. Never invent numbers or dates. ' +
            'If the answer is not in the data, say so and suggest sending HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES or BUS. ' +
            'Answer in the parent\'s language (English/Hindi/Hinglish), brief, WhatsApp style.\n\n' + childContext },
          { role: 'user', content: text },
        ], 500);
        aiRecordUsage('guardian:' + guardian.id);
        audit(null, 'guardian-whatsapp-ai', phone + ' child=' + s.name);
      } catch (e) {
        reply = 'AI is busy right now, please try again in a while. Or send HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES, BUS or MENU.';
      }
    } else {
      reply = 'I did not understand. Send HOMEWORK, ATTENDANCE, FEES, REPORT, REMARK, NOTICES, BUS or MENU.';
    }
    audit(null, 'guardian-whatsapp-command', phone + ' cmd=' + (cmd || 'ai/free-text') + ' child=' + (activeChild(guardian) || {}).name);
  }
  const s = guardian ? activeChild(guardian) : null;
  if (reply && !reply.includes(branding().schoolName)) reply = reply + '\n— ' + branding().schoolName;
  queueNotification({ guardian, phone, template:'reply', body: reply, studentId: s ? s.id : '',
    dedupeKey: 'reply:' + phone + ':' + Date.now() + ':' + crypto.randomBytes(3).toString('hex') });
  saveDb();
  return { reply, guardianStatus: guardian ? guardian.status : 'unregistered', activeStudentId: s ? s.id : null };
}

// ---------- scheduled jobs ----------
function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function runJobs() {
  const t = todayStr(0);
  const out = { feeReminders: 0, examReminders: 0, riskAlerts: 0 };
  db.feeDues.filter(d => d.status !== 'Paid').forEach(d => {
    const student = db.students.find(s => s.id === d.studentId); if (!student) return;
    const balance = d.amount + (d.penalty || 0) - (d.paidAmount || 0);
    const overdueDays = Math.round((new Date(t) - new Date(d.dueDate)) / 86400000);
    const kind = d.dueDate === addDays(t, 3) ? 't-3' : d.dueDate === t ? 'due' :
      (overdueDays > 0 && overdueDays % 7 === 0) ? 'overdue-' + overdueDays : null;
    if (!kind) return;
    const r = notifyStudentGuardians(student, 'fee-due',
      { balance: money(balance), dueDate: d.dueDate, pay: upiLink(student, balance) ? 'Pay on UPI: ' + upiLink(student, balance) : '' },
      { dedupePrefix: 'fee-due:' + kind + ':' + d.id + ':' + t });
    out.feeReminders += r.queued;
  });
  db.exams.filter(e => e.date === addDays(t, 1) || e.date === addDays(t, 3)).forEach(e => {
    const r = notifyClassGuardians(e.className, '', 'exam',
      { exam: e.name, subject: e.subject, date: e.date, class: e.className },
      { dedupePrefix: 'exam:' + e.id + ':' + t });
    out.examReminders += r.queued;
  });
  const weekKey = t.slice(0, 4) + '-W' + Math.ceil((new Date(t) - new Date(t.slice(0, 4) + '-01-01')) / (7 * 86400000));
  riskRadar().list.filter(r => r.zone === 'Red').forEach(r => {
    const student = db.students.find(s => s.id === r.studentId); if (!student) return;
    const res = notifyStudentGuardians(student, 'risk',
      { zone: r.zone, reasons: r.reasons.join('; ') },
      { dedupePrefix: 'risk:' + weekKey + ':' + student.id });
    out.riskAlerts += res.queued;
  });
  audit(null, 'jobs-run', JSON.stringify(out));
  saveDb();
  return out;
}

// ---------- AI modules (rule-based, labelled) ----------
function polishRemark(text) {
  let t = String(text || '').trim()
    .replace(/\b(uh|um|matlab|yaar|basically|actually)\b/gi, '')
    .replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1');
  if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
  if (t && !/[.!?]$/.test(t)) t += '.';
  return t;
}
// ---------- Real AI (free model, OpenAI-compatible; key env-only) ----------
function aiConfig() {
  return {
    key: process.env.AI_API_KEY || '',
    url: (db.settings.aiApiUrl || process.env.AI_API_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
    model: db.settings.aiModel || process.env.AI_MODEL || 'openai/gpt-oss-20b',
  };
}
function aiConfigured() { return !!aiConfig().key; }
function aiUsageKey(actorKey) { return todayStr(0) + ':' + actorKey; }
function aiCallsToday(actorKey) { return (db.aiUsage || {})[aiUsageKey(actorKey)] || 0; }
function aiCapReached(actorKey) {
  return aiCallsToday(actorKey) >= (Number(db.settings.aiDailyCap) || 50);
}
function aiRecordUsage(actorKey) {
  if (!db.aiUsage) db.aiUsage = {};
  const k = aiUsageKey(actorKey);
  db.aiUsage[k] = (db.aiUsage[k] || 0) + 1;
  // prune old days
  const cutoff = addDays(todayStr(0), -35);
  Object.keys(db.aiUsage).forEach(key => { if (key.slice(0, 10) < cutoff) delete db.aiUsage[key]; });
}
async function callAI(messages, maxTokens = 600) {
  const cfg = aiConfig();
  if (!cfg.key) throw new Error('AI is not connected (AI_API_KEY env is not set)');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const body = { model: cfg.model, messages, max_tokens: maxTokens, temperature: 0.4 };
    if (/gpt-oss/i.test(cfg.model)) body.reasoning_effort = 'low';
    const r = await fetch(cfg.url + '/chat/completions', { method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('AI API error ' + r.status + ((data.error && data.error.message) ? ': ' + data.error.message : ''));
    const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!text) throw new Error('AI returned an empty answer');
    return String(text).trim();
  } finally { clearTimeout(timer); }
}
function schoolSummaryContext() {
  const t = todayStr(0), att = attendanceOn(t), coll = collectionOn(t), fees = feeSummary();
  const risk = riskRadar().counts;
  return [
    'School: ' + branding().schoolName + ' — ' + branding().tagline + ', academic year ' + (db.settings.academicYear || '-'),
    'Students: ' + db.students.length + ', Teachers: ' + db.staff.filter(x => x.dept === 'Teacher').length +
      ', Total staff: ' + db.staff.length,
    'Today (' + t + ') attendance: present ' + att.present + ', absent ' + att.absent + ', late ' + att.late + ' of ' + att.total,
    "Today's fee collection: " + money(coll.total) + ' (' + coll.count + ' payments)',
    'Pending fees: ' + money(fees.pendingAmount) + ' from ' + fees.pendingCount + ' students',
    'Risk Radar: Red ' + risk.Red + ', Yellow ' + risk.Yellow + ', Green ' + risk.Green,
    'Drivers: ' + db.drivers.length + ', sharing live GPS now: ' + db.drivers.filter(d => d.sharing).length,
    'Upcoming exams: ' + (db.exams.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
      .map(e => e.name + ' Class ' + e.className + ' ' + e.subject + ' on ' + e.date).join('; ') || 'none'),
    'Recent notice titles: ' + ([...db.notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      .map(n => n.title).join('; ') || 'none'),
  ].join('\n');
}
function studyCoach(student) {
  const mk = marksSummary(student.id);
  const weak = mk.weak.length ? mk.weak : [{ subject:'Mathematics', chapter:'Revision', pct: mk.avg ?? 0 }];
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const plan = days.map((day, i) => {
    const w = weak[i % weak.length];
    return { day, subject: w.subject, chapter: w.chapter,
      task: i === 6 ? 'Weekly revision + self test (30 minutes)' :
        `Revise ${w.chapter} notes (20 min), solve 10 practice questions (30 min), note doubts for teacher.` };
  });
  const questions = [];
  for (let i = 0; i < 10; i++) {
    const w = weak[i % weak.length];
    questions.push({ subject: w.subject, chapter: w.chapter,
      question: `Practice Q${i + 1} (${w.subject} — ${w.chapter}): Solve one ${i % 2 ? 'word problem' : 'concept question'} from this chapter and write the steps in your notebook.` });
  }
  return { student: student.name, marksAvg: mk.avg, weak, plan, questions,
    note: 'AI Coach (rule-based) — plan generated from marks data, not an external LLM.' };
}
function doubtSolver(question) {
  const q = String(question || '').toLowerCase();
  const examToday = db.exams.some(e => e.date === todayStr(0));
  if (/exam.*(answer|paper|question)|paper leak|cheat|nakal|exam me answer|exam mein answer/.test(q) || (examToday && /answer bata|answers de/.test(q))) {
    return { refused: true,
      answer: 'Main exam ke answers ya paper nahi de sakta — ye cheating hoga. Lekin main abhi revision me madad kar sakta hu: topic batao, main step-by-step samjha dunga aur practice questions dunga.' };
  }
  const subjects = [['math','Mathematics'],['ganit','Mathematics'],['science','Science'],['vigyan','Science'],
    ['english','English'],['hindi','Hindi'],['history','Social Science'],['computer','Computer'],['ai','Computer']];
  const subject = (subjects.find(([k]) => q.includes(k)) || [null, 'General'])[1];
  return { refused: false, subject,
    answer: `Samjho step-by-step (${subject}):\n1. Pehle question ko dhyaan se padho aur diye gaye facts likho.\n2. Us chapter ka main formula/rule yaad karo aur yahan lagao.\n3. Ek chhota example khud solve karke check karo.\n4. Phir isi type ke 5 practice questions karo.\nApna exact topic ya chapter batao to main usi par example ke saath samjha dunga. (Doubt Solver — rule-based Hinglish guide)` };
}
function parentSummary(student) {
  const att = attendancePct(student.id), fee = feeForStudent(student.id), mk = marksSummary(student.id);
  const hw = db.homework.filter(h => h.className === student.className && h.section === student.section)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const remark = db.remarks.filter(r => r.studentId === student.id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  return `Weekly summary — ${student.name} (Class ${student.className}-${student.section}): Attendance ${att.pct === null ? 'n/a' : att.pct + '%'}, ` +
    `marks average ${mk.avg === null ? 'n/a' : mk.avg + '%'}, fees balance ${money(fee.balance)}` +
    (hw ? `, latest homework: ${hw.subject} — ${hw.title} (due ${hw.dueDate})` : '') +
    (remark ? `, teacher remark: ${remark.text}` : '') + '.';
}

// ---------- CSV ----------
function parseCsv(text) {
  const rows = []; let row = [], cur = '', inQ = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) { if (c === '"' && s[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') inQ = false; else cur += c; }
    else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur.trim()); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur.trim()); cur = ''; if (row.some(x => x)) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur.trim()); if (row.some(x => x)) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}
function toCsv(rows) {
  const escCsv = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  if (!rows.length) return '';
  const head = Object.keys(rows[0]);
  return [head.join(','), ...rows.map(r => head.map(h => escCsv(r[h])).join(','))].join('\n');
}
function importPreview(csv) {
  const rows = parseCsv(csv);
  const seenAdm = new Set(), seenPhoneName = new Set();
  const preview = rows.map((r, i) => {
    const issues = [];
    const name = r.name || r.studentName || '';
    const admissionNo = r.admissionNo || '';
    const gPhone = normalizePhone(r.guardianPhone || r.parentPhone || '');
    const g2Phone = normalizePhone(r.guardian2Phone || '');
    if (!name) issues.push('missing student name');
    if (!r.className) issues.push('missing className');
    if ((r.guardianPhone || r.parentPhone) && !validPhone(gPhone)) issues.push('invalid guardian phone');
    if (r.guardian2Phone && !validPhone(g2Phone)) issues.push('invalid guardian2 phone');
    let duplicate = false;
    if (admissionNo && (db.students.some(s => s.admissionNo === admissionNo) || seenAdm.has(admissionNo))) { duplicate = true; issues.push('duplicate admissionNo'); }
    const pnKey = gPhone + '|' + name.toLowerCase();
    if (gPhone && seenPhoneName.has(pnKey)) { duplicate = true; issues.push('duplicate phone+name in file'); }
    if (admissionNo) seenAdm.add(admissionNo);
    if (gPhone) seenPhoneName.add(pnKey);
    return { row: i + 2, name, className: r.className || '', section: r.section || 'A', admissionNo,
      guardianName: r.guardianName || r.parentName || '', guardianPhone: gPhone,
      guardian2Name: r.guardian2Name || '', guardian2Phone: g2Phone,
      status: issues.some(x => x.startsWith('missing') || x.startsWith('invalid')) ? 'invalid' : duplicate ? 'duplicate' : 'valid',
      issues };
  });
  return { rows: preview, summary: { total: preview.length,
    valid: preview.filter(r => r.status === 'valid').length,
    duplicate: preview.filter(r => r.status === 'duplicate').length,
    invalid: preview.filter(r => r.status === 'invalid').length } };
}
function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = (d) => d * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function usageData() {
  const month = todayStr(0).slice(0, 7);
  const sch = currentSchool();
  const studentLimit = (sch && sch.usageCaps && sch.usageCaps.students) || db.settings.planLimitStudents || 500;
  const notifCap = (sch && sch.usageCaps && sch.usageCaps.notificationsMonthly) || db.settings.notificationCapMonthly || 5000;
  const notifMonth = db.notifications.filter(n => String(n.date || '').startsWith(month)).length;
  const pct = (used, cap) => cap ? Math.round(used / cap * 100) : 0;
  const warnings = [];
  if (pct(db.students.length, studentLimit) >= 100) warnings.push('Student plan limit reached (100%)');
  else if (pct(db.students.length, studentLimit) >= 80) warnings.push('Students at 80%+ of plan limit');
  if (pct(notifMonth, notifCap) >= 100) warnings.push('Notification monthly cap reached (100%)');
  else if (pct(notifMonth, notifCap) >= 80) warnings.push('Notifications at 80%+ of monthly cap');
  const aiToday = Object.entries(db.aiUsage || {})
    .filter(([k]) => k.startsWith(todayStr(0) + ':')).reduce((a, [, v]) => a + v, 0);
  const aiMonth = Object.entries(db.aiUsage || {})
    .filter(([k]) => k.startsWith(month)).reduce((a, [, v]) => a + v, 0);
  return { plan: sch ? sch.plan : '-', students: db.students.length, studentLimit,
    ai: { connected: addonEnabled('ai') && aiConfigured(), enabled: addonEnabled('ai'), model: aiConfig().model, callsToday: aiToday, callsThisMonth: aiMonth,
      dailyCapPerUser: Number(db.settings.aiDailyCap) || 50 },
    studentsPct: pct(db.students.length, studentLimit),
    notificationsThisMonth: notifMonth, notificationCap: notifCap,
    notificationsPct: pct(notifMonth, notifCap), warnings };
}

loadDb();
setInterval(() => { runJobs(); processQueue().catch(() => {}); }, 6 * 3600000).unref();

// ---------- auth / permissions ----------
const TEACHER_WRITE = ['attendance','homework','exams','marks','timetable','onlineClasses','notices','remarks'];
const OFFICE_WRITE = ['students','feeHeads','feeDues','payments','expenses','enquiries','guardians'];
const RESOURCES = ['students','staff','enquiries','feeHeads','feeDues','payments','expenses','attendance','timetable','exams','marks','homework','onlineClasses','routes','books','issues','notices','messages','payroll','users','guardians','remarks','notifications','auditLog','schools'];
const isAdminRole = (user) => !!user && ['admin','super'].includes(user.role);
function canWrite(user, resource) {
  if (user.role === 'super') return !['notifications','auditLog'].includes(resource);
  if (user.role === 'admin') return !['notifications','auditLog','schools'].includes(resource);
  if (user.role === 'teacher') return TEACHER_WRITE.includes(resource);
  if (user.role === 'office') return OFFICE_WRITE.includes(resource);
  return false;
}
function teacherClassOk(user, className) {
  return user.role !== 'teacher' || !user.className || !className || String(className) === String(user.className);
}
function visibleList(user, resource, list) {
  if (isAdminRole(user)) return list;
  if (user.role === 'office') {
    return ['students','feeHeads','feeDues','payments','expenses','enquiries','guardians','notices','routes','notifications']
      .includes(resource) ? list : [];
  }
  if (user.role === 'teacher') {
    if (['users','guardians','notifications','auditLog','schools','payroll','expenses'].includes(resource)) return [];
    return list;
  }
  const sid = user.linkedStudentId;
  if (['students'].includes(resource)) return list.filter(x => x.id === sid);
  if (['payments','feeDues','marks','issues'].includes(resource)) return list.filter(x => x.studentId === sid);
  if (resource === 'attendance') return list.filter(x => x.personId === sid);
  if (['users','staff','payroll','expenses','enquiries','messages','guardians','notifications','auditLog','schools','remarks'].includes(resource)) return [];
  return list; // timetable, homework, notices, exams, books, routes, onlineClasses, feeHeads: read-only
}
function publicUser(u) { const { passwordHash, salt, ...rest } = u; return rest; }
function getSession(req) {
  const cookie = req.headers.cookie || '';
  const m = cookie.match(/session=([a-f0-9]+)/);
  if (!m) return null;
  const s = sessions.get(m[1]);
  if (!s || s.exp < Date.now()) return null;
  return db.users.find(u => u.id === s.userId) || null;
}

// ---------- computed ----------
function feeSummary() {
  const totalDue = db.feeDues.reduce((a, d) => a + d.amount + (d.penalty || 0), 0);
  const totalPaid = db.feeDues.reduce((a, d) => a + (d.paidAmount || 0), 0);
  const pending = db.feeDues.filter(d => d.status !== 'Paid');
  return { totalDue, totalPaid, pendingAmount: totalDue - totalPaid, pendingCount: pending.length,
    defaulters: pending.map(d => ({ due: d, student: db.students.find(s => s.id === d.studentId),
      balance: d.amount + (d.penalty || 0) - (d.paidAmount || 0) })).filter(x => x.student)
      .sort((a, b) => b.balance - a.balance) };
}
function collectionOn(date) {
  const ps = db.payments.filter(p => p.date === date);
  return { fees: ps.reduce((a, p) => a + p.amount, 0), penalty: ps.reduce((a, p) => a + (p.penalty || 0), 0),
    total: ps.reduce((a, p) => a + p.amount + (p.penalty || 0), 0), count: ps.length, payments: ps };
}
function attendanceOn(date, type = 'student') {
  const list = db.attendance.filter(a => a.date === date && a.type === type);
  return { present: list.filter(a => a.status === 'Present').length,
    absent: list.filter(a => a.status === 'Absent').length,
    late: list.filter(a => a.status === 'Late').length, total: list.length, list };
}
function dashboardData(user) {
  const t = todayStr(0);
  const coll = collectionOn(t), att = attendanceOn(t), staffAtt = attendanceOn(t, 'staff'), fees = feeSummary();
  const last7 = [];
  for (let d = 6; d >= 0; d--) { const date = todayStr(-d); last7.push({ date, total: collectionOn(date).total }); }
  const classWise = {};
  db.students.forEach(s => { classWise[s.className + '-' + s.section] = (classWise[s.className + '-' + s.section] || 0) + 1; });
  return {
    date: t,
    stats: { admins: db.users.filter(u => u.role === 'admin').length,
      teachers: db.staff.filter(s => s.dept === 'Teacher').length,
      students: db.students.length,
      parents: new Set(db.students.map(s => s.parentPhone)).size,
      staff: db.staff.length },
    todayAttendance: att, staffAttendance: staffAtt, todayCollection: coll,
    pendingFees: { amount: fees.pendingAmount, count: fees.pendingCount },
    recentPayments: [...db.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
      .map(p => ({ ...p, studentName: (db.students.find(s => s.id === p.studentId) || {}).name || '' })),
    upcomingExams: db.exams.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5),
    notices: [...db.notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    collectionLast7: last7, classWise,
    enquiriesNew: db.enquiries.filter(e => e.status === 'New').length,
    libraryOverdue: db.issues.filter(i => i.status === 'Overdue').length,
    attendancePct: att.total ? Math.round((att.present + att.late) / att.total * 100) : 0,
    absentCount: att.absent,
    parentsInformedToday: db.notifications.filter(n => n.date === t && ['absent','late'].includes(n.template)).length,
    notificationsToday: db.notifications.filter(n => n.date === t).length,
    feeDueTotal: fees.pendingAmount,
    riskCounts: riskRadar().counts,
    pendingApprovals: db.guardians.filter(g => g.status === 'pending-approval').length,
  };
}

// ---------- AI Genie (rule-based over live DB) ----------
function genieRule(qRaw) {
  const q = ' ' + String(qRaw || '').toLowerCase() + ' ';
  const t = todayStr(0);
  const has = (...words) => words.some(w => q.includes(w));
  const stuName = (id) => (db.students.find(s => s.id === id) || {}).name || id;
  if (has('collection', 'aaj kitna paisa', 'aaj ki fees', 'today collection', 'jama hua')) {
    const c = collectionOn(t);
    return { answer: `Today's collection (${t}): Fees ${money(c.fees)} + Penalty ${money(c.penalty)} = Total ${money(c.total)} (${c.count} transactions).`,
      data: c.payments.map(p => ({ Student: stuName(p.studentId), Amount: money(p.amount + (p.penalty || 0)), Mode: p.mode, Receipt: p.receiptNo })) };
  }
  if (has('defaulter', 'pending fees wale', 'fees baki wale', 'kis kis ki fees')) {
    const f = feeSummary();
    return { answer: `${f.pendingCount} students have pending fees, total ${money(f.pendingAmount)}. Top defaulters:`,
      data: f.defaulters.slice(0, 10).map(x => ({ Student: x.student.name, Class: x.student.className + '-' + x.student.section, Balance: money(x.balance), 'Parent Phone': x.student.parentPhone })) };
  }
  if (has('pending', 'baki fees', 'total fees', 'fees kitni')) {
    const f = feeSummary();
    return { answer: `Total fees demand ${money(f.totalDue)}, collected ${money(f.totalPaid)}, pending ${money(f.pendingAmount)} (${f.pendingCount} students).` };
  }
  if (has('attendance', 'hazri', 'present kitne', 'absent')) {
    const a = attendanceOn(t), s = attendanceOn(t, 'staff');
    return { answer: `Students today: Present ${a.present}, Absent ${a.absent}, Late ${a.late} (total ${a.total}). Staff: Present ${s.present}/${s.total}.` };
  }
  if (has('class wise', 'class-wise', 'har class', 'class me kitne')) {
    const cw = {}; db.students.forEach(s => { cw['Class ' + s.className + '-' + s.section] = (cw['Class ' + s.className + '-' + s.section] || 0) + 1; });
    return { answer: 'Class-wise students:', data: Object.entries(cw).sort().map(([k, v]) => ({ Class: k, Students: v })) };
  }
  if (has('total student', 'how many students', 'kitne student', 'students kitne', 'bachche kitne')) {
    return { answer: `There are ${db.students.length} students in total. Ask "class-wise students" for the breakdown.` };
  }
  if (has('teacher', 'staff kitne', 'kitne teacher')) {
    return { answer: `There are ${db.staff.length} staff members in total, including ${db.staff.filter(s => s.dept === 'Teacher').length} teachers.`,
      data: db.staff.map(s => ({ Name: s.name, Role: s.designation, Subject: s.subject || '-' })) };
  }
  if (has('bus kahan', 'bus kaha', 'where is the bus', 'bus location', 'live bus', 'driver kahan', 'bus tracking')) {
    if (!addonEnabled('busGps')) return { answer: 'Bus GPS tracking is disabled by Super Admin.' };
    const sharing = db.drivers.filter(d => d.sharing && d.lastLocation);
    if (!sharing.length) return { answer: 'No driver is sharing live location right now. Drivers share from their mobile link (Transport → Copy Driver Link → Start Sharing).',
      data: db.drivers.map(d => ({ Driver: d.name, Bus: d.busNo, Route: (db.routes.find(r => r.id === d.routeId) || {}).name || '-', Status: d.sharing ? 'Sharing' : 'Not sharing' })) };
    return { answer: sharing.length + ' bus(es) live now:',
      data: sharing.map(d => ({ Driver: d.name, Bus: d.busNo, Route: (db.routes.find(r => r.id === d.routeId) || {}).name || '-',
        Speed: d.lastLocation.speedKmh != null ? Math.round(d.lastLocation.speedKmh) + ' km/h' : '-',
        Updated: minutesAgo(d.lastLocation.updatedAt) + ' min ago',
        Location: 'https://maps.google.com/?q=' + d.lastLocation.lat + ',' + d.lastLocation.lng })) };
  }
  if (has('transport', 'bus', 'route')) {
    const live = db.drivers.filter(d => d.sharing && d.lastLocation).length;
    return { answer: `There are ${db.routes.length} transport routes and ${db.drivers.length} drivers. ${live} driver(s) sharing live GPS from mobile right now. Ask "where is the bus" for live locations.`,
      data: db.routes.map(r => { const d = driverForRoute(r.id); return { Route: r.name, Bus: r.busNo,
        Driver: d ? d.name : (r.driver || '-'), GPS: d && d.sharing ? 'Live' : 'Not sharing',
        Students: db.students.filter(s => s.transportRouteId === r.id).length }; }) };
  }
  if (has('library', 'book', 'kitab', 'overdue')) {
    const overdue = db.issues.filter(i => i.status === 'Overdue');
    return { answer: `The library has ${db.books.length} titles (${db.books.reduce((a, b) => a + b.copies, 0)} copies), issued ${db.issues.filter(i => i.status !== 'Returned').length}, overdue ${overdue.length}.`,
      data: overdue.map(i => ({ Book: (db.books.find(b => b.id === i.bookId) || {}).title, Student: stuName(i.studentId), 'Due Date': i.dueDate, Fine: money(i.fine) })) };
  }
  if (has('exam', 'pariksha', 'test kab')) {
    const ex = db.exams.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date));
    return { answer: ex.length ? 'Upcoming exams:' : 'There are no upcoming exams.',
      data: ex.map(e => ({ Exam: e.name, Class: e.className, Subject: e.subject, Date: e.date })) };
  }
  if (has('admission', 'enquiry', 'enquiries', 'naye admission')) {
    if (!addonEnabled('admissionsCrm')) return { answer: 'Admissions Enquiry CRM is disabled by Super Admin.' };
    const list = [...db.enquiries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    return { answer: `There are ${db.enquiries.length} enquiries in total, ${db.enquiries.filter(e => e.status === 'New').length} of them new. Recent:`,
      data: list.map(e => ({ Student: e.studentName, Class: e.className, Status: e.status, Date: e.date, Source: e.source })) };
  }
  if (has('homework', 'ghar ka kaam')) {
    const hw = db.homework.filter(h => h.date === t);
    const list = hw.length ? hw : [...db.homework].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return { answer: hw.length ? "Today's homework:" : 'No homework was assigned today. Recent homework:',
      data: list.map(h => ({ Class: h.className + '-' + h.section, Subject: h.subject, Homework: h.title, 'Due Date': h.dueDate })) };
  }
  if (has('expense', 'kharcha', 'kharch')) {
    const total = db.expenses.reduce((a, e) => a + e.amount, 0);
    return { answer: `Total recorded expenses ${money(total)}.`, data: db.expenses.map(e => ({ Title: e.title, Category: e.category, Amount: money(e.amount), Date: e.date })) };
  }
  if (has('notice', 'announcement')) {
    return { answer: 'Recent notices:', data: [...db.notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      .map(n => ({ Title: n.title, Audience: n.audience, Date: n.date })) };
  }
  if (has('risk', 'red zone', 'early warning', 'danger')) {
    const r = riskRadar();
    return { answer: `Risk Radar (rule-based): Red ${r.counts.Red}, Yellow ${r.counts.Yellow}, Green ${r.counts.Green}. Highest risk:`,
      data: r.list.filter(x => x.zone !== 'Green').slice(0, 10).map(x => ({ Student: x.name, Class: x.className + '-' + x.section, Zone: x.zone, Score: x.score, Reasons: x.reasons.join('; ') })) };
  }
  if (has('guardian', 'approval pending', 'pending approval')) {
    return { answer: `${db.guardians.filter(g => g.status === 'verified').length} verified guardians, ${db.guardians.filter(g => g.status === 'pending-approval').length} pending approval, ${db.guardians.filter(g => g.status === 'pending-otp').length} pending OTP.` };
  }
  if (has('notification', 'message status', 'delivery')) {
    const c = (st) => db.notifications.filter(n => n.status === st).length;
    return { answer: `Notifications: queued ${c('queued')}, quiet-hours ${c('queued-quiet-hours')}, sent ${c('sent')}, delivered ${c('delivered')}, failed ${c('failed')}, opted-out ${c('opted-out')}.` };
  }
  // student name lookup
  const found = db.students.find(s => q.includes(s.name.toLowerCase().split(' ')[0]) && s.name.toLowerCase().split(' ').every(p => q.includes(p)));
  if (found) {
    const due = db.feeDues.find(d => d.studentId === found.id);
    const att = db.attendance.filter(a => a.personId === found.id);
    const pct = att.length ? Math.round(att.filter(a => a.status !== 'Absent').length / att.length * 100) : 0;
    return { answer: `${found.name} — Class ${found.className}-${found.section}, Roll ${found.roll}. Fees status: ${due ? due.status : '-'}, balance ${due ? money(due.amount + (due.penalty || 0) - (due.paidAmount || 0)) : '-'}. Attendance ${pct}%. Parent: ${found.parentName} (${found.parentPhone}).` };
  }
  return { unknown: true, answer: 'Sorry, I did not understand that. You can ask: "today\'s collection", "pending fees", "defaulters list", "today\'s attendance", "total students", "class-wise students", "how many teachers", "transport routes", "library overdue", "upcoming exams", "recent enquiries", "today\'s homework".' };
}

async function genieSmart(qRaw, user) {
  const rule = genieRule(qRaw);
  if (!rule.unknown) return { ...rule, source: 'data' };
  if (!addonEnabled('ai'))
    return { answer: rule.answer + ' (Real AI is disabled by Super Admin — data commands above still work.)', source: 'data' };
  if (!aiConfigured()) return { answer: rule.answer, source: 'data' };
  const actorKey = 'user:' + (user ? user.id : 'anon');
  if (aiCapReached(actorKey))
    return { answer: rule.answer + ' (Daily AI limit reached for your account — data commands above still work.)', source: 'data' };
  try {
    const answer = await callAI([
      { role: 'system', content: 'You are the AI assistant of ' + branding().schoolName + ' (' + branding().tagline + '). ' +
        'Answer in the same language as the user (English, Hindi or Hinglish). Be brief and helpful. ' +
        'NEVER invent numbers, fees, dates or names. Use ONLY the school summary below for school facts. ' +
        'If the needed data is not in the summary, say so clearly and suggest the exact Genie command to ask ' +
        '(e.g. "today\'s collection", "pending fees", "defaulters list", "where is the bus").\n\nSchool summary:\n' +
        schoolSummaryContext() },
      { role: 'user', content: String(qRaw || '') },
    ], 600);
    aiRecordUsage(actorKey); saveDb();
    return { answer, source: 'ai' };
  } catch (e) {
    return { answer: rule.answer + ' (AI is busy, try again in a while.)', source: 'data', aiError: true };
  }
}

// ---------- http ----------
function sendJson(res, code, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 2e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.webmanifest':'application/manifest+json; charset=utf-8' };

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;
  if (parts[1] === 'branding' && method === 'GET') {
    return sendJson(res, 200, publicBranding());
  }
  if (parts[1] === 'login' && method === 'POST') {
    const body = await readBody(req);
    let user = db.users.find(u => u.email.toLowerCase() === String(body.email || '').toLowerCase());
    if (user && !verifyPassword(body.password || '', user)) user = null;
    if (!user) return sendJson(res, 401, { error: 'Incorrect email or password' });
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { userId: user.id, exp: Date.now() + 7 * 86400000 });
    audit(user, 'login', user.email); saveDb();
    return sendJson(res, 200, { user: publicUser(user), settings: db.settings },
      { 'Set-Cookie': `session=${token}; HttpOnly; Path=/; Max-Age=${7 * 86400}; SameSite=Lax` });
  }
  // ----- WhatsApp webhook (no login; optional shared secret) -----
  if (parts[1] === 'whatsapp' && parts[2] === 'inbound') {
    if (method === 'GET') {
      const challenge = url.searchParams.get('hub.challenge');
      if (challenge) { res.writeHead(200, { 'Content-Type':'text/plain' }); return res.end(challenge); }
      return sendJson(res, 200, { ok:true, webhook:'POST {from, text} or Evolution payload' });
    }
    if (method === 'POST') {
      if (process.env.WHATSAPP_WEBHOOK_SECRET &&
          req.headers['x-webhook-secret'] !== process.env.WHATSAPP_WEBHOOK_SECRET &&
          url.searchParams.get('secret') !== process.env.WHATSAPP_WEBHOOK_SECRET)
        return sendJson(res, 401, { error: 'Invalid webhook secret' });
      const body = await readBody(req);
      const data = body.data || {};
      const from = body.from || body.phone ||
        (data.key && data.key.remoteJid ? String(data.key.remoteJid).split('@')[0] : '') || '';
      const msg = data.message || {};
      const text = body.text || body.transcript || msg.conversation ||
        (msg.extendedTextMessage && msg.extendedTextMessage.text) ||
        (msg.audioMessage && msg.audioMessage.transcript) || data.transcript || '';
      if (!from || !text) return sendJson(res, 400, { error: 'from and text are required' });
      return sendJson(res, 200, await handleWhatsAppInbound(from, text));
    }
  }
  if (parts[1] === 'whatsapp' && parts[2] === 'status' && method === 'POST') {
    if (process.env.WHATSAPP_WEBHOOK_SECRET &&
        req.headers['x-webhook-secret'] !== process.env.WHATSAPP_WEBHOOK_SECRET &&
        url.searchParams.get('secret') !== process.env.WHATSAPP_WEBHOOK_SECRET)
      return sendJson(res, 401, { error: 'Invalid webhook secret' });
    const body = await readBody(req);
    const id = body.id || body.messageId || (body.data && body.data.id);
    const status = String(body.status || (body.data && body.data.status) || '').toLowerCase();
    const n = db.notifications.find(x => x.id === id);
    if (!n) return sendJson(res, 404, { error: 'Notification not found' });
    if (['sent','delivered','failed'].includes(status)) { n.status = status; if (status === 'delivered') n.sentAt = n.sentAt || nowIso(); }
    saveDb();
    return sendJson(res, 200, publicNotification(n));
  }
  // ----- driver mobile GPS (personal token link, no login) -----
  if (parts[1] === 'driver' && ['me','location','stop'].includes(parts[2])) {
    const body = method === 'POST' ? await readBody(req) : {};
    const token = url.searchParams.get('t') || body.t || body.token || req.headers['x-driver-token'];
    const driver = driverByToken(token);
    if (!driver) return sendJson(res, 401, { error: 'Invalid or expired driver link. Please ask the school office for a new link.' });
    const route = db.routes.find(r => r.id === driver.routeId);
    if (parts[2] === 'me' && method === 'GET') {
      return sendJson(res, 200, { driver: { name: driver.name, busNo: driver.busNo || (route && route.busNo) || '',
        routeName: route ? route.name : 'Not assigned', sharing: !!driver.sharing,
        lastLocation: driver.lastLocation || null, schoolName: branding().schoolName,
        tagline: branding().tagline, branding: publicBranding(),
        busGpsEnabled: addonEnabled('busGps') } });
    }
    if (parts[2] === 'stop' && method === 'POST') {
      driver.sharing = false; saveDb();
      return sendJson(res, 200, { ok: true, sharing: false });
    }
    if (parts[2] === 'location' && method === 'POST') {
      if (!addonEnabled('busGps'))
        return sendJson(res, 403, { error: 'Bus GPS tracking is disabled by Super Admin.' });
      const lat = Number(body.lat), lng = Number(body.lng);
      if (!isFinite(lat) || !isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
        return sendJson(res, 400, { error: 'Invalid location' });
      const now = Date.now();
      if (driver.lastLocation && driver.sharing &&
          now - new Date(driver.lastLocation.updatedAt).getTime() < 1000)
        return sendJson(res, 200, { ok: true, throttled: true, sharing: true });
      const speedKmh = body.speed != null && isFinite(Number(body.speed)) ? Math.round(Number(body.speed) * 3.6 * 10) / 10
        : (body.speedKmh != null && isFinite(Number(body.speedKmh)) ? Number(body.speedKmh) : null);
      driver.lastLocation = { lat, lng, speedKmh,
        accuracy: body.accuracy != null && isFinite(Number(body.accuracy)) ? Math.round(Number(body.accuracy)) : null,
        heading: body.heading != null && isFinite(Number(body.heading)) ? Math.round(Number(body.heading)) : null,
        updatedAt: nowIso() };
      driver.sharing = true;
      const today = todayStr(0);
      db.locationTrail = db.locationTrail.filter(p => p.date === today);
      db.locationTrail.push({ id: uid('loc'), driverId: driver.id, routeId: driver.routeId || '',
        lat, lng, speedKmh, date: today, at: nowIso() });
      const mine = db.locationTrail.filter(p => p.driverId === driver.id);
      if (mine.length > 200) {
        const drop = new Set(mine.slice(0, mine.length - 200).map(p => p.id));
        db.locationTrail = db.locationTrail.filter(p => !drop.has(p.id));
      }
      const arrivalQueued = checkBusArrival(driver);
      saveDb();
      return sendJson(res, 200, { ok: true, sharing: true, updatedAt: driver.lastLocation.updatedAt, arrivalQueued });
    }
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const user = getSession(req);
  if (!user) return sendJson(res, 401, { error: 'Login required' });
  if (parts[1] === 'logout' && method === 'POST') {
    const m = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
    if (m) sessions.delete(m[1]);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'session=; HttpOnly; Path=/; Max-Age=0' });
  }
  if (parts[1] === 'me') return sendJson(res, 200, { user: publicUser(user), settings: db.settings });
  if (parts[1] === 'dashboard') return sendJson(res, 200, dashboardData(user));
  // ----- transport live tracking + drivers -----
  if (parts[1] === 'transport' && parts[2] === 'live' && method === 'GET') {
    if (!addonEnabled('busGps'))
      return sendJson(res, 200, { disabled: true, drivers: [], routes: [],
        note: 'Bus GPS tracking is disabled by Super Admin. Super Admin can enable it from Add-ons Control.',
        school: { name: branding().schoolName, lat: null, lng: null }, serverTime: nowIso() });
    const all = ['admin','teacher','office','super'].includes(user.role);
    let routeIds = null;
    if (!all) {
      const stu = db.students.find(x => x.id === user.linkedStudentId);
      routeIds = stu && stu.transportRouteId ? [stu.transportRouteId] : [];
    }
    const includePhone = ['admin','office','super'].includes(user.role);
    const drivers = db.drivers
      .filter(d => all || routeIds.includes(d.routeId))
      .map(d => ({ ...publicDriver(d, includePhone),
        trail: db.locationTrail.filter(p => p.driverId === d.id).slice(-50)
          .map(p => ({ lat: p.lat, lng: p.lng, at: p.at })) }));
    const routes = db.routes.filter(r => all || routeIds.includes(r.id)).map(r => {
      const d = driverForRoute(r.id);
      return { id: r.id, name: r.name, busNo: r.busNo, startPoint: r.startPoint, endPoint: r.endPoint,
        driverId: d ? d.id : '', driverName: d ? d.name : (r.driver || ''),
        studentsCount: db.students.filter(x => x.transportRouteId === r.id).length };
    });
    return sendJson(res, 200, { drivers, routes,
      school: { name: branding().schoolName,
        lat: db.settings.schoolLat ? Number(db.settings.schoolLat) : null,
        lng: db.settings.schoolLng ? Number(db.settings.schoolLng) : null },
      serverTime: nowIso() });
  }
  if (parts[1] === 'drivers') {
    const canManage = ['admin','office','super'].includes(user.role);
    const includePhone = ['admin','office','super'].includes(user.role);
    if (method === 'GET' && !parts[2]) {
      if (!['admin','office','teacher','super'].includes(user.role))
        return sendJson(res, 403, { error: 'Not allowed' });
      return sendJson(res, 200, db.drivers.map(d => publicDriver(d, includePhone)));
    }
    if (!canManage) return sendJson(res, 403, { error: 'Only Admin / Office can manage drivers' });
    if (method === 'POST' && !parts[2]) {
      const body = await readBody(req);
      if (!body.name) return sendJson(res, 400, { error: 'Driver name is required' });
      const driver = { id: uid('drv'), name: String(body.name), phone: String(body.phone || ''),
        licenseNo: String(body.licenseNo || ''), status: 'active', routeId: '', busNo: String(body.busNo || ''),
        tokenHash: '', tokenCreatedAt: '', lastLocation: null, sharing: false };
      db.drivers.unshift(driver);
      if (body.routeId) syncDriverRoute(driver, body.routeId);
      const token = newDriverToken(driver);
      audit(user, 'driver-create', driver.name + (driver.routeId ? ' route=' + driver.routeId : ''));
      saveDb();
      return sendJson(res, 201, { driver: publicDriver(driver, true), token,
        link: '/driver.html?t=' + token,
        note: 'Copy this driver link now and send it to the driver. It is shown only once; regenerate to get a new link.' });
    }
    const driver = db.drivers.find(d => d.id === parts[2]);
    if (!driver) return sendJson(res, 404, { error: 'Driver not found' });
    if (method === 'PUT' && !parts[3]) {
      const body = await readBody(req);
      ['name','phone','licenseNo','busNo'].forEach(k => { if (body[k] !== undefined) driver[k] = String(body[k]); });
      if (body.status && ['active','inactive'].includes(body.status)) {
        driver.status = body.status;
        if (body.status === 'inactive') driver.sharing = false;
      }
      if (body.routeId !== undefined) {
        syncDriverRoute(driver, body.routeId);
        audit(user, 'driver-assign', driver.name + ' -> ' + (body.routeId || 'unassigned'));
      } else if (driver.routeId) syncDriverRoute(driver, driver.routeId);
      audit(user, 'driver-update', driver.name);
      saveDb();
      return sendJson(res, 200, publicDriver(driver, true));
    }
    if (method === 'POST' && parts[3] === 'assign') {
      const body = await readBody(req);
      syncDriverRoute(driver, body.routeId || '');
      audit(user, 'driver-assign', driver.name + ' -> ' + (body.routeId || 'unassigned'));
      saveDb();
      return sendJson(res, 200, publicDriver(driver, true));
    }
    if (method === 'POST' && parts[3] === 'regenerate-token') {
      const token = newDriverToken(driver);
      audit(user, 'driver-token-regenerate', driver.name);
      saveDb();
      return sendJson(res, 200, { driver: publicDriver(driver, true), token,
        link: '/driver.html?t=' + token,
        note: 'New driver link. Old link will stop working. Copy and send it to the driver now; it is shown only once.' });
    }
    if (method === 'POST' && parts[3] === 'deactivate') {
      driver.status = 'inactive'; driver.sharing = false;
      audit(user, 'driver-deactivate', driver.name); saveDb();
      return sendJson(res, 200, publicDriver(driver, true));
    }
    if (method === 'DELETE' && !parts[3]) {
      syncDriverRoute(driver, '');
      db.drivers = db.drivers.filter(d => d.id !== driver.id);
      audit(user, 'driver-delete', driver.name); saveDb();
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 404, { error: 'Unknown driver action' });
  }
  if (parts[1] === 'genie' && method === 'POST') {
    const body = await readBody(req);
    return sendJson(res, 200, await genieSmart(body.question, user));
  }
  if (parts[1] === 'settings') {
    if (method === 'GET') return sendJson(res, 200, db.settings);
    if (method === 'PUT') {
      if (!isAdminRole(user)) return sendJson(res, 403, { error: 'Only Admin / Super Admin can change settings' });
      const body = await readBody(req);
      if (body.schoolName !== undefined && !String(body.schoolName).trim())
        return sendJson(res, 400, { error: 'School name cannot be empty' });
      if (body.theme !== undefined && body.theme && !/^#[0-9a-fA-F]{6}$/.test(String(body.theme)))
        return sendJson(res, 400, { error: 'Theme colour must be a hex colour like #f5b301' });
      ['schoolName','tagline','theme','academicYear','logoText','upiId','upiPayeeName','customDomain','schoolLat','schoolLng','razorpayKeyId','aiModel','aiApiUrl','whatsappApiUrl','smsApiUrl']
        .forEach(k => { if (body[k] !== undefined) db.settings[k] = String(body[k]); });
      if (!db.settings.branding) db.settings.branding = {};
      if (body.schoolName !== undefined) db.settings.branding.schoolName = String(body.schoolName).trim();
      if (body.tagline !== undefined) db.settings.branding.tagline = String(body.tagline);
      if (body.theme !== undefined) db.settings.branding.accentColor = String(body.theme);
      ['geofenceRadius','quietStart','quietEnd','dailyCap','planLimitStudents','notificationCapMonthly','aiDailyCap']
        .forEach(k => { if (body[k] !== undefined) db.settings[k] = Number(body[k]); });
      ['geofenceEnabled','smsFallbackEnabled'].forEach(k => { if (body[k] !== undefined) db.settings[k] = !!body[k]; });
      audit(user, 'settings-update', Object.keys(body).join(','));
      saveDb(); return sendJson(res, 200, db.settings);
    }
  }
  if (parts[1] === 'branding' && method === 'PUT') {
    if (!['admin','super'].includes(user.role))
      return sendJson(res, 403, { error: 'Only Admin / Super Admin can change branding' });
    const body = await readBody(req);
    const cur = branding();
    const next = { ...cur };
    if (body.schoolName !== undefined) {
      if (!String(body.schoolName).trim()) return sendJson(res, 400, { error: 'School name cannot be empty' });
      next.schoolName = String(body.schoolName).trim().slice(0, 120);
    }
    if (body.tagline !== undefined) next.tagline = String(body.tagline).slice(0, 160);
    ['primaryColor','accentColor'].forEach(k => {
      if (body[k] !== undefined) {
        if (!/^#[0-9a-fA-F]{6}$/.test(String(body[k]))) next[k] = null;
        else next[k] = String(body[k]).toLowerCase();
      }
    });
    if (next.primaryColor === null || next.accentColor === null)
      return sendJson(res, 400, { error: 'Colours must be hex like #0a1628 / #f5b301' });
    if (body.logoDataUrl !== undefined) {
      const v = String(body.logoDataUrl || '');
      if (v) {
        const m = v.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return sendJson(res, 400, { error: 'Logo must be a PNG/JPG/WebP/GIF image' });
        const bytes = Math.floor(m[2].length * 3 / 4);
        if (bytes > 300 * 1024) return sendJson(res, 400, { error: 'Logo is too large (max 300KB). Please use a smaller image.' });
      }
      next.logoDataUrl = v;
    }
    db.settings.branding = next;
    syncBrandingMirrors();
    const sch = currentSchool(); if (sch) sch.name = next.schoolName;
    audit(user, 'branding-update', Object.keys(body).join(',') + ' name=' + next.schoolName);
    saveDb();
    return sendJson(res, 200, { branding: publicBranding(), settings: db.settings });
  }
  // ----- add-ons control (Super Admin enable/disable + config) -----
  if (parts[1] === 'addons' && parts[2] && (method === 'PUT' || method === 'POST')) {
    if (user.role !== 'super')
      return sendJson(res, 403, { error: 'Only Super Admin can enable/disable add-ons' });
    const name = parts[2];
    if (!ADDON_NAMES.includes(name)) return sendJson(res, 404, { error: 'Unknown add-on' });
    const body = await readBody(req);
    if (!db.settings.addons[name]) db.settings.addons[name] = { enabled: false };
    const changedFields = [];
    const validUrl = (v) => !v || /^https?:\/\//i.test(String(v));
    if (name === 'whatsapp' && body.apiUrl !== undefined) {
      if (!validUrl(body.apiUrl)) return sendJson(res, 400, { error: 'WhatsApp API URL must start with http:// or https://' });
      db.settings.whatsappApiUrl = String(body.apiUrl).trim(); changedFields.push('apiUrl');
    }
    if (name === 'sms') {
      if (body.apiUrl !== undefined) {
        if (!validUrl(body.apiUrl)) return sendJson(res, 400, { error: 'SMS API URL must start with http:// or https://' });
        db.settings.smsApiUrl = String(body.apiUrl).trim(); changedFields.push('apiUrl');
      }
      if (body.fallbackEnabled !== undefined) {
        db.settings.smsFallbackEnabled = !!body.fallbackEnabled; changedFields.push('fallbackEnabled');
      }
    }
    if (name === 'razorpay' && body.keyId !== undefined) {
      db.settings.razorpayKeyId = String(body.keyId).trim(); changedFields.push('keyId');
    }
    if (name === 'upi') {
      if (body.upiId !== undefined) { db.settings.upiId = String(body.upiId).trim(); changedFields.push('upiId'); }
      if (body.payeeName !== undefined) { db.settings.upiPayeeName = String(body.payeeName).trim(); changedFields.push('payeeName'); }
    }
    if (name === 'customDomain' && body.domain !== undefined) {
      const d = String(body.domain).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
      if (d && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d))
        return sendJson(res, 400, { error: 'Enter a valid domain like school.example.com' });
      db.settings.customDomain = d; changedFields.push('domain');
    }
    if (name === 'ai') {
      if (body.model !== undefined) { db.settings.aiModel = String(body.model).trim(); changedFields.push('model'); }
      if (body.apiUrl !== undefined) {
        if (!validUrl(body.apiUrl)) return sendJson(res, 400, { error: 'AI provider URL must start with http:// or https://' });
        db.settings.aiApiUrl = String(body.apiUrl).trim(); changedFields.push('apiUrl');
      }
      if (body.dailyCap !== undefined) {
        db.settings.aiDailyCap = Math.max(1, Number(body.dailyCap) || 50); changedFields.push('dailyCap');
      }
    }
    let toggled = null;
    if (body.enabled !== undefined) {
      const was = !!db.settings.addons[name].enabled;
      db.settings.addons[name].enabled = !!body.enabled;
      if (was !== !!body.enabled) toggled = !!body.enabled;
      if (name === 'cctv') {
        const sch = currentSchool();
        if (sch) { sch.featureFlags = sch.featureFlags || {}; sch.featureFlags.cctvAttendance = !!body.enabled; }
      }
      if (name === 'busGps' && !body.enabled) db.drivers.forEach(d => { d.sharing = false; });
    }
    if (toggled !== null)
      audit(user, toggled ? 'addon-enable' : 'addon-disable', name);
    if (changedFields.length)
      audit(user, 'addon-config', name + ' fields=' + changedFields.join(','));
    saveDb();
    // revive notifications that were held only because the add-on was disabled
    if (toggled === true && (name === 'whatsapp' || name === 'sms')) {
      let revived = 0;
      db.notifications.forEach(n => {
        if (n.status === 'disabled' && (n.channel === name || (name === 'sms' && smsFallbackReady()))) {
          n.status = 'queued'; n.error = ''; revived++;
        }
      });
      if (revived) { audit(user, 'addon-revive-notifications', name + ' revived=' + revived); saveDb(); }
      processQueue().catch(() => {});
    }
    return sendJson(res, 200, addonsPayload(user));
  }
  if (parts[1] === 'search') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    if (!q) return sendJson(res, 200, { students: [], staff: [], books: [] });
    return sendJson(res, 200, {
      students: visibleList(user, 'students', db.students).filter(s => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q)).slice(0, 10),
      staff: visibleList(user, 'staff', db.staff).filter(s => s.name.toLowerCase().includes(q)).slice(0, 10),
      books: db.books.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)).slice(0, 10),
    });
  }
  if (parts[1] === 'fees' && parts[2] === 'collect' && method === 'POST') {
    if (!canWrite(user, 'payments')) return sendJson(res, 403, { error: 'You do not have permission to collect fees' });
    const body = await readBody(req);
    const student = db.students.find(s => s.id === body.studentId);
    if (!student) return sendJson(res, 404, { error: 'Student not found' });
    const amount = Number(body.amount) || 0, penalty = Number(body.penalty) || 0;
    if (amount <= 0) return sendJson(res, 400, { error: 'Please enter a valid amount' });
    const payment = { id: uid('pay'), studentId: student.id, amount, penalty, mode: body.mode || 'UPI',
      date: body.date || todayStr(0), receiptNo: 'RCPT-' + (db.receiptSeq++), head: body.head || 'Monthly Fee', note: body.note || '' };
    db.payments.push(payment);
    let due = db.feeDues.find(d => d.studentId === student.id && d.status !== 'Paid')
      || db.feeDues.find(d => d.studentId === student.id);
    if (due) {
      due.paidAmount = (due.paidAmount || 0) + amount;
      due.status = due.paidAmount >= due.amount ? 'Paid' : 'Partial';
    }
    const notif = notifyStudentGuardians(student, 'receipt',
      { amount: money(amount + penalty), receipt: payment.receiptNo },
      { critical: true, dedupePrefix: 'receipt:' + payment.id });
    audit(user, 'fee-collect', student.name + ' ' + money(amount + penalty) + ' ' + payment.receiptNo);
    saveDb();
    return sendJson(res, 201, { payment, student: student.name, due, receiptNotificationsQueued: notif.queued });
  }
  if (parts[1] === 'fees' && parts[2] === 'summary') {
    const f = feeSummary();
    return sendJson(res, 200, { totalDue: f.totalDue, totalPaid: f.totalPaid, pendingAmount: f.pendingAmount,
      pendingCount: f.pendingCount, today: collectionOn(todayStr(0)),
      defaulters: f.defaulters.map(x => ({ studentId: x.student.id, name: x.student.name,
        className: x.student.className, section: x.student.section, parentPhone: x.student.parentPhone, balance: x.balance, dueDate: x.due.dueDate })) });
  }
  if (parts[1] === 'attendance' && parts[2] === 'bulk' && method === 'POST') {
    if (!canWrite(user, 'attendance')) return sendJson(res, 403, { error: 'You do not have permission to mark attendance' });
    const body = await readBody(req);
    const date = body.date || todayStr(0), type = body.type || 'student';
    if (type === 'student' && body.className && !teacherClassOk(user, body.className))
      return sendJson(res, 403, { error: 'Teachers can mark attendance only for their own class (' + user.className + '-' + (user.section || 'A') + ')' });
    if (db.settings.geofenceEnabled && type === 'student') {
      const lat = Number(body.lat), lng = Number(body.lng);
      if (!body.lat || !body.lng) return sendJson(res, 400, { error: 'GPS geofence is ON: location is required to mark attendance' });
      const dist = haversineM(lat, lng, Number(db.settings.schoolLat), Number(db.settings.schoolLng));
      if (dist > Number(db.settings.geofenceRadius || 300))
        return sendJson(res, 403, { error: 'Outside school geofence (' + Math.round(dist) + 'm away, allowed ' + db.settings.geofenceRadius + 'm)' });
    }
    let saved = 0;
    (body.records || []).forEach(r => {
      const existing = db.attendance.find(a => a.date === date && a.type === type && a.personId === r.personId);
      if (existing) { existing.status = r.status; }
      else {
        const person = type === 'student' ? db.students.find(s => s.id === r.personId) : db.staff.find(s => s.id === r.personId);
        db.attendance.push({ id: uid('att'), date, type, personId: r.personId,
          className: person && person.className ? person.className : (body.className || ''),
          section: person && person.section ? person.section : '', status: r.status });
      }
      saved++;
    });
    let parentsInformed = 0;
    if (type === 'student') {
      (body.records || []).filter(r => r.status === 'Absent' || r.status === 'Late').forEach(r => {
        const student = db.students.find(s => s.id === r.personId); if (!student) return;
        const res2 = notifyStudentGuardians(student, r.status === 'Absent' ? 'absent' : 'late',
          { date }, { critical: true, dedupePrefix: r.status.toLowerCase() + ':' + date + ':' + student.id });
        parentsInformed += res2.queued + res2.deduped;
      });
    }
    audit(user, 'attendance-submit', type + ' ' + date + ' class ' + (body.className || '-') + ' saved=' + saved + ' parentsInformed=' + parentsInformed);
    saveDb();
    return sendJson(res, 200, { saved, summary: attendanceOn(date, type), parentsInformed });
  }
  if (parts[1] === 'enquiries' && parts[3] === 'convert' && method === 'POST') {
    if (!addonEnabled('admissionsCrm'))
      return sendJson(res, 403, { error: 'Admissions Enquiry CRM is disabled by Super Admin' });
    if (!canWrite(user, 'enquiries')) return sendJson(res, 403, { error: 'You do not have permission' });
    const enq = db.enquiries.find(e => e.id === parts[2]);
    if (!enq) return sendJson(res, 404, { error: 'Enquiry not found' });
    const body = await readBody(req);
    const student = { id: uid('stu'), admissionNo: 'KS2026' + (2000 + db.students.length),
      name: enq.studentName, className: body.className || enq.className, section: body.section || 'A',
      roll: String(db.students.filter(s => s.className === (body.className || enq.className)).length + 1),
      dob: body.dob || '', gender: body.gender || '', parentName: enq.parentName, parentPhone: enq.phone,
      parentEmail: '', address: body.address || '', udise: body.udise || '', transportRouteId: '',
      status: 'Active', admissionDate: todayStr(0) };
    db.students.push(student);
    enq.status = 'Admitted';
    const amount = 2500 + Number(student.className) * 150 + 600;
    db.feeDues.push({ id: uid('due'), studentId: student.id, head: 'Monthly Fee — ' + todayStr(0).slice(0, 7),
      amount, penalty: 0, dueDate: todayStr(5), paidAmount: 0, status: 'Pending' });
    audit(user, 'enquiry-convert', student.name + ' ' + student.admissionNo);
    saveDb();
    return sendJson(res, 201, { student, enquiry: enq });
  }
  if (parts[1] === 'library' && (parts[2] === 'issue' || parts[2] === 'return') && method === 'POST') {
    if (!canWrite(user, 'issues') && user.role !== 'teacher') return sendJson(res, 403, { error: 'You do not have permission' });
    const body = await readBody(req);
    if (parts[2] === 'issue') {
      const book = db.books.find(b => b.id === body.bookId);
      if (!book) return sendJson(res, 404, { error: 'Book not found' });
      if (book.available <= 0) return sendJson(res, 400, { error: 'This book is not available' });
      book.available--;
      const issue = { id: uid('iss'), bookId: book.id, studentId: body.studentId, issueDate: todayStr(0),
        dueDate: body.dueDate || todayStr(14), returnDate: '', fine: 0, status: 'Issued' };
      db.issues.push(issue); saveDb();
      return sendJson(res, 201, issue);
    }
    const issue = db.issues.find(i => i.id === body.issueId);
    if (!issue) return sendJson(res, 404, { error: 'Issue record not found' });
    issue.status = 'Returned'; issue.returnDate = todayStr(0);
    if (body.fine !== undefined) issue.fine = Number(body.fine) || 0;
    const book = db.books.find(b => b.id === issue.bookId);
    if (book) book.available = Math.min(book.copies, book.available + 1);
    saveDb();
    return sendJson(res, 200, issue);
  }
  if (parts[1] === 'messages' && parts[2] === 'send' && method === 'POST') {
    if (!isAdminRole(user)) return sendJson(res, 403, { error: 'Only Admin / Super Admin can send messages' });
    const body = await readBody(req);
    const msg = { id: uid('msg'), channel: body.channel || 'WhatsApp', template: body.template || 'General',
      recipientGroup: body.recipientGroup || 'All Parents', body: body.body || '', date: todayStr(0),
      status: 'Queued (API not connected)' };
    if (msg.channel === 'WhatsApp' && !addonEnabled('whatsapp') && !smsFallbackReady())
      msg.status = 'Disabled by Super Admin';
    else if (msg.channel === 'SMS' && !addonEnabled('sms'))
      msg.status = 'Disabled by Super Admin';
    // actual delivery happens through the notification queue below (per guardian)
    db.messages.unshift(msg);
    let queued = 0; const seen = new Set();
    db.students.forEach(st => verifiedGuardiansFor(st.id).forEach(g => {
      if (seen.has(g.id)) return; seen.add(g.id);
      const r = queueNotification({ guardian:g, template:'notice', studentId:st.id,
        vars:{ title: msg.template, body: msg.body }, channel: msg.channel === 'SMS' ? 'sms' : 'whatsapp',
        dedupeKey:'msg:' + msg.id + ':' + g.id });
      if (r.notification && !r.deduped) queued++;
    }));
    audit(user, 'message-send', msg.template + ' queued=' + queued);
    saveDb();
    return sendJson(res, 201, { ...msg, notificationsQueued: queued });
  }
  if (parts[1] === 'reportcard' && parts[2] && !parts[3]) {
    const student = db.students.find(s => s.id === parts[2]);
    if (!student) return sendJson(res, 404, { error: 'Student not found' });
    if ((user.role === 'parent' || user.role === 'student') && user.linkedStudentId !== student.id)
      return sendJson(res, 403, { error: 'You can only view your own report card' });
    const examName = url.searchParams.get('exam') || 'Unit Test 1';
    const rows = db.marks.filter(m => m.studentId === student.id && m.examName === examName);
    const total = rows.reduce((a, m) => a + m.marks, 0), max = rows.reduce((a, m) => a + m.maxMarks, 0);
    const pct = max ? Math.round(total / max * 1000) / 10 : 0;
    const grade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'E';
    return sendJson(res, 200, { student, examName, rows, total, max, percentage: pct, grade, settings: db.settings });
  }
  // ----- guardians -----
  if (parts[1] === 'guardians' && method === 'POST' && !parts[2]) {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only admin/office can add guardians' });
    const body = await readBody(req);
    const phone = normalizePhone(body.phone);
    if (!validPhone(phone)) return sendJson(res, 400, { error: 'Invalid guardian phone number' });
    const studentIds = body.studentIds || (body.studentId ? [body.studentId] : []);
    if (!studentIds.length) return sendJson(res, 400, { error: 'Select at least one student' });
    let guardian = db.guardians.find(g => g.phone === phone);
    if (guardian) {
      studentIds.forEach(id => { if (!guardian.studentIds.includes(id)) guardian.studentIds.push(id); });
      if (body.name) guardian.name = body.name;
    } else {
      guardian = { id: uid('grd'), name: body.name || 'Parent', phone, studentIds,
        primaryStudentId: studentIds[0], activeStudentId: studentIds[0], status: 'pending-otp',
        optOut: false, language: body.language || 'en', createdVia: 'office', createdAt: todayStr(0) };
      db.guardians.unshift(guardian);
    }
    if (body.language) guardian.language = body.language;
    if (guardian.status !== 'verified') issueOtp(guardian);
    audit(user, 'guardian-add', guardian.name + ' ' + phone + ' students=' + studentIds.join(','));
    saveDb();
    return sendJson(res, 201, { guardian, note: guardian.status === 'verified' ? 'Already verified' : 'OTP queued on WhatsApp (office-added: auto-approved after OTP)' });
  }
  if (parts[1] === 'guardians' && parts[2] && parts[3] && method === 'POST') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only admin/office can manage guardians' });
    const guardian = db.guardians.find(g => g.id === parts[2]);
    if (!guardian) return sendJson(res, 404, { error: 'Guardian not found' });
    const body = await readBody(req);
    const action = parts[3];
    if (action === 'approve') {
      guardian.status = 'verified';
      queueNotification({ guardian, template:'notice', vars:{ title:'Registration approved', body:'Your WhatsApp registration is approved. Send MENU to see options.' },
        dedupeKey:'approved:' + guardian.id + ':' + Date.now() });
    } else if (action === 'reject') guardian.status = 'restricted';
    else if (action === 'restrict') guardian.status = 'restricted';
    else if (action === 'unrestrict') guardian.status = 'pending-approval';
    else if (action === 'resend-otp') { if (guardian.status !== 'verified') issueOtp(guardian); }
    else if (action === 'primary') { guardian.primaryStudentId = body.studentId; guardian.activeStudentId = body.studentId; }
    else if (action === 'add-student') { if (!guardian.studentIds.includes(body.studentId)) guardian.studentIds.push(body.studentId); }
    else if (action === 'remove-student') guardian.studentIds = guardian.studentIds.filter(id => id !== body.studentId);
    else if (action === 'language') guardian.language = body.language === 'hi' ? 'hi' : 'en';
    else return sendJson(res, 404, { error: 'Unknown guardian action' });
    audit(user, 'guardian-' + action, guardian.name + ' ' + guardian.phone);
    saveDb();
    return sendJson(res, 200, { guardian });
  }
  if (parts[1] === 'approvals' && method === 'GET') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only admin/office can view approvals' });
    return sendJson(res, 200, db.guardians.filter(g => g.status === 'pending-approval')
      .map(g => ({ ...g, students: g.studentIds.map(id => db.students.find(s => s.id === id)).filter(Boolean)
        .map(s => ({ id:s.id, name:s.name, className:s.className, section:s.section, studentCode:s.studentCode })) })));
  }
  // ----- notifications / delivery -----
  if (parts[1] === 'notifications' && parts[2] === 'report' && method === 'GET') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const counts = {};
    db.notifications.forEach(n => counts[n.status] = (counts[n.status] || 0) + 1);
    return sendJson(res, 200, { counts, total: db.notifications.length,
      whatsappConnected: whatsappConnected(), whatsappEnabled: addonEnabled('whatsapp'),
      smsConnected: addonEnabled('sms') && !!smsApiUrl(), smsEnabled: addonEnabled('sms'),
      list: db.notifications.slice(0, 200).map(publicNotification) });
  }
  if (parts[1] === 'notifications' && parts[2] === 'retry' && method === 'POST') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const body = await readBody(req);
    const targets = body.id ? db.notifications.filter(n => n.id === body.id)
      : db.notifications.filter(n => n.status === 'failed');
    let retried = 0;
    for (const n of targets) { n.attempts = 0; n.status = 'queued'; n.error = ''; retried++; await processNotification(n); }
    audit(user, 'notifications-retry', 'retried=' + retried);
    saveDb();
    return sendJson(res, 200, { retried, list: targets.map(publicNotification) });
  }
  if (parts[1] === 'templates' && method === 'GET') return sendJson(res, 200, TEMPLATES);
  if (parts[1] === 'jobs' && parts[2] === 'run' && method === 'POST') {
    if (!isAdminRole(user)) return sendJson(res, 403, { error: 'Only Admin / Super Admin can run jobs' });
    const result = runJobs();
    await processQueue();
    return sendJson(res, 200, result);
  }
  // ----- broadcast -----
  if (parts[1] === 'broadcast' && method === 'POST') {
    if (!isAdminRole(user)) return sendJson(res, 403, { error: 'Only Admin / Super Admin can broadcast' });
    if (!featureFlag('broadcast')) return sendJson(res, 403, { error: 'Broadcast feature is OFF for this school (Super Admin feature flag)' });
    const body = await readBody(req);
    if (!body.title || !body.body) return sendJson(res, 400, { error: 'Title and message are required' });
    const notice = { id: uid('nt'), title: body.title, body: body.body,
      audience: body.className ? 'Class ' + body.className + ' Parents' : 'Parents', date: todayStr(0) };
    db.notices.unshift(notice);
    let queued = 0, deduped = 0;
    const targets = body.className ? db.students.filter(s => s.className === String(body.className)) : db.students;
    const seenGuardians = new Set();
    targets.forEach(s => verifiedGuardiansFor(s.id).forEach(g => {
      if (seenGuardians.has(g.id)) return; seenGuardians.add(g.id);
      const r = queueNotification({ guardian: g, template:'notice', studentId: s.id,
        vars:{ title: body.title, body: body.body }, dedupePrefix: undefined,
        dedupeKey: 'broadcast:' + notice.id + ':' + g.id });
      if (r.notification && !r.deduped) queued++; else deduped++;
    }));
    audit(user, 'broadcast', body.title + ' class=' + (body.className || 'all') + ' queued=' + queued);
    saveDb();
    return sendJson(res, 201, { notice, queued, deduped, guardians: seenGuardians.size });
  }
  // ----- risk / usage / audit -----
  if (parts[1] === 'risk' && method === 'GET') {
    if (!['admin','teacher','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    return sendJson(res, 200, riskRadar());
  }
  if (parts[1] === 'usage' && method === 'GET') {
    if (!['admin','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    return sendJson(res, 200, usageData());
  }
  if (parts[1] === 'audit' && method === 'GET') {
    if (!['admin','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    return sendJson(res, 200, db.auditLog.slice(0, 300));
  }
  // ----- marks analysis -----
  if (parts[1] === 'marks' && parts[2] === 'analysis' && method === 'GET') {
    if (!['admin','teacher','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const examId = url.searchParams.get('examId');
    const rows = examId ? db.marks.filter(m => m.examId === examId) : db.marks;
    if (!rows.length) return sendJson(res, 200, { count:0, classAverage:null, topper:null, weakChapters:[] });
    const pcts = rows.map(m => ({ ...m, pct: m.marks / m.maxMarks * 100 }));
    const byStudent = {};
    pcts.forEach(m => { (byStudent[m.studentId] = byStudent[m.studentId] || []).push(m.pct); });
    const studentAvgs = Object.entries(byStudent).map(([id, arr]) => ({
      studentId:id, name:(db.students.find(s => s.id === id) || {}).name || id,
      avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) })).sort((a, b) => b.avg - a.avg);
    const byChapter = {};
    pcts.forEach(m => { const k = m.subject + ' — ' + (m.chapter || 'General'); (byChapter[k] = byChapter[k] || []).push(m.pct); });
    const weakChapters = Object.entries(byChapter).map(([chapter, arr]) => ({
      chapter, avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) }))
      .filter(x => x.avg < 60).sort((a, b) => a.avg - b.avg);
    return sendJson(res, 200, { count: rows.length,
      classAverage: Math.round(pcts.reduce((a, m) => a + m.pct, 0) / pcts.length),
      topper: studentAvgs[0] || null, studentAvgs, weakChapters });
  }
  // ----- remarks -----
  if (parts[1] === 'remarks' && parts[2] === 'polish' && method === 'POST') {
    const body = await readBody(req);
    return sendJson(res, 200, { polished: polishRemark(body.text), note: 'Rule-based cleanup (capitalisation, punctuation, filler removal)' });
  }
  // ----- report card send -----
  if (parts[1] === 'reportcard' && parts[2] && parts[3] === 'send' && method === 'POST') {
    if (!['admin','teacher','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const student = db.students.find(s => s.id === parts[2]);
    if (!student) return sendJson(res, 404, { error: 'Student not found' });
    const body = await readBody(req);
    const link = (process.env.PUBLIC_URL || 'https://smartschool.khansirai.cloud') + '/?report=' + student.id;
    const r = notifyStudentGuardians(student, 'reportcard',
      { exam: body.exam || 'Unit Test 1', link },
      { dedupePrefix: 'reportcard:' + student.id + ':' + (body.exam || 'Unit Test 1') + ':' + todayStr(0) });
    audit(user, 'reportcard-send', student.name + ' queued=' + r.queued);
    saveDb();
    return sendJson(res, 200, { queued: r.queued, deduped: r.deduped, link });
  }
  // ----- import / export -----
  if (parts[1] === 'import' && parts[2] === 'preview' && method === 'POST') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only admin/office can import' });
    const body = await readBody(req);
    return sendJson(res, 200, importPreview(body.csv || ''));
  }
  if (parts[1] === 'import' && parts[2] === 'confirm' && method === 'POST') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only admin/office can import' });
    const body = await readBody(req);
    const preview = importPreview(body.csv || '');
    let created = 0, merged = 0, guardiansCreated = 0, skipped = 0;
    preview.rows.forEach(r => {
      if (r.status === 'invalid') { skipped++; return; }
      let student = r.admissionNo ? db.students.find(s => s.admissionNo === r.admissionNo) : null;
      if (student && body.mergeDuplicates !== false) {
        student.name = r.name || student.name; student.className = r.className || student.className;
        student.section = r.section || student.section; merged++;
      } else if (!student) {
        student = { id: uid('stu'), admissionNo: r.admissionNo || 'KS2026' + (3000 + db.students.length),
          studentCode: 'STU-' + String(db.students.length + 1).padStart(3, '0'),
          name: r.name, className: r.className, section: r.section,
          roll: String(db.students.filter(s => s.className === r.className).length + 1),
          dob:'', gender:'', parentName: r.guardianName, parentPhone: r.guardianPhone.replace('+91',''),
          parentEmail:'', address:'', udise:'', transportRouteId:'', status:'Active', admissionDate: todayStr(0) };
        db.students.push(student); created++;
        db.feeDues.push({ id: uid('due'), studentId: student.id, head:'Monthly Fee — ' + todayStr(0).slice(0,7),
          amount: 2500 + Number(r.className || 5) * 150 + 600, penalty:0, dueDate: todayStr(5), paidAmount:0, status:'Pending' });
      } else { skipped++; return; }
      [[r.guardianName, r.guardianPhone], [r.guardian2Name, r.guardian2Phone]].forEach(([gName, gPhone]) => {
        if (!gPhone || !validPhone(gPhone)) return;
        let g = db.guardians.find(x => x.phone === gPhone);
        if (!g) {
          g = { id: uid('grd'), name: gName || student.parentName || 'Parent', phone: gPhone, studentIds: [],
            primaryStudentId: student.id, activeStudentId: student.id, status:'pending-otp',
            optOut:false, language:'en', createdVia:'office', createdAt: todayStr(0) };
          db.guardians.unshift(g); guardiansCreated++; issueOtp(g);
        }
        if (!g.studentIds.includes(student.id)) g.studentIds.push(student.id);
      });
    });
    audit(user, 'csv-import', `created=${created} merged=${merged} guardians=${guardiansCreated} skipped=${skipped}`);
    saveDb();
    return sendJson(res, 200, { created, merged, guardiansCreated, skipped, summary: preview.summary });
  }
  if (parts[1] === 'export' && parts[2] && method === 'GET') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const kind = parts[2].replace('.csv', '');
    let rows = [];
    if (kind === 'students') rows = db.students.map(s => ({ studentCode:s.studentCode, admissionNo:s.admissionNo, name:s.name,
      className:s.className, section:s.section, roll:s.roll, parentName:s.parentName, parentPhone:s.parentPhone, status:s.status }));
    else if (kind === 'fees') rows = db.feeDues.map(d => { const s = db.students.find(x => x.id === d.studentId) || {};
      return { student:s.name || '', studentCode:s.studentCode || '', head:d.head, amount:d.amount, penalty:d.penalty || 0,
        paid:d.paidAmount || 0, balance:d.amount + (d.penalty || 0) - (d.paidAmount || 0), dueDate:d.dueDate, status:d.status }; });
    else if (kind === 'notifications') rows = db.notifications.map(n => ({ date:n.date, to:n.to, template:n.template,
      channel:n.channel, status:displayStatus(n), attempts:n.attempts, body:n.body }));
    else return sendJson(res, 404, { error: 'Unknown export' });
    audit(user, 'csv-export', kind + ' rows=' + rows.length); saveDb();
    res.writeHead(200, { 'Content-Type':'text/csv; charset=utf-8',
      'Content-Disposition':'attachment; filename="' + kind + '.csv"' });
    return res.end(toCsv(rows));
  }
  // ----- AI modules -----
  if (parts[1] === 'ai' && method === 'POST') {
    const body = await readBody(req);
    const sch = currentSchool();
    if (parts[2] === 'test') {
      if (!['admin','super'].includes(user.role)) return sendJson(res, 403, { error: 'Only Admin / Super Admin can test AI connection' });
      const cfg = aiConfig();
      if (!addonEnabled('ai')) return sendJson(res, 200, { ok: false, connected: false, enabled: false,
        model: cfg.model, url: cfg.url, error: 'Real AI is disabled by Super Admin. Enable it from Add-ons Control.' });
      if (!cfg.key) return sendJson(res, 200, { ok: false, connected: false, model: cfg.model, url: cfg.url,
        error: 'AI is not connected. Set AI_API_KEY in server env (Coolify) — key is never stored in DB or shown in UI.' });
      try {
        const reply = await callAI([{ role: 'user', content: 'Reply with exactly: OK' }], 50);
        return sendJson(res, 200, { ok: true, connected: true, model: cfg.model, url: cfg.url, reply });
      } catch (e) {
        return sendJson(res, 200, { ok: false, connected: true, model: cfg.model, url: cfg.url,
          error: 'AI test failed: ' + e.message });
      }
    }
    if (parts[2] === 'study-coach') {
      if (!featureFlag('aiCoach') || (sch && sch.plan === 'Basic'))
        return sendJson(res, 403, { error: 'AI Coach is not enabled on this plan (Super Admin feature flag / plan)' });
      const student = db.students.find(s => s.id === body.studentId);
      if (!student) return sendJson(res, 404, { error: 'Student not found' });
      const base = studyCoach(student);
      if (addonEnabled('ai') && aiConfigured() && !aiCapReached('user:' + user.id)) {
        try {
          const tips = await callAI([
            { role: 'system', content: 'You are a school study coach. Give 4-5 short practical study tips in simple Hinglish for a Class ' +
              student.className + ' student weak in: ' + base.weak.map(w => w.subject + ' (' + w.chapter + ')').join(', ') +
              '. No marks/fees numbers. Brief bullet points.' },
            { role: 'user', content: 'Study tips please.' },
          ], 400);
          aiRecordUsage('user:' + user.id); saveDb();
          return sendJson(res, 200, { ...base, aiTips: tips, source: 'ai+rule',
            note: '7-day plan from marks data (rule-based) + AI tips from free model ' + aiConfig().model + '.' });
        } catch (e) { /* fall through to rule plan only */ }
      }
      return sendJson(res, 200, { ...base, source: 'rule' });
    }
    if (parts[2] === 'doubt') {
      if (!featureFlag('doubtSolver') || (sch && sch.plan === 'Basic'))
        return sendJson(res, 403, { error: 'Doubt Solver is not enabled on this plan (Super Admin feature flag / plan)' });
      const base = doubtSolver(body.question);
      if (base.refused) return sendJson(res, 200, { ...base, source: 'guardrail' });
      if (addonEnabled('ai') && aiConfigured() && !aiCapReached('user:' + user.id)) {
        try {
          const answer = await callAI([
            { role: 'system', content: 'You are a school doubt solver for ' + branding().schoolName +
              '. Explain step-by-step in simple Hinglish (Hindi in Roman script mixed with English terms), ' +
              'with one small example. School-safe only: never give exam paper answers or help in cheating; ' +
              'teach the concept instead. Keep it under 250 words.' },
            { role: 'user', content: String(body.question || '') },
          ], 600);
          aiRecordUsage('user:' + user.id); saveDb();
          return sendJson(res, 200, { refused: false, subject: base.subject, answer, source: 'ai' });
        } catch (e) { /* fall through to template */ }
      }
      return sendJson(res, 200, { ...base, source: 'rule' });
    }
    if (parts[2] === 'parent-summary') {
      const student = db.students.find(s => s.id === body.studentId);
      if (!student) return sendJson(res, 404, { error: 'Student not found' });
      const summary = parentSummary(student);
      let queued = 0;
      if (body.queue) {
        verifiedGuardiansFor(student.id).forEach(g => {
          const r = queueNotification({ guardian:g, template:'reply', body: summary, studentId: student.id,
            dedupeKey:'summary:' + student.id + ':' + todayStr(0) + ':' + g.id });
          if (r.notification && !r.deduped) queued++;
        });
        saveDb();
      }
      return sendJson(res, 200, { summary, queued });
    }
    return sendJson(res, 404, { error: 'Unknown AI module' });
  }
  // ----- add-ons / integrations status -----
  if (parts[1] === 'addons' && method === 'GET' && !parts[2]) {
    if (!['admin','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    return sendJson(res, 200, addonsPayload(user));
  }
  if (parts[1] === 'razorpay' && parts[2] === 'payment-link' && method === 'POST') {
    if (!['admin','office','super'].includes(user.role)) return sendJson(res, 403, { error: 'Not allowed' });
    const body = await readBody(req);
    const student = db.students.find(s => s.id === body.studentId);
    if (!student) return sendJson(res, 404, { error: 'Student not found' });
    const amount = Number(body.amount) || feeForStudent(student.id).balance;
    if (!addonEnabled('razorpay'))
      return sendJson(res, 403, { error: 'Razorpay Online Fees is disabled by Super Admin' });
    if (!db.settings.razorpayKeyId || !process.env.RAZORPAY_KEY_SECRET)
      return sendJson(res, 400, { error: 'Razorpay is not connected. Set Key ID in Settings and RAZORPAY_KEY_SECRET env on the server. No payment link was created.' });
    try {
      const auth = Buffer.from(db.settings.razorpayKeyId + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64');
      const r = await fetch('https://api.razorpay.com/v1/payment_links', { method:'POST',
        headers:{ 'Content-Type':'application/json', Authorization:'Basic ' + auth },
        body: JSON.stringify({ amount: Math.round(amount * 100), currency:'INR',
          description:'Fees — ' + student.name + ' (' + (student.studentCode || '') + ')',
          customer:{ name: student.parentName || student.name, contact: normalizePhone(student.parentPhone) } }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return sendJson(res, 502, { error: 'Razorpay error: ' + ((data.error && data.error.description) || r.status) });
      audit(user, 'razorpay-link', student.name + ' ' + money(amount)); saveDb();
      return sendJson(res, 201, { link: data.short_url, amount, student: student.name });
    } catch (e) { return sendJson(res, 502, { error: 'Razorpay unreachable' }); }
  }
  // ----- super admin: schools -----
  if (parts[1] === 'schools') {
    if (user.role !== 'super' && !(user.role === 'admin' && method === 'GET'))
      return sendJson(res, 403, { error: 'Only Super Admin can manage schools' });
    if (method === 'GET' && !parts[2]) return sendJson(res, 200, db.schools);
    if (method === 'POST' && parts[2] === 'seed-demo') {
      const slug = 'demo-' + crypto.randomBytes(2).toString('hex');
      const school = { id: uid('sch'), name:'Demo School ' + slug, slug, subdomain: slug + '.khansirai.cloud',
        plan:'Pro', featureFlags:{ cctvAttendance:false, aiCoach:true, doubtSolver:false, broadcast:true },
        usageCaps:{ students:300, notificationsMonthly:3000 },
        billing:{ perStudentRate:40, graceDays:7, status:'active' }, whatsappInstance:'pending setup',
        invoices:[], createdAt: todayStr(0) };
      db.schools.push(school); audit(user, 'school-seed-demo', school.name); saveDb();
      return sendJson(res, 201, school);
    }
    if (method === 'POST' && !parts[2]) {
      const body = await readBody(req);
      if (!body.name) return sendJson(res, 400, { error: 'School name is required' });
      const slug = String(body.slug || body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (db.schools.some(s => s.slug === slug)) return sendJson(res, 400, { error: 'Slug already exists' });
      const school = { id: uid('sch'), name: body.name, slug, subdomain: slug + '.khansirai.cloud',
        plan: ['Basic','Pro','AI-Max'].includes(body.plan) ? body.plan : 'Basic',
        featureFlags:{ cctvAttendance:false, aiCoach: body.plan !== 'Basic', doubtSolver: body.plan === 'AI-Max', broadcast:true },
        usageCaps:{ students: Number(body.studentCap) || 500, notificationsMonthly: Number(body.notificationCap) || 5000 },
        billing:{ perStudentRate: Number(body.perStudentRate) || 50, graceDays:7, status:'active' },
        whatsappInstance:'pending setup', invoices:[], createdAt: todayStr(0) };
      db.schools.push(school); audit(user, 'school-create', school.name + ' ' + school.subdomain); saveDb();
      return sendJson(res, 201, { ...school, note:'School record created. Subdomain DNS + WhatsApp instance setup is pending (not auto-provisioned).' });
    }
    const school = db.schools.find(s => s.id === parts[2]);
    if (!school) return sendJson(res, 404, { error: 'School not found' });
    if (method === 'PUT') {
      const body = await readBody(req);
      if (body.plan && ['Basic','Pro','AI-Max'].includes(body.plan)) school.plan = body.plan;
      if (body.featureFlags) {
        school.featureFlags = { ...school.featureFlags, ...body.featureFlags };
        if (school.id === db.settings.currentSchoolId && body.featureFlags.cctvAttendance !== undefined) {
          if (!db.settings.addons.cctv) db.settings.addons.cctv = {};
          db.settings.addons.cctv.enabled = !!body.featureFlags.cctvAttendance;
        }
      }
      if (body.usageCaps) school.usageCaps = { ...school.usageCaps, ...body.usageCaps };
      if (body.billing) school.billing = { ...school.billing, ...body.billing };
      if (body.name) school.name = body.name;
      audit(user, 'school-update', school.name + ' plan=' + school.plan); saveDb();
      return sendJson(res, 200, school);
    }
    if (method === 'POST' && parts[3]) {
      const body = await readBody(req);
      if (parts[3] === 'pause') school.billing.status = 'paused';
      else if (parts[3] === 'resume') school.billing.status = 'active';
      else if (parts[3] === 'grace') school.billing.status = 'grace';
      else if (parts[3] === 'invoice') {
        const studentsCount = school.id === db.settings.currentSchoolId ? db.students.length : 0;
        const invoice = { id: uid('inv'), month: todayStr(0).slice(0,7), students: studentsCount,
          rate: school.billing.perStudentRate, amount: studentsCount * school.billing.perStudentRate,
          status:'unpaid', date: todayStr(0), dueDate: addDays(todayStr(0), school.billing.graceDays || 7) };
        school.invoices.unshift(invoice);
        audit(user, 'school-invoice', school.name + ' ' + money(invoice.amount)); saveDb();
        return sendJson(res, 201, { school, invoice });
      } else if (parts[3] === 'delete') {
        if (school.id === db.settings.currentSchoolId) {
          if (body.confirm !== 'DELETE ' + school.slug)
            return sendJson(res, 400, { error: 'Current school: export data first, then type DELETE ' + school.slug + ' to confirm' });
          db.settings.currentSchoolId = '';
        }
        db.schools = db.schools.filter(s => s.id !== school.id);
        audit(user, 'school-delete', school.name); saveDb();
        return sendJson(res, 200, { ok:true, deleted: school.name });
      } else return sendJson(res, 404, { error: 'Unknown school action' });
      audit(user, 'school-' + parts[3], school.name); saveDb();
      return sendJson(res, 200, school);
    }
  }

  // generic CRUD
  const resource = parts[1];
  if (resource === 'enquiries' && !addonEnabled('admissionsCrm'))
    return sendJson(res, 403, { error: 'Admissions Enquiry CRM is disabled by Super Admin' });
  if (RESOURCES.includes(resource)) {
    if (method === 'GET' && !parts[2]) {
      let list = visibleList(user, resource, db[resource]);
      if (resource === 'users') list = list.map(publicUser);
      if (resource === 'notifications') list = list.map(publicNotification);
      if (resource === 'guardians') list = list.map(g => ({ ...g, otpHash: undefined,
        students: g.studentIds.map(id => db.students.find(s => s.id === id)).filter(Boolean)
          .map(s => ({ id:s.id, name:s.name, className:s.className, section:s.section, studentCode:s.studentCode })) }));
      return sendJson(res, 200, list);
    }
    if (method === 'GET' && parts[2]) {
      const item = visibleList(user, resource, db[resource]).find(x => x.id === parts[2]);
      if (!item) return sendJson(res, 404, { error: 'Not found' });
      return sendJson(res, 200, resource === 'users' ? publicUser(item) : item);
    }
    if (!canWrite(user, resource)) return sendJson(res, 403, { error: 'You do not have permission to do this' });
    const body = await readBody(req);
    if (method === 'POST') {
      if (user.role === 'teacher' && ['homework','exams','notices'].includes(resource) && body.className && !teacherClassOk(user, body.className))
        return sendJson(res, 403, { error: 'Teachers can add only for their own class (' + user.className + ')' });
      if (user.role === 'teacher' && ['marks','remarks'].includes(resource)) {
        const st = db.students.find(x => x.id === body.studentId);
        if (st && !teacherClassOk(user, st.className))
          return sendJson(res, 403, { error: 'Teachers can add only for their own class students' });
      }
      const item = { ...body, id: uid(resource.slice(0, 3)) };
      if (resource === 'users') {
        if (body.role === 'super' && user.role !== 'super')
          return sendJson(res, 403, { error: 'Only Super Admin can create a Super Admin user' });
        if (!body.email || !body.password) return sendJson(res, 400, { error: 'Email and password are required' });
        const { salt, hash } = hashPassword(body.password);
        delete item.password; item.salt = salt; item.passwordHash = hash;
      }
      if (resource === 'books') { item.copies = Number(item.copies) || 1; item.available = item.copies; }
      if (resource === 'payroll') item.net = (Number(item.base) || 0) + (Number(item.allowances) || 0) - (Number(item.deductions) || 0);
      db[resource].unshift(item);
      let notificationsQueued = 0;
      if (resource === 'homework') {
        notificationsQueued = notifyClassGuardians(item.className, item.section, 'homework',
          { subject:item.subject, title:item.title, dueDate:item.dueDate, class:item.className + '-' + item.section },
          { dedupePrefix:'homework:' + item.id }).queued;
      }
      if (resource === 'marks') {
        const st = db.students.find(x => x.id === item.studentId);
        if (st) notificationsQueued = notifyStudentGuardians(st, 'marks',
          { detail: item.subject + ' ' + item.marks + '/' + item.maxMarks + ' (' + item.examName + ')' },
          { dedupePrefix:'marks:' + (item.examId || item.examName) + ':' + st.id + ':' + todayStr(0) }).queued;
      }
      if (resource === 'remarks') {
        item.date = item.date || todayStr(0); item.teacher = item.teacher || user.name; item.published = true;
        const st = db.students.find(x => x.id === item.studentId);
        if (st) notificationsQueued = notifyStudentGuardians(st, 'remark', { text:item.text },
          { dedupePrefix:'remark:' + item.id }).queued;
      }
      if (resource === 'notices') {
        const seen = new Set();
        db.students.forEach(st => verifiedGuardiansFor(st.id).forEach(g => {
          if (seen.has(g.id)) return; seen.add(g.id);
          const r = queueNotification({ guardian:g, template:'notice', studentId:st.id,
            vars:{ title:item.title, body:item.body }, dedupeKey:'notice:' + item.id + ':' + g.id });
          if (r.notification && !r.deduped) notificationsQueued++;
        }));
      }
      audit(user, resource + '-create', item.name || item.title || item.id);
      saveDb();
      return sendJson(res, 201, resource === 'users' ? publicUser(item) : { ...item, notificationsQueued });
    }
    const idx = db[resource].findIndex(x => x.id === parts[2]);
    if (idx < 0) return sendJson(res, 404, { error: 'Not found' });
    if (resource === 'users') {
      const target = db.users[idx];
      if (target.role === 'super' && user.role !== 'super')
        return sendJson(res, 403, { error: 'Only Super Admin can edit or delete a Super Admin user' });
      if (method === 'DELETE' && target.id === user.id)
        return sendJson(res, 403, { error: 'You cannot delete your own account' });
      if (method === 'PUT' && body.role === 'super' && user.role !== 'super')
        return sendJson(res, 403, { error: 'Only Super Admin can make a user Super Admin' });
      if (method === 'PUT' && target.id === user.id && body.role && body.role !== user.role)
        return sendJson(res, 403, { error: 'You cannot change your own role' });
    }
    if (method === 'PUT') {
      const { id, password, ...rest } = body;
      Object.assign(db[resource][idx], rest);
      if (resource === 'users' && password) {
        const { salt, hash } = hashPassword(password);
        db[resource][idx].salt = salt; db[resource][idx].passwordHash = hash;
      }
      if (resource === 'payroll') {
        const p = db[resource][idx];
        p.net = (Number(p.base) || 0) + (Number(p.allowances) || 0) - (Number(p.deductions) || 0);
      }
      if (resource === 'marks') {
        const st = db.students.find(x => x.id === db[resource][idx].studentId);
        if (st) notifyStudentGuardians(st, 'marks',
          { detail: db[resource][idx].subject + ' ' + db[resource][idx].marks + '/' + db[resource][idx].maxMarks },
          { dedupePrefix:'marks:' + (db[resource][idx].examId || '') + ':' + st.id + ':' + todayStr(0) });
      }
      audit(user, resource + '-update', db[resource][idx].name || db[resource][idx].title || parts[2]);
      saveDb();
      return sendJson(res, 200, resource === 'users' ? publicUser(db[resource][idx]) : db[resource][idx]);
    }
    if (method === 'DELETE') {
      audit(user, resource + '-delete', db[resource][idx].name || db[resource][idx].title || parts[2]);
      db[resource].splice(idx, 1); saveDb();
      return sendJson(res, 200, { ok: true });
    }
  }
  return sendJson(res, 404, { error: 'API not found' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/health') return sendJson(res, 200, { ok: true, app: branding().schoolName + ' — School ERP', date: todayStr(0) });
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = path.join(PUBLIC_DIR, path.normalize(file));
    const escHtml = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    if ((file === '/index.html' || file === '/driver.html') && fs.existsSync(filePath)) {
      const b = branding();
      let html = fs.readFileSync(filePath, 'utf8');
      html = html.replace(/<title>[^<]*<\/title>/,
        '<title>' + escHtml(b.schoolName) + ' — ' + escHtml(b.tagline) + '<\/title>');
      if (b.logoDataUrl)
        html = html.replace('<link rel="icon" href="/logo.jpg">',
          '<link rel="icon" href="' + b.logoDataUrl + '">');
      html = html.replace('content="#0f4c81"', 'content="' + b.primaryColor + '"');
      html = html.replace('content="#0a1628"', 'content="' + b.primaryColor + '"');
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
      return res.end(html);
    }
    if (file === '/manifest.webmanifest' && fs.existsSync(filePath)) {
      try {
        const man = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const b = branding();
        man.name = b.schoolName + ' — School ERP';
        man.short_name = b.schoolName.slice(0, 24);
        man.theme_color = b.primaryColor;
        res.writeHead(200, { 'Content-Type': MIME['.webmanifest'], 'Cache-Control': 'no-cache' });
        return res.end(JSON.stringify(man));
      } catch (e) { /* fall through to static */ }
    }
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const idx = path.join(PUBLIC_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      return res.end(fs.readFileSync(idx));
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': /\.(html|js|css|webmanifest)$/.test(filePath) ? 'no-cache' : 'public, max-age=86400' });
    res.end(fs.readFileSync(filePath));
  } catch (e) {
    console.error(e);
    sendJson(res, 500, { error: 'Server error' });
  }
});
server.listen(PORT, () => console.log(`Khan Sir's AI Academy School ERP running on port ${PORT}, data: ${DB_FILE}`));
