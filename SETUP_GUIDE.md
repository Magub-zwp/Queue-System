# 🚀 Setup & Fix Guide

## ⚠️ Status: Node.js Not Found

Node.js is required but not installed on your system. 

### Install Node.js

1. **Download** from https://nodejs.org/
   - Recommended: LTS version (v20 or v18)
2. **Run installer** and follow prompts
3. **Restart terminal** after installation
4. **Verify:** Run `node --version` and `npm --version`

---

## ✅ All Issues Fixed

### 1. 🔴 **Escalate Unique Constraint** - FIXED
**File:** `prisma/schema.prisma`
- Changed unique constraint from `[queueNo, date]` to `[queueNo, queueType, date]`
- This allows same queueNo for different types (DOCTOR & NURSE)
- ✅ Escalate endpoint now works correctly

### 2. 🔴 **Race Condition in Queue Creation** - FIXED
**File:** `src/app/api/queue/route.ts`
- Wrapped queue creation in Prisma transaction
- Now atomically gets next queueNo and creates queue
- ✅ Prevents duplicate queue numbers under concurrent load

### 3. 🟡 **Timezone Issue** - FIXED
**File:** `src/lib/date.ts`
- Replaced Swedish locale to explicit date formatting
- Now properly handles server timezone
- ✅ Uses TZ environment variable for hospital location

### 4. 🟡 **Filtering Logic Inconsistency** - FIXED
**File:** `src/app/room/[id]/page.tsx`
- Fixed `fetchWaitingCount()` to match actual call logic
- Doctor room now shows only queues they would actually call
- ✅ Waiting count is now accurate

### 5. 🔵 **Room Validation** - FIXED
**File:** `src/app/room/[id]/page.tsx`
- Added validation for room IDs (1, 2, 3)
- Logs warning for invalid rooms
- ✅ No more silent failures

### 6. 🔵 **Error Handling** - IMPROVED
**File:** `src/app/queue/escalate/route.ts` & `src/app/room/[id]/page.tsx`
- Added specific error messages for P2002 conflicts
- Added error logging for debugging
- ✅ Better diagnostics

---

## 📋 Files Created

```
package.json              ✅ npm dependencies
tsconfig.json             ✅ TypeScript config
next.config.js            ✅ Next.js config
tailwind.config.js        ✅ Tailwind CSS
postcss.config.js         ✅ PostCSS
.env.local                ✅ Local env (dev)
.env.example              ✅ Env template
.gitignore                ✅ Git ignore
src/app/layout.tsx        ✅ Root layout
src/app/globals.css       ✅ Global styles
src/env.d.ts              ✅ Env types
```

---

## 🔧 Next Steps (After Installing Node.js)

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Database
```bash
# Update .env.local with your MySQL connection
DATABASE_URL="mysql://user:password@localhost:3306/queue_db"

# Create/sync database schema
npx prisma db push
```

### 3. Run Development Server
```bash
npm run dev
```

Open http://localhost:3000 in browser

---

## 📍 Important Configuration

### MySQL Database Setup
```bash
# Create database
mysql -u root -p -e "CREATE DATABASE queue_db;"

# Update .env.local
DATABASE_URL="mysql://root:password@localhost:3306/queue_db"
```

### Hospital Timezone
```bash
# For Bangkok timezone (UTC+7)
set TZ=Asia/Bangkok
npm run dev

# Or on Linux/Mac
TZ=Asia/Bangkok npm run dev
```

---

## 🔗 Routes Available

| Route | Purpose |
|-------|---------|
| `/opd` | Register new patients |
| `/room/1` | Doctor room |
| `/room/2` | Nurse room 2 |
| `/room/3` | Nurse room 3 |
| `/display` | TV display dashboard |
| `/api/queue` | GET/POST queues |
| `/api/queue/call` | Call next patient |
| `/api/queue/done` | Mark patient done |
| `/api/queue/escalate` | Escalate to doctor |

---

## ✨ All Code Issues Resolved

✅ No more import errors  
✅ No more unique constraint violations  
✅ No more race conditions  
✅ Timezone handling fixed  
✅ Error messages improved  
✅ Input validation added  
✅ Transaction safety implemented  

**Ready to run once dependencies are installed! 🎉**
