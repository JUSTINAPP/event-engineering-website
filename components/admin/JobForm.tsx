"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { photoUploads, saveJob } from "@/lib/admin/actions";
import type { Job, PhotoRef, SaveState } from "@/lib/admin/job";
import type { Img } from "@/lib/content/types";
import { PhotoPicker, type Photo } from "./PhotoPicker";
import { resize } from "./resize";
import { TypeChecks } from "./TypeChecks";

type Props = { job: Job | null; photos: Img[]; /** From the old website */ imported?: boolean; justAdded?: boolean };

const SAVED_COVER = "saved-cover";

const thumb = (i: Img) => i.srcSet?.split(" ")[0] || i.src;

async function put(url: string, body: Blob) {
  const res = await fetch(url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
}

/** Log a new job or edit one. Photos upload as soon as they're added, so saving is quick. */
export function JobForm({ job, photos: saved, imported, justAdded }: Props) {
  const router = useRouter();
  const [photos, setPhotos] = useState<Photo[]>(() => saved.map((i, n) => ({ key: `${n}-${i.src}`, url: thumb(i), ref: { src: i.src } })));
  // Imported jobs often have a cover that isn't one of the page's photos
  const [oldCover, setOldCover] = useState(() => (job?.featured_image && !saved.some((i) => i.src === job.featured_image!.src) ? job.featured_image : null));
  const [coverKey, setCoverKey] = useState<string | undefined>(() =>
    oldCover ? SAVED_COVER : photos.find((p) => "src" in p.ref! && p.ref.src === job?.featured_image?.src)?.key,
  );
  const [hasStart, setHasStart] = useState(!!job?.start_date);
  const [photoError, setPhotoError] = useState("");
  const [state, setState] = useState<SaveState>(justAdded ? { status: "saved", message: "Saved." } : { status: "idle" });
  const [pending, start] = useTransition();

  const uploading = photos.filter((p) => !p.ref).length;
  // The first photo is the cover until another is picked
  const cover = coverKey === SAVED_COVER && oldCover ? SAVED_COVER : (photos.find((p) => p.key === coverKey) ?? photos[0])?.key;

  async function addPhotos(files: File[]) {
    const added = files.map((file) => ({ file, key: crypto.randomUUID(), url: URL.createObjectURL(file) }));
    if (!added.length) return;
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
      setPhotoError("Those photos didn't upload. Please try again.");
    }
  }

  function save(data: FormData) {
    start(async () => {
      const coverRef = cover === SAVED_COVER ? { src: oldCover!.src } : (photos.find((p) => p.key === cover)?.ref ?? null);
      const result = await saveJob(job?.id ?? null, data, photos.map((p) => p.ref!), coverRef).catch(
        (): Awaited<ReturnType<typeof saveJob>> => ({ status: "error", message: "Sorry, that didn't save. Please try again." }),
      );
      if (result.status === "saved" && !job) {
        router.replace(`/admin/jobs/${result.id}/?added`);
        return;
      }
      start(() => {
        setState(result);
        if (result.status === "saved" && cover !== SAVED_COVER) setOldCover(null);
      });
    });
  }

  const field = (name: "title" | "client" | "location" | "start_date" | "end_date" | "year", label: string, input: ReactNode) => (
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
      onSubmit={(e) => {
        e.preventDefault();
        save(new FormData(e.currentTarget));
      }}
    >
      {field("title", "Title", <input name="title" defaultValue={job?.title} required maxLength={200} />)}
      {imported && <p className="admin__help">This job came from the old website. Its page keeps the heading and text written there.</p>}
      {field("client", "Client", <input name="client" defaultValue={job?.client ?? ""} maxLength={200} />)}
      {field("location", "Location", <input name="location" defaultValue={job?.location ?? ""} maxLength={200} />)}
      <TypeChecks value={job?.types} />
      <div className="admin__gaps">
        {field(
          "start_date",
          "Start date",
          <input name="start_date" type="date" defaultValue={job?.start_date ?? ""} onChange={(e) => setHasStart(!!e.target.value)} />,
        )}
        {field("end_date", "End date", <input name="end_date" type="date" defaultValue={job?.end_date ?? ""} />)}
        {!hasStart && field("year", "Or just the year", <input name="year" inputMode="numeric" maxLength={4} defaultValue={job?.year ?? ""} />)}
      </div>

      <PhotoPicker
        photos={photos}
        setPhotos={setPhotos}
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

      <label className="admin__switch">
        <input type="checkbox" role="switch" name="show_on_website" defaultChecked={job?.show_on_website} /> Show on website
      </label>
      <div className="admin__save">
        <button type="submit" disabled={pending || uploading > 0}>
          {uploading ? `Uploading ${uploading} ${uploading === 1 ? "photo" : "photos"}…` : pending ? "Saving…" : "Save"}
        </button>
        <span role="status">{state.message}</span>
        {job?.show_on_website && (
          <a href={job.path} target="_blank">
            View page
          </a>
        )}
      </div>
    </form>
  );
}
