import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// .env is in the repo root. In Docker there is none and Compose sets the vars
config({ path: "../.env", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // prisma's env() throws without DATABASE_URL, and generate runs without it
    url: process.env.DATABASE_URL,
  },
});
