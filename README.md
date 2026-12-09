# 🏥 Prescripto – Advanced Doctor Appointment Booking System

A full-stack MERN healthcare platform featuring multi-role authentication, real-time appointment booking, clinic queue management, hospital management, AI healthcare assistant, and Razorpay payment integration.

---

## 🚀 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 8, Tailwind CSS 4 |
| Routing | React Router DOM 7 |
| Backend | Node.js, Express.js 5 |
| Database | MongoDB Atlas, Mongoose 9 |
| Auth | JWT (jsonwebtoken), bcryptjs |
| File Upload | Multer |
| Email | Nodemailer |
| Payment | Razorpay |
| AI Assistant | Rule-based healthcare engine |
| Icons | Lucide React |

---

## 📁 Project Structure

```
Prescipto-FC/
├── backend/              ← Express API server
│   ├── config/           ← MongoDB connection
│   ├── controllers/      ← Request handlers (doctor, admin, appointment, etc.)
│   ├── middleware/        ← Auth, upload, rate-limiter
│   ├── models/           ← Mongoose schemas
│   ├── routes/           ← Express route definitions
│   ├── scripts/          ← Seed scripts (seedAdmin, seed-data)
│   ├── tests/            ← Node:test suite (41 tests)
│   ├── utils/            ← Helpers (slots, queue, validators, notifications)
│   ├── .env              ← Environment variables (do NOT commit)
│   └── server.js         ← App entry point
│
└── frontend/             ← React SPA
    ├── src/
    │   ├── assets/       ← Images, SVGs, speciality data
    │   ├── components/   ← Navbar, Footer, Header, HealthcareAssistant, etc.
    │   ├── context/      ← AppContext (global state)
    │   └── pages/        ← All route pages
    │       ├── Home, Doctors, Hospitals, Appointment, Login, etc.
    │       ├── admin/    ← Admin portal pages
    │       └── doctor/   ← Doctor portal pages
    ├── .env              ← Vite env vars (VITE_BACKEND_URL)
    └── package.json
```

---

## ⚙️ Setup & Installation

### Prerequisites
- Node.js v18+
- MongoDB Atlas account (or local MongoDB)

### 1. Backend Setup

```bash
cd backend
# Install dependencies (already installed)
npm install

# Configure environment (already set in .env)
# Required vars: MONGODB_URI, JWT_SECRET, EMAIL_USER, EMAIL_PASSWORD,
#                ADMIN_EMAIL, ADMIN_PASSWORD, CLIENT_URL

# Seed admin account
npm run seed:admin

# Seed sample hospitals & 20 doctors
npm run seed:data

# Start dev server (with nodemon)
npm run server

# OR production start
npm start
```

Backend runs on: `http://localhost:4000`

### 2. Frontend Setup

```bash
cd frontend
npm install

# Start dev server
npm run dev
```

Frontend runs on: `http://localhost:5173`

---

## 👤 User Roles & Credentials

### Admin
- **URL:** Click "Admin" on Login page
- **Email:** `anjnagujjar08@gmail.com`
- **Password:** `Anjna123`
- Access: Full system management

### Doctor
- Register via Doctor Portal → awaits Admin approval
- Login at `/login?role=doctor`

### Patient
- Register at `/login` → Patient tab
- Instant access after registration

---

## 🌐 API Endpoints

| Group | Prefix | Description |
|-------|--------|-------------|
| Patient | `/api/user` | Register, login, profile, image upload |
| Doctor | `/api/doctor` | List, login, register, profile, slots, dashboard |
| Admin | `/api/admin` | Login, dashboard, doctors approval, patients, hospitals |
| Appointments | `/api/appointment` | Book, cancel, reschedule, queue tracking |
| Hospitals | `/api/hospital` | List, search |
| Payments | `/api/payment` | Razorpay order creation, verification |
| Notifications | `/api/notification` | List, mark read |
| AI Assistant | `/api/assistant` | Healthcare chat endpoint |
| Contact | `/api/contact` | Contact form submission |

---

## 🧪 Testing

```bash
cd backend
npm test         # Runs 41 unit/integration tests
```

All **41 tests pass** (no database required for tests).

---

## 🔑 Key Features

- ✅ Multi-role Auth (Patient, Doctor, Admin) with JWT
- ✅ Doctor registration with admin approval workflow
- ✅ Real-time slot availability with 30-day booking window
- ✅ Clinic queue management (live position tracking)
- ✅ Appointment booking, cancellation, reschedule
- ✅ Online payment via Razorpay (graceful fallback if keys absent)
- ✅ AI Healthcare Assistant (rule-based, emergency detection)
- ✅ Hospital network management
- ✅ In-app notification system
- ✅ Doctor reliability score tracking
- ✅ Admin dashboard with analytics
- ✅ Responsive mobile-first design

---

## 📌 Important Notes

- **Images:** Doctor images served from `/uploads` on backend. Sample images in `frontend/public/`.
- **Payment:** Razorpay works in test mode — add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to backend `.env` to enable.
- **Email:** Nodemailer uses Gmail App Password — set `EMAIL_USER` and `EMAIL_PASSWORD`.
- **CORS:** Backend allows all localhost origins for development.
- **Seed Script:** `npm run seed:data` is idempotent — safe to run multiple times.
