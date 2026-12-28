import { ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { darkQuery, themeKey } from "./theme";

type Theme = "system" | "light" | "dark";

function preference(value?: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

export default function ThemePicker() {
  const [choice, choose] = useState<Theme>(() =>
    preference(document.documentElement.dataset.preference),
  );
  const Icon = { system: Monitor, light: Sun, dark: Moon }[choice];

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) choose(preference(event.newValue));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    const system = window.matchMedia(darkQuery);
    const root = document.documentElement;
    function apply() {
      root.dataset.preference = choice;
      root.dataset.theme = choice === "system" ? (system.matches ? "dark" : "light") : choice;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) meta.content = getComputedStyle(root).getPropertyValue("--page").trim();
    }
    apply();
    if (choice !== "system") return;
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [choice]);

  return (
    <label className="theme-picker" title="Choose theme">
      <Icon size={18} aria-hidden="true" />
      <span aria-hidden="true">{choice}</span>
      <ChevronDown size={14} aria-hidden="true" />
      <select
        aria-label="Theme"
        value={choice}
        onChange={(event) => {
          const next = preference(event.target.value);
          choose(next);
          try {
            if (next === "system") localStorage.removeItem(themeKey);
            else localStorage.setItem(themeKey, next);
          } catch {
            // The document keeps this preference until reload if storage is blocked.
          }
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
