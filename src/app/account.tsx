import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Cloud, CloudContext, loadCloud, type Sync } from "./cloud";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let client: SupabaseClient | undefined;

function Login({ db, close }: { db: SupabaseClient; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [register, setRegister] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog className="setup" ref={ref} aria-labelledby="access-title" onCancel={close}>
      <div className="legend">
        <h2 id="access-title">{register ? "Create account" : "Sign in"}</h2>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
      <p>Guest workouts stay on this browser. Sign in to use your separate cloud log.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fields = new FormData(e.currentTarget);
          const credentials = {
            email: String(fields.get("email")).trim(),
            password: String(fields.get("password")),
          };
          setBusy(true);
          setNotice("");
          try {
            const result = register
              ? await db.auth.signUp({
                  ...credentials,
                  options: { emailRedirectTo: window.location.origin },
                })
              : await db.auth.signInWithPassword(credentials);
            if (result.error)
              setNotice(
                register
                  ? "Couldn’t register. Check email delivery settings or try signing in."
                  : "Couldn’t sign in. Check your credentials and email confirmation.",
              );
            else if (!result.data.session) {
              setRegister(false);
              setNotice("Check your email for a confirmation link, then sign in.");
            }
          } catch {
            setNotice("Connection failed. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              minLength={register ? 8 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
              required
            />
          </label>
          {notice && <p role="alert">{notice}</p>}
          <button className="commit" type="submit">
            {busy
              ? register
                ? "Creating account…"
                : "Signing in…"
              : register
                ? "Create account"
                : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setRegister(!register);
              setNotice("");
            }}
          >
            {register ? "Already registered? Sign in" : "Create account"}
          </button>
        </fieldset>
      </form>
    </dialog>
  );
}

export default function Account({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!url || !key?.startsWith("sb_publishable_")) return;
    client ??= createClient(url, key);
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setId(session?.user.id ?? null);
      if (session) setOpen(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!url || !key?.startsWith("sb_publishable_")) return children;
  if (!client || id === undefined)
    return (
      <main className="skeleton" aria-busy="true">
        Opening SaathSet…
      </main>
    );
  if (id)
    return (
      <SignedIn reload={() => retry(attempt + 1)} key={id + attempt} id={id} db={client}>
        {children}
      </SignedIn>
    );
  return (
    <>
      <div className="account">
        <span>Guest · This browser only</span>
        <button type="button" onClick={() => setOpen(true)}>
          Sign in
        </button>
      </div>
      {open && <Login db={client} close={() => setOpen(false)} />}
      {children}
    </>
  );
}

function SignedIn({
  reload,
  db,
  id,
  children,
}: {
  db: SupabaseClient;
  reload: () => void;
  id: string;
  children: ReactNode;
}) {
  const [store, setStore] = useState<Cloud | null>(null);
  const [sync, report] = useState<Sync>("Saved");
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCloud(db, id, report).then(
      (data) => {
        if (alive) setStore(data);
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [db, id]);
  useEffect(() => {
    if (sync === "Saved") return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sync]);
  return (
    <>
      <div className="account">
        <span aria-live="polite">
          {store ? `Cloud · ${sync}` : failed ? "Unable to load workouts" : "Loading workouts…"}
        </span>
        {failed && (
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              reload();
            }}
          >
            Retry
          </button>
        )}
        {sync === "Unsaved" && (
          <button type="button" onClick={store?.retry}>
            Retry save
          </button>
        )}
        <button
          type="button"
          disabled={leaving || sync === "Saving…"}
          onClick={async () => {
            if (sync === "Unsaved" && !window.confirm("Discard unsaved changes and sign out?"))
              return;
            setLeaving(true);
            try {
              const result = await db.auth.signOut({ scope: "local" });
              setError(!!result.error);
            } catch {
              setError(true);
            } finally {
              setLeaving(false);
            }
          }}
        >
          {leaving ? "Signing out…" : "Sign out"}
        </button>
        {error && <span role="alert">Sign out failed. Try again.</span>}
      </div>
      {!store && !failed && (
        <main className="skeleton" aria-label="Loading workouts" aria-busy="true" />
      )}
      {store && <CloudContext.Provider value={store}>{children}</CloudContext.Provider>}
    </>
  );
}
