# Khan Sir's AI Academy — School ERP

AI Powered School ERP, Schoolites-style demo se inspired, Khan Sir's AI Academy branding
(navy `#0a1628` + gold `#f5b301`) ke saath. Zero npm dependencies — sirf Node.js (>=18)
built-in http server + JSON file database. Koi `npm install` nahi chahiye.

## Run (local)

```bash
cd khan-school-erp
node server.js          # ya: npm start
# http://localhost:3000
```

Pehli baar run par `data/db.json` me realistic Indian demo school data seed ho jata hai.
Seed dates hamesha seed-wale din ke hisaab se banti hain, isliye "aaj ki collection" aur
aaj ki attendance pehle din se real numbers dikhate hain.

## Demo Logins

Login page par one-click demo buttons bhi hain (Admin / Teacher / Parent / Student).

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@khansirai.cloud     | `admin123`   |
| Teacher | teacher@khansirai.cloud   | `teacher123` |
| Parent  | parent@khansirai.cloud    | `parent123`  |
| Student | student@khansirai.cloud   | `student123` |

> ⚠️ Production se pehle `ADMIN_PASSWORD` env set karo aur Settings → Users se
> baaki demo passwords reset karo. Passwords DB me scrypt hash me store hote hain.

## Environment Variables

| Var                | Default   | Kaam                                                        |
|--------------------|-----------|-------------------------------------------------------------|
| `PORT`             | `3000`    | Server port                                                 |
| `DATA_DIR`         | `./data`  | `db.json` kahan rahegi (Docker me `/data`)                  |
| `ADMIN_PASSWORD`   | `admin123`| Sirf pehle seed ke time admin password set karta hai        |
| `WHATSAPP_API_URL` | —         | Optional: WhatsApp API endpoint (message POST hoga)         |
| `WHATSAPP_API_KEY` | —         | Optional: WhatsApp API bearer key                           |

WhatsApp API set nahi hai to messages honest status `Queued (API not connected)` ke
saath log hote hain — delivered ka jhootha claim nahi hota.

## Docker / Coolify Deploy

```bash
docker build -t khan-school-erp .
docker run -p 3000:3000 -v khan-erp-data:/data khan-school-erp
```

Coolify me:
- Build pack: **Dockerfile**
- Port: **3000**
- Persistent volume: `/data` par mount karo (warna redeploy par data reset hoga)
- Env: `PORT=3000`, `DATA_DIR=/data`, `ADMIN_PASSWORD=<strong password>`
- Health check: `GET /health` → `{"ok":true,...}`

## Features (sab real CRUD, JSON DB ke saath)

- **Dashboard** — students/teachers/parents/admins, aaj attendance, aaj collection,
  pending fees, recent payments, 7-day collection chart, class-wise students
- **AI Genie** — Hindi/English plain-language sawal, live DB se jawab:
  "aaj ki collection", "pending fees", "defaulters list", "aaj attendance kitni",
  "class wise students", "kitne teachers", "transport routes", "library overdue",
  "upcoming exams", "recent enquiries", "aaj ka homework", student naam se lookup.
  (Rule-based hai, fake LLM claim nahi.)
- **Admissions & Enquiry** — pipeline (New/Contacted/Visit/Admitted/Rejected),
  enquiry ko ek click me student banana (fees due auto)
- **Students** — search/class filter, add/edit/delete, profile (parent, transport,
  fees status, attendance %, UDISE), Smart ID Card print
- **Attendance** — class-wise student + staff attendance (Present/Absent/Late),
  date-wise report; parent/student apni attendance dekh sakte hain
- **Fees & Finance** — fee heads/structure, dues, payment collect (UPI/Cash/Card,
  penalty), receipt print, defaulters, date-range collection report, expenses
- **Timetable** — class-wise weekly grid, period add/edit/delete
- **Exams & Report Card** — exams, marks entry, report card (grade/percentage) print
- **Homework & Online Classes** — homework by class, online class schedule + join link
- **Transport** — routes/buses/driver, student assign; live GPS device connect
  karne par (abhi honest note dikhta hai, fake GPS nahi)
- **Library** — catalogue, issue/return, overdue + fine
- **Communication** — notices, WhatsApp/SMS message log (honest queued status)
- **HR & Staff** — staff CRUD, payroll (allowances/deductions/net), salary slip print
- **Settings / White-label** — school name, tagline, theme colour, academic year,
  users management (role ke saath add, password reset)
- **Global Search** — students/staff/books
- **Role-based access** — Admin sab; Teacher attendance/homework/exams/marks/
  timetable/online classes/notices; Parent/Student read-only apna data. API par bhi enforce.
- Mobile responsive (bottom nav), offline-safe (koi CDN nahi)

## Data

- DB file: `$DATA_DIR/db.json` — backup ke liye bas ye file copy karo.
- Fresh start chahiye to server band karke `db.json` delete karo; agle start par
  nayi seed banegi (us din ki dates ke saath).
