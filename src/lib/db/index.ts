import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

declare global {
  var _pgPool: Pool | undefined;
}

// Pool (WebSocket) driver rather than HTTP so submissions can use transactions.
// The pool connects lazily on first query; reused across hot reloads in dev.
const pool = (globalThis._pgPool ??= new Pool({ connectionString: process.env.DATABASE_URL }));

export const db = drizzle({ client: pool, schema });
export { schema };
