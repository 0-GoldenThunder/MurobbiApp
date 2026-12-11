-- CreateEnum
CREATE TYPE "StatusAbsensi" AS ENUM ('H', 'S', 'I', 'A', 'T');

-- CreateTable
CREATE TABLE "jenjang" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "jenjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kelas" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "jenjangId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "kelas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rombel" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "kelasId" UUID NOT NULL,
    "waliKelasUserId" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "rombel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "santri" (
    "id" UUID NOT NULL,
    "nis" TEXT NOT NULL,
    "namaLengkap" TEXT NOT NULL,
    "jenisKelamin" CHAR(1) NOT NULL,
    "rombelId" UUID NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "santri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jenis_sesi" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "jamMulai" CHAR(5) NOT NULL,
    "jamSelesai" CHAR(5) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "jenis_sesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi" (
    "id" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "jenisSesiId" UUID NOT NULL,
    "rombelId" UUID NOT NULL,
    "guruId" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "sesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi_alias" (
    "aliasId" UUID NOT NULL,
    "sesiId" UUID NOT NULL,

    CONSTRAINT "sesi_alias_pkey" PRIMARY KEY ("aliasId")
);

-- CreateTable
CREATE TABLE "absensi" (
    "id" UUID NOT NULL,
    "sesiId" UUID NOT NULL,
    "santriId" UUID NOT NULL,
    "status" "StatusAbsensi" NOT NULL,
    "keterangan" TEXT,
    "markedBy" TEXT NOT NULL,
    "markedAt" TIMESTAMPTZ(3) NOT NULL,
    "clientId" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "conflict" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "absensi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applied_write" (
    "idempotencyKey" UUID NOT NULL,
    "table" TEXT NOT NULL,
    "recordId" UUID NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applied_write_pkey" PRIMARY KEY ("idempotencyKey")
);

-- CreateTable
CREATE TABLE "change_log" (
    "seq" BIGSERIAL NOT NULL,
    "table" TEXT NOT NULL,
    "recordId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_log_pkey" PRIMARY KEY ("seq")
);

-- CreateIndex
CREATE UNIQUE INDEX "santri_nis_key" ON "santri"("nis");

-- CreateIndex
CREATE INDEX "santri_rombelId_idx" ON "santri"("rombelId");

-- CreateIndex
CREATE UNIQUE INDEX "sesi_tanggal_jenisSesiId_rombelId_key" ON "sesi"("tanggal", "jenisSesiId", "rombelId");

-- CreateIndex
CREATE INDEX "absensi_santriId_idx" ON "absensi"("santriId");

-- CreateIndex
CREATE UNIQUE INDEX "absensi_sesiId_santriId_key" ON "absensi"("sesiId", "santriId");

-- AddForeignKey
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_jenjangId_fkey" FOREIGN KEY ("jenjangId") REFERENCES "jenjang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rombel" ADD CONSTRAINT "rombel_kelasId_fkey" FOREIGN KEY ("kelasId") REFERENCES "kelas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "santri" ADD CONSTRAINT "santri_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_jenisSesiId_fkey" FOREIGN KEY ("jenisSesiId") REFERENCES "jenis_sesi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi_alias" ADD CONSTRAINT "sesi_alias_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "sesi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_sesiId_fkey" FOREIGN KEY ("sesiId") REFERENCES "sesi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_santriId_fkey" FOREIGN KEY ("santriId") REFERENCES "santri"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
