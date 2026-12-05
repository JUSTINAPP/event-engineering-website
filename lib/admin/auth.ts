import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { serverClient } from "../supabase/server";

/** The signed-in staff member and their database client, or null. */
export const getStaff = cache(async () => {
  const db = await serverClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: isStaff, error } = await db.rpc("is_staff");
  if (error) throw new Error(`is_staff: ${error.message}`);
  return isStaff === true ? { db, id: data.user.id, email: data.user.email ?? "" } : null;
});

/** Call this in every admin page and Server Action; anyone else goes to the login page. */
export async function requireStaff() {
  return (await getStaff()) ?? redirect("/admin/login/");
}

export type StaffDb = Awaited<ReturnType<typeof requireStaff>>["db"];
