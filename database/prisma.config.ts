import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// The repo-wide .env sits one level up; Prisma runs from this directory. In
// Docker there is none, and Compose sets the variables instead.
config({ path: "../.env", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Not Prisma's env(), which throws when generate runs without a .env.
    url: process.env.DATABASE_URL,
  },
});
