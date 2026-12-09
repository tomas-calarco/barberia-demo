-- CreateEnum
CREATE TYPE "EstadoTurno" AS ENUM ('reservado', 'atendido', 'no_vino', 'cancelado');

-- CreateEnum
CREATE TYPE "OrigenTurno" AS ENUM ('web', 'panel');

-- CreateTable
CREATE TABLE "Barbero" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "foto" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "usuario" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "esAdmin" BOOLEAN NOT NULL DEFAULT false,
    "debeCambiarContrasena" BOOLEAN NOT NULL DEFAULT true,
    "cuentaDemo" BOOLEAN NOT NULL DEFAULT false,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Barbero_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Servicio" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "precio" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Servicio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Horario" (
    "dia" INTEGER NOT NULL,
    "abre" INTEGER NOT NULL,
    "cierra" INTEGER NOT NULL,

    CONSTRAINT "Horario_pkey" PRIMARY KEY ("dia")
);

-- CreateTable
CREATE TABLE "Turno" (
    "id" SERIAL NOT NULL,
    "barberoId" INTEGER NOT NULL,
    "servicioId" INTEGER NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "precio" INTEGER NOT NULL,
    "clienteNombre" TEXT NOT NULL,
    "clienteCelular" TEXT,
    "clienteMail" TEXT,
    "estado" "EstadoTurno" NOT NULL DEFAULT 'reservado',
    "origen" "OrigenTurno" NOT NULL DEFAULT 'web',
    "asignadoAlAzar" BOOLEAN NOT NULL DEFAULT false,
    "codigo" TEXT NOT NULL,
    "ocupa" BOOLEAN DEFAULT true,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Turno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bloqueo" (
    "id" SERIAL NOT NULL,
    "barberoId" INTEGER NOT NULL,
    "desde" TIMESTAMP(3) NOT NULL,
    "hasta" TIMESTAMP(3) NOT NULL,
    "motivo" TEXT,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bloqueo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Barbero_usuario_key" ON "Barbero"("usuario");

-- CreateIndex
CREATE UNIQUE INDEX "Turno_codigo_key" ON "Turno"("codigo");

-- CreateIndex
CREATE INDEX "Turno_inicio_idx" ON "Turno"("inicio");

-- CreateIndex
CREATE UNIQUE INDEX "Turno_barberoId_inicio_ocupa_key" ON "Turno"("barberoId", "inicio", "ocupa");

-- CreateIndex
CREATE INDEX "Bloqueo_barberoId_desde_idx" ON "Bloqueo"("barberoId", "desde");

-- AddForeignKey
ALTER TABLE "Turno" ADD CONSTRAINT "Turno_barberoId_fkey" FOREIGN KEY ("barberoId") REFERENCES "Barbero"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Turno" ADD CONSTRAINT "Turno_servicioId_fkey" FOREIGN KEY ("servicioId") REFERENCES "Servicio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bloqueo" ADD CONSTRAINT "Bloqueo_barberoId_fkey" FOREIGN KEY ("barberoId") REFERENCES "Barbero"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
