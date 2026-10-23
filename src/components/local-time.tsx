"use client";

import { format } from "date-fns";
import { useEffect, useState } from "react";

/** Formats in the viewer's timezone. Renders the ISO date on the server to avoid a hydration mismatch. */
export function LocalTime({ date, className }: { date: Date; className?: string }) {
  const iso = date.toISOString();
  const [label, setLabel] = useState(iso.slice(0, 10));
  useEffect(() => setLabel(format(new Date(iso), "MMM d, yyyy 'at' h:mm a")), [iso]);
  return (
    <time dateTime={iso} className={className}>
      {label}
    </time>
  );
}
