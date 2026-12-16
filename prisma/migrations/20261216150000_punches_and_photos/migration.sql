-- CreateTable
CREATE TABLE "attendance_punches" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "inAt" TIMESTAMP(3) NOT NULL,
    "outAt" TIMESTAMP(3),
    "source" "AttendanceSource" NOT NULL DEFAULT 'WEB',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "outLatitude" DOUBLE PRECISION,
    "outLongitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_punches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_photos" (
    "employeeId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_photos_pkey" PRIMARY KEY ("employeeId")
);

-- CreateIndex
CREATE INDEX "attendance_punches_attendanceId_idx" ON "attendance_punches"("attendanceId");

-- CreateIndex
CREATE INDEX "attendance_punches_employeeId_inAt_idx" ON "attendance_punches"("employeeId", "inAt");

-- AddForeignKey
ALTER TABLE "attendance_punches" ADD CONSTRAINT "attendance_punches_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_punches" ADD CONSTRAINT "attendance_punches_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_photos" ADD CONSTRAINT "employee_photos_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing check-in becomes the day's first session
INSERT INTO "attendance_punches" ("id", "attendanceId", "employeeId", "inAt", "outAt", "source", "latitude", "longitude")
SELECT 'bf' || md5("id"), "id", "employeeId", "checkIn", "checkOut", "source", "latitude", "longitude"
FROM "attendance" WHERE "checkIn" IS NOT NULL;
