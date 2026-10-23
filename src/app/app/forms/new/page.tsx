import type { Metadata } from "next";
import { FormBuilder } from "../form-builder";

export const metadata: Metadata = { title: "New form" };

export default function NewFormPage() {
  return <FormBuilder />;
}
