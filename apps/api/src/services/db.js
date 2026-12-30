import { PrismaPg } from "@prisma/adapter-pg";
import prismaClient from "@prisma/client";
import { config } from "../config.js";

const { PrismaClient } = prismaClient;

export const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
