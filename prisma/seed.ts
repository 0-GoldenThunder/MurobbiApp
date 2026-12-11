import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../lib/generated/prisma/client";
import { seedDemo } from "../lib/server/seed";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
seedDemo(prisma)
  .then((n) => console.log(`Seeded ${n} new rows.`))
  .finally(() => prisma.$disconnect());
