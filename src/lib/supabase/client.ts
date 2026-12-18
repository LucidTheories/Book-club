"use client";
// Supabase client for code that runs in the browser (buttons, forms).
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, assertSupabaseEnv } from "./env";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  assertSupabaseEnv();
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}
