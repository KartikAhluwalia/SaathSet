import type { SupabaseClient } from "@supabase/supabase-js";
import { createContext, useContext } from "react";
import { type Profile, readProfile } from "../workout/profile";
import { type Session, setCount } from "../workout/session";
import { readLog } from "../workout/week";
import { guestKeys } from "./device";

export type Sync = "Saving…" | "Saved" | "Unsaved";
type Write = () => PromiseLike<{ error: unknown }>;

// Preserve order even if a set is undone while the previous request is in flight.
export function writeQueue(report: (state: Sync) => void) {
  const pending: Write[] = [];
  let running = false;
  async function flush() {
    if (running || !pending.length) return;
    running = true;
    report("Saving…");
    try {
      while (pending.length) {
        const write = pending[0];
        if (!write) break;
        const { error } = await write();
        if (error) throw error;
        pending.shift();
      }
      report("Saved");
    } catch {
      report("Unsaved");
    } finally {
      running = false;
    }
  }
  return {
    retry: flush,
    add(write: Write) {
      pending.push(write);
      void flush();
    },
  };
}

export async function loadCloud(
  db: SupabaseClient,
  user_id: string,
  report: (state: Sync) => void,
) {
  const [profiles, sessions] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", user_id).maybeSingle(),
    db
      .from("workout_sessions")
      .select("*")
      .eq("user_id", user_id)
      .order("workout_date", { ascending: false })
      .limit(30),
  ]);
  if (profiles.error || sessions.error) throw new Error("Account read failed");
  const queue = writeQueue(report);
  const log = readLog(Object.fromEntries(sessions.data.map((row) => [row.workout_date, row])));
  const store = {
    kitchen() {
      return db
        .from("kitchen_entries")
        .select("id,kind,body,created_at")
        .order("created_at", { ascending: false })
        .limit(50);
    },
    addEntry(kind: string, body: string) {
      return db
        .from("kitchen_entries")
        .insert({ kind, body })
        .select("id,kind,body,created_at")
        .single();
    },
    removeEntry(id: string) {
      return db.from("kitchen_entries").delete().eq("id", id);
    },
    recipe(connection_id: string, action_name: string, recipe_id?: string) {
      return db.rpc("kitchen_share", {
        connection_id,
        action_name,
        recipe_id: recipe_id ?? null,
      });
    },
    note(pair: string, message?: string) {
      return db.rpc("family_note", { pair, message: message ?? null });
    },
    journalOwner: user_id,
    async authorization() {
      const session = await db.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) throw Error();
      return `Bearer ${token}`;
    },
    family(op: string, token?: string) {
      return db.rpc("family_action", { op, token: token ?? null });
    },
    log,
    profile: readProfile(profiles.data),
    city: String(profiles.data?.city ?? "Bengaluru"),
    retry: queue.retry,
    saveDay(workout_date: string, session?: Session) {
      if (session) {
        log[workout_date] = session;
        const row = {
          user_id,
          workout_date,
          ...session,
          routine: session.routine ?? null,
          target: session.target ?? setCount,
        };
        queue.add(() => db.from("workout_sessions").upsert(row));
      } else {
        delete log[workout_date];
        queue.add(() => db.from("workout_sessions").delete().match({ user_id, workout_date }));
      }
    },
    saveProfile(profile: Profile | null) {
      store.profile = profile;
      const city = store.city;
      if (profile) queue.add(() => db.from("profiles").upsert({ ...profile, user_id, city }));
      else queue.add(() => db.from("profiles").delete().eq("user_id", user_id));
    },
    saveCity(city: string) {
      store.city = city;
      if (store.profile)
        queue.add(() => db.from("profiles").update({ city }).eq("user_id", user_id));
    },
  };
  return store;
}
export type Cloud = Awaited<ReturnType<typeof loadCloud>>;
export const CloudContext = createContext<Cloud | null>(null);
export function useCloud() {
  return useContext(CloudContext);
}

export const profileKey = guestKeys.profile;
export function storedProfile(cloud: Cloud | null) {
  if (cloud) return cloud.profile;
  try {
    return readProfile(JSON.parse(localStorage.getItem(profileKey) ?? "null"));
  } catch {
    return null;
  }
}

export async function aiHeaders(cloud: Cloud | null): Promise<Record<string, string>> {
  return cloud ? { Authorization: await cloud.authorization() } : { "X-SaathSet-Guest": "1" };
}
export async function assist(
  cloud: Cloud | null,
  body: Blob | Record<string, string | string[]>,
  signal?: AbortSignal,
) {
  const headers = await aiHeaders(cloud);
  if (!(body instanceof Blob)) headers["Content-Type"] = "application/json";
  const res = await fetch("/api/assist", {
    signal,
    method: "POST",
    headers,
    body: body instanceof Blob ? body : JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Usage limit reached. Try again later."
        : res.status === 422
          ? "Couldn’t interpret that input. Review it and try again."
          : "Request failed. Try again later.",
    );
  return res.json();
}
