import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const orders = mysqlTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull().unique(),
  status: mysqlEnum("status", ["pending", "paid", "processing", "shipped", "delivered", "cancelled"]).default("pending").notNull(),
  shirtColor: varchar("shirtColor", { length: 32 }).notNull(),
  shirtSize: varchar("shirtSize", { length: 8 }).notNull(),

  // Front design
  designFileUrl: text("designFileUrl").notNull(),
  designScale: int("designScale").default(100),
  designPosXPct: int("designPosXPct").default(0),
  designPosYPct: int("designPosYPct").default(0),
  // Production dimensions for front (mm)
  designPrintWidthMm: int("designPrintWidthMm").default(0),
  designPrintHeightMm: int("designPrintHeightMm").default(0),
  designOffsetXMm: int("designOffsetXMm").default(0),
  designOffsetYMm: int("designOffsetYMm").default(0),

  // Back design
  hasBackPrint: int("hasBackPrint").default(0),
  backDesignFileUrl: text("backDesignFileUrl"),
  backDesignScale: int("backDesignScale").default(100),
  backDesignPosXPct: int("backDesignPosXPct").default(0),
  backDesignPosYPct: int("backDesignPosYPct").default(0),
  // Production dimensions for back (mm)
  backDesignPrintWidthMm: int("backDesignPrintWidthMm").default(0),
  backDesignPrintHeightMm: int("backDesignPrintHeightMm").default(0),
  backDesignOffsetXMm: int("backDesignOffsetXMm").default(0),
  backDesignOffsetYMm: int("backDesignOffsetYMm").default(0),

  customerName: varchar("customerName", { length: 255 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  deliveryPhone: varchar("deliveryPhone", { length: 32 }).notNull(),
  deliveryAddress: text("deliveryAddress").notNull(),
  deliveryCity: varchar("deliveryCity", { length: 128 }).notNull(),
  deliveryZip: varchar("deliveryZip", { length: 32 }).notNull(),
  deliveryCountry: varchar("deliveryCountry", { length: 128 }).notNull(),
  price: int("price").notNull(),
  currency: varchar("currency", { length: 3 }).default("HKD").notNull(),
  paymentMethod: varchar("paymentMethod", { length: 32 }),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  paymentStatus: mysqlEnum("paymentStatus", ["pending", "completed", "failed", "refunded"]).default("pending").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;
