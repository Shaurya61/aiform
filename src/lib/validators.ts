import { z } from "zod";
import { formSettingsSchema, themeSchema } from "@/lib/forms/design";
import { fieldSchema, isInput, type FieldInput } from "@/lib/forms/fields";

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

export const formSchema = z
  .object({
    title: z.string().trim().min(1, "Give your form a title").max(200),
    description: z.string().trim().max(2000).default(""),
    fields: z.array(fieldSchema).max(100, "Forms can have up to 100 fields"),
    theme: themeSchema.default({}),
    settings: formSettingsSchema.default({}),
  })
  .refine((f) => f.fields.some((x) => isInput(x.type)), { message: "Add at least one question", path: ["fields"] });

export type FormInput = z.infer<typeof formSchema> & { fields: FieldInput[] };

export const emailOnlySchema = z.object({ email });

export const codeSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const resetPasswordSchema = codeSchema.extend({
  password: z.string().min(8, "Use at least 8 characters").max(200),
});
