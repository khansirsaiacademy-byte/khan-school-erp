# Khan Sir's AI Academy — School ERP

AI Powered School ERP, inspired by the Schoolites-style demo, with Khan Sir's AI Academy
branding (navy `#0a1628` + gold `#f5b301`). Zero npm dependencies — only the Node.js
(>=18) built-in http server + a JSON file database. No `npm install` needed.
The full UI is in English; AI Genie also understands Hindi questions and replies in English.

## Run (local)

```bash
cd khan-school-erp
node server.js          # or: npm start
# http://localhost:3000
```

On first run, realistic Indian demo school data is seeded into `data/db.json`.
Seed dates are always relative to the seed day, so "today's collection" and today's
attendance show real numbers from day one.

## Demo Logins

Login is email + password only — there is no one-click/demo bypass.

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@khansirai.cloud     | `admin123`   |
| Teacher | teacher@khansirai.cloud   | `teacher123` |
| Parent  | parent@khansirai.cloud    | `parent123`  |
| Student | student@khansirai.cloud   | `student123` |

> ⚠️ Before production, set the `ADMIN_PASSWORD` env variable and reset the other
> demo passwords from Settings → Users. Passwords are stored as scrypt hashes in the DB.

## Environment Variables

| Var                | Default   | Purpose                                                     |
|--------------------|-----------|-------------------------------------------------------------|
| `PORT`             | `3000`    | Server port                                                 |
| `DATA_DIR`         | `./data`  | Where `db.json` lives (in Docker: `/data`)                  |
| `ADMIN_PASSWORD`   | `admin123`| Sets the admin password only at first seed                  |
| `WHATSAPP_API_URL` | —         | Optional: WhatsApp API endpoint (message is POSTed)         |
| `WHATSAPP_API_KEY` | —         | Optional: WhatsApp API bearer key                           |

If the WhatsApp API is not set, messages are logged with the honest status
`Queued (API not connected)` — delivery is never falsely claimed.

## Docker / Coolify Deploy

```bash
docker build -t khan-school-erp .
docker run -p 3000:3000 -v khan-erp-data:/data khan-school-erp
```

In Coolify:
- Build pack: **Dockerfile**
- Port: **3000**
- Persistent volume: mount at `/data` (otherwise data resets on redeploy)
- Env: `PORT=3000`, `DATA_DIR=/data`, `ADMIN_PASSWORD=<strong password>`
- Health check: `GET /health` → `{"ok":true,...}`

## Features (all real CRUD, backed by the JSON DB)

- **Dashboard** — students/teachers/parents/admins, today's attendance, today's
  collection, pending fees, recent payments, 7-day collection chart, class-wise students
- **AI Genie** — plain-language questions answered from the live DB:
  "What is today's collection?", "How much fee is pending?", "Show defaulters list",
  "What is today's attendance?", "Class-wise students", "How many teachers",
  "Transport routes", "Library overdue", "Upcoming exams", "Recent enquiries",
  "Today's homework", student lookup by name. Hindi questions are understood too;
  replies are in English. (Rule-based — no fake LLM claims.)
- **Admissions & Enquiry** — pipeline (New/Contacted/Visit/Admitted/Rejected),
  convert an enquiry into a student in one click (fee due created automatically)
- **Students** — search/class filter, add/edit/delete, profile (parent, transport,
  fee status, attendance %, UDISE), Smart ID Card print
- **Attendance** — class-wise student + staff attendance (Present/Absent/Late),
  date-wise report; parents/students can view their own attendance
- **Fees & Finance** — fee heads/structure, dues, collect payments (UPI/Cash/Card,
  penalty), receipt print, defaulters, date-range collection report, expenses
- **Timetable** — class-wise weekly grid, add/edit/delete periods
- **Exams & Report Card** — exams, marks entry, report card (grade/percentage) print
- **Homework & Online Classes** — homework by class, online class schedule + join link
- **Transport & Live Bus** — routes/buses, drivers registry, assign driver to
  route + students to route, **driver mobile GPS tracking**: admin/office copies
  the driver's personal link (`/driver.html?t=<token>`, token shown once, only
  its hash is stored; Regenerate invalidates the old link), driver opens it on
  his mobile and taps **Start Sharing** — live map (Leaflet/OpenStreetMap),
  speed, last-seen, trail, auto-refresh. Parents/students see only their own
  bus; driver phone is never shown to parents. Honest limit: browser sharing
  stops if the driver closes the page or locks the phone (no fake background
  tracking). If school lat/lng is set in Settings, parents get a WhatsApp
  alert when the bus comes near school (once per day per route).
- **Library** — catalogue, issue/return, overdue + fine
- **Communication** — notices, WhatsApp/SMS message log (honest queued status)
- **HR & Staff** — staff CRUD, payroll (allowances/deductions/net), salary slip print
- **Settings / White-label** — school name, tagline, theme colour, academic year,
  user management (add with role, reset passwords)
- **Global Search** — students/staff/books
- **Role-based access** — Admin: everything; Teacher: attendance/homework/exams/marks/
  timetable/online classes/notices; Parent/Student: read-only own data.
  Enforced on the API too.
- Mobile responsive (bottom nav), offline-safe (no CDN)

## Data

- DB file: `$DATA_DIR/db.json` — to back up, just copy this file.
- For a fresh start, stop the server and delete `db.json`; a new seed is created on
  the next start (with that day's dates).

## WhatsApp Parent System + Roles (2026-12-26 extension)

Parents use **WhatsApp only** (no parent app). Flow: parent sends
`REGISTER <student code>` (e.g. `REGISTER STU-001`, code shown in Students list/profile)
→ 6-digit OTP (10 min, hashed) → office approval → verified. Office-added guardians
auto-approve after OTP. Unverified/restricted numbers get **no student data**.
One number can link siblings: `MENU` lists children, reply a number or `SWITCH 2`.
Pull commands (English/Hindi/Hinglish, voice-note transcript text works the same):
`HOMEWORK`, `ATTENDANCE`, `FEES` (with UPI pay link if UPI ID set in Settings),
`REPORT`, `REMARK`, `NOTICES`, `BUS` (live bus location + Google Maps link), `MENU`, `STOP`/`START` (STOP respected for all
except OTP). Push alerts: absent/late (critical), fee receipt (critical), homework,
marks, remark, notice/broadcast, report-card ready; fee-due T-3/due/overdue-weekly,
exam reminders and weekly Red-zone risk alerts via the reminders job
(`POST /api/jobs/run`, also every 6 hours). Quiet hours 20:00–08:00 IST and a
per-parent daily cap apply to non-critical messages; critical bypass both.

### Webhook

- `POST /api/whatsapp/inbound` — generic `{ "from": "919876543210", "text": "FEES" }`
  or Evolution-style `{ "data": { "key": { "remoteJid": "919876543210@s.whatsapp.net" },
  "message": { "conversation": "FEES" } } }` (audio transcript fields also read).
  Returns `{ reply, guardianStatus, activeStudentId }`; reply is also queued.
- `GET /api/whatsapp/inbound?hub.challenge=...` — verify stub.
- `POST /api/whatsapp/status` — `{ "id": "<notification id>", "status": "delivered" }`.
- Optional `WHATSAPP_WEBHOOK_SECRET` env: send as `x-webhook-secret` header or `?secret=`.

### Extra demo logins

| Role | Email | Password |
|------|-------|----------|
| Office / Accountant | office@khansirai.cloud | `office123` |
| Super Admin | super@khansirai.cloud | `super123` |

Office: fees + students + guardians + approvals + import only (marks/attendance/
settings blocked on API). Super Admin: schools registry, plans (Basic/Pro/AI-Max),
feature flags (`cctvAttendance`, `aiCoach`, `doubtSolver`, `broadcast` — flags really
gate broadcast/AI), usage caps, billing status/grace, invoices, seed demo school,
delete school with typed confirmation (export CSV first). New school = record +
subdomain name; DNS/WhatsApp instance is **pending setup**, not auto-provisioned.

### More features

- **Teacher Quick** (mobile-first): all Present default, tap Absent/Late, sticky
  submit → parent alerts queued immediately; homework post, voice-to-remark
  (browser speech recognition + rule-based polish), marks entry + class analysis
  (average/topper/weak chapters). Teachers are restricted to their own class.
  Optional GPS geofence (Settings: lat/lng/radius) verified on the server.
- **Risk Radar** (rule-based, labelled): attendance + marks + overdue fees →
  Red/Yellow/Green with reasons; Genie answers "risk students".
- **Notification engine**: dedupe keys, EN/HI templates, quiet hours, daily cap,
  retry (max 3), delivery report + retry-failed. Without WhatsApp API env,
  status stays `Queued (API not connected)` — delivery is never faked.
- **CSV import** (students + up to 2 guardians): preview valid/duplicate/invalid,
  confirm merges duplicates, OTP queued for new guardians. **CSV export**:
  students/fees/notifications. **Audit log** + **usage meter** (80%/100% warnings).
- **AI modules** (plan/flag gated, rule-based — no external LLM): Study Coach
  7-day plan + 10 practice questions from weak chapters, Doubt Solver Hinglish
  steps with exam-cheating guardrail, parent weekly summary.

### Extra env vars

| Var | Purpose |
|-----|---------|
| `WHATSAPP_WEBHOOK_SECRET` | Optional shared secret for inbound/status webhooks |
| `SMS_API_URL` / `SMS_API_KEY` | SMS fallback gateway (else SMS stays queued, honest) |
| `RAZORPAY_KEY_SECRET` | Razorpay secret (Key ID in Settings; never in chat/DB) |
| `PUBLIC_URL` | Base URL for report-card links (default smartschool domain) |

### Honest limits

WhatsApp sending needs a real WhatsApp API connection (unofficial tools like
Evolution/OpenWA: **spare number only**, ban risk, opt-in only). Razorpay, SMS,
CCTV/face attendance is **not connected** until configured; bus GPS works
via the driver's mobile link (page must stay open, screen on) — the
Add-ons page shows the real status. AI features are rule-based over school data,
Real AI uses a free OpenAI-compatible model (default Groq
`openai/gpt-oss-20b`): set `AI_API_KEY` in server env only (never in DB/UI),
optional `AI_API_URL` / `AI_MODEL` env, model/provider editable in Settings.
Genie numbers always come from school data first; AI answers only open
questions (with an AI badge), Doubt Solver (cheating guardrail first), Study
Coach tips, and verified-parent WhatsApp free-text about their own child only.
Per-user/guardian daily AI cap (default 50) in Settings; usage in Usage view.
JSON DB suits a single instance / small school.

## Add-ons Control (Super Admin) + Branding

- **Super Admin → Add-ons Control**: har add-on (WhatsApp, SMS, Razorpay, UPI,
  CCTV, Bus GPS, Admissions CRM, Custom Domain, Real AI) ke liye Enable/Disable
  toggle + config form wahi card me. Status 3-state honest hai: `Disabled` /
  `Enabled — setup pending` / `Connected` — config adhoora ho to Connected kabhi
  nahi dikhta. Admin ko Add-ons page par sirf status + config dikhta hai, toggle
  sirf Super Admin ko (API-enforced 403). Disabled add-on asal me kaam nahi
  karta: WhatsApp queue `Disabled by Super Admin`, Razorpay link 403, UPI link
  messages se gayab, SMS fallback band, bus live API disabled note, AI disabled
  par Genie sirf rule-based (LLM call zero), Admissions CRM blocked/hidden.
  Secrets hamesha env-only: `WHATSAPP_API_KEY`, `SMS_API_KEY`,
  `RAZORPAY_KEY_SECRET`, `AI_API_KEY` (URLs/Key ID/UPI ID card se set hote hain,
  env URL override karta hai). WhatsApp webhook:
  `POST https://smartschool.khansirai.cloud/api/whatsapp/inbound` (card par Copy
  button). Enable/disable/config audit log me jata hai.
- **Branding (Super Admin + Admin Settings)**: school name, tagline, logo upload
  (client-side resize max 512px, server max 300KB image-only), primary/accent
  colour pickers, live preview. Login page, sidebar, topbar title, favicon,
  dashboard header, Smart ID / receipt / report card / salary slip print,
  driver page, Genie greeting aur WhatsApp signature — sab jagah apply hota
  hai (CSS variables). Public `GET /api/branding` login page ke liye hai;
  `PUT /api/branding` sirf Admin/Super Admin.
