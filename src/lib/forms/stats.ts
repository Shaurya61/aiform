import { npsFrom, numericStats, type FormAggregates } from "@/lib/data/aggregates";
import { isInput, type Field } from "./fields";

/**
 * Exact aggregates per field, as plain text for an LLM prompt. Retrieval only
 * sees a sample of responses, so counts and averages must come from here.
 */
export function statsDigest(fields: Field[], agg: FormAggregates): string {
  const lines = [`Total responses: ${agg.total}`];
  for (const f of fields.filter((x) => isInput(x.type))) {
    const a = agg.fields.get(f.id);
    const head = `- "${f.label}" (${f.type}, ${a?.answered ?? 0} answered)`;
    if (!a || a.answered === 0) {
      lines.push(`${head}: no answers`);
      continue;
    }
    switch (f.type) {
      case "rating":
      case "scale":
      case "number": {
        const s = numericStats(a);
        const dist = a.distribution
          .sort((x, y) => Number(x.value) - Number(y.value))
          .map((d) => `${d.value}: ${d.count}`)
          .join(", ");
        const nps = f.type === "scale" && f.settings.min === 0 && f.settings.max === 10 ? `, NPS ${npsFrom(a)}` : "";
        lines.push(`${head}: average ${s?.avg.toFixed(2)}${nps}; distribution {${dist}}`);
        break;
      }
      case "single_choice":
      case "dropdown":
      case "yes_no": {
        const opts = f.type === "yes_no" ? ["Yes", "No"] : f.settings.options;
        lines.push(`${head}: ${opts.map((o) => `${o}: ${a.distribution.find((d) => d.value === o)?.count ?? 0}`).join(", ")}`);
        break;
      }
      case "multi_choice":
        lines.push(`${head}: ${f.settings.options.map((o) => `${o}: ${a.picks.find((d) => d.value === o)?.count ?? 0}`).join(", ")}`);
        break;
      case "ranking":
        lines.push(
          `${head}: ${[...a.rankAverages]
            .sort((x, y) => x.avg - y.avg)
            .map((r) => `${r.value}: avg position ${r.avg.toFixed(1)}`)
            .join(", ")}`,
        );
        break;
      default:
        lines.push(`${head}: free text (see individual responses)`);
    }
  }
  return lines.join("\n");
}
