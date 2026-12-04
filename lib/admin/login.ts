"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { serverClient } from "../supabase/server";

export type LoginState = { message?: string; error?: string };

export async function sendLink(_prev: LoginState, data: FormData): Promise<LoginState> {
  const email = String(data.get("email") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Please enter a valid email address." };
  const db = await serverClient();
  const { error } = await db.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${(await headers()).get("origin")}/admin/auth/confirm/` },
  });
  // The reply is the same either way, so it doesn't reveal who has a login.
  if (error) console.error("Sign-in link:", error.message);
  return { message: "If that address has a login, a sign-in link is on its way. Open it in this browser." };
}

export async function signOut() {
  await (await serverClient()).auth.signOut({ scope: "local" });
  redirect("/admin/login/");
}
