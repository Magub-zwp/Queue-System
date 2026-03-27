# 🏥 Queue Management System — Setup Guide

## Tech Stack
- **Frontend / Backend**: Next.js 14 (App Router, TypeScript)
- **ORM**: Prisma
- **Database**: MySQL
- **Styling**: Tailwind CSS

---

## Project Structure

```
src/
 ├── lib/
 │   ├── prisma.ts          # Prisma client singleton
 │   └── date.ts            # getToday() helper
 │
 └── app/
     ├── opd/page.tsx        # OPD registration
     ├── room/[id]/page.tsx  # Room 1 (Doctor), 2-3 (Nurse)
     ├── display/page.tsx    # TV display (auto-refresh)
     └── api/
         └── queue/
             ├── route.ts         # GET list / POST create
             ├── call/route.ts    # POST call next
             ├── escalate/route.ts# POST escalate to doctor
             └── done/route.ts    # POST mark done

prisma/
 └── schema.prisma
```

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Setup environment
```bash
# .env
DATABASE_URL="mysql://user:password@localhost:3333/queue_db"
```

### 3. Push schema to database
```bash
npx prisma db push
```

### 4. Run development server
```bash
npm run dev
```

---

## Routes

| Page       | URL          | Description                      |
|------------|--------------|----------------------------------|
| OPD        | /opd         | ลงทะเบียนออกบัตรคิว               |
| ห้อง 1     | /room/1      | แพทย์ — เรียก DOCTOR → fallback NURSE |
| ห้อง 2     | /room/2      | พยาบาล — เรียก NURSE เท่านั้น     |
| ห้อง 3     | /room/3      | พยาบาล — เรียก NURSE เท่านั้น     |
| TV Display | /display     | จอแสดงคิว (auto-refresh 3s)      |

---

## API Endpoints

| Method | Path                   | Description              |
|--------|------------------------|--------------------------|
| GET    | /api/queue             | ดึงรายการคิววันนี้         |
| POST   | /api/queue             | สร้างคิวใหม่              |
| POST   | /api/queue/call        | เรียกคิวถัดไป             |
| POST   | /api/queue/escalate    | Escalate → DOCTOR priority 0 |
| POST   | /api/queue/done        | ทำเครื่องหมาย DONE        |

---

## Queue Logic Summary

| บทบาท     | พฤติกรรม                                            |
|-----------|-----------------------------------------------------|
| Doctor    | เรียก DOCTOR ก่อน → fallback NURSE ถ้าไม่มี          |
| Nurse     | เรียก NURSE เท่านั้น                                 |
| Escalate  | สร้างคิว DOCTOR ใหม่ priority=0 + ปิดคิวเดิม         |
| Priority  | 0 = สูงสุด (escalated), 100 = ปกติ                   |
