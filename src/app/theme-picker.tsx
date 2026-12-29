import { ChevronDown, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { storeLocal } from "./device";
import { darkQuery, themeKey } from "./theme";

import "./theme-picker.css";

type Theme = "system" | "light" | "dark";

function preference(value?: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

let transition: ViewTransition | undefined;

function display(theme: "light" | "dark", origin?: HTMLButtonElement | null) {
  const root = document.documentElement;
  transition?.skipTransition();
  transition = undefined;
  function clear() {
    delete root.dataset.reveal;
    root.style.removeProperty("--reveal-center");
    root.style.removeProperty("--reveal-radius");
  }
  clear();

  function apply() {
    root.dataset.theme = theme;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue("--page").trim();
  }
  if (
    root.dataset.theme === theme ||
    !origin ||
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    apply();
    return;
  }
  const rect = origin.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty("--reveal-center", `${x}px ${y}px`);
  root.style.setProperty("--reveal-radius", `${Math.ceil(radius) + 1}px`);
  root.dataset.reveal = "";
  const current = document.startViewTransition(() => {
    // A skipped transition may still run its update after another click.
    if (transition === current) apply();
  });
  transition = current;
  // skipTransition rejects ready if a newer click arrives before capture.
  void current.ready.catch((error: unknown) => {
    if (error instanceof DOMException && error.name === "AbortError") return;
    console.error("Theme capture failed", error);
  });
  void current.finished.then(() => {
    if (transition !== current) return;
    transition = undefined;
    clear();
  });
}

export default function ThemePicker() {
  const button = useRef<HTMLButtonElement>(null);
  const [choice, choose] = useState<Theme>(() =>
    preference(document.documentElement.dataset.preference),
  );
  useEffect(() => {
    const system = matchMedia(darkQuery);
    function sync() {
      const next = preference(document.documentElement.dataset.preference);
      choose(next);
      display(next === "system" ? (system.matches ? "dark" : "light") : next);
    }
    function storage(event: StorageEvent) {
      if (event.key !== themeKey && event.key !== null) return;
      document.documentElement.dataset.preference = preference(event.newValue);
      sync();
    }
    sync();
    system.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
    };
  }, []);

  function change(next: Theme) {
    choose(next);
    document.documentElement.dataset.preference = next;
    try {
      if (next === "system") storeLocal(themeKey, null);
      else storeLocal(themeKey, next);
    } catch {
      // Keep the choice for this document when storage is blocked.
    }
    display(
      next === "system" ? (matchMedia(darkQuery).matches ? "dark" : "light") : next,
      button.current,
    );
  }

  return (
    <div className="theme-picker">
      <button
        ref={button}
        type="button"
        aria-label="Toggle light and dark theme"
        title="Toggle light and dark theme"
        onClick={() => {
          const root = document.documentElement;
          const mode = preference(root.dataset.preference);
          change((mode === "system" ? root.dataset.theme : mode) === "dark" ? "light" : "dark");
        }}
      >
        <Sun size={21} aria-hidden="true" />
        <Moon size={20} aria-hidden="true" />
      </button>
      <label title="Theme preference">
        <span aria-hidden="true">{choice}</span>
        <ChevronDown size={15} aria-hidden="true" />
        <select
          aria-label="Theme"
          value={choice}
          onChange={(event) => change(preference(event.target.value))}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </div>
  );
}
