# 🏥 Queue System - Code Analysis Report

**Analysis Date:** March 26, 2026  
**Status:** ⚠️ Issues Found

---

## 📋 Project Overview

**Type:** Hospital Queue Management System  
**Tech Stack:** Next.js 14, Prisma, MySQL, Tailwind CSS  
**Purpose:** Manage patient queues for OPD, Doctor, and Nurse rooms

### Key Features:
- Create patient queues (Doctor/Nurse)
- Call next patient by room
- Mark patient as done
- Escalate patients from Nurse to Doctor
- Real-time display dashboard

---

## 📁 File Structure Summary

```
src/
├── lib/
│   ├── prisma.ts          ✅ Prisma client singleton
│   └── date.ts            ⚠️ Timezone handling
├── app/
│   ├── opd/page.tsx       ✅ Queue registration UI
│   ├── room/[id]/page.tsx ✅ Room control interface
│   ├── display/page.tsx   ✅ TV display dashboard
│   └── api/
│       └── queue/
│           ├── route.ts         ⚠️ Race condition possible
│           ├── call/route.ts    ✅ Correct logic
│           ├── done/route.ts    ✅ Simple & safe
│           └── escalate/route.ts ❌ UNIQUE CONSTRAINT VIOLATION
prisma/
└── schema.prisma          ✅ Schema design
```

---

## ⚠️ Issues Found

### 🔴 CRITICAL ISSUES

#### 1. **Unique Constraint Violation in `/api/queue/escalate` (BLOCKING)**
**Location:** [`src/app/api/queue/escalate/route.ts`](src/app/api/queue/escalate/route.ts#L40-L50)

**Problem:**
- The escalate endpoint tries to create a DOCTOR queue with the SAME `queueNo` as the NURSE queue
- The unique constraint in schema is: `@@unique([queueNo, date])`
- This constraint does NOT consider `queueType`, so it prevents duplicate `queueNo` on the same date regardless of type

**Current Logic (Line 40-50):**
```typescript
prisma.queue.create({
  data: {
    queueNo: original.queueNo,  // ❌ SAME NUMBER AS NURSE QUEUE
    queueType: "DOCTOR",
    status: "WAITING",
    priority: 0,
    origin: "NURSE_ESCALATION",
    date: today,                // ❌ SAME DATE
  },
})
```

**Impact:**
- Escalate endpoint will ALWAYS FAIL with Prisma error `P2002` (unique constraint violation)
- Patients cannot be escalated to doctors
- Error response: `{ error: "Queue number already exists for today" }`

**Example Failure Scenario:**
```
1. Patient gets NURSE queue → queueNo: 5, date: 2026-03-26
2. Doctor tries to escalate → tries to create DOCTOR queue with queueNo: 5, date: 2026-03-26
3. ❌ FAILS: Unique constraint [queueNo, date] conflict
```

---

#### 2. **Race Condition in `POST /api/queue` (CREATE QUEUE)**
**Location:** [`src/app/api/queue/route.ts`](src/app/api/queue/route.ts#L32-L47)

**Problem:**
- Queue creation is NOT atomic
- Two simultaneous requests can get the same `queueNo`
- Flow: `findFirst()` → calculate next number → `create()` (window for race condition)

**Current Logic (Line 32-47):**
```typescript
const lastQueue = await prisma.queue.findFirst({
  where: { date: today },
  orderBy: { queueNo: "desc" },
  select: { queueNo: true },
});

const queueNo = (lastQueue?.queueNo ?? 0) + 1;  // ❌ TWO REQUESTS GET SAME NUMBER

try {
  const queue = await prisma.queue.create({
    data: { queueNo, /* ... */ },
  });
}
```

**Impact:**
- Duplicate queue numbers on same day
- `P2002` unique constraint errors intermittently
- Unpredictable behavior under concurrent load

**Concurrency Scenario:**
```
Request A: findFirst() → queueNo 5
                            ↓ (gap here)
Request B: findFirst() → queueNo 5  
Both try to create queueNo 5 → One fails
```

---

### 🟡 MODERATE ISSUES

#### 3. **Timezone Handling Issue in `getToday()`**
**Location:** [`src/lib/date.ts`](src/lib/date.ts)

**Problem:**
- Uses Swedish locale (`"sv-SE"`) for date formatting
- Comment claims "local time" but Swedish locale returns dates in Swedish timezone context
- Server timezone might not match hospital location
- Different servers might return different dates if in different timezones

**Current Code (Line 2):**
```typescript
return new Date().toLocaleDateString("sv-SE"); // "YYYY-MM-DD" in local time
```

**Impact:**
- Queues created at midnight might end up in wrong day's partition
- Display dashboard might show wrong date
- Cross-region deployments will have data consistency issues

**Example Problem:**
```
Server in UTC: 2026-03-26 22:00
Hospital in UTC+7: 2026-03-27 05:00
getToday() returns: "2026-03-26" (incorrect for hospital timezone)
```

---

#### 4. **Filtering Logic Inconsistency in `/room/[id]/page.tsx`**
**Location:** [`src/app/room/[id]/page.tsx`](src/app/room/[id]/page.tsx#L38-L43)

**Problem:**
- Wait count calculation differs from actual call logic
- `fetchWaitingCount()` includes both DOCTOR and NURSE for doctor rooms
- But `/api/queue/call` uses different priority ordering

**Current Code (Line 38-43):**
```typescript
const relevant = isDoctor
  ? data.filter((q) => q.queueType === "DOCTOR" || q.queueType === "NURSE")
  : data.filter((q) => q.queueType === "NURSE");
```

**Impact:**
- Doctor room shows inflated waiting count
- Count includes queues they won't actually call yet
- User sees "5 waiting" but first call gets DOCTOR queue (not NURSE)

---

### 🔵 MINOR ISSUES / OBSERVATIONS

#### 5. **No Input Validation on Room Parameter**
**Location:** [`src/app/room/[id]/page.tsx`](src/app/room/[id]/page.tsx#L20)

**Problem:**
- Room ID comes from URL parameter, no validation
- Invalid rooms (e.g., `/room/99`) don't error, just behave like room 3

**Code (Line 20):**
```typescript
function getRoleFromRoom(roomId: string): "DOCTOR" | "NURSE" {
  return roomId === "1" ? "DOCTOR" : "NURSE";  // Any other value = NURSE
}
```

**Impact:**
- Silent failures for invalid URLs
- Unexpected behavior for typos in room numbers

---

#### 6. **Missing Error Handling in Escalate Response**
**Location:** [`src/app/room/[id]/page.tsx`](src/app/room/[id]/page.tsx#L133-138)

**Problem:**
- When escalate fails due to unique constraint, error message is generic
- Users won't know the real cause (unique constraint violation)

**Code (Line 133-138):**
```typescript
if (res.ok) {
  setEscalateSuccess(true);
  setCurrentQueue(null);
  fetchWaitingCount();
} else {
  setError(data.error ?? "Escalate ไม่สำเร็จ");  // Too generic
}
```

---

#### 7. **No Logging for Escalate Failures**
**Location:** [`src/app/api/queue/escalate/route.ts`](src/app/api/queue/escalate/route.ts)

**Problem:**
- No error logging when escalate fails
- Hard to debug production issues

**Current Code:**
```typescript
} catch (e: any) {
  // No logging for P2002 or other errors
  return NextResponse.json({ error: "Failed to create queue" }, { status: 500 });
}
```

---

## 📊 Summary Table

| Issue | Type | Severity | Location | Impact |
|-------|------|----------|----------|--------|
| Escalate unique constraint | Logic Error | 🔴 CRITICAL | escalate/route.ts:40 | Feature completely broken |
| Race condition (create queue) | Concurrency | 🔴 CRITICAL | queue/route.ts:32 | Data integrity issue |
| Timezone handling | Logic Issue | 🟡 MODERATE | lib/date.ts:2 | Cross-region problems |
| Filtering inconsistency | Logic | 🟡 MODERATE | room/[id]/page.tsx:38 | UX issue |
| Room validation | Safety | 🔵 MINOR | room/[id]/page.tsx:20 | Silent failures |
| Error handling | UX | 🔵 MINOR | room/[id]/page.tsx:135 | Poor debugging |
| No logging | Ops | 🔵 MINOR | escalate/route.ts | Debugging difficulty |

---

## 🎯 What Needs Fixing

### Priority 1 (MUST FIX):
1. ✅ **Escalate endpoint** - Unique constraint will always fail
2. ✅ **Queue creation** - Race condition needs atomic operation

### Priority 2 (SHOULD FIX):
3. ⚠️ Timezone handling 
4. ⚠️ Filtering logic inconsistency

### Priority 3 (NICE TO HAVE):
5. Input validation
6. Better error messages
7. Logging improvements

---

## 📝 Notes for Developers

- **Database:** Schema needs modification to allow duplicate `queueNo` across different `queueType`
- **Transactions:** Consider using Prisma transactions with proper atomic operations
- **Testing:** Add concurrent load testing for queue creation
- **Monitoring:** Add logging for escalate failures in production

---

*End of Analysis Report*
