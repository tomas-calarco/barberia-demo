-- CreateTable
CREATE TABLE "Intento" (
    "clave" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "hasta" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Intento_pkey" PRIMARY KEY ("clave")
);
