# Edvance Backend Server

Production-oriented Node.js + Express + PostgreSQL + Prisma + Redis + Cloudinary backend for the **Edvance** Student Management and Mentorship Platform.

## Architecture Overview

- **Runtime & Framework:** Node.js (ES Modules), Express.js, MVC module separation (`routes -> controller -> service -> Prisma/Redis/Cloudinary`).
- **Database:** PostgreSQL with Prisma ORM 7 (`prisma.config.js` + `prisma/schema.prisma` + `@prisma/adapter-pg`) covering all **28 normalized tables** and custom PostgreSQL partial unique indexes (`prisma/migrations/202612280002_partial_unique_indexes/migration.sql`).
- **Caching, Sessions & Rate Limiting:** Redis (`ioredis` with TLS support for Upstash `rediss://`) used for refresh token rotation, access-token blacklisting on logout, rate limiting (`rate-limit-redis`), and admin dashboard caching.
- **File Uploads:** Multer memory storage with MIME/size validation + Cloudinary upload integration (`src/config/cloudinary.js`).
- **Validation & Security:** Zod request validation, JWT access/refresh tokens, bcrypt password hashing, Helmet security headers, CORS, centralized error handling, and association-scoped authorization.

## Installation & Setup

```bash
cd server
npm install
cp .env.example .env
# Populate .env with DATABASE_URL, REDIS_URL, JWT secrets, Cloudinary, and CLIENT_URL
```

## Prisma Schema & Migrations

```bash
npx prisma validate
npx prisma generate
npx prisma migrate deploy
```

## Running the Server

```bash
# Development (watch mode)
npm run dev

# Production
npm start
```

## Running Tests

```bash
npm test
```

## API Endpoints (`/api/v1`)

| Module | Method & Path | Access | Purpose |
| --- | --- | --- | --- |
| Health | `GET /api/v1/health` | Public | DB, Redis, and uptime health check |
| Auth | `POST /api/v1/auth/register/mentor` | Public | Mentor 4-step registration (files supported) |
| Auth | `POST /api/v1/auth/login` | Public | Login returning access & refresh tokens |
| Auth | `POST /api/v1/auth/refresh` | Public | Rotate refresh token & issue new access token |
| Auth | `POST /api/v1/auth/logout` | Authenticated | Blacklist access token & revoke refresh token |
| Auth | `POST /api/v1/auth/forgot-password` | Public | Request single-use expiring reset token |
| Auth | `POST /api/v1/auth/reset-password` | Public | Complete password reset using token |
| Auth | `POST /api/v1/auth/change-password` | Authenticated | Change password with current password check |
| Auth | `GET /api/v1/auth/me` | Authenticated | Get authenticated user context |
| Users | `PATCH /api/v1/users/me/email` | Authenticated | Direct email update with uniqueness check |
| Users | `GET /api/v1/users` | Admin | List users with filters |
| Users | `PATCH /api/v1/users/:id/status` | Admin | Activate / deactivate user account |
| Students | `POST /api/v1/students` | Mentor | Create or associate existing student with batch |
| Students | `POST /api/v1/students/bulk` | Mentor | Bulk import/associate students |
| Students | `GET /api/v1/students` | Admin, Mentor | List cohort or global students |
| Students | `GET /api/v1/students/:id` | Admin, Mentor, Student | Scoped student profile details |
| Students | `PATCH /api/v1/students/me/profile` | Student | Directly edit permitted fields (phone, photo, skills, bio) |
| Students | `PATCH /api/v1/students/:id` | Mentor | Update associated student details |
| Mentors | `GET /api/v1/mentors/me` | Mentor | Get own mentor profile |
| Mentors | `PATCH /api/v1/mentors/me` | Mentor | Update own profile, photo, or resume |
| Mentors | `GET /api/v1/mentors` | Admin, Mentor | List mentors |
| Mentor Applications | `POST /api/v1/mentor-applications/reapply` | Public | Rejected mentor edits details & reapplies |
| Mentor Applications | `GET /api/v1/mentor-applications` | Admin | List mentor applications |
| Mentor Applications | `GET /api/v1/mentor-applications/:id` | Admin | Application details + approval history |
| Mentor Applications | `POST /api/v1/mentor-applications/:id/approve` | Admin | Approve mentor, create batch, send email |
| Mentor Applications | `POST /api/v1/mentor-applications/:id/reject` | Admin | Reject mentor with required reason |
| Batches | `GET /api/v1/batches/me` | Mentor | Get mentor's 1-to-1 batch |
| Batches | `GET /api/v1/batches` | Admin | List all batches |
| Batches | `POST /api/v1/batches` | Admin, Mentor | Create batch (1 per mentor) |
| Associations | `GET /api/v1/associations` | Admin, Mentor, Student | List mentor-student associations |
| Associations | `POST /api/v1/associations` | Admin | Create association |
| Transfers | `GET /api/v1/transfers` | Admin, Mentor | List incoming/outgoing transfers |
| Transfers | `POST /api/v1/transfers` | Admin, Mentor | Initiate transfer + limited academic summary |
| Transfers | `POST /api/v1/transfers/:id/accept` | Receiving Mentor | Accept transfer, archive old path, create new association |
| Transfers | `POST /api/v1/transfers/:id/reject` | Receiving Mentor | Reject transfer preserving source association |
| Transfers | `POST /api/v1/transfers/:id/cancel` | Initiator / Admin | Cancel pending transfer |
| Learning Paths | `GET/POST /api/v1/learning-paths/templates` | Mentor | List or create roadmap template |
| Learning Paths | `POST /api/v1/learning-paths/templates/:id/assign` | Mentor | Assign independent customized roadmap per student |
| Learning Paths | `GET /api/v1/learning-paths/associations/:associationId` | Scoped | View student roadmap instance |
| Learning Paths | `PATCH /api/v1/learning-paths/topics/:topicId/progress` | Mentor, Student | Update topic & recalculate phase/path progress |
| Weekly Tasks | `GET/POST /api/v1/tasks` | Scoped | List or assign independent tasks to students |
| Weekly Tasks | `PATCH /api/v1/tasks/:id` | Mentor, Student | Update task / due date / progress |
| Submissions | `POST /api/v1/submissions/tasks/:taskId` | Student | Submit work (creates preserved SubmissionVersion) |
| Submissions | `GET /api/v1/submissions/:id` | Scoped | View submission & all preserved versions |
| Evaluations | `POST /api/v1/evaluations/submissions/:submissionId` | Mentor | Approve or request revision (feedback required) |
| Resources | `GET/POST /api/v1/resources` | Scoped | List or upload learning resources |
| Resources | `POST /api/v1/resources/:id/assign` | Mentor | Assign resource to active student associations |
| Profile Changes | `POST /api/v1/profile-changes` | Student | Request institutional detail change |
| Profile Changes | `POST /api/v1/profile-changes/:id/decision` | Mentor | Approve/reject (first decision is final) |
| Deactivation | `POST /api/v1/deactivation` | Mentor | Request account deactivation (max 1 pending) |
| Deactivation | `POST /api/v1/deactivation/:id/withdraw` | Mentor | Withdraw pending request |
| Deactivation | `POST /api/v1/deactivation/:id/decision` | Admin | Approve or reject request |
| Deactivation | `PATCH /api/v1/deactivation/mentors/:mentorId/status` | Admin | Direct deactivate/reactivate (cancels pending request) |
| Admin | `GET /api/v1/admin/dashboard` | Admin | Cached dashboard analytics |
| Security | `GET /api/v1/security/events` | Admin | List security audit events |
| Audit | `GET /api/v1/audit/logs` | Admin | List system audit logs |
| Audit | `GET /api/v1/audit/academic-history/:associationId` | Scoped | Chronological academic activity history |

## Example Request & Response

**POST `/api/v1/auth/login`**
```json
{
  "email": "ananya.deshmukh@edvance.edu",
  "password": "Password@123"
}
```
Response (`200 OK`):
```json
{
  "success": true,
  "message": "Signed in successfully",
  "data": {
    "accessToken": "<jwt>",
    "refreshToken": "<jwt>",
    "user": {
      "id": "uuid",
      "email": "ananya.deshmukh@edvance.edu",
      "fullName": "Ananya Deshmukh",
      "role": "MENTOR",
      "isActive": true
    }
  }
}
```
