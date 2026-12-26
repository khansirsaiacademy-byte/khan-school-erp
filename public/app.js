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
const TEACHER_WRITE = ['attendance','homework','exams','marks','timetable','onlineClasses','notices','remarks'];
const OFFICE_WRITE = ['students','feeHeads','feeDues','payments','expenses','enquiries','guardians'];
const canWrite = (res) => ME && (['admin','super'].includes(ME.role) || (ME.role === 'teacher' && TEACHER_WRITE.includes(res)) ||
  (ME.role === 'office' && OFFICE_WRITE.includes(res)));
const isAdmin = () => ME && ['admin','super'].includes(ME.role); // Super Admin = full Admin + super-only
let BRANDING = null;
function branding() {
  const b = (SETTINGS && SETTINGS.branding) || BRANDING || {};
  return { schoolName: b.schoolName || (SETTINGS && SETTINGS.schoolName) || "Khan Sir's AI Academy",
    tagline: b.tagline || (SETTINGS && SETTINGS.tagline) || 'AI Powered School ERP',
    logoDataUrl: b.logoDataUrl || '', logoUrl: b.logoUrl || b.logoDataUrl || '/logo.jpg',
    primaryColor: b.primaryColor || '#0a1628',
    accentColor: b.accentColor || (SETTINGS && SETTINGS.theme) || '#f5b301' };
}
const logoSrc = () => branding().logoUrl;
function shade(hex, amt) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (isNaN(n)) return hex;
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return '#' + [c(n >> 16), c((n >> 8) & 255), c(n & 255)]
    .map(v => v.toString(16).padStart(2, '0')).join('');
}
function applyBranding() {
  const b = branding();
  const root = document.documentElement.style;
  root.setProperty('--navy', b.primaryColor);
  root.setProperty('--navy2', shade(b.primaryColor, 22));
  root.setProperty('--gold', b.accentColor);
  document.title = b.schoolName + ' — ' + b.tagline;
  let icon = document.querySelector('link[rel="icon"]');
  if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
  icon.href = b.logoUrl;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', b.primaryColor);
}
async function loadBranding() {
  try { BRANDING = await api('/api/branding'); } catch (e) { /* keep defaults */ }
  applyBranding();
  return BRANDING;
}
function addonOn(name) {
  const a = SETTINGS && SETTINGS.addons && SETTINGS.addons[name];
  return !a || a.enabled !== false;
}
function badge(status) {
  const s = String(status || '');
  const cls = /paid|present|active|admitted|returned|sent/i.test(s) ? 'green'
    : /pending|absent|overdue|rejected|failed/i.test(s) ? 'red'
    : /partial|late|visit|queued|issued/i.test(s) ? 'gold' : '';
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}
function table(headers, rows) {
  if (!rows.length) return '<p style="color:var(--muted)">No records found.</p>';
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
    <button class="btn gold" type="submit">Save</button></div></form>`);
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
  toast('Saved ✓'); refresh();
}
async function crudDelete(resource, id, refresh) {
  if (!confirm('Are you sure you want to delete this?')) return;
  try { await api('/api/' + resource + '/' + id, { method: 'DELETE' }); toast('Deleted'); refresh(); }
  catch (e) { toast(e.message); }
}
const actionBtns = (resource, id, editFn, refreshName) => canWrite(resource) || isAdmin()
  ? `<button class="btn small ghost" onclick="${editFn}('${id}')">Edit</button>
     <button class="btn small danger" onclick="crudDelete('${resource}','${id}',${refreshName})">Delete</button>` : '';

// ---------- login ----------
function renderLogin() {
  applyBranding();
  const b = branding();
  $('#app').innerHTML = `<div class="login-wrap"><div class="login-card">
    <img class="logo" src="${esc(b.logoUrl)}" alt="${esc(b.schoolName)}">
    <h1>${esc(b.schoolName)}</h1><p class="sub">${esc(b.tagline)}<br>Log in with your email and password</p>
    <p style="text-align:center;color:var(--muted);font-size:12.5px;margin-bottom:14px">Parents: WhatsApp only — send <b>REGISTER &lt;student code&gt;</b> to the school number.</p>
    <form id="login-form">
      <div class="field"><label>Email</label><input id="li-email" type="email" placeholder="your@email.com" required></div>
      <div class="field"><label>Password</label><input id="li-pass" type="password" required></div>
      <button class="btn gold" style="width:100%;padding:12px" type="submit">Log In</button>
    </form></div></div>`;
  $('#login-form').onsubmit = async (e) => { e.preventDefault();
    try { const d = await api('/api/login', { method: 'POST', body: { email: $('#li-email').value, password: $('#li-pass').value } });
      ME = d.user; SETTINGS = d.settings; renderShell(); }
    catch (err) { toast(err.message); } };
}
async function logout() { await api('/api/logout', { method: 'POST' }); ME = null; await loadBranding(); renderLogin(); }

// ---------- shell ----------
const NAV = [
  ['dashboard','🏠','Dashboard',['admin','teacher','parent','student','office','super']],
  ['genie','✨','AI Genie',['admin','super','teacher']],
  ['teacherQuick','⚡','Teacher Quick',['teacher','admin','super']],
  ['admissions','📝','Admissions & Enquiry',['admin','super','office']],
  ['students','🎓','Students',['admin','super','teacher','parent','student','office']],
  ['guardians','👨‍👩‍👧','Guardians (WhatsApp)',['admin','super','office']],
  ['approvals','✅','Guardian Approvals',['admin','super','office']],
  ['attendance','✅','Attendance',['admin','super','teacher','parent','student']],
  ['fees','💰','Fees & Finance',['admin','super','parent','student','office']],
  ['risk','🚨','Risk Radar',['admin','super','teacher']],
  ['timetable','🕐','Timetable',['admin','super','teacher','parent','student']],
  ['exams','🏆','Exams & Report Card',['admin','super','teacher','parent','student']],
  ['homework','📚','Homework & Online Classes',['admin','super','teacher','parent','student']],
  ['aiCoach','🧠','AI Coach & Doubts',['admin','super','teacher','student']],
  ['transport','🚌','Transport & Live Bus',['admin','teacher','parent','student','office','super']],
  ['library','📖','Library',['admin','super','teacher','parent','student']],
  ['communication','📢','Communication',['admin','super','teacher','parent','student','office']],
  ['notifications','📨','Notifications / Delivery',['admin','office','super']],
  ['import','📥','Import / Export',['admin','super','office']],
  ['hr','👥','HR & Staff',['admin','super']],
  ['usage','📊','Usage Meter',['admin','super']],
  ['audit','🧾','Audit Log',['admin','super']],
  ['superAdmin','🛡️','Super Admin — Schools',['super']],
  ['addons','🔌','Add-ons / Integrations',['admin','super']],
  ['settings','⚙️','Settings & Users',['admin','super']],
];
function applyTheme() { applyBranding(); }
function renderShell() {
  applyTheme();
  const nav = NAV.filter(n => n[3].includes(ME.role))
    .filter(n => n[0] !== 'admissions' || addonOn('admissionsCrm'));
  if (!nav.find(n => n[0] === VIEW)) VIEW = 'dashboard';
  $('#app').innerHTML = `<div class="layout">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><img src="${esc(logoSrc())}" alt="logo"><div><b>${esc(branding().schoolName)}</b><span>${esc(branding().tagline)} • ${esc(SETTINGS.academicYear)}</span></div></div>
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
  if (view !== 'transport' && window._transportTimer) { clearInterval(window._transportTimer); window._transportTimer = null; }
  VIEW = view;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const item = NAV.find(n => n[0] === view);
  $('#view-title').textContent = item ? item[1] + ' ' + item[2] : '';
  const sb = $('#sidebar'); if (sb) sb.classList.remove('open');
  $('#view').innerHTML = '<p style="color:var(--muted)">Loading...</p>';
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
    box.innerHTML = rows.length ? `<div class="search-results">${rows.join('')}</div>` : '<div class="search-results"><div>No results found</div></div>';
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
        <div class="panel"><h3>📢 Notices</h3>${d.notices.map(n => `<p style="margin-bottom:10px"><b>${esc(n.title)}</b><br><span style="color:var(--muted)">${esc(n.body)}</span></p>`).join('') || 'No notices yet'}</div>
        <div class="panel"><h3>📚 Homework</h3>${hw.slice(0, 5).map(h => `<p style="margin-bottom:10px"><b>${esc(h.subject)}</b> — ${esc(h.title)}<br><span style="color:var(--muted)">Due: ${esc(h.dueDate)}</span></p>`).join('') || 'No homework yet'}</div>
      </div>`;
    return;
  }
  const maxBar = Math.max(...d.collectionLast7.map(x => x.total), 1);
  $('#view').innerHTML = `
    <div class="brand-head"><img src="${esc(logoSrc())}" alt="logo">
      <div><b>${esc(branding().schoolName)}</b><span>${esc(branding().tagline)}</span></div></div>
    <div class="cards">
      <div class="stat"><div class="n">${d.stats.students}</div><div class="l">🎓 Students</div></div>
      <div class="stat"><div class="n">${d.stats.teachers}</div><div class="l">👩‍🏫 Teachers</div></div>
      <div class="stat"><div class="n">${d.stats.parents}</div><div class="l">👨‍👩‍👧 Parents</div></div>
      <div class="stat"><div class="n">${d.stats.admins}</div><div class="l">👑 Admins</div></div>
      <div class="stat"><div class="n">${d.todayAttendance.present}/${d.todayAttendance.total}</div><div class="l">✅ Present Today (Absent ${d.todayAttendance.absent}, Late ${d.todayAttendance.late})</div></div>
      <div class="stat"><div class="n">${money(d.todayCollection.total)}</div><div class="l">💰 Today's Collection (${d.todayCollection.count} payments)</div></div>
      <div class="stat"><div class="n">${money(d.pendingFees.amount)}</div><div class="l">⏳ Pending Fees (${d.pendingFees.count} students)</div></div>
      <div class="stat"><div class="n">${d.enquiriesNew}</div><div class="l">📝 New Enquiries</div></div>
      <div class="stat"><div class="n">${d.attendancePct ?? '-'}%</div><div class="l">📈 Attendance Today (Absent ${d.absentCount ?? '-'})</div></div>
      <div class="stat"><div class="n">${d.parentsInformedToday ?? 0}</div><div class="l">📨 Parents Informed Today</div></div>
      <div class="stat"><div class="n">${d.riskCounts ? d.riskCounts.Red : '-'}</div><div class="l">🔴 Red-Zone Risk Students</div></div>
      <div class="stat"><div class="n">${d.pendingApprovals ?? 0}</div><div class="l">✅ Pending Guardian Approvals</div></div>
    </div>
    <div class="genie-box"><h3>✨ AI Genie — ${esc(branding().schoolName)}</h3>
      <p style="opacity:.85;font-size:13.5px">Welcome to ${esc(branding().schoolName)}. Ask in plain language.</p>
      <p style="opacity:.85;font-size:13.5px">No need to open reports — just type your question.</p>
      <div class="chips">${['What is today\'s collection?','How much fee is pending?','Show defaulters list','What is today\'s attendance?','Class-wise students','Upcoming exams']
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
    <div class="genie-box"><h3>✨ AI Genie — ${esc(branding().schoolName)}</h3>
      <p style="opacity:.85;font-size:13.5px">Welcome to ${esc(branding().schoolName)} (${esc(branding().tagline)}).</p>
      <p style="opacity:.85;font-size:13.5px">Numbers always come from live school data. Open questions are answered by Real AI (free model) with an AI badge. Hindi me bhi poochh sakte ho.</p>
      <div class="chips">${['Today\'s collection','Pending fees','Defaulters list','Today\'s attendance','Total students','Class-wise students','How many teachers','Transport routes','Library overdue','Upcoming exams','Recent enquiries','Today\'s homework']
        .map(q => `<button class="chip" onclick="askGenie('${q}')">${q}</button>`).join('')}</div>
      <form class="genie-input" id="genie-form"><input id="genie-q" placeholder="e.g. What is today's collection?">
      <button class="btn gold" type="submit">Ask</button></form>
    </div>
    <div class="chat" id="genie-chat">${genieHistory.map(m => msgHtml(m)).join('') || '<p style="color:var(--muted)">Tap a suggestion above or type your question.</p>'}</div>`;
  $('#genie-form').onsubmit = (e) => { e.preventDefault(); const q = $('#genie-q').value.trim(); if (q) askGenie(q); };
}
function msgHtml(m) {
  if (m.role === 'user') return `<div class="msg user">${esc(m.text)}</div>`;
  let dataHtml = '';
  if (m.data && m.data.length) {
    const heads = Object.keys(m.data[0]);
    dataHtml = table(heads, m.data.map(r => `<tr>${heads.map(h => `<td>${esc(r[h])}</td>`).join('')}</tr>`));
  }
  return `<div class="msg bot">✨ ${m.source === 'ai' ? '<span class="badge gold">AI</span> ' : ''}${esc(m.text)}${dataHtml ? '<div style="margin-top:10px">' + dataHtml + '</div>' : ''}</div>`;
}
async function askGenie(q) {
  genieHistory.push({ role: 'user', text: q });
  const chat = $('#genie-chat');
  if (chat) { chat.innerHTML = genieHistory.map(m => msgHtml(m)).join('') + '<div class="msg bot">Thinking...</div>'; }
  try {
    const d = await api('/api/genie', { method: 'POST', body: { question: q } });
    genieHistory.push({ role: 'bot', text: d.answer, data: d.data, source: d.source });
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
      <button class="btn gold" onclick="enquiryForm()">+ New Enquiry</button></div>
    ${table(['Student','Parent','Phone','Class','Source','Date','Status','Action'],
      enqCache.map(e => `<tr><td><b>${esc(e.studentName)}</b></td><td>${esc(e.parentName)}</td><td>${esc(e.phone)}</td>
        <td>${esc(e.className)}</td><td>${esc(e.source)}</td><td>${esc(e.date)}</td>
        <td><select onchange="enquiryStatus('${e.id}',this.value)" style="width:auto;padding:5px">
          ${['New','Contacted','Visit','Admitted','Rejected'].map(s => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td>${e.status !== 'Admitted' ? `<button class="btn small green" onclick="convertEnquiry('${e.id}')">Admit as Student</button>` : badge('Admitted')}
        ${actionBtns('enquiries', e.id, 'enquiryForm', 'viewAdmissions')}</td></tr>`))}
    </div>`;
}
function enquiryForm(id) {
  const e = enqCache.find(x => x.id === id) || { status: 'New', date: today(), source: 'Walk-in' };
  openForm(id ? 'Edit Enquiry' : 'New Enquiry', [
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
  if (!confirm('Convert this enquiry into a student? A fee due will also be created.')) return;
  const d = await api('/api/enquiries/' + id + '/convert', { method: 'POST', body: {} });
  toast('Admission done: ' + d.student.name + ' (' + d.student.admissionNo + ')'); viewAdmissions();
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
    <div class="toolbar"><input id="stu-q" placeholder="Search by name..." oninput="filterStudents()">
      <select id="stu-class" onchange="filterStudents()"><option value="">All Classes</option>
      ${classes.map(c => `<option value="${c}">Class ${c}</option>`).join('')}</select>
      <div class="spacer"></div><span id="stu-count" style="color:var(--muted)"></span>
      ${isAdmin() ? '<button class="btn gold" onclick="studentForm()">+ New Student</button>' : ''}</div>
    <div id="stu-table"></div></div>`;
  filterStudents();
}
function filterStudents() {
  const q = ($('#stu-q').value || '').toLowerCase(), c = $('#stu-class').value;
  const list = stuCache.filter(s => (!c || s.className === c) && s.name.toLowerCase().includes(q));
  $('#stu-count').textContent = list.length + ' students';
  $('#stu-table').innerHTML = table(['Student','Admission No','Class','Roll','Parent','Phone','Status','Action'],
    list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.admissionNo)}<br><small>${esc(s.studentCode || '')}</small></td><td>${esc(s.className)}-${esc(s.section)}</td>
      <td>${esc(s.roll)}</td><td>${esc(s.parentName)}</td><td>${esc(s.parentPhone)}</td><td>${badge(s.status)}</td>
      <td><button class="btn small ghost" onclick="studentProfile('${s.id}')">Profile</button>
      ${isAdmin() ? actionBtns('students', s.id, 'studentForm', 'viewStudents') : ''}</td></tr>`));
}
function studentForm(id) {
  const s = stuCache.find(x => x.id === id) || { section:'A', status:'Active', className:'6' };
  openForm(id ? 'Edit Student' : 'New Student', studentFields(), s,
    (data) => crudSave('students', id, data, viewStudents));
}
async function studentProfile(id) {
  const [s, dues, att] = await Promise.all([api('/api/students/' + id), api('/api/feeDues'), api('/api/attendance')]);
  const due = dues.find(d => d.studentId === id);
  const myAtt = att.filter(a => a.personId === id);
  const pct = myAtt.length ? Math.round(myAtt.filter(a => a.status !== 'Absent').length / myAtt.length * 100) : 0;
  const route = routeCache.find(r => r.id === s.transportRouteId);
  let guardianHtml = '';
  if (['admin','office','teacher','super'].includes(ME.role)) {
    try {
      const gs = (await api('/api/guardians')).filter(g => g.studentIds.includes(id));
      guardianHtml = '<br><b>Guardians (WhatsApp):</b> ' + (gs.length
        ? gs.map(g => esc(g.name) + ' ' + esc(g.phone) + ' [' + esc(g.status) + ']').join('; ')
        : 'none linked — add from Guardians page');
    } catch {}
  }
  openModal('🎓 ' + s.name, `
    <div style="line-height:1.9;font-size:14.5px">
      <b>Admission No:</b> ${esc(s.admissionNo)} &nbsp; <b>Student Code:</b> ${esc(s.studentCode || '-')} &nbsp; <b>Class:</b> ${esc(s.className)}-${esc(s.section)} &nbsp; <b>Roll:</b> ${esc(s.roll)}<br>
      <b>Parent:</b> ${esc(s.parentName)} (${esc(s.parentPhone)})<br>
      <b>UDISE:</b> ${esc(s.udise || '-')} &nbsp; <b>DOB:</b> ${esc(s.dob || '-')}<br>
      <b>Transport:</b> ${route ? esc(route.name) + ' • ' + esc(route.busNo) : 'Not assigned'}<br>
      <b>Fees:</b> ${due ? badge(due.status) + ' Balance ' + money(due.amount + (due.penalty || 0) - (due.paidAmount || 0)) : '-'}<br>
      <b>Attendance:</b> ${pct}% (${myAtt.length} days recorded)<br>
      <b>Address:</b> ${esc(s.address || '-')}${guardianHtml}
    </div>
    <div class="modal-actions">
      <button class="btn ghost" onclick="printIdCard('${s.id}')">🪪 Print Smart ID Card</button>
      <button class="btn gold" onclick="showReportCard('${s.id}')">🏆 Report Card</button>
    </div>`);
  window._profileStudent = s;
}
function printIdCard(id) {
  const s = stuCache.find(x => x.id === id) || window._profileStudent;
  printHtml(`<div class="id-card"><div class="head"><img src="${esc(logoSrc())}"><div>
    <b>${esc(branding().schoolName)}</b><br><small>${esc(branding().tagline)} • Student Smart ID Card • ${esc(SETTINGS.academicYear)}</small></div></div>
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
    $('#view').innerHTML = `<div class="panel"><h3>My Attendance</h3>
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
      <button class="btn gold" onclick="saveAttendance()">Save Attendance</button>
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
    ? `Present ${list.filter(a => a.status === 'Present').length} • Absent ${list.filter(a => a.status === 'Absent').length} • Late ${list.filter(a => a.status === 'Late').length}` : 'Attendance not marked yet for this date';
}
async function saveAttendance() {
  const people = attState.type === 'staff' ? window._staffCache : stuCache.filter(s => s.className === attState.className);
  const records = people.map(p => ({ personId: p.id,
    status: (document.querySelector(`input[name="att_${p.id}"]:checked`) || {}).value || 'Present' }));
  const d = await api('/api/attendance/bulk', { method: 'POST',
    body: { date: attState.date, type: attState.type, className: attState.className, records } });
  toast(`Attendance saved: Present ${d.summary.present}, Absent ${d.summary.absent}, Late ${d.summary.late} ✓`);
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
      <div class="stat"><div class="n">${money(summary.today.total)}</div><div class="l">💰 Today's Collection (${summary.today.count} payments)</div></div>
      <div class="stat"><div class="n">${money(summary.totalPaid)}</div><div class="l">✅ Total Collected</div></div>
      <div class="stat"><div class="n">${money(summary.pendingAmount)}</div><div class="l">⏳ Pending (${summary.pendingCount} students)</div></div>
      <div class="stat"><div class="n">${money(summary.totalDue)}</div><div class="l">🧾 Total Demand</div></div>
    </div>
    ${(isAdmin() || ME.role === 'office') ? '<div class="toolbar"><button class="btn gold" onclick="collectForm()">💰 Collect Fees</button>' + (SETTINGS.upiId ? '<span style="color:var(--muted)">UPI ID: <b>' + esc(SETTINGS.upiId) + '</b> (pay links go in fee WhatsApp messages)</span>' : '<span style="color:var(--muted)">Set UPI ID in Settings for pay links</span>') + '</div>' : ''}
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
          <td><button class="btn small ghost" onclick="printReceipt('${p.id}')">Print Receipt</button></td></tr>`))}
    </div>
    ${(isAdmin() || ME.role === 'office') ? `<div class="grid2">
      <div class="panel"><div class="toolbar"><h3 style="margin:0">Fee Structure / Heads</h3><div class="spacer"></div>
        <button class="btn small gold" onclick="feeHeadForm()">+ Head</button></div>
        ${table(['Head','Amount','Frequency',''], heads.map(h => `<tr><td>${esc(h.name)}</td><td>${money(h.amount)}</td>
          <td>${esc(h.frequency)}</td><td>${actionBtns('feeHeads', h.id, 'feeHeadForm', 'viewFees')}</td></tr>`))}</div>
      <div class="panel"><div class="toolbar"><h3 style="margin:0">Expenses</h3><div class="spacer"></div>
        <button class="btn small gold" onclick="expenseForm()">+ Expense</button></div>
        ${table(['Title','Category','Amount','Date',''], expenses.map(e => `<tr><td>${esc(e.title)}</td><td>${esc(e.category)}</td>
          <td>${money(e.amount)}</td><td>${esc(e.date)}</td><td>${actionBtns('expenses', e.id, 'expenseForm', 'viewFees')}</td></tr>`))}
        <p style="margin-top:8px"><b>Total Expenses: ${money(expenses.reduce((a, e) => a + e.amount, 0))}</b></p></div>
    </div>` : ''}`;
}
function collectForm() {
  openForm('💰 Collect Fees', [
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}-${s.section}` })) },
    { k:'amount', label:'Amount (₹)', type:'number', required:true },
    { k:'penalty', label:'Penalty (₹)', type:'number' },
    { k:'mode', label:'Mode', type:'select', options:['UPI','Cash','Card','Net Banking'] },
    { k:'head', label:'Fee Head', type:'select', options: feeData.heads.map(h => h.name) },
    { k:'date', label:'Date', type:'date' }, { k:'note', label:'Note', full:true },
  ], { date: today(), penalty: 0 }, async (data) => {
    const d = await api('/api/fees/collect', { method: 'POST', body: data });
    toast(`Fee received: ${d.student} ${money(d.payment.amount)} • Receipt ${d.payment.receiptNo} ✓`);
    viewFees();
  });
}
function feeHeadForm(id) {
  const h = feeData.heads.find(x => x.id === id) || {};
  openForm(id ? 'Edit Fee Head' : 'New Fee Head', [
    { k:'name', label:'Head Name', required:true }, { k:'amount', label:'Amount (₹)', type:'number' },
    { k:'frequency', label:'Frequency', type:'select', options:['Monthly','Term','One-time','Yearly'] },
  ], h, (data) => crudSave('feeHeads', id, data, viewFees));
}
function expenseForm(id) {
  const e = feeData.expenses.find(x => x.id === id) || { date: today() };
  openForm(id ? 'Edit Expense' : 'New Expense', [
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
    <img src="${esc(logoSrc())}" style="width:64px;height:64px;border-radius:50%;object-fit:cover">
    <h2>${esc(branding().schoolName)}</h2><p>${esc(branding().tagline)}<br>Fee Receipt • ${esc(SETTINGS.academicYear)}</p></div><hr style="margin:14px 0">
    <p style="line-height:2"><b>Receipt No:</b> ${esc(p.receiptNo)} &nbsp; <b>Date:</b> ${esc(p.date)}<br>
    <b>Student:</b> ${esc(s.name || '')} (Class ${esc(s.className || '')}-${esc(s.section || '')})<br>
    <b>Head:</b> ${esc(p.head)}<br><b>Mode:</b> ${esc(p.mode)}<br>
    <b>Amount:</b> ${money(p.amount)} &nbsp; <b>Penalty:</b> ${money(p.penalty)}<br>
    <b style="font-size:18px">Total: ${money(p.amount + (p.penalty || 0))}</b></p>
    <p style="margin-top:20px;color:#666">Thank you! — ${esc(branding().schoolName)}</p></div>`);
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
      ${canWrite('timetable') ? '<button class="btn gold" onclick="timetableForm()">+ Add Period</button>' : ''}</div>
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
  openForm(id ? 'Edit Period' : 'New Period', [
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
      ${canWrite('exams') ? '<button class="btn gold" onclick="examForm()">+ Add Exam</button>' : ''}</div>
      ${table(['Exam','Class','Subject','Date','Max Marks',''],
        [...examCache].sort((a, b) => a.date.localeCompare(b.date)).map(e => `<tr><td><b>${esc(e.name)}</b></td>
          <td>${esc(e.className)}</td><td>${esc(e.subject)}</td><td>${esc(e.date)}</td><td>${esc(e.maxMarks)}</td>
          <td>${canWrite('exams') ? `<button class="btn small ghost" onclick="marksEntry('${e.id}')">Marks Entry</button>` : ''}
          ${actionBtns('exams', e.id, 'examForm', 'viewExams')}</td></tr>`))}
    </div>
    <div class="panel"><h3>🏆 View Report Card</h3>
      <div class="toolbar">
        <select id="rc-student" style="min-width:220px">${stuCache.map(s =>
          `<option value="${s.id}">${esc(s.name)} — Class ${esc(s.className)}-${esc(s.section)}</option>`).join('')}</select>
        <select id="rc-exam">${(examNames.length ? examNames : ['Unit Test 1']).map(n => `<option>${esc(n)}</option>`).join('')}</select>
        <button class="btn gold" onclick="showReportCard(document.getElementById('rc-student').value, document.getElementById('rc-exam').value)">Report Card</button>
        ${['admin','teacher','office','super'].includes(ME.role) ? '<button class="btn ghost" onclick="sendReportCardUi()">📨 Send to Guardian (WhatsApp)</button>' : ''}
      </div><div id="rc-area"></div></div>`;
}
function examForm(id) {
  const e = examCache.find(x => x.id === id) || { date: today(), maxMarks: 50 };
  openForm(id ? 'Edit Exam' : 'New Exam', [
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
      || '<p>There are no students in this class.</p>'}
    </div>
    <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Cancel</button>
    <button class="btn gold" onclick="saveMarks('${examId}')">Save Marks</button></div>`);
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
  closeModal(); toast('Marks saved ✓'); viewExams();
}
async function showReportCard(studentId, examName) {
  const d = await api('/api/reportcard/' + studentId + '?exam=' + encodeURIComponent(examName || 'Unit Test 1'));
  const s = d.student;
  const html = `<div class="receipt"><div style="text-align:center">
      <img src="${esc(logoSrc())}" style="width:60px;height:60px;border-radius:50%;object-fit:cover">
      <h2>${esc(branding().schoolName)}</h2><p>${esc(branding().tagline)}<br>Report Card — ${esc(d.examName)} • ${esc(SETTINGS.academicYear)}</p></div>
    <p style="margin:14px 0"><b>${esc(s.name)}</b> • Class ${esc(s.className)}-${esc(s.section)} • Roll ${esc(s.roll)} • ${esc(s.admissionNo)}</p>
    ${d.rows.length ? table(['Subject','Marks','Max','%'], d.rows.map(r =>
      `<tr><td>${esc(r.subject)}</td><td><b>${r.marks}</b></td><td>${r.maxMarks}</td><td>${Math.round(r.marks / r.maxMarks * 100)}%</td></tr>`))
      : '<p>Marks have not been entered for this exam yet.</p>'}
    <p style="margin-top:14px;font-size:16px"><b>Total: ${d.total}/${d.max} • Percentage: ${d.percentage}% • Grade: ${d.grade}</b></p></div>`;
  if ($('#rc-area')) $('#rc-area').innerHTML = html + '<div style="text-align:center;margin-top:12px"><button class="btn gold" onclick="printReport()">🖨️ Print</button></div>';
  else openModal('🏆 Report Card', html + '<div class="modal-actions"><button class="btn gold" onclick="printReport()">🖨️ Print</button></div>');
  window._reportHtml = html;
}
function printReport() { printHtml(window._reportHtml || ''); }

// ---------- homework & online classes ----------
let hwCache = [], ocCache = [];
async function viewHomework() {
  [hwCache, ocCache] = await Promise.all([api('/api/homework'), api('/api/onlineClasses')]);
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📚 Homework</h3><div class="spacer"></div>
      ${canWrite('homework') ? '<button class="btn gold" onclick="homeworkForm()">+ Assign Homework</button>' : ''}</div>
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
          <td><a href="${esc(o.link)}" target="_blank" rel="noopener">Join</a></td>
          <td>${actionBtns('onlineClasses', o.id, 'onlineClassForm', 'viewHomework')}</td></tr>`))}
    </div>`;
}
function homeworkForm(id) {
  const h = hwCache.find(x => x.id === id) || { date: today(), dueDate: today(), section: 'A', teacher: ME.name };
  openForm(id ? 'Edit Homework' : 'New Homework', [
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
  openForm(id ? 'Edit Online Class' : 'New Online Class', [
    { k:'className', label:'Class', type:'select', options:['1','2','3','4','5','6','7','8','9','10','11','12'] },
    { k:'subject', label:'Subject' }, { k:'topic', label:'Topic', full:true },
    { k:'teacher', label:'Teacher' }, { k:'date', label:'Date', type:'date' },
    { k:'time', label:'Time (HH:MM)' }, { k:'link', label:'Meeting Link', full:true },
  ], o, (data) => crudSave('onlineClasses', id, data, viewHomework));
}

// ---------- transport + driver GPS ----------
let driverCache = [], liveCache = { drivers: [], routes: [], school: {} };
let liveMap = null, liveMarkers = {}, liveTrail = null, selectedDriverId = '';
const driverLinks = {}; // token links shown once; kept only in this browser session
const canManageDrivers = () => ME && ['admin','office','super'].includes(ME.role);
function agoText(iso) {
  if (!iso) return 'never';
  const sec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return sec + ' sec ago';
  const min = Math.round(sec / 60);
  return min < 60 ? min + ' min ago' : Math.round(min / 60) + ' hr ago';
}
function driverLiveState(d) {
  if (!d.lastLocation) return { label: 'No location yet', cls: '', stale: true };
  const ageSec = (Date.now() - new Date(d.lastLocation.updatedAt).getTime()) / 1000;
  if (d.sharing && ageSec <= 120) return { label: '🟢 LIVE', cls: 'green', stale: false };
  if (d.sharing) return { label: '🟠 Last seen ' + agoText(d.lastLocation.updatedAt), cls: 'gold', stale: true };
  return { label: '⚪ Not sharing • last ' + agoText(d.lastLocation.updatedAt), cls: '', stale: true };
}
function loadLeaflet() {
  return new Promise((resolve) => {
    if (window.L) return resolve(true);
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const js = document.createElement('script');
    js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    js.onload = () => resolve(true);
    js.onerror = () => resolve(false);
    document.head.appendChild(js);
  });
}
async function viewTransport() {
  const manage = canManageDrivers();
  const [live, routes, students] = await Promise.all([
    api('/api/transport/live'), api('/api/routes'), api('/api/students')]);
  liveCache = live; routeCache = routes; stuCache = students;
  driverCache = live.drivers;
  if (live.disabled) {
    $('#view').innerHTML = `<div class="panel"><h3>🚌 Transport & Live Bus</h3>
      <p style="color:var(--muted);font-size:14px;line-height:1.6">⚠️ ${esc(live.note || 'Bus GPS tracking is disabled by Super Admin.')}</p></div>`;
    return;
  }
  const isParentView = ['parent','student'].includes(ME.role);
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📍 ${isParentView ? 'My Bus — Live Location' : 'Live Bus Tracking (Driver Mobile GPS)'}</h3>
      <div class="spacer"></div><span style="color:var(--muted);font-size:13px">Auto-refresh 10 sec</span></div>
      <div id="live-map" class="live-map"></div>
      <div id="live-list" style="margin-top:12px"></div>
      <p style="color:var(--muted);font-size:13px;margin-top:10px">Driver apne mobile par personal link khol kar
        <b>Start Sharing</b> dabata hai, tab bus yahan live dikhti hai. Page band / phone lock hone par sharing ruk jati hai.</p>
    </div>
    ${!isParentView ? `<div class="panel"><div class="toolbar"><h3 style="margin:0">🚌 Routes & Buses</h3><div class="spacer"></div>
      ${isAdmin() ? '<button class="btn gold" onclick="routeForm()">+ Add Route</button>' : ''}</div>
      ${table(['Route','Bus No','Assign Driver','Live GPS','From','Fee/Month','Students',''],
        live.routes.map(r => { const d = driverCache.find(x => x.id === r.driverId);
          const st = d ? driverLiveState(d) : { label: 'No driver', cls: 'red' };
          return `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.busNo)}</td>
          <td>${manage ? `<select onchange="assignDriverToRoute('${r.id}', this.value)" style="min-width:170px">
              <option value="">— No Driver —</option>
              ${driverCache.filter(x => x.status === 'active').map(x =>
                `<option value="${x.id}" ${x.id === r.driverId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
            </select>` : esc(r.driverName || '-')}</td>
          <td><span class="badge ${st.cls}">${esc(st.label)}</span></td>
          <td>${esc(r.startPoint || '')}</td><td>${money((routeCache.find(x => x.id === r.id) || {}).fee)}</td>
          <td><b>${r.studentsCount}</b></td>
          <td>${isAdmin() ? actionBtns('routes', r.id, 'routeForm', 'viewTransport') : ''}</td></tr>`; }))}
    </div>` : ''}
    ${!isParentView ? `<div class="panel"><div class="toolbar"><h3 style="margin:0">🧑‍✈️ Drivers</h3><div class="spacer"></div>
      ${manage ? '<button class="btn gold" onclick="driverForm()">+ Add Driver</button>' : ''}</div>
      ${table(['Driver','Phone','License','Bus','Route','Status','GPS','Actions'],
        driverCache.map(d => { const st = driverLiveState(d);
          return `<tr><td><b>${esc(d.name)}</b></td><td>${esc(d.phone || '-')}</td><td>${esc(d.licenseNo || '-')}</td>
          <td>${esc(d.busNo || '-')}</td><td>${esc(d.routeName || 'Not assigned')}</td>
          <td>${badge(d.status)}</td><td><span class="badge ${st.cls}">${esc(st.label)}</span></td>
          <td>${manage ? `<button class="btn small ghost" onclick="driverForm('${d.id}')">Edit</button>
            <button class="btn small gold" onclick="driverLink('${d.id}')">🔗 Driver Link</button>
            <button class="btn small ghost" onclick="regenerateDriverLink('${d.id}')">Regenerate</button>
            ${d.status === 'active'
              ? `<button class="btn small danger" onclick="deactivateDriver('${d.id}')">Deactivate</button>`
              : `<button class="btn small ghost" onclick="activateDriver('${d.id}')">Activate</button>`}` : ''}</td></tr>`; }))}
      ${manage ? '<p style="color:var(--muted);font-size:13px;margin-top:10px">Driver Link ek baar dikhta hai — copy karke driver ko WhatsApp par bhej do. Link dobara chahiye to Regenerate karo, purana link band ho jayega.</p>' : ''}
    </div>` : ''}
    ${manage || isAdmin() ? `<div class="panel"><h3>Assign a Route to a Student</h3>
      <div class="toolbar"><select id="as-student" style="min-width:220px">${stuCache.map(s =>
        `<option value="${s.id}">${esc(s.name)} — Class ${esc(s.className)}</option>`).join('')}</select>
      <select id="as-route"><option value="">— No Transport —</option>
        ${routeCache.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
      <button class="btn gold" onclick="assignRoute()">Assign</button></div></div>` : ''}
    ${!isParentView ? `<div class="panel"><h3>Transport Students</h3>
      ${table(['Student','Class','Route','Parent Phone'],
        stuCache.filter(s => s.transportRouteId).map(s => { const r = routeCache.find(x => x.id === s.transportRouteId);
          return `<tr><td>${esc(s.name)}</td><td>${esc(s.className)}-${esc(s.section)}</td><td>${esc(r ? r.name : '-')}</td><td>${esc(s.parentPhone)}</td></tr>`; }))}
    </div>` : ''}`;
  renderLiveList();
  await initLiveMap();
  if (window._transportTimer) clearInterval(window._transportTimer);
  window._transportTimer = setInterval(refreshLive, 10000);
}
function renderLiveList() {
  const box = $('#live-list'); if (!box) return;
  if (!liveCache.drivers.length) {
    box.innerHTML = '<p style="color:var(--muted)">No bus assigned to you yet. Please contact the school office.</p>';
    return;
  }
  box.innerHTML = liveCache.drivers.map(d => { const st = driverLiveState(d); const loc = d.lastLocation;
    return `<div class="driver-card ${selectedDriverId === d.id ? 'selected' : ''}" onclick="selectDriver('${d.id}')">
      <div style="font-size:26px">🚌</div>
      <div style="flex:1"><b>${esc(d.busNo || 'Bus')}</b> • ${esc(d.name)}<br>
        <span style="color:var(--muted);font-size:13px">${esc(d.routeName || 'No route')} • ${d.studentsCount} students</span></div>
      <div style="text-align:right"><span class="badge ${st.cls}">${esc(st.label)}</span><br>
        <span style="color:var(--muted);font-size:13px">${loc
          ? (loc.speedKmh != null ? Math.round(loc.speedKmh) + ' km/h • ' : '') + 'updated ' + agoText(loc.updatedAt)
          : 'driver ne abhi sharing start nahi ki'}</span></div>
    </div>`; }).join('');
}
async function initLiveMap() {
  const ok = await loadLeaflet();
  const el = $('#live-map'); if (!el) return;
  if (!ok) { el.innerHTML = '<p style="padding:16px;color:var(--muted)">Map load nahi hua (internet check karo). Neeche list me live status dikh raha hai.</p>'; return; }
  if (liveMap) { liveMap.remove(); liveMap = null; liveMarkers = {}; liveTrail = null; }
  const school = liveCache.school || {};
  const first = liveCache.drivers.find(d => d.lastLocation);
  const center = first ? [first.lastLocation.lat, first.lastLocation.lng]
    : (school.lat ? [school.lat, school.lng] : [28.8386, 78.7733]);
  liveMap = L.map('live-map').setView(center, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(liveMap);
  if (school.lat && school.lng)
    L.marker([school.lat, school.lng]).addTo(liveMap).bindPopup('🏫 ' + esc(school.name || 'School'));
  drawLiveMarkers(true);
}
function drawLiveMarkers(fit) {
  if (!liveMap || !window.L) return;
  const seen = new Set();
  const bounds = [];
  liveCache.drivers.forEach(d => {
    if (!d.lastLocation) return;
    seen.add(d.id);
    const st = driverLiveState(d);
    const latlng = [d.lastLocation.lat, d.lastLocation.lng];
    bounds.push(latlng);
    const icon = L.divIcon({ className: '', html: `<div class="bus-marker ${st.stale ? 'stale' : ''}">🚌<span>${esc(d.busNo || '')}</span></div>`,
      iconSize: [64, 34], iconAnchor: [32, 17] });
    const popup = `<b>${esc(d.busNo || 'Bus')}</b> — ${esc(d.name)}<br>${esc(d.routeName || '')}<br>${esc(st.label)}` +
      (d.lastLocation.speedKmh != null ? '<br>Speed: ' + Math.round(d.lastLocation.speedKmh) + ' km/h' : '') +
      '<br>Updated: ' + agoText(d.lastLocation.updatedAt);
    if (liveMarkers[d.id]) liveMarkers[d.id].setLatLng(latlng).setIcon(icon).setPopupContent(popup);
    else liveMarkers[d.id] = L.marker(latlng, { icon }).addTo(liveMap).bindPopup(popup)
      .on('click', () => selectDriver(d.id));
  });
  Object.keys(liveMarkers).forEach(id => {
    if (!seen.has(id)) { liveMap.removeLayer(liveMarkers[id]); delete liveMarkers[id]; }
  });
  drawTrail();
  if (fit && bounds.length) liveMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
}
function drawTrail() {
  if (!liveMap || !window.L) return;
  if (liveTrail) { liveMap.removeLayer(liveTrail); liveTrail = null; }
  const d = liveCache.drivers.find(x => x.id === selectedDriverId);
  if (d && d.trail && d.trail.length > 1)
    liveTrail = L.polyline(d.trail.map(p => [p.lat, p.lng]), { color: '#f5b301', weight: 4 }).addTo(liveMap);
}
function selectDriver(id) {
  selectedDriverId = id;
  renderLiveList(); drawTrail();
  const d = liveCache.drivers.find(x => x.id === id);
  if (d && d.lastLocation && liveMap) liveMap.panTo([d.lastLocation.lat, d.lastLocation.lng]);
  if (liveMarkers[id]) liveMarkers[id].openPopup();
}
async function refreshLive() {
  if (VIEW !== 'transport') return;
  try {
    liveCache = await api('/api/transport/live');
    driverCache = liveCache.drivers;
    renderLiveList();
    drawLiveMarkers(false);
  } catch (e) { /* next refresh will retry */ }
}
async function assignDriverToRoute(routeId, driverId) {
  try {
    if (driverId) await api('/api/drivers/' + driverId + '/assign', { method: 'POST', body: { routeId } });
    else {
      const cur = driverCache.find(d => d.routeId === routeId);
      if (cur) await api('/api/drivers/' + cur.id + '/assign', { method: 'POST', body: { routeId: '' } });
    }
    toast('Driver assigned ✓'); viewTransport();
  } catch (e) { toast(e.message); }
}
function driverForm(id) {
  const d = driverCache.find(x => x.id === id) || {};
  openForm(id ? 'Edit Driver' : 'New Driver', [
    { k:'name', label:'Driver Name', required:true },
    { k:'phone', label:'Driver Mobile Number' },
    { k:'licenseNo', label:'License No' },
    { k:'busNo', label:'Bus No' },
    { k:'routeId', label:'Assign Route', type:'select',
      options: [{ value:'', label:'— No Route —' }, ...routeCache.map(r => ({ value:r.id, label:r.name + ' (' + r.busNo + ')' }))] },
    { k:'status', label:'Status', type:'select', options:['active','inactive'] },
  ], { status:'active', ...d }, async (data) => {
    if (id) { await api('/api/drivers/' + id, { method:'PUT', body:data }); toast('Driver saved ✓'); viewTransport(); }
    else {
      const r = await api('/api/drivers', { method:'POST', body:data });
      toast('Driver added ✓');
      await viewTransport();
      showDriverLink(r.driver.name, r.link);
    }
  });
}
function showDriverLink(name, link) {
  const full = location.origin + link;
  openModal('🔗 Driver Link — ' + name, `
    <p style="color:var(--muted);font-size:14px;line-height:1.6">Ye personal link driver ko WhatsApp par bhejo.
    Driver mobile par link khol kar <b>Start Sharing Location</b> dabayega, tab bus live dikhegi.
    Link sirf ek baar dikhta hai — abhi copy kar lo.</p>
    <div class="field" style="margin-top:12px"><input id="driver-link-input" readonly value="${esc(full)}"
      onclick="this.select()" style="width:100%"></div>
    <div class="modal-actions">
      <button class="btn ghost" onclick="closeModal()">Close</button>
      <button class="btn gold" onclick="copyDriverLink()">📋 Copy Link</button>
    </div>`);
}
async function copyDriverLink() {
  const input = $('#driver-link-input');
  try { await navigator.clipboard.writeText(input.value); toast('Driver link copied ✓'); }
  catch (e) { input.select(); document.execCommand('copy'); toast('Driver link copied ✓'); }
}
async function driverLink(id) {
  const d = driverCache.find(x => x.id === id);
  if (driverLinks[id]) { showDriverLink(d.name, driverLinks[id]); return; }
  if (!confirm('Driver link ek baar dikhta hai aur purana saved nahi hai. Naya link generate karu? Purana link band ho jayega.')) return;
  await regenerateDriverLink(id, true);
}
async function regenerateDriverLink(id, skipConfirm) {
  const d = driverCache.find(x => x.id === id);
  if (!skipConfirm && !confirm('Naya driver link generate karu? Purana link turant band ho jayega.')) return;
  try {
    const r = await api('/api/drivers/' + id + '/regenerate-token', { method:'POST', body:{} });
    driverLinks[id] = r.link;
    showDriverLink(d.name, r.link);
  } catch (e) { toast(e.message); }
}
async function deactivateDriver(id) {
  if (!confirm('Driver deactivate karu? Uska live link bhi kaam nahi karega.')) return;
  try { await api('/api/drivers/' + id + '/deactivate', { method:'POST', body:{} }); toast('Driver deactivated'); viewTransport(); }
  catch (e) { toast(e.message); }
}
async function activateDriver(id) {
  try { await api('/api/drivers/' + id, { method:'PUT', body:{ status:'active' } }); toast('Driver activated ✓'); viewTransport(); }
  catch (e) { toast(e.message); }
}
function routeForm(id) {
  const r = routeCache.find(x => x.id === id) || {};
  openForm(id ? 'Edit Route' : 'New Route', [
    { k:'name', label:'Route Name', required:true, full:true }, { k:'busNo', label:'Bus No' },
    { k:'startPoint', label:'Start Point' }, { k:'endPoint', label:'End Point' },
    { k:'fee', label:'Fee / Month (₹)', type:'number' },
  ], r, (data) => crudSave('routes', id, data, viewTransport));
}
async function assignRoute() {
  await api('/api/students/' + $('#as-student').value, { method: 'PUT', body: { transportRouteId: $('#as-route').value } });
  toast('Route assigned ✓'); viewTransport();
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
      ${isAdmin() ? '<button class="btn gold" onclick="bookForm()">+ Add Book</button>' : ''}
      ${isAdmin() || ME.role === 'teacher' ? '<button class="btn" onclick="issueForm()">📤 Issue Book</button>' : ''}</div>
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
  openForm(id ? 'Edit Book' : 'New Book', [
    { k:'title', label:'Book Title', required:true, full:true }, { k:'author', label:'Author' },
    { k:'category', label:'Category', type:'select', options:['Textbook','Reference','Biography','History','Computer','GK','Story','Other'] },
    { k:'isbn', label:'ISBN' }, { k:'copies', label:'Copies', type:'number' },
  ], b, (data) => crudSave('books', id, data, viewLibrary));
}
function issueForm() {
  openForm('📤 Issue Book', [
    { k:'bookId', label:'Book', type:'select', full:true,
      options: bookCache.filter(b => b.available > 0).map(b => ({ value:b.id, label:`${b.title} (${b.available} available)` })) },
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}` })) },
    { k:'dueDate', label:'Return Due Date', type:'date' },
  ], {}, async (data) => {
    await api('/api/library/issue', { method: 'POST', body: data });
    toast('Book issued ✓'); viewLibrary();
  });
}
async function returnBook(id) {
  const fine = prompt('Fine amount (₹), enter 0 if none:', '0');
  if (fine === null) return;
  await api('/api/library/return', { method: 'POST', body: { issueId: id, fine: Number(fine) || 0 } });
  toast('Book returned ✓'); viewLibrary();
}

// ---------- communication ----------
let noticeCache = [], msgCache = [];
async function viewCommunication() {
  noticeCache = await api('/api/notices');
  msgCache = isAdmin() ? await api('/api/messages') : [];
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📢 Notices / Announcements</h3><div class="spacer"></div>
      ${canWrite('notices') ? '<button class="btn gold" onclick="noticeForm()">+ Post Notice</button>' : ''}</div>
      ${[...noticeCache].sort((a, b) => b.date.localeCompare(a.date)).map(n => `
        <div style="border-bottom:1px solid var(--border);padding:11px 0">
          <b>${esc(n.title)}</b> ${badge(n.audience)} <span style="color:var(--muted);font-size:12.5px">${esc(n.date)}</span>
          <p style="color:var(--muted);margin-top:3px">${esc(n.body)}</p>
          ${canWrite('notices') ? actionBtns('notices', n.id, 'noticeForm', 'viewCommunication') : ''}
        </div>`).join('') || '<p>No notices yet.</p>'}
    </div>
    ${isAdmin() ? `<div class="panel"><h3>📣 Broadcast to Guardians (WhatsApp)</h3>
      <form id="broadcast-form"><div class="form-grid">
        <div><label>Title</label><input id="b-title" required placeholder="e.g. Holiday Tomorrow"></div>
        <div><label>Class (blank = whole school)</label><select id="b-class"><option value="">Whole School</option>
          ${['5','6','7','8','9','10'].map(c => `<option value="${c}">Class ${c}</option>`).join('')}</select></div>
        <div class="full"><label>Message</label><textarea id="b-body" rows="3" required></textarea></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Broadcast (queue to verified guardians)</button></div></form>
    </div>
    <div class="panel"><h3>💬 Send WhatsApp / SMS Message</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:13px">If the WhatsApp API is not connected, the message will be logged with
      <b>"Queued (API not connected)"</b> status — we never falsely claim delivery.
      To connect the API, set WHATSAPP_API_URL + WHATSAPP_API_KEY env variables on the server.</p>
      <form id="msg-form"><div class="form-grid">
        <div><label>Channel</label><select id="m-channel"><option>WhatsApp</option><option>SMS</option></select></div>
        <div><label>Template</label><select id="m-template"><option>Fee Reminder</option><option>Attendance Alert</option>
          <option>Exam Notice</option><option>General Announcement</option></select></div>
        <div class="full"><label>Recipient Group</label><select id="m-group">
          <option>All Parents</option><option>Parents — Pending Fees</option><option>All Students</option>
          <option>All Staff</option><option>Class 10 Parents</option></select></div>
        <div class="full"><label>Message</label><textarea id="m-body" rows="3" required
          placeholder="Dear Parent, ..."></textarea></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Send / Queue Message</button></div></form>
    </div>
    <div class="panel"><h3>Message Log</h3>
      ${table(['Date','Channel','Template','Group','Message','Status'],
        msgCache.map(m => `<tr><td>${esc(m.date)}</td><td>${esc(m.channel)}</td><td>${esc(m.template)}</td>
          <td>${esc(m.recipientGroup)}</td><td>${esc(m.body)}</td><td>${badge(m.status)}</td></tr>`))}
    </div>` : ''}`;
  const bform = $('#broadcast-form');
  if (bform) bform.onsubmit = async (e) => { e.preventDefault();
    try { const d = await api('/api/broadcast', { method:'POST', body:{
      title: $('#b-title').value, body: $('#b-body').value, className: $('#b-class').value } });
      toast('Broadcast queued to ' + d.queued + ' guardians'); viewCommunication(); }
    catch (err) { toast(err.message); } };
  const form = $('#msg-form');
  if (form) form.onsubmit = async (e) => { e.preventDefault();
    const d = await api('/api/messages/send', { method: 'POST', body: {
      channel: $('#m-channel').value, template: $('#m-template').value,
      recipientGroup: $('#m-group').value, body: $('#m-body').value } });
    toast('Message status: ' + d.status); viewCommunication(); };
}
function noticeForm(id) {
  const n = noticeCache.find(x => x.id === id) || { date: today(), audience: 'All' };
  openForm(id ? 'Edit Notice' : 'New Notice', [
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
      <button class="btn gold" onclick="staffForm()">+ Add Staff</button></div>
      ${table(['Name','Department','Designation','Subject','Phone','Salary','Status',''],
        staffCache.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.dept)}</td><td>${esc(s.designation)}</td>
          <td>${esc(s.subject || '-')}</td><td>${esc(s.phone)}</td><td>${money(s.salary)}</td><td>${badge(s.status)}</td>
          <td>${actionBtns('staff', s.id, 'staffForm', 'viewHr')}</td></tr>`))}
      <p style="color:var(--muted);margin-top:10px">Mark staff attendance from the Attendance module by selecting "Staff".</p>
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
  openForm(id ? 'Edit Staff' : 'New Staff', [
    { k:'name', label:'Name', required:true },
    { k:'dept', label:'Department', type:'select', options:['Teacher','Admin','Accountant','Staff'] },
    { k:'designation', label:'Designation' }, { k:'subject', label:'Subject (for teachers)' },
    { k:'phone', label:'Phone' }, { k:'email', label:'Email' },
    { k:'salary', label:'Monthly Salary (₹)', type:'number' }, { k:'joiningDate', label:'Joining Date', type:'date' },
    { k:'status', label:'Status', type:'select', options:['Active','Inactive'] },
  ], s, (data) => crudSave('staff', id, data, viewHr));
}
function payrollForm(id) {
  const p = payrollCache.find(x => x.id === id) || { month: today().slice(0, 7), status: 'Pending', allowances: 0, deductions: 0 };
  openForm(id ? 'Edit Payroll' : 'New Payroll Entry', [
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
    <img src="${esc(logoSrc())}" style="width:60px;height:60px;border-radius:50%;object-fit:cover">
    <h2>${esc(branding().schoolName)}</h2><p>${esc(branding().tagline)}<br>Salary Slip — ${esc(p.month)}</p></div><hr style="margin:14px 0">
    <p style="line-height:2"><b>Employee:</b> ${esc(s.name || '')} (${esc(s.designation || '')})<br>
    <b>Base Salary:</b> ${money(p.base)}<br><b>Allowances:</b> ${money(p.allowances)}<br>
    <b>Deductions:</b> ${money(p.deductions)}<br>
    <b style="font-size:18px">Net Salary: ${money(p.net)}</b><br><b>Status:</b> ${esc(p.status)}</p></div>`);
}


// ---------- branding (logo / name / tagline / colours) ----------
let pendingLogoDataUrl = null; // null = unchanged, '' = removed
function brandingFormHtml(prefix) {
  const b = branding();
  return `<div class="panel"><h3>🎨 Branding — Logo, Name, Tagline, Colours</h3>
    <div class="brand-preview" id="${prefix}-preview" style="background:linear-gradient(150deg,${esc(b.primaryColor)},${esc(shade(b.primaryColor, 22))})">
      <img id="${prefix}-preview-logo" src="${esc(b.logoUrl)}" alt="logo">
      <div><b id="${prefix}-preview-name">${esc(b.schoolName)}</b>
      <span id="${prefix}-preview-tagline" style="color:${esc(b.accentColor)}">${esc(b.tagline)}</span></div>
    </div>
    <form id="${prefix}-branding-form"><div class="form-grid">
      <div class="full"><label>School Name *</label><input id="${prefix}-b-name" value="${esc(b.schoolName)}" required></div>
      <div class="full"><label>Tagline</label><input id="${prefix}-b-tagline" value="${esc(b.tagline)}"></div>
      <div class="full"><label>Logo Image (PNG/JPG, auto-resized, max 300KB)</label>
        <input id="${prefix}-b-logo-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
        <div style="margin-top:8px;display:flex;gap:8px;align-items:center">
          <img id="${prefix}-b-logo-img" src="${esc(b.logoUrl)}" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)">
          <button type="button" class="btn small ghost" onclick="removeBrandingLogo('${prefix}')">Remove Logo (default)</button>
        </div></div>
      <div><label>Primary Colour (sidebar / login)</label>
        <input id="${prefix}-b-primary" type="color" value="${esc(b.primaryColor)}" style="height:42px;padding:3px"></div>
      <div><label>Accent Colour (gold / buttons)</label>
        <input id="${prefix}-b-accent" type="color" value="${esc(b.accentColor)}" style="height:42px;padding:3px"></div>
    </div>
    <div class="modal-actions"><button class="btn gold" type="submit">Save Branding</button></div></form>
    <p style="color:var(--muted);font-size:13px">Logo, name, tagline aur colours login page, sidebar, dashboard,
    Smart ID, receipt, report card, driver page aur WhatsApp messages — sab jagah apply honge.</p>
  </div>`;
}
function removeBrandingLogo(prefix) {
  pendingLogoDataUrl = '';
  const img = $('#' + prefix + '-b-logo-img'); if (img) img.src = '/logo.jpg';
  const pv = $('#' + prefix + '-preview-logo'); if (pv) pv.src = '/logo.jpg';
  toast('Logo removed — Save Branding dabao');
}
function bindBrandingForm(prefix, afterSave) {
  pendingLogoDataUrl = null;
  const updPreview = () => {
    const name = $('#' + prefix + '-b-name').value, tag = $('#' + prefix + '-b-tagline').value;
    const prim = $('#' + prefix + '-b-primary').value, acc = $('#' + prefix + '-b-accent').value;
    $('#' + prefix + '-preview-name').textContent = name;
    const t = $('#' + prefix + '-preview-tagline'); t.textContent = tag; t.style.color = acc;
    $('#' + prefix + '-preview').style.background =
      'linear-gradient(150deg,' + prim + ',' + shade(prim, 22) + ')';
  };
  ['b-name','b-tagline','b-primary','b-accent'].forEach(k =>
    $('#' + prefix + '-' + k).addEventListener('input', updPreview));
  $('#' + prefix + '-b-logo-file').addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { toast('Sirf image file chalegi (PNG/JPG)'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // client-side resize/compress: max 512px, target <= 300KB
        let size = 512, quality = 0.88, out = '';
        for (let attempt = 0; attempt < 8; attempt++) {
          const scale = Math.min(1, size / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          out = canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', quality);
          if (out.length * 3 / 4 <= 300 * 1024) break;
          if (quality > 0.5) quality -= 0.15; else size = Math.round(size * 0.7);
        }
        if (out.length * 3 / 4 > 300 * 1024) { toast('Logo bahut bada hai (max 300KB) — chhoti image try karo'); return; }
        pendingLogoDataUrl = out;
        $('#' + prefix + '-b-logo-img').src = out;
        $('#' + prefix + '-preview-logo').src = out;
        toast('Logo ready — Save Branding dabao');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  $('#' + prefix + '-branding-form').onsubmit = async (e) => {
    e.preventDefault();
    const body = { schoolName: $('#' + prefix + '-b-name').value.trim(),
      tagline: $('#' + prefix + '-b-tagline').value.trim(),
      primaryColor: $('#' + prefix + '-b-primary').value,
      accentColor: $('#' + prefix + '-b-accent').value };
    if (!body.schoolName) { toast('School name khali nahi ho sakta'); return; }
    if (pendingLogoDataUrl !== null) body.logoDataUrl = pendingLogoDataUrl;
    try {
      const d = await api('/api/branding', { method: 'PUT', body });
      BRANDING = d.branding; SETTINGS = d.settings; pendingLogoDataUrl = null;
      applyBranding(); toast('Branding saved ✓ — sab jagah apply ho gaya');
      if (afterSave) afterSave();
    } catch (err) { toast(err.message); }
  };
}

// ---------- settings & users ----------
let userCache = [];
async function viewSettings() {
  userCache = await api('/api/users');
  $('#view').innerHTML = brandingFormHtml('st') + `
    <div class="grid2">
    <div class="panel"><h3>🏫 School Settings</h3>
      <form id="settings-form"><div class="form-grid">
        <div><label>Academic Year</label><input id="s-year" value="${esc(SETTINGS.academicYear)}"></div>
        <div><label>Logo Initials</label><input id="s-logo" value="${esc(SETTINGS.logoText)}"></div>
        <div><label>UPI ID (fee pay links)</label><input id="s-upi" value="${esc(SETTINGS.upiId || '')}" placeholder="school@upi"></div>
        <div><label>Custom Domain</label><input id="s-domain" value="${esc(SETTINGS.customDomain || '')}"></div>
        <div><label>Razorpay Key ID (secret via env)</label><input id="s-razorpay" value="${esc(SETTINGS.razorpayKeyId || '')}"></div>
        <div><label>Quiet Hours Start (0-23)</label><input id="s-quiet-start" type="number" value="${esc(SETTINGS.quietStart ?? 20)}"></div>
        <div><label>Quiet Hours End (0-23)</label><input id="s-quiet-end" type="number" value="${esc(SETTINGS.quietEnd ?? 8)}"></div>
        <div><label>Daily Cap / Parent (non-critical)</label><input id="s-cap" type="number" value="${esc(SETTINGS.dailyCap ?? 5)}"></div>
        <div><label>GPS Geofence Attendance</label><select id="s-geofence">
          <option value="false" ${!SETTINGS.geofenceEnabled ? 'selected' : ''}>OFF</option>
          <option value="true" ${SETTINGS.geofenceEnabled ? 'selected' : ''}>ON (campus only)</option></select></div>
        <div><label>School Latitude</label><input id="s-lat" value="${esc(SETTINGS.schoolLat || '')}"></div>
        <div><label>School Longitude</label><input id="s-lng" value="${esc(SETTINGS.schoolLng || '')}"></div>
        <div><label>Geofence Radius (metres)</label><input id="s-radius" type="number" value="${esc(SETTINGS.geofenceRadius ?? 300)}"></div>
        <div class="full"><label>🤖 Real AI Model (free model)</label><input id="s-ai-model" value="${esc(SETTINGS.aiModel || '')}" placeholder="openai/gpt-oss-20b"></div>
        <div class="full"><label>AI Provider URL (OpenAI-compatible)</label><input id="s-ai-url" value="${esc(SETTINGS.aiApiUrl || '')}" placeholder="https://api.groq.com/openai/v1"></div>
        <div><label>AI Daily Cap / User</label><input id="s-ai-cap" type="number" value="${esc(SETTINGS.aiDailyCap ?? 50)}"></div>
        <div><label>AI API Key</label><input value="Server env me hai (AI_API_KEY) — yahan kabhi nahi dikhti" disabled></div>
        <div><label>SMS Fallback</label><select id="s-sms">
          <option value="false" ${!SETTINGS.smsFallbackEnabled ? 'selected' : ''}>OFF</option>
          <option value="true" ${SETTINGS.smsFallbackEnabled ? 'selected' : ''}>ON (needs SMS API env)</option></select></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Save Settings</button></div></form>
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">👤 Users</h3><div class="spacer"></div>
      <button class="btn gold" onclick="userForm()">+ Add User</button></div>
      ${table(['Name','Email','Role',''],
        userCache.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.email)}</td><td>${badge(u.role)}</td>
          <td>${actionBtns('users', u.id, 'userForm', 'viewSettings')}</td></tr>`))}
      <p style="color:var(--muted);font-size:13px;margin-top:10px">Demo passwords are in the README.
      In production, set the ADMIN_PASSWORD env variable and reset demo user passwords from here.</p>
    </div></div>`;
  bindBrandingForm('st', () => { renderShell(); go('settings'); });
  $('#settings-form').onsubmit = async (e) => { e.preventDefault();
    SETTINGS = await api('/api/settings', { method: 'PUT', body: {
      academicYear: $('#s-year').value, logoText: $('#s-logo').value,
      upiId: $('#s-upi').value, customDomain: $('#s-domain').value, razorpayKeyId: $('#s-razorpay').value,
      quietStart: Number($('#s-quiet-start').value), quietEnd: Number($('#s-quiet-end').value),
      dailyCap: Number($('#s-cap').value), geofenceEnabled: $('#s-geofence').value === 'true',
      schoolLat: $('#s-lat').value, schoolLng: $('#s-lng').value,
      geofenceRadius: Number($('#s-radius').value), smsFallbackEnabled: $('#s-sms').value === 'true',
      aiModel: $('#s-ai-model').value, aiApiUrl: $('#s-ai-url').value, aiDailyCap: Number($('#s-ai-cap').value) } });
    toast('Settings saved ✓'); renderShell(); go('settings'); };
}
function userForm(id) {
  const u = userCache.find(x => x.id === id) || { role: 'teacher' };
  openForm(id ? 'Edit User (leave password blank to keep current)' : 'New User', [
    { k:'name', label:'Name', required:true }, { k:'email', label:'Email', required:true },
    { k:'role', label:'Role', type:'select', options:['admin','teacher','office','super','parent','student'] },
    { k:'password', label: id ? 'New Password (optional)' : 'Password', type:'password' },
  ], { ...u, password: '' }, (data) => {
    if (id && !data.password) delete data.password;
    return crudSave('users', id, data, viewSettings);
  });
}


// ---------- guardians & approvals ----------
let guardianCache = [];
async function viewGuardians() {
  [guardianCache, stuCache] = await Promise.all([api('/api/guardians'), api('/api/students')]);
  $('#view').innerHTML = `
    <div class="panel"><p style="color:var(--muted);font-size:13.5px;margin-bottom:12px">
      Parents use <b>WhatsApp only</b> — no parent app. A parent can also self-register by sending
      <b>REGISTER &lt;student code&gt;</b> (e.g. REGISTER STU-001) to the school WhatsApp number, then OTP, then office approval.
      Unverified numbers get no student data. STOP opts out of all messages except OTP.</p>
      <div class="toolbar"><h3 style="margin:0">👨‍👩‍👧 Guardians (${guardianCache.length})</h3><div class="spacer"></div>
      <button class="btn gold" onclick="guardianForm()">+ Add Guardian (OTP sent)</button></div>
      ${table(['Guardian','Phone','Children','Status','Language','Opt-out','Via','Actions'],
        guardianCache.map(g => `<tr><td><b>${esc(g.name)}</b></td><td>${esc(g.phone)}</td>
          <td>${(g.students || []).map(s => esc(s.name) + ' (' + esc(s.studentCode) + ')').join('<br>') || '-'}</td>
          <td>${badge(g.status)}</td><td>${g.language === 'hi' ? 'Hindi' : 'English'}</td>
          <td>${g.optOut ? badge('STOP') : '-'}</td><td>${esc(g.createdVia)}</td>
          <td style="white-space:nowrap">
            ${g.status === 'pending-approval' ? `<button class="btn small green" onclick="guardianAction('${g.id}','approve')">Approve</button>
              <button class="btn small danger" onclick="guardianAction('${g.id}','reject')">Reject</button>` : ''}
            ${g.status === 'pending-otp' ? `<button class="btn small ghost" onclick="guardianAction('${g.id}','resend-otp')">Resend OTP</button>` : ''}
            ${g.status !== 'restricted' ? `<button class="btn small ghost" onclick="guardianAction('${g.id}','restrict')">Restrict</button>`
              : `<button class="btn small green" onclick="guardianAction('${g.id}','unrestrict')">Unrestrict</button>`}
            <button class="btn small ghost" onclick="guardianAddChild('${g.id}')">+ Child</button>
            <button class="btn small danger" onclick="crudDelete('guardians','${g.id}',viewGuardians)">Delete</button>
          </td></tr>`))}
    </div>`;
}
function guardianForm() {
  openForm('Add Guardian — OTP will be queued on WhatsApp', [
    { k:'name', label:'Guardian Name', required:true }, { k:'phone', label:'WhatsApp Phone (10 digit)', required:true },
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}-${s.section} (${s.studentCode})` })) },
    { k:'language', label:'Message Language', type:'select', options:[{value:'en',label:'English'},{value:'hi',label:'Hindi'}] },
  ], {}, async (data) => {
    const d = await api('/api/guardians', { method:'POST', body:data });
    toast(d.note); viewGuardians();
  });
}
async function guardianAction(id, action) {
  const d = await api(`/api/guardians/${id}/${action}`, { method:'POST', body:{} });
  toast('Guardian ' + action + ': ' + d.guardian.status); viewGuardians();
  if (VIEW === 'approvals') viewApprovals();
}
function guardianAddChild(id) {
  openForm('Link another child (siblings)', [
    { k:'studentId', label:'Student', type:'select', full:true,
      options: stuCache.map(s => ({ value:s.id, label:`${s.name} — Class ${s.className}-${s.section} (${s.studentCode})` })) },
  ], {}, async (data) => { await api(`/api/guardians/${id}/add-student`, { method:'POST', body:data }); toast('Child linked ✓'); viewGuardians(); });
}
async function viewApprovals() {
  const list = await api('/api/approvals');
  $('#view').innerHTML = `<div class="panel"><h3>✅ Pending Guardian Approvals (${list.length})</h3>
    <p style="color:var(--muted);font-size:13.5px;margin-bottom:12px">Self-registered parents who verified OTP. Approve only after checking the number belongs to the child's guardian.</p>
    ${table(['Guardian','Phone','Child','Language','Registered','Actions'],
      list.map(g => `<tr><td><b>${esc(g.name)}</b></td><td>${esc(g.phone)}</td>
        <td>${(g.students || []).map(s => esc(s.name) + ' Class ' + esc(s.className) + ' (' + esc(s.studentCode) + ')').join('<br>')}</td>
        <td>${g.language === 'hi' ? 'Hindi' : 'English'}</td><td>${esc(g.createdAt || '')}</td>
        <td><button class="btn small green" onclick="guardianAction('${g.id}','approve')">Approve</button>
        <button class="btn small danger" onclick="guardianAction('${g.id}','reject')">Reject</button></td></tr>`))}
    </div>`;
}

// ---------- notifications / delivery ----------
async function viewNotifications() {
  const d = await api('/api/notifications/report');
  const c = d.counts;
  $('#view').innerHTML = `
    <div class="cards">
      <div class="stat"><div class="n">${d.total}</div><div class="l">Total Notifications</div></div>
      <div class="stat"><div class="n">${(c.queued || 0) + (c['queued-quiet-hours'] || 0)}</div><div class="l">Queued ${d.whatsappConnected ? '' : '(API not connected)'}</div></div>
      <div class="stat"><div class="n">${c.sent || 0}</div><div class="l">Sent</div></div>
      <div class="stat"><div class="n">${c.delivered || 0}</div><div class="l">Delivered</div></div>
      <div class="stat"><div class="n">${c.failed || 0}</div><div class="l">Failed</div></div>
      <div class="stat"><div class="n">${c['opted-out'] || 0}</div><div class="l">Opted Out (STOP)</div></div>
    </div>
    <div class="panel"><div class="toolbar"><h3 style="margin:0">📨 Delivery Report</h3><div class="spacer"></div>
      ${isAdmin() ? '<button class="btn ghost" onclick="runJobsUi()">Run Reminders Job</button>' : ''}
      <button class="btn gold" onclick="retryFailed()">Retry Failed</button></div>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">WhatsApp API: <b>${d.whatsappConnected ? 'Connected' : 'Not connected — messages stay honestly queued'}</b> •
      SMS: <b>${d.smsConnected ? 'Connected' : 'Not connected'}</b> • Quiet hours ${SETTINGS.quietStart}:00–${SETTINGS.quietEnd}:00 for non-critical •
      Daily cap ${SETTINGS.dailyCap} non-critical per parent • Absent/late/receipt are critical and bypass quiet hours/cap (STOP still respected except OTP).</p>
      ${table(['Date','To','Template','Channel','Critical','Status','Attempts','Message'],
        d.list.map(n => `<tr><td>${esc(n.date)}</td><td>${esc(n.to)}</td><td>${esc(n.template)}</td><td>${esc(n.channel)}</td>
          <td>${n.critical ? 'Yes' : '-'}</td><td>${badge(n.displayStatus)}</td><td>${n.attempts}</td>
          <td style="max-width:340px">${esc(n.body)}${n.error ? '<br><small style="color:var(--red)">' + esc(n.error) + '</small>' : ''}</td></tr>`))}
    </div>`;
}
async function retryFailed() {
  const d = await api('/api/notifications/retry', { method:'POST', body:{} });
  toast('Retried ' + d.retried + ' failed notifications'); viewNotifications();
}
async function runJobsUi() {
  const d = await api('/api/jobs/run', { method:'POST', body:{} });
  toast(`Jobs: fee reminders ${d.feeReminders}, exam reminders ${d.examReminders}, risk alerts ${d.riskAlerts}`);
  viewNotifications();
}

// ---------- risk radar ----------
async function viewRisk() {
  const d = await api('/api/risk');
  const zoneBadge = (z) => `<span class="badge ${z === 'Red' ? 'red' : z === 'Yellow' ? 'gold' : 'green'}">${z}</span>`;
  $('#view').innerHTML = `
    <div class="cards">
      <div class="stat"><div class="n" style="color:var(--red)">${d.counts.Red}</div><div class="l">🔴 Red Zone</div></div>
      <div class="stat"><div class="n" style="color:#92400e">${d.counts.Yellow}</div><div class="l">🟡 Yellow Zone</div></div>
      <div class="stat"><div class="n" style="color:var(--green)">${d.counts.Green}</div><div class="l">🟢 Green Zone</div></div>
    </div>
    <div class="panel"><h3>🚨 AI Early Warning Risk Radar (rule-based)</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Score from attendance % + marks average + overdue fees. Weekly Red-zone WhatsApp alert goes to verified guardians via the reminders job.</p>
      ${table(['Student','Code','Class','Attendance','Marks Avg','Fee Balance','Score','Zone','Reasons'],
        d.list.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.studentCode || '')}</td><td>${esc(r.className)}-${esc(r.section)}</td>
          <td>${r.attendancePct === null ? '-' : r.attendancePct + '%'}</td><td>${r.marksAvg === null ? '-' : r.marksAvg + '%'}</td>
          <td>${money(r.feeBalance)}</td><td><b>${r.score}</b></td><td>${zoneBadge(r.zone)}</td>
          <td>${esc(r.reasons.join('; '))}</td></tr>`))}
    </div>`;
}

// ---------- teacher quick ----------
let quickState = { className: '', marks: {} };
async function viewTeacherQuick() {
  stuCache = await api('/api/students');
  const classes = [...new Set(stuCache.map(s => s.className))].sort((a, b) => a - b);
  if (!quickState.className) quickState.className = ME.className || classes[0] || '';
  const students = stuCache.filter(s => s.className === quickState.className);
  quickState.marks = {};
  students.forEach(s => quickState.marks[s.id] = 'Present');
  examCache = await api('/api/exams');
  const classExams = examCache.filter(e => e.className === quickState.className);
  $('#view').innerHTML = `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">⚡ Teacher Quick — Class ${esc(quickState.className)}</h3>
      <select onchange="quickState.className=this.value;viewTeacherQuick()">
        ${classes.map(c => `<option value="${c}" ${c === quickState.className ? 'selected' : ''}>Class ${c}</option>`).join('')}</select>
      <div class="spacer"></div><span id="quick-count" style="font-weight:700"></span></div>
      <p style="color:var(--muted);font-size:13px;margin-bottom:10px">Everyone is Present by default — tap only Absent/Late students, then Submit. Parents of absent/late students get a WhatsApp alert immediately (queued if API not connected).
      ${SETTINGS.geofenceEnabled ? '<b>GPS geofence is ON — location permission is required.</b>' : 'GPS geofence is OFF.'}</p>
      <div id="quick-list">${students.map(s => `
        <div class="quick-row"><div class="quick-name"><b>${esc(s.name)}</b><small>Roll ${esc(s.roll)} • ${esc(s.studentCode || '')}</small></div>
        <div class="seg" id="seg_${s.id}">
          ${['Present','Absent','Late'].map(st => `<button class="${st === 'Present' ? 'on ' + st.toLowerCase() : ''}" onclick="quickSet('${s.id}','${st}')">${st}</button>`).join('')}
        </div></div>`).join('') || '<p>No students in this class.</p>'}</div>
      <div class="sticky-submit"><button class="btn gold" style="width:100%;padding:15px;font-size:16px" onclick="quickSubmit()">Submit Attendance</button></div>
    </div>
    <div class="grid2">
    <div class="panel"><h3>📚 Post Homework (parents get WhatsApp)</h3>
      <form id="quick-hw"><div class="form-grid">
        <div><label>Subject</label><input id="qh-subject" required></div>
        <div><label>Due Date</label><input id="qh-due" type="date" value="${today()}"></div>
        <div class="full"><label>Homework</label><input id="qh-title" required></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Post Homework</button></div></form>
    </div>
    <div class="panel"><h3>🎤 Voice-to-Remark</h3>
      <div class="form-grid">
        <div class="full"><label>Student</label><select id="qr-student">${students.map(s =>
          `<option value="${s.id}">${esc(s.name)} (Roll ${esc(s.roll)})</option>`).join('')}</select></div>
        <div class="full"><label>Remark (speak or type)</label><textarea id="qr-text" rows="3" placeholder="Tap mic and speak, or type here"></textarea></div>
      </div>
      <div class="modal-actions">
        <button class="btn ghost" onclick="voiceRemark()">🎤 Speak</button>
        <button class="btn ghost" onclick="polishRemarkUi()">Polish</button>
        <button class="btn gold" onclick="publishRemark()">Publish to Parent</button>
      </div>
      <p style="color:var(--muted);font-size:12.5px">Polish = rule-based cleanup. Voice uses your browser speech recognition if available.</p>
    </div></div>
    <div class="panel"><h3>🏆 Marks Quick Entry + Analysis</h3>
      <div class="toolbar"><select id="qm-exam">${classExams.map(e =>
        `<option value="${e.id}">${esc(e.name)} — ${esc(e.subject)} (Max ${e.maxMarks})</option>`).join('') || '<option value="">No exam for this class</option>'}</select>
        <button class="btn gold" onclick="quickMarks()">Enter Marks</button>
        <button class="btn ghost" onclick="marksAnalysisUi()">Class Analysis</button></div>
      <div id="qm-analysis"></div>
    </div>`;
  quickCount();
  const hwForm = $('#quick-hw');
  if (hwForm) hwForm.onsubmit = async (e) => { e.preventDefault();
    try {
      const d = await api('/api/homework', { method:'POST', body:{
        className: quickState.className, section:'A', subject: $('#qh-subject').value,
        title: $('#qh-title').value, description:'', date: today(), dueDate: $('#qh-due').value, teacher: ME.name } });
      toast('Homework posted ✓ Parent notifications queued: ' + (d.notificationsQueued || 0));
      hwForm.reset();
    } catch (err) { toast(err.message); } };
}
function quickSet(id, status) {
  quickState.marks[id] = status;
  document.querySelectorAll('#seg_' + id + ' button').forEach(b => {
    b.className = b.textContent === status ? 'on ' + status.toLowerCase() : '';
  });
  quickCount();
}
function quickCount() {
  const vals = Object.values(quickState.marks);
  const el = $('#quick-count'); if (!el) return;
  el.textContent = `Present ${vals.filter(v => v === 'Present').length} • Absent ${vals.filter(v => v === 'Absent').length} • Late ${vals.filter(v => v === 'Late').length}`;
}
async function quickSubmit() {
  const records = Object.entries(quickState.marks).map(([personId, status]) => ({ personId, status }));
  const body = { date: today(), type:'student', className: quickState.className, records };
  if (SETTINGS.geofenceEnabled) {
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 8000 }));
      body.lat = pos.coords.latitude; body.lng = pos.coords.longitude;
    } catch { toast('Location permission is required (GPS geofence ON)'); return; }
  }
  try {
    const d = await api('/api/attendance/bulk', { method:'POST', body });
    toast(`Attendance saved ✓ Present ${d.summary.present}, Absent ${d.summary.absent}, Late ${d.summary.late} • Parents informed: ${d.parentsInformed} queued`);
  } catch (e) { toast(e.message); }
}
function voiceRemark() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Speech recognition not available in this browser — please type'); return; }
  const rec = new SR(); rec.lang = 'hi-IN'; rec.interimResults = false;
  rec.onresult = (e) => { $('#qr-text').value = e.results[0][0].transcript; };
  rec.onerror = () => toast('Voice input failed — please type');
  rec.start(); toast('Listening... speak now');
}
async function polishRemarkUi() {
  const d = await api('/api/remarks/polish', { method:'POST', body:{ text: $('#qr-text').value } });
  $('#qr-text').value = d.polished; toast('Polished ✓');
}
async function publishRemark() {
  const text = $('#qr-text').value.trim();
  if (!text) { toast('Write or speak a remark first'); return; }
  const d = await api('/api/remarks', { method:'POST', body:{ studentId: $('#qr-student').value, text, teacher: ME.name } });
  toast('Remark published ✓ Parent notifications queued: ' + (d.notificationsQueued || 0));
  $('#qr-text').value = '';
}
async function quickMarks() {
  const examId = $('#qm-exam').value;
  if (!examId) { toast('No exam for this class'); return; }
  marksCache = await api('/api/marks');
  marksEntry(examId);
}
async function marksAnalysisUi() {
  const examId = $('#qm-exam').value;
  const d = await api('/api/marks/analysis' + (examId ? '?examId=' + examId : ''));
  $('#qm-analysis').innerHTML = d.count ? `
    <p><b>Class average:</b> ${d.classAverage}% • <b>Topper:</b> ${esc(d.topper.name)} (${d.topper.avg}%) • <b>Entries:</b> ${d.count}</p>
    <p style="margin-top:6px"><b>Weak chapters (&lt;60%):</b> ${d.weakChapters.length ? d.weakChapters.map(w => esc(w.chapter) + ' ' + w.avg + '%').join(', ') : 'none'}</p>`
    : '<p>No marks entered yet for this exam.</p>';
}

// ---------- AI coach ----------
async function viewAiCoach() {
  stuCache = await api('/api/students');
  $('#view').innerHTML = `
    <div class="panel"><h3>🧠 AI Study Coach (marks data + Real AI tips)</h3>
      <div class="toolbar"><select id="ai-student" style="min-width:240px">${stuCache.map(s =>
        `<option value="${s.id}">${esc(s.name)} — Class ${esc(s.className)}-${esc(s.section)}</option>`).join('')}</select>
        <button class="btn gold" onclick="studyCoachUi()">7-Day Plan + Practice</button>
        <button class="btn ghost" onclick="parentSummaryUi(false)">Parent Summary</button>
        <button class="btn ghost" onclick="parentSummaryUi(true)">Queue Summary to Guardian</button></div>
      <div id="ai-out"></div>
    </div>
    <div class="panel"><h3>❓ Doubt Solver (Hinglish, Real AI)</h3>
      <form id="doubt-form"><div class="form-grid">
        <div class="full"><label>Your doubt</label><input id="doubt-q" placeholder="e.g. Maths me quadratic equation kaise solve karein?" required></div>
      </div><div class="modal-actions"><button class="btn gold" type="submit">Solve Step-by-Step</button></div></form>
      <div id="doubt-out" style="white-space:pre-line;line-height:1.7"></div>
      <p style="color:var(--muted);font-size:12.5px">Exam cheating guardrail: exam paper/answers are refused; revision help is offered instead.</p>
    </div>`;
  $('#doubt-form').onsubmit = async (e) => { e.preventDefault();
    try { const d = await api('/api/ai/doubt', { method:'POST', body:{ question: $('#doubt-q').value } });
      $('#doubt-out').innerHTML = (d.source === 'ai' ? '<span class="badge gold">AI</span> ' : '') + esc(d.answer); }
    catch (err) { $('#doubt-out').textContent = err.message; } };
}
async function studyCoachUi() {
  try {
    const d = await api('/api/ai/study-coach', { method:'POST', body:{ studentId: $('#ai-student').value } });
    $('#ai-out').innerHTML = `<p><b>${esc(d.student)}</b> • Marks average ${d.marksAvg === null ? 'n/a' : d.marksAvg + '%'} •
      Weak: ${d.weak.map(w => esc(w.subject) + ' (' + esc(w.chapter) + ')').join(', ')}</p>
      ${table(['Day','Subject','Chapter','Task'], d.plan.map(p => `<tr><td><b>${p.day}</b></td><td>${esc(p.subject)}</td><td>${esc(p.chapter)}</td><td>${esc(p.task)}</td></tr>`))}
      <h4 style="margin:14px 0 8px">10 Practice Questions</h4>
      <ol style="margin-left:20px;line-height:1.8">${d.questions.map(q => `<li>${esc(q.question)}</li>`).join('')}</ol>
      ${d.aiTips ? `<h4 style="margin:14px 0 8px">🤖 AI Tips <span class="badge gold">AI</span></h4>
        <div style="white-space:pre-line;line-height:1.7">${esc(d.aiTips)}</div>` : ''}
      <p style="color:var(--muted);font-size:12.5px;margin-top:10px">${esc(d.note)}</p>`;
  } catch (e) { $('#ai-out').innerHTML = `<p>⚠️ ${esc(e.message)}</p>`; }
}
async function parentSummaryUi(queue) {
  const d = await api('/api/ai/parent-summary', { method:'POST', body:{ studentId: $('#ai-student').value, queue } });
  $('#ai-out').innerHTML = `<div class="panel" style="margin:0">${esc(d.summary)}${queue ? `<br><b>Queued to guardians: ${d.queued}</b>` : ''}</div>`;
}

// ---------- import ----------
let importCsvText = '';
async function viewImport() {
  $('#view').innerHTML = `<div class="panel"><h3>📥 Excel / CSV Import — Students + Guardians</h3>
    <p style="color:var(--muted);font-size:13.5px;margin-bottom:12px">Columns: <code>name,className,section,admissionNo,guardianName,guardianPhone,guardian2Name,guardian2Phone</code>.
    Preview first — valid / duplicate / invalid rows are shown. Confirm merges duplicates (same admissionNo) and queues OTP for new guardians.</p>
    <div class="form-grid">
      <div class="full"><label>Upload CSV file</label><input type="file" id="imp-file" accept=".csv,text/csv"></div>
      <div class="full"><label>Or paste CSV</label><textarea id="imp-csv" rows="7" placeholder="name,className,section,admissionNo,guardianName,guardianPhone&#10;Test Student,6,A,KS20269999,Test Parent,9876543210"></textarea></div>
    </div>
    <div class="modal-actions">
      <button class="btn ghost" onclick="importPreviewUi()">Preview</button>
      <button class="btn gold" id="imp-confirm" onclick="importConfirmUi()" disabled>Confirm Import (merge duplicates)</button>
    </div>
    <div id="imp-out"></div>
  </div>
  <div class="panel"><h3>📤 Export CSV</h3>
    <div class="toolbar">
      <a class="btn ghost" href="/api/export/students.csv">Students CSV</a>
      <a class="btn ghost" href="/api/export/fees.csv">Fees CSV</a>
      <a class="btn ghost" href="/api/export/notifications.csv">Notifications CSV</a>
    </div></div>`;
  $('#imp-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('#imp-csv').value = await f.text();
  };
}
async function importPreviewUi() {
  importCsvText = $('#imp-csv').value;
  const d = await api('/api/import/preview', { method:'POST', body:{ csv: importCsvText } });
  $('#imp-confirm').disabled = false;
  $('#imp-out').innerHTML = `<p style="margin:12px 0"><b>Total ${d.summary.total} • Valid ${d.summary.valid} •
    Duplicate ${d.summary.duplicate} • Invalid ${d.summary.invalid}</b></p>` +
    table(['Row','Student','Class','Admission No','Guardian Phone','Status','Issues'],
      d.rows.map(r => `<tr><td>${r.row}</td><td>${esc(r.name)}</td><td>${esc(r.className)}-${esc(r.section)}</td>
        <td>${esc(r.admissionNo)}</td><td>${esc(r.guardianPhone)}</td><td>${badge(r.status)}</td><td>${esc(r.issues.join(', '))}</td></tr>`));
}
async function importConfirmUi() {
  const d = await api('/api/import/confirm', { method:'POST', body:{ csv: importCsvText || $('#imp-csv').value, mergeDuplicates:true } });
  toast(`Import done: created ${d.created}, merged ${d.merged}, guardians ${d.guardiansCreated}, skipped ${d.skipped}`);
  importPreviewUi();
}

// ---------- audit / usage ----------
async function viewAudit() {
  const list = await api('/api/audit');
  $('#view').innerHTML = `<div class="panel"><h3>🧾 Audit Log</h3>
    ${table(['Time','Actor','Action','Detail'],
      list.map(a => `<tr><td>${esc(String(a.at).slice(0, 19).replace('T', ' '))}</td><td>${esc(a.actor)}</td>
        <td>${badge(a.action)}</td><td>${esc(a.detail)}</td></tr>`))}</div>`;
}
async function viewUsage() {
  const d = await api('/api/usage');
  const bar = (pct) => `<div style="background:var(--border);border-radius:8px;height:14px;overflow:hidden">
    <div style="height:100%;width:${Math.min(100, pct)}%;background:${pct >= 100 ? 'var(--red)' : pct >= 80 ? '#d97706' : 'var(--green)'}"></div></div>`;
  $('#view').innerHTML = `<div class="panel"><h3>📊 Usage Meter — Plan: ${esc(d.plan)}</h3>
    ${d.warnings.map(w => `<p style="color:var(--red);font-weight:700;margin-bottom:8px">⚠️ ${esc(w)}</p>`).join('')}
    <p style="margin:12px 0 6px"><b>Students:</b> ${d.students} / ${d.studentLimit} (${d.studentsPct}%)</p>${bar(d.studentsPct)}
    <p style="margin:16px 0 6px"><b>Notifications this month:</b> ${d.notificationsThisMonth} / ${d.notificationCap} (${d.notificationsPct}%)</p>${bar(d.notificationsPct)}
    ${d.ai ? `<p style="margin:16px 0 6px"><b>🤖 Real AI (${esc(d.ai.model)}):</b> ${d.ai.connected ? 'Connected' : 'Not connected (AI_API_KEY env set karo)'} •
      Calls today: ${d.ai.callsToday} • This month: ${d.ai.callsThisMonth} • Cap: ${d.ai.dailyCapPerUser}/day per user</p>` : ''}
    <p style="color:var(--muted);font-size:13px;margin-top:14px">Warnings appear at 80% and 100% of plan limits. Super Admin can change caps per school. AI free model par hai — cap cost/rate safety ke liye hai.</p>
  </div>`;
}

// ---------- super admin ----------
let schoolCache = [];
async function viewSuperAdmin() {
  schoolCache = await api('/api/schools');
  const addons = await api('/api/addons');
  $('#view').innerHTML = brandingFormHtml('sa') +
    `<div class="panel"><h3>🔌 Add-ons Control — Super Admin Enable / Disable</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:6px">Yahan se har add-on enable/disable karo aur config bharo.
      Admin ko sirf status dikhega, toggle nahi. Enabled lekin config adhoora ho to status
      <b>Enabled — setup pending</b> rahega, fake Connected kabhi nahi.</p>
      <div class="addon-grid">${addonCardsHtml(addons)}</div>
    </div>` + `
    <div class="panel"><div class="toolbar"><h3 style="margin:0">🏫 Schools (${schoolCache.length})</h3><div class="spacer"></div>
      <button class="btn ghost" onclick="seedDemoSchool()">Seed Demo School</button>
      <button class="btn gold" onclick="schoolForm()">+ New School</button></div>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">New school creates the record + subdomain name. DNS and WhatsApp instance setup are <b>pending setup</b> — not auto-provisioned, never faked.</p>
      ${table(['School','Subdomain','Plan','Flags','Caps','Billing','WhatsApp','Invoices','Actions'],
        schoolCache.map(s => `<tr><td><b>${esc(s.name)}</b><br><small>${esc(s.slug)}</small></td><td>${esc(s.subdomain)}</td>
          <td>${badge(s.plan)}</td>
          <td>${Object.entries(s.featureFlags || {}).map(([k, v]) => `${k}: <b>${v ? 'ON' : 'OFF'}</b>`).join('<br>')}</td>
          <td>Students ${s.usageCaps.students}<br>Notif/mo ${s.usageCaps.notificationsMonthly}</td>
          <td>${badge(s.billing.status)}<br>₹${s.billing.perStudentRate}/student/mo<br>Grace ${s.billing.graceDays} days</td>
          <td>${esc(s.whatsappInstance)}</td>
          <td>${(s.invoices || []).map(i => esc(i.month) + ' ' + money(i.amount) + ' ' + esc(i.status)).join('<br>') || '-'}</td>
          <td style="white-space:nowrap">
            <button class="btn small ghost" onclick="schoolEdit('${s.id}')">Plan / Flags</button>
            <button class="btn small ghost" onclick="schoolAction('${s.id}','invoice')">Invoice</button>
            ${s.billing.status === 'paused'
              ? `<button class="btn small green" onclick="schoolAction('${s.id}','resume')">Resume</button>`
              : `<button class="btn small danger" onclick="schoolAction('${s.id}','pause')">Pause</button>`}
            <button class="btn small danger" onclick="schoolDelete('${s.id}','${esc(s.slug)}')">Delete</button>
          </td></tr>`))}
    </div>`;
  bindBrandingForm('sa', () => { renderShell(); go('superAdmin'); });
}
function schoolForm() {
  openForm('New School Onboarding', [
    { k:'name', label:'School Name', required:true, full:true },
    { k:'slug', label:'Slug (subdomain)' },
    { k:'plan', label:'Plan', type:'select', options:['Basic','Pro','AI-Max'] },
    { k:'perStudentRate', label:'Rate ₹ / student / month', type:'number' },
    { k:'studentCap', label:'Student Cap', type:'number' },
    { k:'notificationCap', label:'Notifications / Month Cap', type:'number' },
  ], { plan:'Basic', perStudentRate:50, studentCap:500, notificationCap:5000 }, async (data) => {
    const d = await api('/api/schools', { method:'POST', body:data });
    toast(d.note || 'School created'); viewSuperAdmin();
  });
}
function schoolEdit(id) {
  const s = schoolCache.find(x => x.id === id);
  openModal('Plan & Feature Flags — ' + s.name, `
    <div class="form-grid">
      <div><label>Plan</label><select id="sc-plan">${['Basic','Pro','AI-Max'].map(p =>
        `<option ${p === s.plan ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div><label>Billing Status</label><select id="sc-billing">${['active','grace','paused'].map(p =>
        `<option ${p === s.billing.status ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      ${['cctvAttendance','aiCoach','doubtSolver','broadcast'].map(f => `
        <div><label>${f}</label><select id="sc-flag-${f}">
          <option value="true" ${s.featureFlags[f] ? 'selected' : ''}>ON</option>
          <option value="false" ${!s.featureFlags[f] ? 'selected' : ''}>OFF</option></select></div>`).join('')}
      <div><label>Student Cap</label><input id="sc-cap-students" type="number" value="${s.usageCaps.students}"></div>
      <div><label>Notifications / Month</label><input id="sc-cap-notif" type="number" value="${s.usageCaps.notificationsMonthly}"></div>
    </div>
    <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Cancel</button>
    <button class="btn gold" onclick="schoolSave('${id}')">Save</button></div>`);
}
async function schoolSave(id) {
  const flags = {};
  ['cctvAttendance','aiCoach','doubtSolver','broadcast'].forEach(f => flags[f] = $('#sc-flag-' + f).value === 'true');
  await api('/api/schools/' + id, { method:'PUT', body:{ plan: $('#sc-plan').value, featureFlags: flags,
    billing:{ status: $('#sc-billing').value },
    usageCaps:{ students: Number($('#sc-cap-students').value), notificationsMonthly: Number($('#sc-cap-notif').value) } } });
  closeModal(); toast('School updated ✓'); viewSuperAdmin();
}
async function schoolAction(id, action) {
  const d = await api(`/api/schools/${id}/${action}`, { method:'POST', body:{} });
  toast(action === 'invoice' ? 'Invoice created: ' + money(d.invoice.amount) : 'School ' + action + ' done');
  viewSuperAdmin();
}
async function seedDemoSchool() {
  await api('/api/schools/seed-demo', { method:'POST', body:{} });
  toast('Demo school seeded ✓'); viewSuperAdmin();
}
async function schoolDelete(id, slug) {
  const confirmText = prompt('Export data first (Import / Export page). To delete this school record, type: DELETE ' + slug);
  if (!confirmText) return;
  try {
    await api(`/api/schools/${id}/delete`, { method:'POST', body:{ confirm: confirmText } });
    toast('School deleted'); viewSuperAdmin();
  } catch (e) { toast(e.message); }
}

// ---------- add-ons ----------
const ADDON_META = [
  ['ai','🤖','Real AI (Free Model)'],
  ['whatsapp','💬','WhatsApp API'],
  ['sms','📱','SMS Fallback'],
  ['razorpay','💳','Razorpay Online Fees'],
  ['upi','🏦','UPI Pay Links'],
  ['cctv','📹','CCTV / Face Attendance'],
  ['busGps','🚌','Bus GPS + Arrival Alert'],
  ['admissionsCrm','📝','Admissions Enquiry CRM'],
  ['customDomain','🌐','Custom Domain / White-Label'],
];
function addonBadge(a) {
  if (a.status === 'connected') return '<span class="badge green">Connected</span>';
  if (a.status === 'setup-pending') return '<span class="badge gold">Enabled — setup pending</span>';
  return '<span class="badge grey">Disabled</span>';
}
function addonConfigHtml(name, a, canManage) {
  const dis = canManage ? '' : 'disabled';
  const field = (label, id, value, ph) =>
    `<div><label>${label}</label><input id="addon-${name}-${id}" value="${esc(value || '')}" placeholder="${esc(ph || '')}" ${dis}></div>`;
  let h = '';
  if (name === 'whatsapp') h =
    field('WhatsApp API URL' + (a.apiUrlFromEnv ? ' (env se aa raha hai)' : ''), 'apiUrl', a.apiUrl, 'https://your-evolution-server/message/sendText/instance') +
    `<div><label>Webhook URL (WhatsApp instance me lagao)</label>
      <div style="display:flex;gap:6px"><input id="addon-whatsapp-webhook" readonly value="${esc(a.webhookUrl)}">
      <button type="button" class="btn small ghost" onclick="copyAddonWebhook()">📋 Copy</button></div></div>
     <p class="addon-note">API key: ${a.keySet ? '✅ env me set hai' : '⚠️ env WHATSAPP_API_KEY set nahi hai (Coolify me daalo)'}</p>`;
  else if (name === 'sms') h =
    field('SMS API URL' + (a.apiUrlFromEnv ? ' (env se aa raha hai)' : ''), 'apiUrl', a.apiUrl, 'https://sms-gateway/send') +
    `<div><label>WhatsApp fail ho to SMS fallback</label><select id="addon-sms-fallbackEnabled" ${dis}>
      <option value="false" ${!a.fallbackEnabled ? 'selected' : ''}>OFF</option>
      <option value="true" ${a.fallbackEnabled ? 'selected' : ''}>ON</option></select></div>
     <p class="addon-note">SMS key: ${a.keySet ? '✅ env me set hai' : 'env SMS_API_KEY set nahi (gateway ko chahiye to Coolify me daalo)'}</p>`;
  else if (name === 'razorpay') h =
    field('Razorpay Key ID', 'keyId', a.keyId, 'rzp_live_...') +
    `<p class="addon-note">Secret: ${a.secretSet ? '✅ env me set hai' : '⚠️ env RAZORPAY_KEY_SECRET set nahi hai (Coolify me daalo)'}</p>`;
  else if (name === 'upi') h =
    field('UPI ID', 'upiId', a.upiId, 'school@upi') +
    field('Payee Name', 'payeeName', a.payeeName, branding().schoolName);
  else if (name === 'customDomain') h =
    field('Custom Domain', 'domain', a.domain, 'school.example.com') +
    `<p class="addon-note">DNS: domain ka CNAME/A record server ki taraf lagao, phir Coolify me ye domain add karo (SSL auto).</p>`;
  else if (name === 'ai') h =
    field('AI Model (free model)', 'model', a.model, 'openai/gpt-oss-20b') +
    field('AI Provider URL', 'apiUrl', a.url, 'https://api.groq.com/openai/v1') +
    `<p class="addon-note">API key: ${a.keySet ? '✅ env me set hai' : '⚠️ env AI_API_KEY set nahi hai (Coolify me daalo)'} • Daily cap/user: ${a.dailyCapPerUser}</p>
     <button type="button" class="btn small gold" onclick="testAiUi()">🤖 Test AI Connection</button>
     <span id="ai-test-out" style="margin-left:8px;font-size:13.5px"></span>`;
  else if (name === 'busGps') h =
    `<p class="addon-note">Drivers: ${a.drivers} • Live sharing now: ${a.sharing}. Transport page se driver assign karke Driver Link bhejo.</p>`;
  else if (name === 'cctv') h =
    `<p class="addon-note">Flag: ${a.enabled ? 'ON' : 'OFF'} — camera system alag setup hai, enable se camera connect nahi hota.</p>`;
  if (canManage && ['whatsapp','sms','razorpay','upi','customDomain','ai'].includes(name))
    h += `<div style="margin-top:10px"><button type="button" class="btn small gold" onclick="saveAddonConfig('${name}')">💾 Save Config</button></div>`;
  return h;
}
function addonCardsHtml(d) {
  const canManage = !!d.canManage;
  return ADDON_META.map(([name, icon, title]) => {
    const a = d[name] || {};
    return `<div class="addon-card">
      <div class="addon-head"><span style="font-size:22px">${icon}</span>
        <b style="flex:1">${title}</b>${addonBadge(a)}
        ${canManage ? `<label class="switch" title="Enable / Disable">
          <input type="checkbox" ${a.enabled ? 'checked' : ''} onchange="toggleAddon('${name}', this.checked)">
          <span class="slider"></span></label>` : ''}
      </div>
      <p class="addon-note">${esc(a.note || '')}</p>
      <div class="form-grid" style="margin-top:8px">${addonConfigHtml(name, a, canManage)}</div>
    </div>`;
  }).join('');
}
async function toggleAddon(name, enabled) {
  try {
    const d = await api('/api/addons/' + name, { method: 'PUT', body: { enabled } });
    if (SETTINGS) { SETTINGS.addons = {}; ADDON_META.forEach(([n]) => SETTINGS.addons[n] = { enabled: !!(d[n] && d[n].enabled) }); }
    toast((enabled ? '✅ Enabled: ' : '⛔ Disabled: ') + name +
      (enabled && d[name] && d[name].status === 'setup-pending' ? ' (setup pending — config bharo)' : ''));
    go(VIEW);
  } catch (e) { toast(e.message); go(VIEW); }
}
async function saveAddonConfig(name) {
  const val = (id) => { const el = $('#addon-' + name + '-' + id); return el ? el.value.trim() : undefined; };
  const body = {};
  if (name === 'whatsapp') body.apiUrl = val('apiUrl');
  if (name === 'sms') { body.apiUrl = val('apiUrl'); body.fallbackEnabled = val('fallbackEnabled') === 'true'; }
  if (name === 'razorpay') body.keyId = val('keyId');
  if (name === 'upi') { body.upiId = val('upiId'); body.payeeName = val('payeeName'); }
  if (name === 'customDomain') body.domain = val('domain');
  if (name === 'ai') { body.model = val('model'); body.apiUrl = val('apiUrl'); }
  try {
    const d = await api('/api/addons/' + name, { method: 'PUT', body });
    toast('Config saved ✓ — status: ' + (d[name] ? d[name].statusLabel : ''));
    go(VIEW);
  } catch (e) { toast(e.message); }
}
async function copyAddonWebhook() {
  const input = $('#addon-whatsapp-webhook');
  try { await navigator.clipboard.writeText(input.value); toast('Webhook URL copied ✓'); }
  catch (e) { input.select(); document.execCommand('copy'); toast('Webhook URL copied ✓'); }
}
async function viewAddons() {
  const d = await api('/api/addons');
  $('#view').innerHTML = `<div class="panel"><h3>🔌 Add-ons & Integrations (honest status)</h3>
    <p style="color:var(--muted);font-size:13px;margin-bottom:6px">${d.canManage
      ? 'Super Admin: toggle se enable/disable karo, config bhar ke Save karo.'
      : 'Add-ons sirf <b>Super Admin</b> enable/disable kar sakta hai. Yahan status aur config dikh raha hai.'}
      Enabled lekin config adhoora = <b>Enabled — setup pending</b>.</p>
    <div class="addon-grid">${addonCardsHtml(d)}</div>
    <p style="margin-top:14px"><b>Plan:</b> ${esc(d.plan)} • <b>Feature flags:</b>
      ${Object.entries(d.featureFlags || {}).map(([k, v]) => k + ' ' + (v ? 'ON' : 'OFF')).join(' • ')}</p>
    <p style="color:var(--muted);font-size:13px;margin-top:8px">Data exit: export CSVs from Import / Export, then Super Admin can delete the school record with typed confirmation.</p>
  </div>`;
}

async function testAiUi() {
  const out = $('#ai-test-out'); out.textContent = 'Testing...';
  try {
    const d = await api('/api/ai/test', { method: 'POST', body: {} });
    out.innerHTML = d.ok
      ? '✅ AI connected — model <b>' + esc(d.model) + '</b> replied: ' + esc(d.reply)
      : '⚠️ ' + esc(d.error);
  } catch (e) { out.textContent = '⚠️ ' + e.message; }
}
async function sendReportCardUi() {
  const d = await api('/api/reportcard/' + $('#rc-student').value + '/send',
    { method:'POST', body:{ exam: $('#rc-exam').value } });
  toast('Report card queued to guardians: ' + d.queued);
}
const VIEWS = { dashboard: viewDashboard, genie: viewGenie, admissions: viewAdmissions,
  students: viewStudents, attendance: viewAttendance, fees: viewFees, timetable: viewTimetable,
  exams: viewExams, homework: viewHomework, transport: viewTransport, library: viewLibrary,
  communication: viewCommunication, hr: viewHr, settings: viewSettings,
  guardians: viewGuardians, approvals: viewApprovals, notifications: viewNotifications,
  risk: viewRisk, teacherQuick: viewTeacherQuick, aiCoach: viewAiCoach, import: viewImport,
  audit: viewAudit, usage: viewUsage, superAdmin: viewSuperAdmin, addons: viewAddons };

// ---------- init ----------
(async () => {
  await loadBranding();
  try {
    const d = await api('/api/me');
    ME = d.user; SETTINGS = d.settings; renderShell();
  } catch { renderLogin(); }
})();

// ---------- installable app (PWA: Android + iOS) ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (document.getElementById('install-app-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'install-app-btn';
  btn.textContent = '📱 Install App';
  btn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;padding:12px 18px;border:0;border-radius:999px;background:#0f4c81;color:#fff;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.25);cursor:pointer';
  btn.onclick = async () => {
    btn.remove();
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
  };
  document.body.appendChild(btn);
});
window.addEventListener('appinstalled', () => {
  const btn = document.getElementById('install-app-btn');
  if (btn) btn.remove();
});
