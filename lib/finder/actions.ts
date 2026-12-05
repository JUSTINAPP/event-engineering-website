"use server";

import { refresh } from "next/cache";
import { requireStaff } from "../admin/auth";

export type MadeShare = { ok: true; code: string } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * Make a share link. `requestId` is made once per "Make link", so a retry or a
 * double tap gives the same link (create_share() checks the rest).
 */
export async function makeShare(requestId: string, jobIds: number[], label: string, note: string): Promise<MadeShare> {
  const { db } = await requireStaff();
  if (!UUID.test(requestId) || !Array.isArray(jobIds) || !jobIds.every(Number.isSafeInteger)) return { ok: false, message: "Something went wrong. Please try again." };
  const { data, error } = await db.rpc("create_share", { request_id: requestId, label: String(label).slice(0, 80), note: String(note).slice(0, 1000), job_ids: jobIds });
  if (error) {
    // The database's own words for these two are written for people
    if (/Pick 1 to 3|Only jobs on the website/.test(error.message)) return { ok: false, message: `${error.message}.` };
    console.error("create_share:", error.message);
    return { ok: false, message: "Sorry, the link wasn't made. Please try again." };
  }
  refresh();
  return { ok: true, code: data as string };
}
