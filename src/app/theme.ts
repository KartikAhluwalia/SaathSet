export const themeKey = "saathset.theme.v1";
export const darkQuery = "(prefers-color-scheme: dark)";

// Static script, run before first paint while the page is still being parsed.
export const themeInit = `(() => {
  const root = document.documentElement;
  let choice;
  try { choice = localStorage.getItem("${themeKey}"); } catch {}
  if (choice === "dark" || choice === "light") root.dataset.preference = choice;
  root.dataset.theme = root.dataset.preference || (matchMedia("${darkQuery}").matches ? "dark" : "light");
})();`;
