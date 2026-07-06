-- migration.sql
-- v2: Conditional Insertion Priority
--   1. เพิ่ม column labRoom (ถ้ายังไม่มี)
--   2. เปลี่ยน priority จาก INT → DECIMAL(8,1)
--   3. อัปเดต priority ของ data เดิม (OPD) ให้ใช้ค่า queueNo แทน 100
--
-- วิธีใช้:
--   Option A: รัน SQL นี้ใน Navicat โดยตรง (รันทีละ statement)
--   Option B: npx prisma db push  (หลังอัปเดต schema.prisma แล้ว)

-- Step 1: เพิ่ม labRoom (nullable — ไม่กระทบ data เดิม)
ALTER TABLE `Queue`
  ADD COLUMN IF NOT EXISTS `labRoom` VARCHAR(10) NULL DEFAULT NULL
  COMMENT 'ห้องก่อนส่งแล็บ ใช้สำหรับ recall กลับห้องเดิม';

-- Step 2: เปลี่ยน priority เป็น DECIMAL(8,1)
--   DECIMAL(8,1) แทน FLOAT เพื่อหลีกเลี่ยง floating-point precision error
--   เช่น 17.5 จะเก็บได้แม่นยำ 100% (FLOAT อาจกลายเป็น 17.4999...)
ALTER TABLE `Queue`
  MODIFY COLUMN `priority` DECIMAL(8,1) NOT NULL DEFAULT 100.0;

-- Step 3: อัปเดต data เดิม — OPD ปกติ ใช้ queueNo เป็น priority
UPDATE `Queue`
  SET `priority` = CAST(`queueNo` AS DECIMAL(8,1))
  WHERE `origin` = 'OPD'
    AND `priority` = 100.0;

-- ตรวจสอบผล
-- SELECT id, queueNo, origin, priority, status FROM `Queue` ORDER BY priority ASC LIMIT 20;

-- Step 4: แก้ unique constraint — เพิ่ม origin เข้าไปด้วย
--   เดิม: UNIQUE(queueNo, queueType, date)
--   ใหม่: UNIQUE(queueNo, queueType, origin, date)
--   เหตุผล: LAB_RECALL ต้องสร้าง DOCTOR queue ซ้ำ queueNo เดิมได้
--           (origin ต่างกัน: OPD vs LAB_RECALL จึงไม่ชน)
ALTER TABLE `Queue` DROP INDEX `Queue_queueNo_queueType_date_key`;
ALTER TABLE `Queue` ADD UNIQUE INDEX `Queue_queueNo_queueType_origin_date_key` (`queueNo`, `queueType`, `origin`, `date`);
