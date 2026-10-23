import { isInput, type AnswerValue, type Field } from "./fields";

type ResponseAnswers = { answers: { questionId: string; value: AnswerValue }[] }[];

/**
 * Exact aggregates per field, as plain text for an LLM prompt. Retrieval only
 * sees a sample of responses, so counts and averages must come from here.
 */
export function statsDigest(fields: Field[], responses: ResponseAnswers): string {
  const lines = [`Total responses: ${responses.length}`];
  for (const f of fields.filter((x) => isInput(x.type))) {
    const values = responses.flatMap((r) => r.answers.filter((a) => a.questionId === f.id).map((a) => a.value));
    const head = `- "${f.label}" (${f.type}, ${values.length} answered)`;
    if (values.length === 0) {
      lines.push(`${head}: no answers`);
      continue;
    }
    switch (f.type) {
      case "rating":
      case "scale":
      case "number": {
        const nums = values as number[];
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        const dist = Object.entries(nums.reduce<Record<string, number>>((m, v) => ((m[v] = (m[v] ?? 0) + 1), m), {}))
          .map(([k, c]) => `${k}: ${c}`)
          .join(", ");
        let extra = "";
        if (f.type === "scale" && f.settings.min === 0 && f.settings.max === 10) {
          const nps = Math.round(((nums.filter((v) => v >= 9).length - nums.filter((v) => v <= 6).length) / nums.length) * 100);
          extra = `, NPS ${nps}`;
        }
        lines.push(`${head}: average ${avg.toFixed(2)}${extra}; distribution {${dist}}`);
        break;
      }
      case "single_choice":
      case "dropdown":
      case "yes_no":
      case "multi_choice": {
        const opts = f.type === "yes_no" ? ["Yes", "No"] : f.settings.options;
        const flat = values.flatMap((v) => (Array.isArray(v) ? v : [String(v)]));
        lines.push(`${head}: ${opts.map((o) => `${o}: ${flat.filter((v) => v === o).length}`).join(", ")}`);
        break;
      }
      case "ranking": {
        const avg = f.settings.options.map((o) => {
          const pos = (values as string[][]).map((v) => v.indexOf(o) + 1).filter((p) => p > 0);
          return `${o}: avg position ${(pos.reduce((a, b) => a + b, 0) / (pos.length || 1)).toFixed(1)}`;
        });
        lines.push(`${head}: ${avg.join(", ")}`);
        break;
      }
      default:
        lines.push(`${head}: free text (see individual responses)`);
    }
  }
  return lines.join("\n");
}
