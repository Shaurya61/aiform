import { z } from "zod";

const email = z.string().trim().toLowerCase().email();

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

export const questionSchema = z
  .object({
    // Present when editing an existing question; keeps its answers attached.
    id: z.string().uuid().optional(),
    type: z.enum(["rating", "short_text", "long_text", "single_choice"]),
    label: z.string().trim().min(1).max(300),
    options: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
    required: z.boolean().default(true),
  })
  .refine((q) => q.type !== "single_choice" || q.options.length >= 2, {
    message: "Add at least two choices",
    path: ["options"],
  });

export const formSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(""),
  questions: z.array(questionSchema).min(1, "Add at least one question").max(50),
});

export type QuestionInput = z.infer<typeof questionSchema>;
export type FormInput = z.infer<typeof formSchema>;
