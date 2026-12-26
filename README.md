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

The login page also has one-click demo buttons (Admin / Teacher / Parent / Student).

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
- **Transport** — routes/buses/driver, assign students; live GPS once a device is
  connected (an honest note is shown until then, no fake GPS)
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
