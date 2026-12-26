'use strict';
let ME = null, SETTINGS = null, VIEW = 'dashboard';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Error ' + r.status);
  return data;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 3200); }
const TEACHER_WRITE = ['attendance','homework','exams','marks','timetable','onlineClasses','notices'];
const canWrite = (res) => ME && (ME.role === 'admin' || (ME.role === 'teacher' && TEACHER_WRITE.includes(res)));
const isAdmin = () => ME && ME.role === 'admin';
function badge(status) {
  const s = String(status || '');
  const cls = /paid|present|active|admitted|returned|sent/i.test(s) ? 'green'
    : /pending|absent|overdue|rejected|failed/i.test(s) ? 'red'
    : /partial|late|visit|queued|issued/i.test(s) ? 'gold' : '';
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}
function table(headers, rows) {
  if (!rows.length) return '<p style="color:var(--muted)">Koi record nahi hai.</p>';
  return `<div class="tbl-wrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody></table></div>`;
}
function printHtml(html) { $('#print-area').innerHTML = html; window.print(); }
function openModal(title, bodyHtml) {
  $('#modal-root').innerHTML = `<div class="modal-bg" onclick="if(event.target===this)closeModal()">
    <div class="modal"><h3>${esc(title)}</h3>${bodyHtml}</div></div>`;
}
function closeModal() { $('#modal-root').innerHTML = ''; }
// fields: [{k,label,type,options,full,required}]
function openForm(title, fields, values, onSubmit) {
  const inputs = fields.map(f => {
    const v = values[f.k] ?? '';
    let input;
    if (f.type === 'select') input = `<select id="f_${f.k}">${(f.options || []).map(o => {
      const val = typeof o === 'object' ? o.value : o, lab = typeof o === 'object' ? o.label : o;
      return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea id="f_${f.k}" rows="3">${esc(v)}</textarea>`;
    else input = `<input id="f_${f.k}" type="${f.type || 'text'}" value="${esc(v)}" ${f.required ? 'required' : ''}>`;
    return `<div class="${f.full ? 'full' : ''}"><label>${esc(f.label)}</label>${input}</div>`;
  }).join('');
  openModal(title, `<form id="modal-form"><div class="form-grid">${inputs}</div>
    <div class="modal-actions"><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button>
    <button class="btn gold" type="submit">Save Karo</button></div></form>`);
  $('#modal-form').onsubmit = async (e) => {
    e.preventDefault();
    const out = {};
    fields.forEach(f => { let v = $('#f_' + f.k).value; if (f.type === 'number') v = Number(v) || 0; out[f.k] = v; });
    try { await onSubmit(out); closeModal(); } catch (err) { toast(err.message); }
  };
}
async function crudSave(resource, id, data, refresh) {
  if (id) await api('/api/' + resource + '/' + id, { method: 'PUT', body: data });
  else await api('/api/' + resource, { method: 'POST', body: data });
  toast('Save ho gaya ✓'); refresh();
}
async function crudDelete(resource, id, refresh) {
  if (!confirm('Pakka delete karna hai?')) return;
  try { await api('/api/' + resource + '/' + id, { method: 'DELETE' }); toast('Delete ho gaya'); refresh(); }
  catch (e) { toast(e.message); }
}
const actionBtns = (resource, id, editFn, refreshName) => canWrite(resource) || isAdmin()
  ? `<button class="btn small ghost" onclick="${editFn}('${id}')">Edit</button>
     <button class="btn small danger" onclick="crudDelete('${resource}','${id}',${refreshName})">Delete</button>` : '';

// ---------- login ----------
function renderLogin() {
  document.title = "Khan Sir's AI Academy — School ERP";
  $('#app').innerHTML = `<div class="login-wrap"><div class="login-card">
    <img class="logo" src="/logo.jpg" alt="Khan Sir's AI Academy">
    <h1>Khan Sir's AI Academy</h1><p class="sub">School ERP — AI Powered<br>Demo login ke liye role choose karo, ya email se login karo</p>
    <div class="demo-grid">
      <button class="demo-btn" onclick="demoLogin('admin')">👑 Admin<small>Poora control</small></button>
      <button class="demo-btn" onclick="demoLogin('teacher')">👩‍🏫 Teacher<small>Class + attendance</small></button>
      <button class="demo-btn" onclick="demoLogin('parent')">👨‍👩‍👧 Parent<small>Bachche ki fees/report</small></button>
      <button class="demo-btn" onclick="demoLogin('student')">🎓 Student<small>Homework + report card</small></button>
    </div>
    <div class="divider">— ya email + password —</div>
    <form id="login-form">
      <div class="field"><label>Email</label><input id="li-email" type="email" placeholder="admin@khansirai.cloud" required></div>
      <div class="field"><label>Password</label><input id="li-pass" type="password" required></div>
      <button class="btn gold" style="width:100%;padding:12px" type="submit">Login Karo</button>
    </form></div></div>`;
  $('#login-form').onsubmit = async (e) => { e.preventDefault();
    try { const d = await api('/api/login', { method: 'POST', body: { email: $('#li-email').value, password: $('#li-pass').value } });
      ME = d.user; SETTINGS = d.settings; renderShell(); }
    catch (err) { toast(err.message); } };
}
async function demoLogin(role) {
  try { const d = await api('/api/login', { method: 'POST', body: { demoRole: role } });
    ME = d.user; SETTINGS = d.settings; renderShell(); }
  catch (e) { toast(e.message); }
}
async function logout() { await api('/api/logout', { method: 'POST' }); ME = null; renderLogin(); }

// ---------- shell ----------
const NAV = [
  ['dashboard','🏠','Dashboard',['admin','teacher','parent','student']],
  ['genie','✨','AI Genie',['admin','teacher']],
  ['admissions','📝','Admissions & Enquiry',['admin']],
  ['students','🎓','Students',['admin','teacher','parent','student']],
  ['attendance','✅','Attendance',['admin','teacher','parent','student']],
  ['fees','💰','Fees & Finance',['admin','parent','student']],
  ['timetable','🕐','Timetable',['admin','teacher','parent','student']],
  ['exams','🏆','Exams & Report Card',['admin','teacher','parent','student']],
  ['homework','📚','Homework & Online Classes',['admin','teacher','parent','student']],
  ['transport','🚌','Transport',['admin','parent','student']],
  ['library','📖','Library',['admin','teacher','parent','student']],
  ['communication','📢','Communication',['admin','teacher','parent','student']],
  ['hr','👥','HR & Staff',['admin']],
  ['settings','⚙️','Settings & Users',['admin']],
];
function applyTheme() {
  if (SETTINGS && SETTINGS.theme) document.documentElement.style.setProperty('--gold', SETTINGS.theme);
  if (SETTINGS) document.title = SETTINGS.schoolName + ' — School ERP';
}
function renderShell() {
  applyTheme();
  const nav = NAV.filter(n => n[3].includes(ME.role));
  if (!nav.find(n => n[0] === VIEW)) VIEW = 'dashboard';
  $('#app').innerHTML = `<div class="layout">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><img src="/logo.jpg" alt="logo"><div><b>${esc(SETTINGS.schoolName)}</b><span>School ERP • ${esc(SETTINGS.academicYear)}</span></div></div>
      <nav class="nav">${nav.map(n => `<button data-view="${n[0]}" class="${VIEW === n[0] ? 'active' : ''}" onclick="go('${n[0]}')">${n[1]} ${n[2]}</button>`).join('')}</nav>
      <div class="side-foot"><b style="color:#fff">${esc(ME.name)}</b><br>${esc(ME.role)} • ${esc(ME.email)}
        <br><button onclick="logout()">Logout</button></div>
    </aside>
    <main class="main">
      <div class="topbar"><button class="hamburger" onclick="document.getElementById('sidebar').classList.toggle('open')">☰</button>
        <h2 id="view-title"></h2>
        <div class="searchbox"><input id="global-search" placeholder="🔍 Student / staff / book search..." oninput="globalSearch(this.value)">
          <div id="search-results"></div></div>
      </div>
      <div id="view"></div>
    </main>
    <nav class="bottom-nav">${[['dashboard','🏠','Home'],['genie','✨','Genie'],['students','🎓','Students'],['fees','💰','Fees'],['attendance','✅','Attend.']]
      .filter(n => nav.find(x => x[0] === n[0]))
      .map(n => `<button data-view="${n[0]}" class="${VIEW === n[0] ? 'active' : ''}" onclick="go('${n[0]}')"><span>${n[1]}</span>${n[2]}</button>`).join('')}</nav>
  </div>`;
  go(VIEW);
}
function go(view) {
  VIEW = view;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const item = NAV.find(n => n[0] === view);
  $('#view-title').textContent = item ? item[1] + ' ' + item[2] : '';
  const sb = $('#sidebar'); if (sb) sb.classList.remove('open');
  $('#view').innerHTML = '<p style="color:var(--muted)">Load ho raha hai...</p>';
  VIEWS[view]().catch(e => { $('#view').innerHTML = `<div class="panel">⚠️ ${esc(e.message)}</div>`; });
}
let searchTimer;
function globalSearch(q) {
  clearTimeout(searchTimer);
  const box = $('#search-results');
  if (!q.trim()) { box.innerHTML = ''; return; }
  searchTimer = setTimeout(async () => {
    const d = await api('/api/search?q=' + encodeURIComponent(q));
    const rows = [
      ...d.students.map(s => `<div onclick="go('students')">🎓 ${esc(s.name)} — Class ${esc(s.className)}-${esc(s.section)} (${esc(s.admissionNo)})</div>`),
      ...d.staff.map(s => `<div onclick="go('hr')">👤 ${esc(s.name)} — ${esc(s.designation)}</div>`),
      ...d.books.map(b => `<div onclick="go('library')">📖 ${esc(b.title)} — ${esc(b.author)}</div>`)];
    box.innerHTML = rows.length ? `<div class="search-results">${rows.join('')}</div>` : '<div class="search-results"><div>Kuch nahi mila</div></div>';
  }, 300);
}

// ---------- dashboard + genie ----------
async function viewDashboard() {
  const d = await api('/api/dashboard');
  if (ME.role === 'parent' || ME.role === 'student') {
    const [students, dues, hw] = await Promise.all([api('/api/students'), api('/api/feeDues'), api('/api/homework')]);
    const s = students[0] || {};
    const due = dues[0];
    $('#view').innerHTML = `
      <div class="cards">
        <div class="stat"><div class="n">${esc(s.name || '-')}</div><div class="l">Class ${esc(s.className || '')}-${esc(s.section || '')} • Roll ${esc(s.roll || '')}</div></div>
        <div class="stat"><div class="n">${due ? money(due.amount + (due.penalty || 0) - (due.paidAmount || 0)) : '-'}</div><div class="l">Fees Balance ${due ? '(' + esc(due.status) + ')' : ''}</div></div>
        <div class="stat"><div class="n">${d.upcomingExams.length}</div><div class="l">Upcoming Exams</div></div>
      </div>
      <div class="grid2">
        <div class="panel"><h3>📢 Notices</h3>${d.notices.map(n => `<p style="margin-bottom:10px"><b>${esc(n.title)}</b><br><span style="color:var(--muted)">${esc(n.body)}</span></p>`).join('') || 'Koi notice nahi'}</div>
        <div class="panel"><h3>📚 Homework</h3>${hw.slice(0, 5).map(h => `<p style="margin-bottom:10px"><b>${esc(h.subject)}</b> — ${esc(h.title)}<br><span style="color:var(--muted)">Due: ${esc(h.dueDate)}</span></p>`).join('') || 'Homework nahi hai'}</div>
      </div>`;
    return;
  }
  const maxBar = Math.max(...d.collectionLast7.map(x => x.total), 1);
  $('#view').innerHTML = `
    <div class="cards">
      <div class="stat"><div class="n">${d.stats.students}</div><div class="l">🎓 Students</div></div>
      <div class="stat"><div class="n">${d.stats.teachers}</div><div class="l">👩‍🏫 Teachers</div></div>
      <div class="stat"><div class="n">${d.stats.parents}</div><div class="l">👨‍👩‍👧 Parents</div></div>
      <div class="stat"><div class="n">${d.stats.admins}</div><div class="l">👑 Admins</div></div>
      <div class="stat"><div class="n">${d.todayAttendance.present}/${d.todayAttendance.total}</div><div class="l">✅ Aaj Present (Absent ${d.todayAttendance.absent}, Late ${d.todayAttendance.late})</div></div>
      <div class="stat"><div class="n">${money(d.todayCollection.total)}</div><div class="l">💰 Aaj ki Collection (${d.todayCollection.count} payments)</div></div>
      <div class="stat"><div class="n">${money(d.pendingFees.amount)}</div><div class="l">⏳ Pending Fees (${d.pendingFees.count} students)</div></div>
      <div class="stat"><div class="n">${d.enquiriesNew}</div><div class="l">📝 New Enquiries</div></div>
    </div>
    <div class="genie-box"><h3>✨ AI Genie — plain language me poochho</h3>
      <p style="opacity:.85;font-size:13.5px">Reports kholne ki zaroorat nahi, bas sawal likho.</p>
      <div class="chips">${['Aaj ki collection kitni hai?','Pending fees kitni hai?','Defaulters list dikhao','Aaj attendance kitni hai?','Class wise students','Upcoming exams']
        .map(q => `<button class="chip" onclick="go('genie');setTimeout(()=>askGenie('${q}'),350)">${q}</button>`).join('')}</div>
    </div>
    <div class="grid2">
      <div class="panel"><h3>📊 Last 7 Days Collection</h3><div class="bars">
        ${d.collectionLast7.map(x => `<div class="bar-col"><div>${money(x.total)}</div><div class="bar" style="height:${Math.max(3, x.total / maxBar * 88)}px"></div>${x.date.slice(5)}</div>`).join('')}
      </div></div>
      <div class="panel"><h3>🎓 Class-wise Students</h3>
        ${Object.entries(d.classWise).sort().map(([k, v]) => `<p style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)"><span>Class ${esc(k)}</span><b>${v}</b></p>`).join('')}
      </div>
      <div class="panel"><h3>💳 Recent Payments</h3>
        ${table(['Student','Amount','Mode','Date'], d.recentPayments.map(p => `<tr><td>${esc(p.studentName)}</td><td><b>${money(p.amount + (p.penalty || 0))}</b></td><td>${esc(p.mode)}</td><td>${esc(p.date)}</td></tr>`))}
      </div>
      <div class="panel"><h3>🏆 Upcoming Exams & Notices</h3>
        ${d.upcomingExams.map(e => `<p style="margin-bottom:8px">🏆 <b>${esc(e.name)}</b> — Class ${esc(e.className)} ${esc(e.subject)} • ${esc(e.date)}</p>`).join('')}
        ${d.notices.map(n => `<p style="margin-bottom:8px">📢 <b>${esc(n.title)}</b> <span style="color:var(--muted)">${esc(n.date)}</span></p>`).join('')}
        ${d.libraryOverdue ? `<p>📖 Library overdue books: <b>${d.libraryOverdue}</b></p>` : ''}
      </div>
    </div>`;
}
const genieHistory = [];
async function viewGenie() {
  $('#view').innerHTML = `
    <div class="genie-box"><h3>✨ AI Genie</h3>
      <p style="opacity:.85;font-size:13.5px">Hindi ya English me poochho — jawab live school data se aayega.</p>
      <div class="chips">${['Aaj ki collection','Pending fees','Defaulters list','Aaj attendance kitni','Total students','Class wise students','Kitne teachers hain','Transport routes','Library overdue','Upcoming exams','Recent enquiries','Aaj ka homework']
        .map(q => `<button class="chip" onclick="askGenie('${q}')">${q}</button>`).join('')}</div>
      <form class="genie-input" id="genie-form"><input id="genie-q" placeholder="Jaise: aaj ki collection kitni hai?">
      <button class="btn gold" type="submit">Poochho</button></form>
    </div>
    <div class="chat" id="genie-chat">${genieHistory.map(m => msgHtml(m)).join('') || '<p style="color:var(--muted)">Upar chip dabao ya sawal likho.</p>'}</div>`;
  $('#genie-form').onsubmit = (e) => { e.preventDefault(); const q = $('#genie-q').value.trim(); if (q) askGenie(q); };
}
function msgHtml(m) {
  if (m.role === 'user') return `<div class="msg user">${esc(m.text)}</div>`;
  let dataHtml = '';
  if (m.data && m.data.length) {
    const heads = Object.keys(m.data[0]);
    dataHtml = table(heads, m.data.map(r => `<tr>${heads.map(h => `<td>${esc(r[h])}</td>`).join('')}</tr>`));
  }
  return `<div class="msg bot">✨ ${esc(m.text)}${dataHtml ? '<div style="margin-top:10px">' + dataHtml + '</div>' : ''}</div>`;
}
async function askGenie(q) {
  genieHistory.push({ role: 'user', text: q });
  const chat = $('#genie-chat');
  if (chat) { chat.innerHTML = genieHistory.map(m => msgHtml(m)).join('') + '<div class="msg bot">Soch raha hu...</div>'; }
  try {
    const d = await api('/api/genie', { method: 'POST', body: { question: q } });
    genieHistory.push({ role: 'bot', text: d.answer, data: d.data });
  } catch (e) { genieHistory.push({ role: 'bot', text: 'Error: ' + e.message }); }
  if ($('#genie-chat')) $('#genie-chat').innerHTML = genieHistory.map(m => msgHtml(m)).join('');
}

// ---------- admissions ----------
let enqCache = [];
async function viewAdmissions() {
  enqCache = await api('/api/enquiries');
  const counts = {};
  enqCache.forEach(e => counts[e.status] = (counts[e.status] || 0) + 1);
  $('#view').innerHTML = `
    <div class="cards">${['New','Contacted','Visit','Admitted','Rejected'].map(s =>
      `<div class="stat"><div class="n">${counts[s] || 0}</div><div class="l">${s}</div></div>`).join('')}</div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">Enquiry Pipeline</h3><div class="spacer"></div>
      <button class="btn gold" onclick="enquiryForm()">+ Nayi Enquiry</button></div>
    ${table(['Student','Parent','Phone','Class','Source','Date','Status','Action'],
      enqCache.map(e => `<tr><td><b>${esc(e.studentName)}</b></td><td>${esc(e.parentName)}</td><td>${esc(e.phone)}</td>
        <td>${esc(e.className)}</td><td>${esc(e.source)}</td><td>${esc(e.date)}</td>
        <td><select onchange="enquiryStatus('${e.id}',this.value)" style="width:auto;padding:5px">
          ${['New','Contacted','Visit','Admitted','Rejected'].map(s => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td>${e.status !== 'Admitted' ? `<button class="btn small green" onclick="convertEnquiry('${e.id}')">Student Banao</button>` : badge('Admitted')}
        ${actionBtns('enquiries', e.id, 'enquiryForm', 'viewAdmissions')}</td></tr>`))}
    </div>`;
}
function enquiryForm(id) {
  const e = enqCache.find(x => x.id === id) || { status: 'New', date: today(), source: 'Walk-in' };
  openForm(id ? 'Enquiry Edit' : 'Nayi Enquiry', [
    { k:'studentName', label:'Student Name', required:true }, { k:'parentName', label:'Parent Name' },
    { k:'phone', label:'Phone' }, { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'source', label:'Source', type:'select', options:['Walk-in','WhatsApp','Phone','Website','Instagram','Referral'] },
    { k:'status', label:'Status', type:'select', options:['New','Contacted','Visit','Admitted','Rejected'] },
    { k:'date', label:'Date', type:'date' }, { k:'notes', label:'Notes', type:'textarea', full:true },
  ], e, (data) => crudSave('enquiries', id, data, viewAdmissions));
}
async function enquiryStatus(id, status) {
  await api('/api/enquiries/' + id, { method: 'PUT', body: { status } }); toast('Status update: ' + status); viewAdmissions();
}
async function convertEnquiry(id) {
  if (!confirm('Is enquiry ko student bana dein? Fees due bhi ban jayegi.')) return;
  const d = await api('/api/enquiries/' + id + '/convert', { method: 'POST', body: {} });
  toast('Admission ho gaya: ' + d.student.name + ' (' + d.student.admissionNo + ')'); viewAdmissions();
}

// ---------- students ----------
let stuCache = [], routeCache = [];
const studentFields = () => [
  { k:'name', label:'Student Name', required:true }, { k:'admissionNo', label:'Admission No' },
  { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
  { k:'section', label:'Section', type:'select', options:['A','B','C'] },
  { k:'roll', label:'Roll No' }, { k:'gender', label:'Gender', type:'select', options:['Male','Female','Other'] },
  { k:'dob', label:'Date of Birth', type:'date' }, { k:'udise', label:'UDISE / PEN No' },
  { k:'parentName', label:'Parent Name' }, { k:'parentPhone', label:'Parent Phone' },
  { k:'parentEmail', label:'Parent Email' },
  { k:'transportRouteId', label:'Transport Route', type:'select',
    options: [{ value:'', label:'— No Transport —' }, ...routeCache.map(r => ({ value:r.id, label:r.name }))] },
  { k:'address', label:'Address', full:true },
  { k:'status', label:'Status', type:'select', options:['Active','Inactive'] },
];
async function viewStudents() {
  [stuCache, routeCache] = await Promise.all([api('/api/students'), api('/api/routes')]);
  const classes = [...new Set(stuCache.map(s => s.className))].sort((a, b) => a - b);
  $('#view').innerHTML = `<div class="panel">
    <div class="toolbar"><input id="stu-q" placeholder="Naam search..." oninput="filterStudents()">
      <select id="stu-class" onchange="filterStudents()"><option value="">Sab Classes</option>
      ${classes.map(c => `<option value="${c}">Class ${c}</option>`).join('')}</select>
      <div class="spacer"></div><span id="stu-count" style="color:var(--muted)"></span>
      ${isAdmin() ? '<button class="btn gold" onclick="studentForm()">+ Naya Student</button>' : ''}</div>
    <div id="stu-table"></div></div>`;
  filterStudents();
}
function filterStudents() {
  const q = ($('#stu-q').value || '').toLowerCase(), c = $('#stu-class').value;
  const list = stuCache.filter(s => (!c || s.className === c) && s.name.toLowerCase().includes(q));
  $('#stu-count').textContent = list.length + ' students';
  $('#stu-table').innerHTML = table(['Student','Admission No','Class','Roll','Parent','Phone','Status','Action'],
    list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.admissionNo)}</td><td>${esc(s.className)}-${esc(s.section)}</td>
      <td>${esc(s.roll)}</td><td>${esc(s.parentName)}</td><td>${esc(s.parentPhone)}</td><td>${badge(s.status)}</td>
      <td><button class="btn small ghost" onclick="studentProfile('${s.id}')">Profile</button>
      ${isAdmin() ? actionBtns('students', s.id, 'studentForm', 'viewStudents') : ''}</td></tr>`));
}
function studentForm(id) {
  const s = stuCache.find(x => x.id === id) || { section:'A', status:'Active', className:'6' };
  openForm(id ? 'Student Edit' : 'Naya Student', studentFields(), s,
    (data) => crudSave('students', id, data, viewStudents));
}
async function studentProfile(id) {
  const [s, dues, att] = await Promise.all([api('/api/students/' + id), api('/api/feeDues'), api('/api/attendance')]);
  const due = dues.find(d => d.studentId === id);
  const myAtt = att.filter(a => a.personId === id);
  const pct = myAtt.length ? Math.round(myAtt.filter(a => a.status !== 'Absent').length / myAtt.length * 100) : 0;
  const route = routeCache.find(r => r.id === s.transportRouteId);
  openModal('🎓 ' + s.name, `
    <div style="line-height:1.9;font-size:14.5px">
      <b>Admission No:</b> ${esc(s.admissionNo)} &nbsp; <b>Class:</b> ${esc(s.className)}-${esc(s.section)} &nbsp; <b>Roll:</b> ${esc(s.roll)}<br>
      <b>Parent:</b> ${esc(s.parentName)} (${esc(s.parentPhone)})<br>
      <b>UDISE:</b> ${esc(s.udise || '-')} &nbsp; <b>DOB:</b> ${esc(s.dob || '-')}<br>
      <b>Transport:</b> ${route ? esc(route.name) + ' • ' + esc(route.busNo) : 'Nahi hai'}<br>
      <b>Fees:</b> ${due ? badge(due.status) + ' Balance ' + money(due.amount + (due.penalty || 0) - (due.paidAmount || 0)) : '-'}<br>
      <b>Attendance:</b> ${pct}% (${myAtt.length} days recorded)<br>
      <b>Address:</b> ${esc(s.address || '-')}
    </div>
    <div class="modal-actions">
      <button class="btn ghost" onclick="printIdCard('${s.id}')">🪪 Smart ID Card Print</button>
      <button class="btn gold" onclick="showReportCard('${s.id}')">🏆 Report Card</button>
    </div>`);
  window._profileStudent = s;
}
function printIdCard(id) {
  const s = stuCache.find(x => x.id === id) || window._profileStudent;
  printHtml(`<div class="id-card"><div class="head"><img src="/logo.jpg"><div>
    <b>${esc(SETTINGS.schoolName)}</b><br><small>Student Smart ID Card • ${esc(SETTINGS.academicYear)}</small></div></div>
    <div class="body"><b style="font-size:17px">${esc(s.name)}</b><br>
    Class: ${esc(s.className)}-${esc(s.section)} &nbsp; Roll: ${esc(s.roll)}<br>
    Admission No: ${esc(s.admissionNo)}<br>Parent: ${esc(s.parentName)}<br>Phone: ${esc(s.parentPhone)}<br>
    UDISE: ${esc(s.udise || '-')}</div></div>`);
}

// ---------- attendance ----------
let attState = { date: today(), type: 'student', className: '' };
async function viewAttendance() {
  if (ME.role === 'parent' || ME.role === 'student') {
    const att = await api('/api/attendance');
    $('#view').innerHTML = `<div class="panel"><h3>Meri Attendance</h3>
      ${table(['Date','Status'], [...att].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
        .map(a => `<tr><td>${esc(a.date)}</td><td>${badge(a.status)}</td></tr>`))}</div>`;
    return;
  }
  const [students, staff] = await Promise.all([api('/api/students'), api('/api/staff')]);
  stuCache = students;
  const classes = [...new Set(students.map(s => s.className))].sort((a, b) => a - b);
  if (!attState.className) attState.className = classes[0] || '';
  $('#view').innerHTML = `<div class="panel">
    <div class="toolbar">
      <select id="att-type" onchange="attState.type=this.value;loadAttendanceList()">
        <option value="student" ${attState.type === 'student' ? 'selected' : ''}>Students</option>
        <option value="staff" ${attState.type === 'staff' ? 'selected' : ''}>Staff</option></select>
      <select id="att-class" onchange="attState.className=this.value;loadAttendanceList()">
        ${classes.map(c => `<option value="${c}" ${c === attState.className ? 'selected' : ''}>Class ${c}</option>`).join('')}</select>
      <input type="date" id="att-date" value="${attState.date}" onchange="attState.date=this.value;loadAttendanceList()">
      <div class="spacer"></div><span id="att-summary" style="font-weight:700"></span>
      <button class="btn gold" onclick="saveAttendance()">Attendance Save Karo</button>
    </div><div id="att-list"></div></div>
    <div class="panel"><h3>📊 Attendance Report (date-wise)</h3><div id="att-report"></div></div>`;
  window._staffCache = staff;
  loadAttendanceList(); loadAttendanceReport();
}
async function loadAttendanceList() {
  const att = await api('/api/attendance');
  const people = attState.type === 'staff' ? window._staffCache
    : stuCache.filter(s => s.className === attState.className);
  const existing = {};
  att.filter(a => a.date === attState.date && a.type === attState.type).forEach(a => existing[a.personId] = a.status);
  $('#att-list').innerHTML = table(['Name','Class / Role','Present','Absent','Late'],
    people.map(p => { const cur = existing[p.id] || 'Present';
      return `<tr><td><b>${esc(p.name)}</b></td><td>${attState.type === 'staff' ? esc(p.designation) : esc(p.className) + '-' + esc(p.section) + ' Roll ' + esc(p.roll)}</td>
      ${['Present','Absent','Late'].map(st => `<td><input type="radio" name="att_${p.id}" value="${st}" ${cur === st ? 'checked' : ''} style="width:auto"></td>`).join('')}</tr>`; }));
  const list = att.filter(a => a.date === attState.date && a.type === attState.type);
  $('#att-summary').textContent = list.length
    ? `Present ${list.filter(a => a.status === 'Present').length} • Absent ${list.filter(a => a.status === 'Absent').length} • Late ${list.filter(a => a.status === 'Late').length}` : 'Is date ki attendance abhi mark nahi hui';
}
async function saveAttendance() {
  const people = attState.type === 'staff' ? window._staffCache : stuCache.filter(s => s.className === attState.className);
  const records = people.map(p => ({ personId: p.id,
    status: (document.querySelector(`input[name="att_${p.id}"]:checked`) || {}).value || 'Present' }));
  const d = await api('/api/attendance/bulk', { method: 'POST',
    body: { date: attState.date, type: attState.type, className: attState.className, records } });
  toast(`Attendance save: Present ${d.summary.present}, Absent ${d.summary.absent}, Late ${d.summary.late} ✓`);
  loadAttendanceList(); loadAttendanceReport();
}
async function loadAttendanceReport() {
  const att = (await api('/api/attendance')).filter(a => a.type === 'student');
  const byDate = {};
  att.forEach(a => { byDate[a.date] = byDate[a.date] || { Present:0, Absent:0, Late:0 }; byDate[a.date][a.status]++; });
  const el = $('#att-report'); if (!el) return;
  el.innerHTML = table(['Date','Present','Absent','Late','Total'],
    Object.entries(byDate).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10)
      .map(([date, c]) => `<tr><td>${date}</td><td>${c.Present}</td><td>${c.Absent}</td><td>${c.Late}</td><td>${c.Present + c.Absent + c.Late}</td></tr>`));
}

// ---------- fees ----------
let feeData = {};
async function viewFees() {
  const [summary, dues, payments, heads, expenses, students] = await Promise.all([
    api('/api/fees/summary'), api('/api/feeDues'), api('/api/payments'),
    api('/api/feeHeads'), api('/api/expenses'), api('/api/students')]);
  feeData = { summary, dues, payments, heads, expenses, students };
  stuCache = students;
  const stuName = (id) => (students.find(s => s.id === id) || {}).name || id;
  $('#view').innerHTML = `
    <div class="cards">
      <div class="stat"><div class="n">${money(summary.today.total)}</div><div class="l">💰 Aaj ki Collection (${summary.today.count} payments)</div></div>
      <div class="stat"><div class="n">${money(summary.totalPaid)}</div><div class="l">✅ Total Collected</div></div>
      <div class="stat"><div class="n">${money(summary.pendingAmount)}</div><div class="l">⏳ Pending (${summary.pendingCount} students)</div></div>
      <div class="stat"><div class="n">${money(summary.totalDue)}</div><div class="l">🧾 Total Demand</div></div>
    </div>
    ${isAdmin() ? '<div class="toolbar"><button class="btn gold" onclick="collectForm()">💰 Fees Collect Karo</button></div>' : ''}
    <div class="panel"><h3>⏳ Pending Fees / Defaulters</h3>
      ${table(['Student','Class','Balance','Due Date','Parent Phone'],
        summary.defaulters.map(d => `<tr><td><b>${esc(d.name)}</b></td><td>${esc(d.className)}-${esc(d.section)}</td>
          <td><b>${money(d.balance)}</b></td><td>${esc(d.dueDate)}</td><td>${esc(d.parentPhone)}</td></tr>`))}
    </div>
    <div class="panel"><h3>🧾 Student Fee Dues</h3>
      ${table(['Student','Head','Amount','Penalty','Paid','Balance','Status'],
        dues.map(d => `<tr><td>${esc(stuName(d.studentId))}</td><td>${esc(d.head)}</td><td>${money(d.amount)}</td>
          <td>${money(d.penalty)}</td><td>${money(d.paidAmount)}</td>
          <td><b>${money(d.amount + (d.penalty || 0) - (d.paidAmount || 0))}</b></td><td>${badge(d.status)}</td></tr>`))}
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">💳 Payments / Receipts</h3><div class="spacer"></div>
      <input type="date" id="rep-from"><input type="date" id="rep-to">
      <button class="btn ghost" onclick="collectionReport()">Collection Report</button>
      <span id="rep-result" style="font-weight:700"></span></div>
      ${table(['Receipt','Student','Amount','Penalty','Mode','Date','Action'],
        [...payments].sort((a, b) => b.date.localeCompare(a.date)).map(p => `<tr><td>${esc(p.receiptNo)}</td>
          <td>${esc(stuName(p.studentId))}</td><td>${money(p.amount)}</td><td>${money(p.penalty)}</td>
          <td>${esc(p.mode)}</td><td>${esc(p.date)}</td>
          <td><button class="btn small ghost" onclick="printReceipt('${p.id}')">Receipt Print</button></td></tr>`))}
    </div>
    ${isAdmin() ? `<div class="grid2">
      <div class="panel"><div class="toolbar"><h3 style="margin:0">Fee Structure / Heads</h3><div class="spacer"></div>
        <button class="btn small gold" onclick="feeHeadForm()">+ Head</button></div>
        ${table(['Head','Amount','Frequency',''], heads.map(h => `<tr><td>${esc(h.name)}</td><td>${money(h.amount)}</td>
          <td>${esc(h.frequency)}</td><td>${actionBtns('feeHeads', h.id, 'feeHeadForm', 'viewFees')}</td></tr>`))}</div>
      <div class="panel"><div class="toolbar"><h3 style="margin:0">Expenses (Kharcha)</h3><div class="spacer"></div>
        <button class="btn small gold" onclick="expenseForm()">+ Expense</button></div>
        ${table(['Title','Category','Amount','Date',''], expenses.map(e => `<tr><td>${esc(e.title)}</td><td>${esc(e.category)}</td>
          <td>${money(e.amount)}</td><td>${esc(e.date)}</td><td>${actionBtns('expenses', e.id, 'expenseForm', 'viewFees')}</td></tr>`))}
        <p style="margin-top:8px"><b>Total Expenses: ${money(expenses.reduce((a, e) => a + e.amount, 0))}</b></p></div>
    </div>` : ''}`;
}
function collectForm() {
  openForm('💰 Fees Collect Karo', [
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}-${s.section}` })) },
    { k:'amount', label:'Amount (₹)', type:'number', required:true },
    { k:'penalty', label:'Penalty (₹)', type:'number' },
    { k:'mode', label:'Mode', type:'select', options:['UPI','Cash','Card','Net Banking'] },
    { k:'head', label:'Fee Head', type:'select', options: feeData.heads.map(h => h.name) },
    { k:'date', label:'Date', type:'date' }, { k:'note', label:'Note', full:true },
  ], { date: today(), penalty: 0 }, async (data) => {
    const d = await api('/api/fees/collect', { method: 'POST', body: data });
    toast(`Fees mil gayi: ${d.student} ${money(d.payment.amount)} • Receipt ${d.payment.receiptNo} ✓`);
    viewFees();
  });
}
function feeHeadForm(id) {
  const h = feeData.heads.find(x => x.id === id) || {};
  openForm(id ? 'Fee Head Edit' : 'Naya Fee Head', [
    { k:'name', label:'Head Name', required:true }, { k:'amount', label:'Amount (₹)', type:'number' },
    { k:'frequency', label:'Frequency', type:'select', options:['Monthly','Term','One-time','Yearly'] },
  ], h, (data) => crudSave('feeHeads', id, data, viewFees));
}
function expenseForm(id) {
  const e = feeData.expenses.find(x => x.id === id) || { date: today() };
  openForm(id ? 'Expense Edit' : 'Naya Expense', [
    { k:'title', label:'Title', required:true },
    { k:'category', label:'Category', type:'select', options:['Transport','Office','Utilities','Salary','Maintenance','Other'] },
    { k:'amount', label:'Amount (₹)', type:'number' }, { k:'date', label:'Date', type:'date' },
    { k:'note', label:'Note', full:true },
  ], e, (data) => crudSave('expenses', id, data, viewFees));
}
function collectionReport() {
  const from = $('#rep-from').value, to = $('#rep-to').value;
  const list = feeData.payments.filter(p => (!from || p.date >= from) && (!to || p.date <= to));
  const total = list.reduce((a, p) => a + p.amount + (p.penalty || 0), 0);
  $('#rep-result').textContent = `${list.length} payments • Total ${money(total)}`;
}
function printReceipt(id) {
  const p = feeData.payments.find(x => x.id === id);
  const s = stuCache.find(x => x.id === p.studentId) || {};
  printHtml(`<div class="receipt"><div style="text-align:center">
    <img src="/logo.jpg" style="width:64px;height:64px;border-radius:50%;object-fit:cover">
    <h2>${esc(SETTINGS.schoolName)}</h2><p>Fee Receipt • ${esc(SETTINGS.academicYear)}</p></div><hr style="margin:14px 0">
    <p style="line-height:2"><b>Receipt No:</b> ${esc(p.receiptNo)} &nbsp; <b>Date:</b> ${esc(p.date)}<br>
    <b>Student:</b> ${esc(s.name || '')} (Class ${esc(s.className || '')}-${esc(s.section || '')})<br>
    <b>Head:</b> ${esc(p.head)}<br><b>Mode:</b> ${esc(p.mode)}<br>
    <b>Amount:</b> ${money(p.amount)} &nbsp; <b>Penalty:</b> ${money(p.penalty)}<br>
    <b style="font-size:18px">Total: ${money(p.amount + (p.penalty || 0))}</b></p>
    <p style="margin-top:20px;color:#666">Shukriya! — ${esc(SETTINGS.schoolName)}</p></div>`);
}

// ---------- timetable ----------
let ttCache = [], ttClass = '10';
async function viewTimetable() {
  ttCache = await api('/api/timetable');
  const classes = [...new Set(ttCache.map(t => t.className))].sort((a, b) => a - b);
  if (!classes.includes(ttClass)) ttClass = classes[0] || '10';
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const periods = [...new Set(ttCache.map(t => t.period))].sort();
  const cell = (day, period) => { const e = ttCache.find(t => t.className === ttClass && t.day === day && t.period === period);
    return e ? `<b>${esc(e.subject)}</b><br><small>${esc(e.time)} • ${esc(e.teacher)}</small>` : '-'; };
  $('#view').innerHTML = `<div class="panel">
    <div class="toolbar"><select onchange="ttClass=this.value;viewTimetable()">
      ${classes.map(c => `<option value="${c}" ${c === ttClass ? 'selected' : ''}>Class ${c}</option>`).join('')}</select>
      <div class="spacer"></div>
      ${canWrite('timetable') ? '<button class="btn gold" onclick="timetableForm()">+ Period Add Karo</button>' : ''}</div>
    ${table(['Day', ...periods.map(p => 'Period ' + p)],
      days.map(d => `<tr><td><b>${d}</b></td>${periods.map(p => `<td>${cell(d, p)}</td>`).join('')}</tr>`))}
    </div>
    ${canWrite('timetable') ? `<div class="panel"><h3>Class ${esc(ttClass)} Entries (edit/delete)</h3>
      ${table(['Day','Period','Time','Subject','Teacher',''],
        ttCache.filter(t => t.className === ttClass).map(t => `<tr><td>${esc(t.day)}</td><td>${esc(t.period)}</td>
          <td>${esc(t.time)}</td><td>${esc(t.subject)}</td><td>${esc(t.teacher)}</td>
          <td>${actionBtns('timetable', t.id, 'timetableForm', 'viewTimetable')}</td></tr>`))}</div>` : ''}`;
}
function timetableForm(id) {
  const t = ttCache.find(x => x.id === id) || { className: ttClass, section: 'A', day: 'Monday', period: '1' };
  openForm(id ? 'Period Edit' : 'Naya Period', [
    { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'section', label:'Section', type:'select', options:['A','B','C'] },
    { k:'day', label:'Day', type:'select', options:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'] },
    { k:'period', label:'Period', type:'select', options:['1','2','3','4','5','6','7','8'] },
    { k:'time', label:'Time (HH:MM)' }, { k:'subject', label:'Subject', required:true },
    { k:'teacher', label:'Teacher', full:true },
  ], t, (data) => crudSave('timetable', id, data, viewTimetable));
}

// ---------- exams & report card ----------
let examCache = [], marksCache = [];
async function viewExams() {
  [examCache, marksCache, stuCache] = await Promise.all([api('/api/exams'), api('/api/marks'), api('/api/students')]);
  const examNames = [...new Set(marksCache.map(m => m.examName))];
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">Exams</h3><div class="spacer"></div>
      ${canWrite('exams') ? '<button class="btn gold" onclick="examForm()">+ Exam Add Karo</button>' : ''}</div>
      ${table(['Exam','Class','Subject','Date','Max Marks',''],
        [...examCache].sort((a, b) => a.date.localeCompare(b.date)).map(e => `<tr><td><b>${esc(e.name)}</b></td>
          <td>${esc(e.className)}</td><td>${esc(e.subject)}</td><td>${esc(e.date)}</td><td>${esc(e.maxMarks)}</td>
          <td>${canWrite('exams') ? `<button class="btn small ghost" onclick="marksEntry('${e.id}')">Marks Entry</button>` : ''}
          ${actionBtns('exams', e.id, 'examForm', 'viewExams')}</td></tr>`))}
    </div>
    <div class="panel"><h3>🏆 Report Card Dekho</h3>
      <div class="toolbar">
        <select id="rc-student" style="min-width:220px">${stuCache.map(s =>
          `<option value="${s.id}">${esc(s.name)} — Class ${esc(s.className)}-${esc(s.section)}</option>`).join('')}</select>
        <select id="rc-exam">${(examNames.length ? examNames : ['Unit Test 1']).map(n => `<option>${esc(n)}</option>`).join('')}</select>
        <button class="btn gold" onclick="showReportCard(document.getElementById('rc-student').value, document.getElementById('rc-exam').value)">Report Card</button>
      </div><div id="rc-area"></div></div>`;
}
function examForm(id) {
  const e = examCache.find(x => x.id === id) || { date: today(), maxMarks: 50 };
  openForm(id ? 'Exam Edit' : 'Naya Exam', [
    { k:'name', label:'Exam Name', required:true },
    { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'subject', label:'Subject' }, { k:'date', label:'Date', type:'date' },
    { k:'maxMarks', label:'Max Marks', type:'number' },
  ], e, (data) => crudSave('exams', id, data, viewExams));
}
async function marksEntry(examId) {
  const exam = examCache.find(e => e.id === examId);
  const students = stuCache.filter(s => s.className === exam.className);
  const existing = {};
  marksCache.filter(m => m.examId === examId).forEach(m => existing[m.studentId] = m);
  openModal(`Marks Entry — ${exam.name} Class ${exam.className} ${exam.subject} (Max ${exam.maxMarks})`, `
    <div style="max-height:55vh;overflow-y:auto">
    ${students.map(s => `<div style="display:flex;gap:10px;align-items:center;margin-bottom:9px">
      <span style="flex:1">${esc(s.name)} (Roll ${esc(s.roll)})</span>
      <input type="number" id="mark_${s.id}" value="${existing[s.id] ? existing[s.id].marks : ''}" style="width:100px" placeholder="Marks"></div>`).join('')
      || '<p>Is class me students nahi hain.</p>'}
    </div>
    <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Cancel</button>
    <button class="btn gold" onclick="saveMarks('${examId}')">Marks Save Karo</button></div>`);
}
async function saveMarks(examId) {
  const exam = examCache.find(e => e.id === examId);
  const students = stuCache.filter(s => s.className === exam.className);
  for (const s of students) {
    const v = document.getElementById('mark_' + s.id).value;
    if (v === '') continue;
    const existing = marksCache.find(m => m.examId === examId && m.studentId === s.id);
    const data = { examId, examName: exam.name, studentId: s.id, subject: exam.subject,
      marks: Number(v), maxMarks: Number(exam.maxMarks) };
    if (existing) await api('/api/marks/' + existing.id, { method: 'PUT', body: data });
    else await api('/api/marks', { method: 'POST', body: data });
  }
  closeModal(); toast('Marks save ho gaye ✓'); viewExams();
}
async function showReportCard(studentId, examName) {
  const d = await api('/api/reportcard/' + studentId + '?exam=' + encodeURIComponent(examName || 'Unit Test 1'));
  const s = d.student;
  const html = `<div class="receipt"><div style="text-align:center">
      <img src="/logo.jpg" style="width:60px;height:60px;border-radius:50%;object-fit:cover">
      <h2>${esc(SETTINGS.schoolName)}</h2><p>Report Card — ${esc(d.examName)} • ${esc(SETTINGS.academicYear)}</p></div>
    <p style="margin:14px 0"><b>${esc(s.name)}</b> • Class ${esc(s.className)}-${esc(s.section)} • Roll ${esc(s.roll)} • ${esc(s.admissionNo)}</p>
    ${d.rows.length ? table(['Subject','Marks','Max','%'], d.rows.map(r =>
      `<tr><td>${esc(r.subject)}</td><td><b>${r.marks}</b></td><td>${r.maxMarks}</td><td>${Math.round(r.marks / r.maxMarks * 100)}%</td></tr>`))
      : '<p>Is exam ke marks abhi entry nahi hue.</p>'}
    <p style="margin-top:14px;font-size:16px"><b>Total: ${d.total}/${d.max} • Percentage: ${d.percentage}% • Grade: ${d.grade}</b></p></div>`;
  if ($('#rc-area')) $('#rc-area').innerHTML = html + '<div style="text-align:center;margin-top:12px"><button class="btn gold" onclick="printReport()">🖨️ Print Karo</button></div>';
  else openModal('🏆 Report Card', html + '<div class="modal-actions"><button class="btn gold" onclick="printReport()">🖨️ Print Karo</button></div>');
  window._reportHtml = html;
}
function printReport() { printHtml(window._reportHtml || ''); }

// ---------- homework & online classes ----------
let hwCache = [], ocCache = [];
async function viewHomework() {
  [hwCache, ocCache] = await Promise.all([api('/api/homework'), api('/api/onlineClasses')]);
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📚 Homework</h3><div class="spacer"></div>
      ${canWrite('homework') ? '<button class="btn gold" onclick="homeworkForm()">+ Homework Do</button>' : ''}</div>
      ${table(['Class','Subject','Homework','Teacher','Date','Due Date',''],
        [...hwCache].sort((a, b) => b.date.localeCompare(a.date)).map(h => `<tr><td>${esc(h.className)}-${esc(h.section)}</td>
          <td>${esc(h.subject)}</td><td><b>${esc(h.title)}</b>${h.description ? '<br><small>' + esc(h.description) + '</small>' : ''}</td>
          <td>${esc(h.teacher)}</td><td>${esc(h.date)}</td><td>${esc(h.dueDate)}</td>
          <td>${actionBtns('homework', h.id, 'homeworkForm', 'viewHomework')}</td></tr>`))}
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">💻 Online Classes</h3><div class="spacer"></div>
      ${canWrite('onlineClasses') ? '<button class="btn gold" onclick="onlineClassForm()">+ Online Class</button>' : ''}</div>
      ${table(['Class','Subject','Topic','Teacher','Date','Time','Join Link',''],
        [...ocCache].sort((a, b) => a.date.localeCompare(b.date)).map(o => `<tr><td>${esc(o.className)}</td><td>${esc(o.subject)}</td>
          <td><b>${esc(o.topic)}</b></td><td>${esc(o.teacher)}</td><td>${esc(o.date)}</td><td>${esc(o.time)}</td>
          <td><a href="${esc(o.link)}" target="_blank" rel="noopener">Join Karo</a></td>
          <td>${actionBtns('onlineClasses', o.id, 'onlineClassForm', 'viewHomework')}</td></tr>`))}
    </div>`;
}
function homeworkForm(id) {
  const h = hwCache.find(x => x.id === id) || { date: today(), dueDate: today(), section: 'A', teacher: ME.name };
  openForm(id ? 'Homework Edit' : 'Naya Homework', [
    { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'section', label:'Section', type:'select', options:['A','B','C'] },
    { k:'subject', label:'Subject' }, { k:'teacher', label:'Teacher' },
    { k:'title', label:'Homework', full:true, required:true },
    { k:'description', label:'Detail', type:'textarea', full:true },
    { k:'date', label:'Date', type:'date' }, { k:'dueDate', label:'Due Date', type:'date' },
  ], h, (data) => crudSave('homework', id, data, viewHomework));
}
function onlineClassForm(id) {
  const o = ocCache.find(x => x.id === id) || { date: today(), teacher: ME.name };
  openForm(id ? 'Online Class Edit' : 'Nayi Online Class', [
    { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'subject', label:'Subject' }, { k:'topic', label:'Topic', full:true },
    { k:'teacher', label:'Teacher' }, { k:'date', label:'Date', type:'date' },
    { k:'time', label:'Time (HH:MM)' }, { k:'link', label:'Meeting Link', full:true },
  ], o, (data) => crudSave('onlineClasses', id, data, viewHomework));
}

// ---------- transport ----------
async function viewTransport() {
  [routeCache, stuCache] = await Promise.all([api('/api/routes'), api('/api/students')]);
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">🚌 Routes & Buses</h3><div class="spacer"></div>
      ${isAdmin() ? '<button class="btn gold" onclick="routeForm()">+ Route Add Karo</button>' : ''}</div>
      ${table(['Route','Bus No','Driver','Driver Phone','From','Fee/Month','Students',''],
        routeCache.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.busNo)}</td><td>${esc(r.driver)}</td>
          <td>${esc(r.driverPhone)}</td><td>${esc(r.startPoint)}</td><td>${money(r.fee)}</td>
          <td><b>${stuCache.filter(s => s.transportRouteId === r.id).length}</b></td>
          <td>${isAdmin() ? actionBtns('routes', r.id, 'routeForm', 'viewTransport') : ''}</td></tr>`))}
      <p style="color:var(--muted);margin-top:12px">📍 Live GPS tracking: bus me GPS device connect karne par yahan live location dikhegi. Abhi device connected nahi hai.</p>
    </div>
    ${isAdmin() ? `<div class="panel"><h3>Student ko Route Assign Karo</h3>
      <div class="toolbar"><select id="as-student" style="min-width:220px">${stuCache.map(s =>
        `<option value="${s.id}">${esc(s.name)} — Class ${esc(s.className)}</option>`).join('')}</select>
      <select id="as-route"><option value="">— No Transport —</option>
        ${routeCache.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
      <button class="btn gold" onclick="assignRoute()">Assign Karo</button></div></div>` : ''}
    <div class="panel"><h3>Transport Students</h3>
      ${table(['Student','Class','Route','Parent Phone'],
        stuCache.filter(s => s.transportRouteId).map(s => { const r = routeCache.find(x => x.id === s.transportRouteId);
          return `<tr><td>${esc(s.name)}</td><td>${esc(s.className)}-${esc(s.section)}</td><td>${esc(r ? r.name : '-')}</td><td>${esc(s.parentPhone)}</td></tr>`; }))}
    </div>`;
}
function routeForm(id) {
  const r = routeCache.find(x => x.id === id) || {};
  openForm(id ? 'Route Edit' : 'Naya Route', [
    { k:'name', label:'Route Name', required:true, full:true }, { k:'busNo', label:'Bus No' },
    { k:'driver', label:'Driver Name' }, { k:'driverPhone', label:'Driver Phone' },
    { k:'startPoint', label:'Start Point' }, { k:'endPoint', label:'End Point' },
    { k:'fee', label:'Fee / Month (₹)', type:'number' },
  ], r, (data) => crudSave('routes', id, data, viewTransport));
}
async function assignRoute() {
  await api('/api/students/' + $('#as-student').value, { method: 'PUT', body: { transportRouteId: $('#as-route').value } });
  toast('Route assign ho gaya ✓'); viewTransport();
}

// ---------- library ----------
let bookCache = [], issueCache = [];
async function viewLibrary() {
  [bookCache, issueCache, stuCache] = await Promise.all([api('/api/books'), api('/api/issues'), api('/api/students')]);
  const stuName = (id) => (stuCache.find(s => s.id === id) || {}).name || id;
  const bookTitle = (id) => (bookCache.find(b => b.id === id) || {}).title || id;
  $('#view').innerHTML = `
    <div class="cards">
      <div class="stat"><div class="n">${bookCache.length}</div><div class="l">📖 Book Titles</div></div>
      <div class="stat"><div class="n">${issueCache.filter(i => i.status === 'Issued').length}</div><div class="l">📤 Issued</div></div>
      <div class="stat"><div class="n">${issueCache.filter(i => i.status === 'Overdue').length}</div><div class="l">⚠️ Overdue</div></div>
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">Books Catalogue</h3><div class="spacer"></div>
      ${isAdmin() ? '<button class="btn gold" onclick="bookForm()">+ Book Add Karo</button>' : ''}
      ${isAdmin() || ME.role === 'teacher' ? '<button class="btn" onclick="issueForm()">📤 Book Issue Karo</button>' : ''}</div>
      ${table(['Book','Author','Category','ISBN','Copies','Available',''],
        bookCache.map(b => `<tr><td><b>${esc(b.title)}</b></td><td>${esc(b.author)}</td><td>${esc(b.category)}</td>
          <td>${esc(b.isbn)}</td><td>${b.copies}</td><td><b>${b.available}</b></td>
          <td>${isAdmin() ? actionBtns('books', b.id, 'bookForm', 'viewLibrary') : ''}</td></tr>`))}
    </div>
    <div class="panel"><h3>Issue / Return Register</h3>
      ${table(['Book','Student','Issue Date','Due Date','Return Date','Fine','Status',''],
        [...issueCache].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).map(i => `<tr>
          <td>${esc(bookTitle(i.bookId))}</td><td>${esc(stuName(i.studentId))}</td><td>${esc(i.issueDate)}</td>
          <td>${esc(i.dueDate)}</td><td>${esc(i.returnDate || '-')}</td><td>${money(i.fine)}</td><td>${badge(i.status)}</td>
          <td>${i.status !== 'Returned' && (isAdmin() || ME.role === 'teacher')
            ? `<button class="btn small green" onclick="returnBook('${i.id}')">Return</button>` : ''}</td></tr>`))}
    </div>`;
}
function bookForm(id) {
  const b = bookCache.find(x => x.id === id) || { copies: 1 };
  openForm(id ? 'Book Edit' : 'Nayi Book', [
    { k:'title', label:'Book Title', required:true, full:true }, { k:'author', label:'Author' },
    { k:'category', label:'Category', type:'select', options:['Textbook','Reference','Biography','History','Computer','GK','Story','Other'] },
    { k:'isbn', label:'ISBN' }, { k:'copies', label:'Copies', type:'number' },
  ], b, (data) => crudSave('books', id, data, viewLibrary));
}
function issueForm() {
  openForm('📤 Book Issue Karo', [
    { k:'bookId', label:'Book', type:'select', full:true,
      options: bookCache.filter(b => b.available > 0).map(b => ({ value:b.id, label:`${b.title} (${b.available} available)` })) },
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}` })) },
    { k:'dueDate', label:'Return Due Date', type:'date' },
  ], {}, async (data) => {
    await api('/api/library/issue', { method: 'POST', body: data });
    toast('Book issue ho gayi ✓'); viewLibrary();
  });
}
async function returnBook(id) {
  const fine = prompt('Fine amount (₹), nahi hai to 0:', '0');
  if (fine === null) return;
  await api('/api/library/return', { method: 'POST', body: { issueId: id, fine: Number(fine) || 0 } });
  toast('Book return ho gayi ✓'); viewLibrary();
}

// ---------- communication ----------
let noticeCache = [], msgCache = [];
async function viewCommunication() {
  noticeCache = await api('/api/notices');
  msgCache = isAdmin() ? await api('/api/messages') : [];
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📢 Notices / Announcements</h3><div class="spacer"></div>
      ${canWrite('notices') ? '<button class="btn gold" onclick="noticeForm()">+ Notice Lagao</button>' : ''}</div>
      ${[...noticeCache].sort((a, b) => b.date.localeCompare(a.date)).map(n => `
        <div style="border-bottom:1px solid var(--border);padding:11px 0">
          <b>${esc(n.title)}</b> ${badge(n.audience)} <span style="color:var(--muted);font-size:12.5px">${esc(n.date)}</span>
          <p style="color:var(--muted);margin-top:3px">${esc(n.body)}</p>
          ${canWrite('notices') ? actionBtns('notices', n.id, 'noticeForm', 'viewCommunication') : ''}
        </div>`).join('') || '<p>Koi notice nahi hai.</p>'}
    </div>
    ${isAdmin() ? `<div class="panel"><h3>💬 WhatsApp / SMS Message Bhejo</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:13px">WhatsApp API connected nahi hai to message
      <b>"Queued (API not connected)"</b> status ke saath log hoga — delivered ka jhootha claim nahi hoga.
      API connect karne ke liye server par WHATSAPP_API_URL + WHATSAPP_API_KEY env set karo.</p>
      <form id="msg-form"><div class="form-grid">
        <div><label>Channel</label><select id="m-channel"><option>WhatsApp</option><option>SMS</option></select></div>
        <div><label>Template</label><select id="m-template"><option>Fee Reminder</option><option>Attendance Alert</option>
          <option>Exam Notice</option><option>General Announcement</option></select></div>
        <div class="full"><label>Recipient Group</label><select id="m-group">
          <option>All Parents</option><option>Parents — Pending Fees</option><option>All Students</option>
          <option>All Staff</option><option>Class 10 Parents</option></select></div>
        <div class="full"><label>Message</label><textarea id="m-body" rows="3" required
          placeholder="Assalamualaikum, ..."></textarea></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Message Bhejo / Queue Karo</button></div></form>
    </div>
    <div class="panel"><h3>Message Log</h3>
      ${table(['Date','Channel','Template','Group','Message','Status'],
        msgCache.map(m => `<tr><td>${esc(m.date)}</td><td>${esc(m.channel)}</td><td>${esc(m.template)}</td>
          <td>${esc(m.recipientGroup)}</td><td>${esc(m.body)}</td><td>${badge(m.status)}</td></tr>`))}
    </div>` : ''}`;
  const form = $('#msg-form');
  if (form) form.onsubmit = async (e) => { e.preventDefault();
    const d = await api('/api/messages/send', { method: 'POST', body: {
      channel: $('#m-channel').value, template: $('#m-template').value,
      recipientGroup: $('#m-group').value, body: $('#m-body').value } });
    toast('Message status: ' + d.status); viewCommunication(); };
}
function noticeForm(id) {
  const n = noticeCache.find(x => x.id === id) || { date: today(), audience: 'All' };
  openForm(id ? 'Notice Edit' : 'Naya Notice', [
    { k:'title', label:'Title', required:true, full:true },
    { k:'audience', label:'Audience', type:'select', options:['All','Parents','Students','Staff'] },
    { k:'date', label:'Date', type:'date' },
    { k:'body', label:'Notice Detail', type:'textarea', full:true },
  ], n, (data) => crudSave('notices', id, data, viewCommunication));
}

// ---------- HR ----------
let staffCache = [], payrollCache = [];
async function viewHr() {
  [staffCache, payrollCache] = await Promise.all([api('/api/staff'), api('/api/payroll')]);
  const staffName = (id) => (staffCache.find(s => s.id === id) || {}).name || id;
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">👥 Staff</h3><div class="spacer"></div>
      <button class="btn gold" onclick="staffForm()">+ Staff Add Karo</button></div>
      ${table(['Name','Department','Designation','Subject','Phone','Salary','Status',''],
        staffCache.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.dept)}</td><td>${esc(s.designation)}</td>
          <td>${esc(s.subject || '-')}</td><td>${esc(s.phone)}</td><td>${money(s.salary)}</td><td>${badge(s.status)}</td>
          <td>${actionBtns('staff', s.id, 'staffForm', 'viewHr')}</td></tr>`))}
      <p style="color:var(--muted);margin-top:10px">Staff attendance: Attendance module me "Staff" select karke mark karo.</p>
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">💵 Payroll</h3><div class="spacer"></div>
      <button class="btn gold" onclick="payrollForm()">+ Payroll Entry</button></div>
      ${table(['Staff','Month','Base','Allowances','Deductions','Net Salary','Status',''],
        payrollCache.map(p => `<tr><td>${esc(staffName(p.staffId))}</td><td>${esc(p.month)}</td><td>${money(p.base)}</td>
          <td>${money(p.allowances)}</td><td>${money(p.deductions)}</td><td><b>${money(p.net)}</b></td><td>${badge(p.status)}</td>
          <td><button class="btn small ghost" onclick="printSlip('${p.id}')">Salary Slip</button>
          ${actionBtns('payroll', p.id, 'payrollForm', 'viewHr')}</td></tr>`))}
    </div>`;
}
function staffForm(id) {
  const s = staffCache.find(x => x.id === id) || { status: 'Active', joiningDate: today() };
  openForm(id ? 'Staff Edit' : 'Naya Staff', [
    { k:'name', label:'Name', required:true },
    { k:'dept', label:'Department', type:'select', options:['Teacher','Admin','Accountant','Staff'] },
    { k:'designation', label:'Designation' }, { k:'subject', label:'Subject (teacher ke liye)' },
    { k:'phone', label:'Phone' }, { k:'email', label:'Email' },
    { k:'salary', label:'Monthly Salary (₹)', type:'number' }, { k:'joiningDate', label:'Joining Date', type:'date' },
    { k:'status', label:'Status', type:'select', options:['Active','Inactive'] },
  ], s, (data) => crudSave('staff', id, data, viewHr));
}
function payrollForm(id) {
  const p = payrollCache.find(x => x.id === id) || { month: today().slice(0, 7), status: 'Pending', allowances: 0, deductions: 0 };
  openForm(id ? 'Payroll Edit' : 'Nayi Payroll Entry', [
    { k:'staffId', label:'Staff', type:'select', full:true, options: staffCache.map(s => ({ value:s.id, label:s.name })) },
    { k:'month', label:'Month (YYYY-MM)' }, { k:'base', label:'Base Salary (₹)', type:'number' },
    { k:'allowances', label:'Allowances (₹)', type:'number' }, { k:'deductions', label:'Deductions (₹)', type:'number' },
    { k:'status', label:'Status', type:'select', options:['Pending','Paid'] },
  ], p, (data) => { data.date = today(); return crudSave('payroll', id, data, viewHr); });
}
function printSlip(id) {
  const p = payrollCache.find(x => x.id === id);
  const s = staffCache.find(x => x.id === p.staffId) || {};
  printHtml(`<div class="receipt"><div style="text-align:center">
    <img src="/logo.jpg" style="width:60px;height:60px;border-radius:50%;object-fit:cover">
    <h2>${esc(SETTINGS.schoolName)}</h2><p>Salary Slip — ${esc(p.month)}</p></div><hr style="margin:14px 0">
    <p style="line-height:2"><b>Employee:</b> ${esc(s.name || '')} (${esc(s.designation || '')})<br>
    <b>Base Salary:</b> ${money(p.base)}<br><b>Allowances:</b> ${money(p.allowances)}<br>
    <b>Deductions:</b> ${money(p.deductions)}<br>
    <b style="font-size:18px">Net Salary: ${money(p.net)}</b><br><b>Status:</b> ${esc(p.status)}</p></div>`);
}

// ---------- settings & users ----------
let userCache = [];
async function viewSettings() {
  userCache = await api('/api/users');
  $('#view').innerHTML = `
    <div class="grid2">
    <div class="panel"><h3>🏫 School Branding (White-Label)</h3>
      <form id="settings-form"><div class="form-grid">
        <div class="full"><label>School Name</label><input id="s-name" value="${esc(SETTINGS.schoolName)}"></div>
        <div class="full"><label>Tagline</label><input id="s-tagline" value="${esc(SETTINGS.tagline)}"></div>
        <div><label>Theme Colour</label><input id="s-theme" type="color" value="${esc(SETTINGS.theme)}" style="height:42px;padding:3px"></div>
        <div><label>Academic Year</label><input id="s-year" value="${esc(SETTINGS.academicYear)}"></div>
        <div><label>Logo Initials</label><input id="s-logo" value="${esc(SETTINGS.logoText)}"></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Branding Save Karo</button></div></form>
      <p style="color:var(--muted);font-size:13px">Naam aur colour sidebar, login aur title par turant apply hoga.</p>
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">👤 Users</h3><div class="spacer"></div>
      <button class="btn gold" onclick="userForm()">+ User Add Karo</button></div>
      ${table(['Name','Email','Role',''],
        userCache.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.email)}</td><td>${badge(u.role)}</td>
          <td>${actionBtns('users', u.id, 'userForm', 'viewSettings')}</td></tr>`))}
      <p style="color:var(--muted);font-size:13px;margin-top:10px">Demo passwords README me hain.
      Production me ADMIN_PASSWORD env set karke admin password badlo, aur demo users ke password yahan se reset karo.</p>
    </div></div>`;
  $('#settings-form').onsubmit = async (e) => { e.preventDefault();
    SETTINGS = await api('/api/settings', { method: 'PUT', body: {
      schoolName: $('#s-name').value, tagline: $('#s-tagline').value, theme: $('#s-theme').value,
      academicYear: $('#s-year').value, logoText: $('#s-logo').value } });
    toast('Branding save ho gayi ✓'); renderShell(); go('settings'); };
}
function userForm(id) {
  const u = userCache.find(x => x.id === id) || { role: 'teacher' };
  openForm(id ? 'User Edit (password khali = purana rahega)' : 'Naya User', [
    { k:'name', label:'Name', required:true }, { k:'email', label:'Email', required:true },
    { k:'role', label:'Role', type:'select', options:['admin','teacher','parent','student'] },
    { k:'password', label: id ? 'Naya Password (optional)' : 'Password', type:'password' },
  ], { ...u, password: '' }, (data) => {
    if (id && !data.password) delete data.password;
    return crudSave('users', id, data, viewSettings);
  });
}

const VIEWS = { dashboard: viewDashboard, genie: viewGenie, admissions: viewAdmissions,
  students: viewStudents, attendance: viewAttendance, fees: viewFees, timetable: viewTimetable,
  exams: viewExams, homework: viewHomework, transport: viewTransport, library: viewLibrary,
  communication: viewCommunication, hr: viewHr, settings: viewSettings };

// ---------- init ----------
(async () => {
  try {
    const d = await api('/api/me');
    ME = d.user; SETTINGS = d.settings; renderShell();
  } catch { renderLogin(); }
})();
