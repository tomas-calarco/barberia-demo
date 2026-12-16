-- CreateEnum
CREATE TYPE "CanalCharla" AS ENUM ('simulador', 'whatsapp');

-- CreateEnum
CREATE TYPE "EstadoCharla" AS ENUM ('bot', 'derivada', 'humano');

-- CreateEnum
CREATE TYPE "AutorMensaje" AS ENUM ('cliente', 'bot', 'barbero', 'sistema');

-- CreateTable
CREATE TABLE "InfoBot" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "bienvenida" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "mediosPago" TEXT NOT NULL,
    "politicas" TEXT NOT NULL,
    "faq" TEXT NOT NULL,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InfoBot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Charla" (
    "id" SERIAL NOT NULL,
    "canal" "CanalCharla" NOT NULL DEFAULT 'simulador',
    "contacto" TEXT NOT NULL,
    "nombre" TEXT,
    "celular" TEXT,
    "estado" "EstadoCharla" NOT NULL DEFAULT 'bot',
    "atiendeId" INTEGER,
    "noLeidos" INTEGER NOT NULL DEFAULT 0,
    "ultimoMensaje" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Charla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mensaje" (
    "id" SERIAL NOT NULL,
    "charlaId" INTEGER NOT NULL,
    "autor" "AutorMensaje" NOT NULL,
    "barberoId" INTEGER,
    "texto" TEXT NOT NULL,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mensaje_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Charla_ultimoMensaje_idx" ON "Charla"("ultimoMensaje");

-- CreateIndex
CREATE UNIQUE INDEX "Charla_canal_contacto_key" ON "Charla"("canal", "contacto");

-- CreateIndex
CREATE INDEX "Mensaje_charlaId_creado_idx" ON "Mensaje"("charlaId", "creado");

-- AddForeignKey
ALTER TABLE "Charla" ADD CONSTRAINT "Charla_atiendeId_fkey" FOREIGN KEY ("atiendeId") REFERENCES "Barbero"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mensaje" ADD CONSTRAINT "Mensaje_charlaId_fkey" FOREIGN KEY ("charlaId") REFERENCES "Charla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mensaje" ADD CONSTRAINT "Mensaje_barberoId_fkey" FOREIGN KEY ("barberoId") REFERENCES "Barbero"("id") ON DELETE SET NULL ON UPDATE CASCADE;

