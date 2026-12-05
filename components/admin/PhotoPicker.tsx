"use client";

import { useState, type DragEvent } from "react";
import type { PhotoRef } from "@/lib/admin/job";

/** `ref` is missing until the photo has uploaded. */
export type Photo = { key: string; url: string; ref?: PhotoRef };

type Props = {
  photos: Photo[];
  setPhotos: (update: (all: Photo[]) => Photo[]) => void;
  cover?: string;
  setCover: (key: string) => void;
  oldCover: { key: string; url: string } | null;
  onAdd: (files: File[]) => void;
};

/** Add, reorder and remove photos, and pick the cover. Dragging works with a mouse; the arrows work everywhere. */
export function PhotoPicker({ photos, setPhotos, cover, setCover, oldCover, onAdd }: Props) {
  const [dragged, setDragged] = useState<string | null>(null);

  const move = (key: string, to: number) =>
    setPhotos((all) => {
      const from = all.findIndex((p) => p.key === key);
      if (from < 0 || to < 0 || to >= all.length || from === to) return all;
      const next = [...all];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  const isFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files") && !dragged;

  const coverChoice = (key: string) => (
    <label className="admin__check">
      <input type="radio" name="cover" checked={cover === key} onChange={() => setCover(key)} /> Cover
    </label>
  );

  return (
    <fieldset
      className="admin__photos"
      onDragOver={(e) => isFiles(e) && e.preventDefault()}
      onDrop={(e) => {
        if (!isFiles(e)) return;
        e.preventDefault();
        onAdd([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
      }}
    >
      <legend>
        <h2>Photos</h2>
      </legend>
      <label className="admin__drop">
        Add photos, or drag them here
        <input
          type="file"
          multiple
          // Naming these types makes iPhones convert their HEIC photos to JPEG
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            onAdd([...(e.target.files ?? [])]);
            // Lets the same photo be picked again after removing it
            e.target.value = "";
          }}
        />
      </label>
      <ol>
        {oldCover && (
          <li>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={oldCover.url} alt="Current cover" />
            {coverChoice(oldCover.key)}
          </li>
        )}
        {photos.map((p, i) => (
          <li
            key={p.key}
            draggable
            data-dragged={dragged === p.key || undefined}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              setDragged(p.key);
            }}
            onDragEnter={() => dragged && move(dragged, i)}
            onDragOver={(e) => dragged && e.preventDefault()}
            onDragEnd={() => setDragged(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Photo ${i + 1}`} loading="lazy" draggable={false} style={p.ref ? undefined : { opacity: 0.4 }} />
            {coverChoice(p.key)}
            <span>
              <button type="button" aria-label={`Move photo ${i + 1} earlier`} disabled={i === 0} onClick={() => move(p.key, i - 1)}>
                ←
              </button>
              <button type="button" aria-label={`Move photo ${i + 1} later`} disabled={i === photos.length - 1} onClick={() => move(p.key, i + 1)}>
                →
              </button>
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))}>
                ✕
              </button>
            </span>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}
