import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { listResponses } from "@/lib/data/responses";
import { isUuid } from "@/lib/utils";

function cell(value: unknown) {
  const s = value === undefined || value === null ? "" : String(value);
  // Quote everything; neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const form = isUuid(params.id) ? await getOwnedForm(user.id, params.id) : null;
  if (!form) return new NextResponse("Not found", { status: 404 });

  const responses = await listResponses(user.id, form.id);
  const header = ["Submitted at", ...form.questions.map((q) => q.label)];
  const rows = responses.map((r) => {
    const byQuestion = new Map(r.answers.map((a) => [a.questionId, a.value]));
    return [r.submittedAt.toISOString(), ...form.questions.map((q) => byQuestion.get(q.id))];
  });
  const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const filename = form.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "responses";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
