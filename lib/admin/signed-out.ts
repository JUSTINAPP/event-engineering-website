/** What proxy.ts answers when someone saves after their login has expired. */
export const SIGNED_OUT = "Signed out";

export const isSignedOut = (e: unknown) => e instanceof Error && e.message === SIGNED_OUT;

/** What to say when something didn't work. Keep what they typed, so they can try again. */
export const problem = (e: unknown, otherwise = "Sorry, that didn't save. Please try again.") =>
  isSignedOut(e) ? "You’ve been signed out. Sign in again in another tab, then try again here." : otherwise;

/** Cookie: where to go after signing in, when it isn't /admin/. Only "/finder/" is used (proxy.ts). */
export const AFTER_SIGN_IN = "after-sign-in";
