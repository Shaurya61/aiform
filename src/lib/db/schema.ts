import { relations, sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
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
  createdAt: createdAt(),
});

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
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("forms_owner_idx").on(t.ownerId, t.createdAt)],
);

export const questionType = pgEnum("question_type", ["rating", "short_text", "long_text", "single_choice"]);

export const questions = pgTable(
  "questions",
  {
    id: id(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    type: questionType("type").notNull(),
    label: text("label").notNull(),
    // Choices for single_choice; unused for other types.
    options: jsonb("options").$type<string[]>().notNull().default([]),
    required: boolean("required").notNull().default(true),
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
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("responses_form_idx").on(t.formId, t.submittedAt),
    index("responses_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
    index("responses_search_idx").using("gin", t.search),
  ],
);

// Rating: number, text: string, single_choice: string.
export type AnswerValue = number | string;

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
