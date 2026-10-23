import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { iterateResponses } from "@/lib/data/responses";
import { answerToText, isInput } from "@/lib/forms/fields";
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

  const fields = form.fields.filter((f) => isInput(f.type));
  const line = (row: unknown[]) => row.map(cell).join(",") + "\r\n";
  const encoder = new TextEncoder();

  // Stream in batches so memory stays flat however many responses there are.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode("﻿" + line(["Submitted at", ...fields.map((f) => f.label)])));
        for await (const batch of iterateResponses(form.id)) {
          const chunk = batch
            .map((r) => {
              const byField = new Map(r.answers.map((a) => [a.questionId, a.value]));
              return line([r.submittedAt.toISOString(), ...fields.map((f) => (byField.has(f.id) ? answerToText(f, byField.get(f.id)!) : ""))]);
            })
            .join("");
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  const filename = form.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "responses";
  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
