/**
 * Project Finder shares (docs/stage-2.md). The rules are in the database
 * (20261206000001_shares.sql): these only call its functions.
 */
import "server-only";
import type { Img } from "../content";
import type { StaffDb } from "../admin/auth";
import { serverClient } from "../supabase/server";
import { supabasePublicConfig } from "../supabase/config";

export type SharedJob = { title: string; excerpt: string; path: string; image: Img | null };
export type SharePage = { note: string; jobs: SharedJob[] };

export type SentShare = {
  id: number;
  code: string;
  label: string;
  note: string;
  created_at: string;
  created_by: string | null;
  jobs: string[];
  opens: number;
  first_opened_at: string | null;
  last_opened_at: string | null;
};

/** A share's 32-character code: anything else can't be one. */
export const isShareCode = (code: string) => /^[0-9a-f]{32}$/.test(code);

/** What /share/<code>/ shows, or null if there's no such share or it was withdrawn. */
export async function sharePage(code: string): Promise<SharePage | null> {
  if (!isShareCode(code) || !supabasePublicConfig()) return null;
  const db = await serverClient();
  const { data, error } = await db.rpc("share_page", { code });
  if (error) throw new Error(`share_page: ${error.message}`);
  return (data as SharePage | null) ?? null;
}

/** The finder's list of links that were sent, newest first. */
export async function listShares(db: StaffDb): Promise<SentShare[]> {
  const { data, error } = await db.rpc("list_shares", { max_rows: 50 });
  if (error) throw new Error(`list_shares: ${error.message}`);
  return data as SentShare[];
}
