import { eq, desc } from "drizzle-orm";
import * as schema from "@db/schema";
import type { InsertOrder } from "@db/schema";
import { getDb } from "./connection";

export async function createOrder(data: InsertOrder) {
  const result = await getDb().insert(schema.orders).values(data);
  return result;
}

export async function getOrderById(id: number) {
  const rows = await getDb()
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id))
    .limit(1);
  return rows.at(0);
}

export async function getOrderByNumber(orderNumber: string) {
  const rows = await getDb()
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNumber))
    .limit(1);
  return rows.at(0);
}

export async function listOrders() {
  return getDb()
    .select()
    .from(schema.orders)
    .orderBy(desc(schema.orders.createdAt));
}

export async function updateOrderStatus(id: number, status: string) {
  return getDb()
    .update(schema.orders)
    .set({ status: status as any })
    .where(eq(schema.orders.id, id));
}
