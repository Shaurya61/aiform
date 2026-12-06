import { relations, sql } from "drizzle-orm";
import type { FieldSettings, FieldType } from "@/lib/forms/fields";
import type { FormSettings, Theme } from "@/lib/forms/design";
import type { StoredInsights } from "@/lib/ai/insights-types";
import type { FollowUp } from "@/lib/forms/follow-ups";
import type { AskResult } from "@/lib/ai/ask-types";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";

export const EMBEDDING_DIMENSIONS = 768;

const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  image: text("image"),
  // Null for accounts that only sign in with Google.
  passwordHash: text("password_hash"),
  // Set once the user proves they own the address (email code or Google).
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const codePurpose = pgEnum("code_purpose", ["verify_email", "reset_password"]);

// One-time email codes. Only a hash is stored; one live code per email and purpose.
export const emailCodes = pgTable(
  "email_codes",
  {
    id: id(),
    email: text("email").notNull(),
    purpose: codePurpose("purpose").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("email_codes_email_purpose_idx").on(t.email, t.purpose)],
);

export const forms = pgTable(
  "forms",
  {
    id: id(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    published: boolean("published").notNull().default(false),
    // Parsed through themeSchema / formSettingsSchema on read, so missing keys get defaults.
    theme: jsonb("theme").$type<Partial<Theme>>().notNull().default({}),
    settings: jsonb("settings").$type<Partial<FormSettings>>().notNull().default({}),
    // Cached AI insights; regenerated on demand.
    insights: jsonb("insights").$type<StoredInsights | null>(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("forms_owner_idx").on(t.ownerId, t.createdAt)],
);

export const questions = pgTable(
  "questions",
  {
    id: id(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    // Validated against FIELD_TYPES in the app; plain text so new types need no migration.
    type: text("type").$type<FieldType>().notNull(),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    settings: jsonb("settings").$type<FieldSettings>().notNull().default({}),
    required: boolean("required").notNull().default(false),
    position: integer("position").notNull(),
  },
  (t) => [index("questions_form_idx").on(t.formId, t.position)],
);

export const embedStatus = pgEnum("embed_status", ["pending", "done", "failed"]);

export const responses = pgTable(
  "responses",
  {
    id: id(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    // Text answers flattened into one document; source for embedding and keyword search.
    content: text("content").notNull().default(""),
    search: tsvector("search").generatedAlwaysAs(sql`to_tsvector('english', content)`),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    embedStatus: embedStatus("embed_status").notNull().default("pending"),
    // AI follow-up questions asked after submitting, with their answers.
    followUps: jsonb("follow_ups").$type<FollowUp[]>().notNull().default([]),
    // When the response was sorted into themes; null means it still needs to be.
    taggedAt: timestamp("tagged_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("responses_form_idx").on(t.formId, t.submittedAt),
    index("responses_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
    index("responses_search_idx").using("gin", t.search),
  ],
);

export type { AnswerValue } from "@/lib/forms/fields";
import type { AnswerValue } from "@/lib/forms/fields";

export const answers = pgTable(
  "answers",
  {
    id: id(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    value: jsonb("value").$type<AnswerValue>().notNull(),
  },
  (t) => [uniqueIndex("answers_response_question_idx").on(t.responseId, t.questionId)],
);

// Recurring topics the AI found in a form's responses.
export const themes = pgTable(
  "themes",
  {
    id: id(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    detail: text("detail").notNull().default(""),
    position: integer("position").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("themes_form_idx").on(t.formId, t.position)],
);

// Which responses mention which themes. Theme numbers are counted from here.
export const responseThemes = pgTable(
  "response_themes",
  {
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    themeId: uuid("theme_id")
      .notNull()
      .references(() => themes.id, { onDelete: "cascade" }),
    sentiment: text("sentiment").$type<"positive" | "negative" | "neutral">().notNull(),
    // Exact excerpt showing the theme, or empty.
    quote: text("quote").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.responseId, t.themeId] }), index("response_themes_theme_idx").on(t.themeId)],
);

// Ask AI questions and answers, kept per form so people can revisit them.
export const askHistory = pgTable(
  "ask_history",
  {
    id: id(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    result: jsonb("result").$type<AskResult>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("ask_history_form_idx").on(t.formId, t.createdAt)],
);

// Request counters for rate limiting (see lib/rate-limit.ts). Keys hold hashes, not emails or IPs.
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limits_reset_idx").on(t.resetAt)],
);

export const usersRelations = relations(users, ({ many }) => ({ forms: many(forms) }));

export const formsRelations = relations(forms, ({ one, many }) => ({
  owner: one(users, { fields: [forms.ownerId], references: [users.id] }),
  questions: many(questions),
  responses: many(responses),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  form: one(forms, { fields: [questions.formId], references: [forms.id] }),
}));

export const responsesRelations = relations(responses, ({ one, many }) => ({
  form: one(forms, { fields: [responses.formId], references: [forms.id] }),
  answers: many(answers),
}));

export const answersRelations = relations(answers, ({ one }) => ({
  response: one(responses, { fields: [answers.responseId], references: [responses.id] }),
  question: one(questions, { fields: [answers.questionId], references: [questions.id] }),
}));

export type User = typeof users.$inferSelect;
export type Form = typeof forms.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Response = typeof responses.$inferSelect;
export type Answer = typeof answers.$inferSelect;
