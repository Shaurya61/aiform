"use client";

import { Check, Copy } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { removeForm, setFormPublished } from "../../actions";

export function PublishControls({ formId, published, url }: { formId: string; published: boolean; url: string }) {
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);

  function toggle() {
    startTransition(async () => {
      await setFormPublished(formId, !published);
      toast.success(published ? "Unpublished. The link no longer accepts responses." : "Published. Anyone with the link can respond.");
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mt-8 flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
      {published ? (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <a href={url} target="_blank" rel="noreferrer" className="truncate rounded-sm text-sm underline-offset-4 hover:underline">
              {url.replace(/^https?:\/\//, "")}
            </a>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copy}>
              {copied ? <Check /> : <Copy />}
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button variant="ghost" size="sm" onClick={toggle} isLoading={pending}>
              Unpublish
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="flex-1 text-sm text-muted-foreground">This form is a draft. Publish it to get a shareable link.</p>
          <Button size="sm" onClick={toggle} isLoading={pending}>
            Publish
          </Button>
        </>
      )}
    </div>
  );
}

export function DeleteFormButton({ formId, title }: { formId: string; title: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-3 text-destructive hover:bg-destructive/10 hover:text-destructive">
          Delete form
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogTitle>Delete “{title}”?</DialogTitle>
        <DialogDescription>The form and all of its responses will be permanently deleted.</DialogDescription>
        <DialogFooter className="mt-2 gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button variant="destructive" isLoading={pending} onClick={() => startTransition(() => removeForm(formId))}>
            Delete form
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
