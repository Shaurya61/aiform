"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createForm, deleteForm, setPublished, updateForm } from "@/lib/data/forms";
import { isUuid } from "@/lib/utils";
import { formSchema } from "@/lib/validators";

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
    id = (await createForm(user.id, parsed.data)).id;
    if (publish) await setPublished(user.id, id, true);
  }
  revalidatePath("/app");
  redirect(`/app/forms/${id}`);
}

export async function setFormPublished(formId: string, published: boolean) {
  const user = await requireUser();
  if (!isUuid(formId)) return;
  await setPublished(user.id, formId, published);
  revalidatePath(`/app/forms/${formId}`);
  revalidatePath("/app");
}

export async function removeForm(formId: string) {
  const user = await requireUser();
  if (isUuid(formId)) await deleteForm(user.id, formId);
  revalidatePath("/app");
  redirect("/app");
}
