"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { countForms, createForm, deleteForm, setPublished, updateForm } from "@/lib/data/forms";
import { FREE_PLAN, PlanLimitError, formLimitMessage } from "@/lib/plans";
import { isUuid } from "@/lib/utils";
import { formSchema, type FormInput } from "@/lib/validators";
import { AIError } from "@/lib/ai/gemini";
import { askResponses, type AskResult } from "@/lib/ai/ask";
import { generateForm } from "@/lib/ai/generate-form";
import { generateInsights } from "@/lib/ai/insights";
import { deleteAsk, saveAsk } from "@/lib/data/ask-history";

export type SaveFormResult = { error: string; path?: (string | number)[] };

/** Creates (formId null) or updates a form. `publish` only applies on create; edits keep the current status. */
export async function saveForm(formId: string | null, raw: unknown, publish = false): Promise<SaveFormResult> {
  const user = await requireUser();
  if (formId && !isUuid(formId)) return { error: "This form no longer exists." };
  const parsed = formSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, path: issue.path };
  }

  let id = formId;
  if (formId) {
    if (!(await updateForm(user.id, formId, parsed.data))) return { error: "This form no longer exists." };
  } else {
    try {
      id = (await createForm(user.id, parsed.data)).id;
    } catch (error) {
      if (error instanceof PlanLimitError) return { error: error.message };
      throw error;
    }
    if (publish) await setPublished(user.id, id, true);
  }
  revalidatePath("/app", "layout");
  redirect(`/app/forms/${id}`);
}

export async function setFormPublished(formId: string, published: boolean) {
  const user = await requireUser();
  if (!isUuid(formId)) return;
  await setPublished(user.id, formId, published);
  revalidatePath(`/app/forms/${formId}`);
  revalidatePath("/app", "layout");
}

export async function removeForm(formId: string) {
  const user = await requireUser();
  if (isUuid(formId)) await deleteForm(user.id, formId);
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function generateFormAction(request: string): Promise<{ form: FormInput } | { error: string }> {
  const user = await requireUser();
  // Don't spend an AI call on a form that couldn't be saved.
  if ((await countForms(user.id)) >= FREE_PLAN.maxForms) return { error: formLimitMessage };
  const prompt = request.trim().slice(0, 2000);
  if (prompt.length < 8) return { error: "Describe the form in a few more words." };
  try {
    return { form: await generateForm(prompt) };
  } catch (error) {
    if (error instanceof AIError) return { error: error.message };
    throw error;
  }
}

export async function askAction(formId: string, question: string): Promise<(AskResult & { id: string }) | { error: string }> {
  const user = await requireUser();
  const q = question.trim().slice(0, 500);
  if (!isUuid(formId)) return { error: "This form no longer exists." };
  if (q.length < 3) return { error: "Ask a full question." };
  try {
    const result = await askResponses(user.id, formId, q);
    if (!result) return { error: "This form no longer exists." };
    const saved = await saveAsk(user.id, formId, q, result);
    return { ...result, id: saved.id };
  } catch (error) {
    if (error instanceof AIError) return { error: error.message };
    throw error;
  }
}

export async function refreshInsightsAction(formId: string): Promise<{ ok: true } | { error: string }> {
  const user = await requireUser();
  if (!isUuid(formId)) return { error: "This form no longer exists." };
  try {
    const result = await generateInsights(user.id, formId);
    if (!result) return { error: "Collect a few responses first." };
    revalidatePath(`/app/forms/${formId}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof AIError) return { error: error.message };
    throw error;
  }
}

export async function deleteAskAction(id: string) {
  const user = await requireUser();
  if (isUuid(id)) await deleteAsk(user.id, id);
}
