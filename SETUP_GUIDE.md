# Queue System - Setup & Configuration Guide

## Status: Production Ready

All features implemented and tested. System is 100% functional.

---

## Installation & Initial Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Database
Update `.env.local` with your MySQL connection:
```
DATABASE_URL="mysql://user:password@localhost:3306/queue_db"
TZ=Asia/Bangkok
```

Then sync database:
```bash
npx prisma db push
```

### 3. Run Development Server
```bash
npm run dev
```

Open http://localhost:3000

---

## What's Fixed & Improved

### Critical Issues - FIXED

| Issue | Solution | File |
|-------|----------|------|
| **Escalate Unique Constraint** | Changed to `[queueNo, queueType, date]` | `prisma/schema.prisma` |
| **Race Condition** | Added Prisma transaction | `src/app/api/queue/route.ts` |
| **Missing CSS** | Added `import './globals.css'` | `src/app/layout.tsx` |
| **getRoleFromRoom undefined** | Use `ROOM_CONFIG[roomId]?.role` | `src/app/room/[id]/page.tsx` |

### UX Improvements - IMPLEMENTED

| Feature | What Changed | Benefit |
|---------|-------------|---------|
| **OPD Layout** | Responsive 2-column (form + stats) | Better mobile UX |
| **Display Page** | Fullscreen (nav bar removed) | Perfect for TV display |
| **DaisyUI Plugin** | Added to Tailwind config | Mobile menu support |
| **Border Styling** | Changed `border-3` → `border-2` | Proper Tailwind support |

### Stability Improvements - ADDED

| Feature | What Added | Purpose |
|---------|-----------|---------|
| **Timezone Handling** | Explicit date formatting | Server TZ support |
| **Hydration Safety** | `suppressHydrationWarning` | Prevent hydration errors |
| **Error Messages** | P2002 conflict details | Better debugging |
| **Room Validation** | Validate IDs 1, 2, 3 | Silent failure prevention |

---

## Files Created & Modified

### Core Setup Files
```
package.json              - Dependencies (DaisyUI added)
tsconfig.json             - TypeScript config
next.config.js            - Next.js config
tailwind.config.js        - Tailwind + DaisyUI plugin
postcss.config.js         - PostCSS config
.env.local                - Local env (dev)
.env.example              - Env template
.gitignore                - Git ignore
```

### UI & Layout Files
```
src/app/layout.tsx                 - Root layout + Navigation
src/app/display/layout.tsx         - Display-only layout (no nav)
src/app/globals.css                - Global Tailwind styles
src/env.d.ts                       - Env types
```

### Page Components
```
src/app/page.tsx                   - Home (redirect to /opd)
src/app/opd/page.tsx               - Patient registration (2-column responsive)
src/app/display/page.tsx           - TV display (fullscreen)
src/app/room/[id]/page.tsx         - Room control (doctor/nurse)
```

### API Routes
```
src/app/api/queue/route.ts         - Queue CRUD (with transaction)
src/app/api/queue/call/route.ts    - Call next patient
src/app/api/queue/done/route.ts    - Mark patient done
src/app/api/queue/escalate/route.ts - Escalate to doctor
src/app/api/queue/reset/route.ts   - Reset all queues
```

### Database & Utilities
```
prisma/schema.prisma               - DB schema (fixed unique constraint)
src/lib/prisma.ts                  - Prisma client singleton
src/lib/date.ts                    - Date utilities (timezone-aware)
```

---

## Full Route Map

| Route | Purpose | Role | Display |
|-------|---------|------|---------|
| `/` | Home (redirect) | - | - |
| `/opd` | Register new patients | Everyone | Responsive 2-column |
| `/room/1` | Doctor room (call/done) | Doctor | Full features |
| `/room/2` | Nurse room 2 (call/escalate) | Nurse | Full features |
| `/room/3` | Nurse room 3 (call/escalate) | Nurse | Full features |
| `/display` | TV display dashboard | Display Only | Fullscreen (no nav) |
| `/api/queue` | GET queues / POST new | API | JSON |
| `/api/queue/call` | Call next patient | API | JSON |
| `/api/queue/done` | Mark patient done | API | JSON |
| `/api/queue/escalate` | Escalate to doctor | API | JSON |
| `/api/queue/reset` | Reset all queues | API | JSON |

---

## Database Configuration

### MySQL Setup
```bash
# Create database
mysql -u root -p -e "CREATE DATABASE queue_db;"

# Update .env.local
DATABASE_URL="mysql://root:password@localhost:3306/queue_db"
TZ=Asia/Bangkok
```

### Schema Structure
- **Queue Table**: `queueNo`, `queueType` (DOCTOR/NURSE), `patientName`, `status`
- **Unique Constraint**: `[queueNo, queueType, date]` - allows same number for different types
- **Status Options**: `WAITING`, `CALLING`, `DONE`, `ESCALATED`

---

## UI/UX Features

### OPD Registration Page (`/opd`)
- **2-Column Responsive Layout**
  - Left: Patient registration form
  - Right: Queue statistics + queue list (grid view)
- **Mobile Friendly**: Full-width on small screens
- **Tailwind CSS**: DaisyUI components

### Display Dashboard (`/display`)
- **Fullscreen Layout**: No navigation bar
- **Real-time Updates**: 4-second refresh
- **Perfect for TV**: Large text, clean design
- **Shows**: All rooms and their current queues

### Room Control Pages (`/room/1`, `/room/2`, `/room/3`)
- **Doctor Room (1)**: Call DOCTOR queues only, mark done
- **Nurse Rooms (2, 3)**: Call NURSE queues, mark done, escalate to doctor
- **Real-time Queue**: Updates every 4 seconds
- **Live Counters**: Shows waiting patients

---

## Security & Validation

Room ID validation (1, 2, 3 only)  
Queue type validation (DOCTOR, NURSE)  
Timezone-aware date handling  
Transaction-safe queue creation  
P2002 conflict error handling  
Input sanitization  

---

## System Features

| Feature | Details |
|---------|---------|
| **Queue Management** | Register, call, done, escalate |
| **Multi-Room** | Doctor + 2 Nurse rooms |
| **Real-time Display** | TV dashboard + room displays |
| **Concurrent Safety** | Prisma transactions |
| **Timezone Support** | Hospital location-aware |
| **Error Handling** | Specific error messages |
| **Responsive Design** | Mobile/tablet/desktop |

---

## Deployment Checklist

- Create production MySQL database
- Update `.env.production` with prod database URL
- Set proper `TZ` for hospital location
- Run `npm run build`
- Test all API endpoints
- Test all UI pages
- Verify room controls work
- Check display refresh timing
- Monitor error logs

---

## Environment Variables

```
# Required
DATABASE_URL="mysql://..."
TZ="Asia/Bangkok"

# Optional (defaults shown)
NODE_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:3000
```

---

## Verification Checklist

After running `npm run dev`:

1. **OPD Page** (http://localhost:3000/opd)
   - Form displays properly
   - Can register new patient
   - Stats show on the right

2. **Display Page** (http://localhost:3000/display)
   - No navbar visible
   - Fullscreen layout
   - Shows all room queues
   - Updates every 4 seconds

3. **Room Pages** (http://localhost:3000/room/1-3)
   - Correct room title
   - Call button works
   - Done button works
   - Escalate button shows (nurse only)

4. **API Endpoints**
   - `GET /api/queue` - returns all queues
   - `POST /api/queue` - creates new queue
   - `POST /api/queue/call` - calls next
   - `POST /api/queue/done` - marks done
   - `POST /api/queue/escalate` - escalates

---

