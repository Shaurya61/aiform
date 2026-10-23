import { cn } from "@/lib/utils";

export function StatusLabel({ published, className }: { published: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", published ? "text-foreground" : "text-muted-foreground", className)}>
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", published ? "bg-emerald-600" : "border border-muted-foreground/60")}
      />
      {published ? "Live" : "Draft"}
    </span>
  );
}
