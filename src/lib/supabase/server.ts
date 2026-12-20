// Supabase client for code that runs on the server (pages, route handlers).
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SUPABASE_KEY, SUPABASE_URL, assertSupabaseEnv } from "./env";

export async function createClient() {
  const cookieStore = await cookies(); // first: tells Next.js this runs per request
  assertSupabaseEnv();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Pages can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Returns the Supabase client and the signed-in user's id, or sends them to /login. */
export async function requireUser(next = "/") {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/login?next=${encodeURIComponent(next)}`);
  // Guest accounts (no email yet) are marked "is_anonymous" by Supabase.
  const isGuest = data?.claims?.is_anonymous === true;
  return { supabase, userId, isGuest };
}
