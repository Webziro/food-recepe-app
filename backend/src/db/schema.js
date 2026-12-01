import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  index,
} from "drizzle-orm/pg-core";

export const favoritesTable = pgTable("favorites", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  recipeId: integer("recipe_id").notNull(),
  title: text("title").notNull(),
  image: text("image"),
  cookTime: text("cook_time"),
  servings: text("servings"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const testerSessionsTable = pgTable(
  "tester_sessions",
  {
    id: serial("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    sessionId: text("session_id").notNull().unique(),
    date: text("date").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    lastPingAt: timestamp("last_ping_at", { withTimezone: true }).defaultNow().notNull(),
    durationMinutes: integer("duration_minutes").default(1).notNull(),
    isAuthenticated: boolean("is_authenticated").default(false).notNull(),
  },
  (table) => [
    index("tester_sessions_date_idx").on(table.date),
    index("tester_sessions_device_id_idx").on(table.deviceId),
  ]
);
