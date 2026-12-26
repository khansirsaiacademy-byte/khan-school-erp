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
    { id:'route_1', name:'Route 1 — Civil Lines', busNo:'UP-21-BT-4521', driver:'Ramesh Kumar', driverPhone:'9812345670', startPoint:'Civil Lines', endPoint:'Khan Sir\'s AI Academy', fee:1200 },
    { id:'route_2', name:'Route 2 — Station Road', busNo:'UP-21-BT-4522', driver:'Suresh Pal', driverPhone:'9812345671', startPoint:'Station Road', endPoint:'Khan Sir\'s AI Academy', fee:1000 },
    { id:'route_3', name:'Route 3 — Gandhi Nagar', busNo:'UP-21-BT-4523', driver:'Mohd Salim', driverPhone:'9812345672', startPoint:'Gandhi Nagar', endPoint:'Khan Sir\'s AI Academy', fee:900 },
  ];
  const students = firstNames.map((fn, i) => {
    const [cn, sec] = classes[i % classes.length];
    const ln = lastNames[i % lastNames.length];
    return {
      id: 'stu_' + (i + 1), admissionNo: 'KS2026' + String(1001 + i), name: fn + ' ' + ln,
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
      studentId:s.id, subject:sub, marks: 28 + ((i * 7 + j * 5) % 21), maxMarks:50 }));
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
    mkUser('Fatima Noor', 'teacher@khansirai.cloud', 'teacher', 'teacher123', { linkedStaffId:'stf_2' }),
    mkUser(students[1].parentName, 'parent@khansirai.cloud', 'parent', 'parent123', { linkedStudentId: students[1].id }),
    mkUser(students[1].name, 'student@khansirai.cloud', 'student', 'student123', { linkedStudentId: students[1].id }),
  ];
  return {
    settings: { schoolName:"Khan Sir's AI Academy", tagline:'School ERP — AI Powered', theme:'#f5b301', academicYear:'2026-27', logoText:'KS' },
    users, students, staff, enquiries, feeHeads, feeDues, payments, expenses, attendance,
    timetable, exams, marks, homework, onlineClasses, routes, books, issues, notices,
    messages: [{ id:'msg_1', channel:'WhatsApp', template:'Fee Reminder', recipientGroup:'Parents — Pending Fees',
      body:'Dear Parent, this month\'s fee is pending. Please pay at the earliest. — Khan Sir\'s AI Academy', date:t, status:'Queued (API not connected)' }],
    payroll, receiptSeq: rcpt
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
      return;
    } catch (e) { console.error('db parse error, reseeding', e.message); }
  }
  db = seed(); saveDb();
}
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
loadDb();

// ---------- auth / permissions ----------
const TEACHER_WRITE = ['attendance','homework','exams','marks','timetable','onlineClasses','notices'];
const RESOURCES = ['students','staff','enquiries','feeHeads','feeDues','payments','expenses','attendance','timetable','exams','marks','homework','onlineClasses','routes','books','issues','notices','messages','payroll','users'];
function canWrite(user, resource) {
  if (user.role === 'admin') return true;
  if (user.role === 'teacher') return TEACHER_WRITE.includes(resource);
  return false;
}
function visibleList(user, resource, list) {
  if (user.role === 'admin' || user.role === 'teacher') {
    return resource === 'users' && user.role !== 'admin' ? [] : list;
  }
  const sid = user.linkedStudentId;
  if (['students'].includes(resource)) return list.filter(x => x.id === sid);
  if (['payments','feeDues','marks','issues'].includes(resource)) return list.filter(x => x.studentId === sid);
  if (resource === 'attendance') return list.filter(x => x.personId === sid);
  if (['users','staff','payroll','expenses','enquiries','messages'].includes(resource)) return [];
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
  };
}

// ---------- AI Genie (rule-based over live DB) ----------
function genie(qRaw) {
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
  if (has('transport', 'bus', 'route')) {
    return { answer: `There are ${db.routes.length} transport routes. Live GPS tracking will be available once a GPS device is connected.`,
      data: db.routes.map(r => ({ Route: r.name, Bus: r.busNo, Driver: r.driver,
        Students: db.students.filter(s => s.transportRouteId === r.id).length })) };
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
  // student name lookup
  const found = db.students.find(s => q.includes(s.name.toLowerCase().split(' ')[0]) && s.name.toLowerCase().split(' ').every(p => q.includes(p)));
  if (found) {
    const due = db.feeDues.find(d => d.studentId === found.id);
    const att = db.attendance.filter(a => a.personId === found.id);
    const pct = att.length ? Math.round(att.filter(a => a.status !== 'Absent').length / att.length * 100) : 0;
    return { answer: `${found.name} — Class ${found.className}-${found.section}, Roll ${found.roll}. Fees status: ${due ? due.status : '-'}, balance ${due ? money(due.amount + (due.penalty || 0) - (due.paidAmount || 0)) : '-'}. Attendance ${pct}%. Parent: ${found.parentName} (${found.parentPhone}).` };
  }
  return { answer: 'Sorry, I did not understand that. You can ask: "today\'s collection", "pending fees", "defaulters list", "today\'s attendance", "total students", "class-wise students", "how many teachers", "transport routes", "library overdue", "upcoming exams", "recent enquiries", "today\'s homework".' };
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
  '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.ico':'image/x-icon' };

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;
  if (parts[1] === 'login' && method === 'POST') {
    const body = await readBody(req);
    let user = null;
    if (body.demoRole) user = db.users.find(u => u.role === body.demoRole);
    else {
      user = db.users.find(u => u.email.toLowerCase() === String(body.email || '').toLowerCase());
      if (user && !verifyPassword(body.password || '', user)) user = null;
    }
    if (!user) return sendJson(res, 401, { error: 'Incorrect email or password' });
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { userId: user.id, exp: Date.now() + 7 * 86400000 });
    return sendJson(res, 200, { user: publicUser(user), settings: db.settings },
      { 'Set-Cookie': `session=${token}; HttpOnly; Path=/; Max-Age=${7 * 86400}; SameSite=Lax` });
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
  if (parts[1] === 'genie' && method === 'POST') {
    const body = await readBody(req);
    return sendJson(res, 200, genie(body.question));
  }
  if (parts[1] === 'settings') {
    if (method === 'GET') return sendJson(res, 200, db.settings);
    if (method === 'PUT') {
      if (user.role !== 'admin') return sendJson(res, 403, { error: 'Only the admin can change settings' });
      const body = await readBody(req);
      ['schoolName','tagline','theme','academicYear','logoText'].forEach(k => { if (body[k] !== undefined) db.settings[k] = String(body[k]); });
      saveDb(); return sendJson(res, 200, db.settings);
    }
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
    saveDb();
    return sendJson(res, 201, { payment, student: student.name, due });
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
    saveDb();
    return sendJson(res, 200, { saved, summary: attendanceOn(date, type) });
  }
  if (parts[1] === 'enquiries' && parts[3] === 'convert' && method === 'POST') {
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
    if (user.role !== 'admin') return sendJson(res, 403, { error: 'Only the admin can send messages' });
    const body = await readBody(req);
    const msg = { id: uid('msg'), channel: body.channel || 'WhatsApp', template: body.template || 'General',
      recipientGroup: body.recipientGroup || 'All Parents', body: body.body || '', date: todayStr(0),
      status: 'Queued (API not connected)' };
    if (process.env.WHATSAPP_API_URL && process.env.WHATSAPP_API_KEY && msg.channel === 'WhatsApp') {
      try {
        const r = await fetch(process.env.WHATSAPP_API_URL, { method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.WHATSAPP_API_KEY },
          body: JSON.stringify({ template: msg.template, recipientGroup: msg.recipientGroup, body: msg.body }) });
        msg.status = r.ok ? 'Sent via WhatsApp API' : 'Failed (API error ' + r.status + ')';
      } catch (e) { msg.status = 'Failed (API unreachable)'; }
    }
    db.messages.unshift(msg); saveDb();
    return sendJson(res, 201, msg);
  }
  if (parts[1] === 'reportcard' && parts[2]) {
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
  // generic CRUD
  const resource = parts[1];
  if (RESOURCES.includes(resource)) {
    if (method === 'GET' && !parts[2]) {
      let list = visibleList(user, resource, db[resource]);
      if (resource === 'users') list = list.map(publicUser);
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
      const item = { ...body, id: uid(resource.slice(0, 3)) };
      if (resource === 'users') {
        if (!body.email || !body.password) return sendJson(res, 400, { error: 'Email and password are required' });
        const { salt, hash } = hashPassword(body.password);
        delete item.password; item.salt = salt; item.passwordHash = hash;
      }
      if (resource === 'books') { item.copies = Number(item.copies) || 1; item.available = item.copies; }
      if (resource === 'payroll') item.net = (Number(item.base) || 0) + (Number(item.allowances) || 0) - (Number(item.deductions) || 0);
      db[resource].unshift(item); saveDb();
      return sendJson(res, 201, resource === 'users' ? publicUser(item) : item);
    }
    const idx = db[resource].findIndex(x => x.id === parts[2]);
    if (idx < 0) return sendJson(res, 404, { error: 'Not found' });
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
      saveDb();
      return sendJson(res, 200, resource === 'users' ? publicUser(db[resource][idx]) : db[resource][idx]);
    }
    if (method === 'DELETE') {
      db[resource].splice(idx, 1); saveDb();
      return sendJson(res, 200, { ok: true });
    }
  }
  return sendJson(res, 404, { error: 'API not found' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/health') return sendJson(res, 200, { ok: true, app: "Khan Sir's AI Academy — School ERP", date: todayStr(0) });
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = path.join(PUBLIC_DIR, path.normalize(file));
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const idx = path.join(PUBLIC_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      return res.end(fs.readFileSync(idx));
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': filePath.endsWith('.html') ? 'no-cache' : 'public, max-age=3600' });
    res.end(fs.readFileSync(filePath));
  } catch (e) {
    console.error(e);
    sendJson(res, 500, { error: 'Server error' });
  }
});
server.listen(PORT, () => console.log(`Khan Sir's AI Academy School ERP running on port ${PORT}, data: ${DB_FILE}`));
