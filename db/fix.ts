import { getDb } from "../api/queries/connection";
import { sql } from "drizzle-orm";

async function fix() {
  const db = getDb();
  try {
    await db.execute(sql`DROP TABLE IF EXISTS orders`);
    console.log("Dropped orders table");
  } catch (e) {
    console.log("No orders table to drop");
  }
}

fix();
