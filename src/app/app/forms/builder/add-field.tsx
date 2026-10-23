"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { FIELD_ICONS } from "@/components/field-icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FIELD_GROUPS, FIELD_META, FIELD_TYPES, type FieldType } from "@/lib/forms/fields";

export function AddFieldButton({ onAdd, label = "Add question" }: { onAdd: (type: FieldType) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="lg" className="w-full border-dashed">
          <Plus />
          {label}
        </Button>
      </DialogTrigger>
      {/* Don't return focus to the trigger: the new field's label input takes it. */}
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle>Add a question</DialogTitle>
        <DialogDescription>Choose what kind of answer you want to collect.</DialogDescription>
        <div className="mt-2 space-y-5">
          {FIELD_GROUPS.map((group) => (
            <section key={group}>
              <h3 className="text-sm font-medium text-muted-foreground">{group}</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {FIELD_TYPES.filter((t) => FIELD_META[t].group === group).map((t) => {
                  const Icon = FIELD_ICONS[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        onAdd(t);
                        setOpen(false);
                      }}
                      className="flex items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:border-foreground/40 hover:bg-accent"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{FIELD_META[t].label}</span>
                        <span className="block text-xs text-muted-foreground">{FIELD_META[t].hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
