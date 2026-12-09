import { PrismaClient } from "@prisma/client";

// Una sola conexión a la base para todo el servidor
export const db = new PrismaClient();
