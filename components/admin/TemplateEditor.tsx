"use client";

import { useState, useTransition } from "react";
import type { Template } from "@/lib/admin/enquiries";
import { saveTemplate } from "@/lib/admin/enquiry-actions";
import { BinButton } from "./RecordButtons";
import { useSafetyNets, useUnsaved } from "./SafetyNets";
import { failed } from "./useEnquiries";

/** Edit a reply template, or add one. */
export function TemplateEditor({ template }: { template: Template | null }) {
  const { toast } = useSafetyNets();
  const [dirty, setDirty] = useUnsaved();
  const [pending, start] = useTransition();
  // Shows someone else's changes, but never over what you're typing
  const version = `${template?.name}\n${template?.body}`;
  const [shown, setShown] = useState(version);
  if (!dirty && shown !== version) setShown(version);
  return (
    <form
      key={shown}
      className="admin__card admin__form"
      onChange={() => setDirty(true)}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        start(async () => {
          const result = await saveTemplate(template?.id ?? null, String(data.get("name")), String(data.get("body")), shown).catch(failed);
          toast(result);
          if (!result.ok) return;
          setDirty(false);
          if (!template) form.reset();
        });
      }}
    >
      <label>
        Name
        <input name="name" required maxLength={80} defaultValue={template?.name} />
      </label>
      <label>
        Reply
        <textarea name="body" required rows={template ? 8 : 4} maxLength={5000} defaultValue={template?.body} />
      </label>
      <div className="admin__save">
        <button type="submit" disabled={pending || !dirty}>
          {pending ? "Saving…" : template ? "Save" : "Add template"}
        </button>
        {template && (
          <>
            <button
              type="button"
              className="admin__quiet"
              onClick={async () => {
                const copied = await navigator.clipboard.writeText(template.body).then(() => true, () => false);
                toast({ message: copied ? "Copied." : "Your browser wouldn't copy it.", ok: copied });
              }}
            >
              Copy
            </button>
            <BinButton table="reply_templates" id={String(template.id)} name={template.name} />
          </>
        )}
      </div>
    </form>
  );
}
