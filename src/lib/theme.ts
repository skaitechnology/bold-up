/** The two themes. The choice lives in a cookie so the server renders the right one at once (no flash). */
export type Theme = "dark" | "light";
export const THEME_COOKIE = "bu_theme";
export const parseTheme = (value: string | undefined): Theme => (value === "light" ? "light" : "dark");
/** Fired on `window` after a change, for what CSS variables cannot reach (the map's paint). */
export const THEME_EVENT = "bu-theme";

/** Browser only: the theme currently on screen. */
export const currentTheme = (): Theme => (typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark");

/** Browser only: switches, remembers for a year, and tells the rest of the page. */
export function setTheme(theme: Theme) {
  const apply = () => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#ffffff" : "#000000");
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
  };
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && "startViewTransition" in document) document.startViewTransition(apply);
  else apply();
}
