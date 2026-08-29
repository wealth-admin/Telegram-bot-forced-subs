import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const botSettingsTable = pgTable("bot_settings", {
  id: serial("id").primaryKey(),
  gateChannel: text("gate_channel"),
  gateJoinLink: text("gate_join_link"),
  gatePromptText: text("gate_prompt_text"),
  sourceChannel: text("source_channel"),
  sourceChannelLink: text("source_channel_link"),
  passwordHash: text("password_hash"),
  passwordSalt: text("password_salt"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const videoLinksTable = pgTable("video_links", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  title: text("title").notNull(),
  sourceMessageId: integer("source_message_id").notNull(),
  sourceChannel: text("source_channel").notNull(),
  botLink: text("bot_link").notNull(),
  unlocks: integer("unlocks").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type BotSettings = typeof botSettingsTable.$inferSelect;
export type VideoLink = typeof videoLinksTable.$inferSelect;