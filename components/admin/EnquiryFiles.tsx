"use client";

import { useState, useTransition } from "react";
import { attachFiles, fileUploads } from "@/lib/admin/enquiry-actions";
import type { StaffFile } from "@/lib/admin/enquiries";
import { problem } from "@/lib/admin/signed-out";
import { moveToBin } from "@/lib/admin/undo";
import { fileType } from "@/lib/forms/files";
import { useSafetyNets } from "./SafetyNets";
import { failed } from "./useEnquiries";

/** The customer's drawings, and files staff have added. */
export function EnquiryFiles({ id, sent, added }: { id: string; sent: string[]; added: StaffFile[] }) {
  const { toast } = useSafetyNets();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const upload = (files: File[]) =>
    start(async () => {
      setError("");
      try {
        const up = await fileUploads(files.map(({ name, size }) => ({ name, size })));
        if ("problem" in up) return setError(up.problem);
        await Promise.all(
          up.links.map(async ({ url }, i) => {
            const res = await fetch(url, { method: "PUT", headers: { "content-type": fileType(files[i].name)! }, body: files[i] });
            if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
          }),
        );
        toast(await attachFiles(id, up.links.map(({ path }, i) => ({ path, name: files[i].name }))));
      } catch (e) {
        console.error(e);
        setError(problem(e, "Those files didn't upload. Please try again."));
      }
    });

  return (
    <section className="admin__files">
      <h2>Files</h2>
      <ul>
        {sent.map((f, n) => (
          <li key={f}>
            <a href={`/admin/enquiries/${id}/files/${n}/`} target="_blank">
              {f.split("/").pop()}
            </a>{" "}
            <small>from the customer</small>
          </li>
        ))}
        {added.map((f) => (
          <li key={f.id}>
            <a href={`/admin/enquiries/files/${f.id}/`} target="_blank">
              {f.name}
            </a>
            <button type="button" className="admin__link" aria-label={`Move ${f.name} to the bin`} disabled={pending} onClick={() => start(async () => toast(await moveToBin("enquiry_files", String(f.id)).catch(failed)))}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      <label className="admin__drop">
        {pending ? "Uploading…" : "Add drawings or site plans"}
        <input
          type="file"
          multiple
          accept=".pdf,.dwg,image/*"
          disabled={pending}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) upload(files);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="admin__error">
          {error}
        </p>
      )}
    </section>
  );
}
