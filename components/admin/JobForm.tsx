"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { photoUploads, saveJob } from "@/lib/admin/actions";
import type { FieldName, FieldOptions, Job, PhotoRef, SaveState } from "@/lib/admin/job";
import { problem } from "@/lib/admin/signed-out";
import { TAG_FIELDS } from "@/lib/admin/tags";
import type { Img } from "@/lib/content/types";
import { JobField } from "./JobField";
import { PhotoPicker, type Photo } from "./PhotoPicker";
import { resize } from "./resize";
import { useSafetyNets, useUnsaved } from "./SafetyNets";

type Props = { job: Job | null; /** The latest change to it (audit_log.id) */ edit?: number; options: FieldOptions; photos: Img[]; /** From the old website */ imported?: boolean };

const SAVED_COVER = "saved-cover";

const thumb = (i: Img) => i.srcSet?.split(" ")[0] || i.src;

async function put(url: string, body: Blob) {
  const res = await fetch(url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
}

/**
 * Log a new job or edit one. Starts again from what's saved when `version` changes
 * (after saving, undo or restore), but never while there are unsaved changes.
 */
export function JobForm({ version = "new", ...props }: Props & { version?: string }) {
  const [dirty, setDirty] = useUnsaved();
  const [shown, setShown] = useState(version);
  const [added, setAdded] = useState(0);
  if (!dirty && shown !== version) setShown(version);
  return <Fields key={`${shown}-${added}`} {...props} dirty={dirty} setDirty={setDirty} onAdded={() => setAdded((n) => n + 1)} />;
}

/** Photos upload as soon as they're added, so saving is quick. */
function Fields({ job, edit = 0, options, photos: saved, imported, dirty, setDirty, onAdded }: Props & { dirty: boolean; setDirty: (dirty: boolean) => void; onAdded: () => void }) {
  const router = useRouter();
  const { toast, ask } = useSafetyNets();
  const edits = useRef(0);
  /** What it was when these fields were filled in, so saving can't wipe out anyone's newer changes */
  const seen = useRef(edit);
  /** So a new job is only added once, however often it's sent */
  const request = useRef("");
  const edited = () => {
    edits.current++;
    setDirty(true);
  };
  const [photos, setPhotos] = useState<Photo[]>(() => saved.map((i, n) => ({ key: `${n}-${i.src}`, url: thumb(i), ref: { src: i.src } })));
  // Imported jobs often have a cover that isn't one of the page's photos
  const [oldCover] = useState(() => (job?.featured_image && !saved.some((i) => i.src === job.featured_image!.src) ? job.featured_image : null));
  const [coverKey, setCoverKey] = useState<string | undefined>(() =>
    oldCover ? SAVED_COVER : photos.find((p) => "src" in p.ref! && p.ref.src === job?.featured_image?.src)?.key,
  );
  const [hasStart, setHasStart] = useState(!!job?.start_date);
  const [photoError, setPhotoError] = useState("");
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [pending, start] = useTransition();

  const uploading = photos.filter((p) => !p.ref).length;
  // The first photo is the cover until another is picked
  const cover = coverKey === SAVED_COVER && oldCover ? SAVED_COVER : (photos.find((p) => p.key === coverKey) ?? photos[0])?.key;

  async function addPhotos(files: File[]) {
    const added = files.map((file) => ({ file, key: crypto.randomUUID(), url: URL.createObjectURL(file) }));
    if (!added.length) return;
    edited();
    setPhotoError("");
    setPhotos((all) => [...all, ...added.map(({ key, url }) => ({ key, url }))]);
    const remove = (keys: string[]) => setPhotos((all) => all.filter((p) => !keys.includes(p.key)));
    try {
      const links = await photoUploads(added.length);
      // One at a time: phones run out of memory resizing several at once
      for (const [n, { file, key }] of added.entries()) {
        try {
          const [large, small] = [await resize(file, 2000), await resize(file, 800)];
          await Promise.all([put(links[n].large, large.blob), put(links[n].small, small.blob)]);
          const ref: PhotoRef = { upload: links[n].id, width: large.width, height: large.height };
          setPhotos((all) => all.map((p) => (p.key === key ? { ...p, ref } : p)));
        } catch (e) {
          console.error(e);
          remove([key]);
          setPhotoError(`${file.name} didn't upload. Try it again, or save it as a JPEG first.`);
        }
      }
    } catch (e) {
      console.error(e);
      remove(added.map((a) => a.key));
      setPhotoError(problem(e, "Those photos didn't upload. Please try again."));
    }
  }

  function save(data: FormData) {
    const saving = edits.current;
    start(async () => {
      const coverRef = cover === SAVED_COVER ? { src: oldCover!.src } : (photos.find((p) => p.key === cover)?.ref ?? null);
      const send = () =>
        saveJob(job?.id ?? null, data, photos.map((p) => p.ref!), coverRef, job ? { edit: seen.current } : { request: (request.current ||= crypto.randomUUID()) }).catch(
          (e): Awaited<ReturnType<typeof saveJob>> => ({ status: "error", message: problem(e) }),
        );
      let result = await send();
      if (result.newer) {
        const { changes, edit: latest } = result.newer;
        const text = "Saving yours puts back how these were. You can still find them in its history.";
        if (await ask({ title: "Someone changed this job while you were editing", text, details: changes, yes: "Save mine anyway", danger: true })) {
          seen.current = latest;
          result = await send();
        }
      }
      if (result.status !== "saved") {
        start(() => setState(result));
        return;
      }
      seen.current = result.undo ?? seen.current;
      toast({ message: result.message!, undo: result.undo });
      start(() => {
        setState({ status: "idle" });
        // Keep anything typed while it was saving
        if (edits.current === saving) setDirty(false);
        if (!job) {
          // Next.js keeps this page as it was, so clear it for the next new job
          onAdded();
          router.replace(`/admin/jobs/${result.id}/`);
        }
      });
    });
  }

  const detail = (name: FieldName) => (
    <div key={name}>
      <JobField field={name} value={name === "location" ? job?.places : job?.[name]} options={options} onEdit={edited} />
      {state.errors?.[name] && <span className="admin__error">{state.errors[name]}</span>}
    </div>
  );
  const field = (name: "title" | "start_date" | "end_date" | "year", label: string, input: ReactNode) => (
    <div>
      <label>
        {label}
        {input}
      </label>
      {state.errors?.[name] && <span className="admin__error">{state.errors[name]}</span>}
    </div>
  );

  return (
    <form
      className="admin__form"
      onChange={edited}
      onSubmit={(e) => {
        e.preventDefault();
        save(new FormData(e.currentTarget));
      }}
    >
      <section className="admin__card admin__form">
        <h2>Details</h2>
        {field("title", "Title", <input name="title" defaultValue={job?.title} required maxLength={200} />)}
        {imported && <p className="admin__help">This job came from the old website. Its page keeps the heading and text written there.</p>}
        {detail("client")}
        {detail("location")}
        {detail("types")}
        <div className="admin__gaps">
          {field(
            "start_date",
            "Start date",
            <input name="start_date" type="date" defaultValue={job?.start_date ?? ""} onChange={(e) => setHasStart(!!e.target.value)} />,
          )}
          {field("end_date", "End date", <input name="end_date" type="date" defaultValue={job?.end_date ?? ""} />)}
          {!hasStart && field("year", "Or just the year", <input name="year" inputMode="numeric" maxLength={4} defaultValue={job?.year ?? ""} />)}
        </div>
      </section>
      <section className="admin__card admin__form">
        <h2>Tags</h2>
        <div className="admin__gaps">{TAG_FIELDS.map(detail)}</div>
      </section>
      <section className="admin__card admin__form">
        <PhotoPicker
          photos={photos}
          setPhotos={(update) => {
            setPhotos(update);
            edited();
          }}
          cover={cover}
          setCover={setCoverKey}
          oldCover={oldCover && { key: SAVED_COVER, url: thumb(oldCover) }}
          onAdd={addPhotos}
        />
        {(photoError || state.errors?.photos) && (
          <p role="alert" className="admin__error">
            {photoError || state.errors?.photos}
          </p>
        )}
      </section>
      <div className="admin__save admin__savebar">
        <button type="submit" disabled={pending || uploading > 0}>
          {uploading ? `Uploading ${uploading} ${uploading === 1 ? "photo" : "photos"}…` : pending ? "Saving…" : "Save"}
        </button>
        <label className="admin__check">
          <input type="checkbox" role="switch" name="show_on_website" defaultChecked={job?.show_on_website} /> Show on website
        </label>
        <span role="status" className={state.message ? "admin__error" : "admin__help"}>
          {state.message ?? (dirty && !pending ? "Not saved yet" : "")}
        </span>
      </div>
    </form>
  );
}
