"use client";

import { format, formatDistanceToNowStrict } from "date-fns";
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

/** "5 minutes ago", computed in the browser so server and client HTML match. */
export function RelativeTime({ date, className }: { date: string | Date; className?: string }) {
  const iso = new Date(date).toISOString();
  const [label, setLabel] = useState("");
  useEffect(() => {
    const update = () => setLabel(formatDistanceToNowStrict(new Date(iso), { addSuffix: true }));
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, [iso]);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {label}
    </time>
  );
}
