/** How results are laid out; remembered in a cookie so the server renders the right one. */
export type ResultView = "grid" | "list";
export const VIEW_COOKIE = "bu_view";
export const parseView = (value: string | undefined): ResultView => (value === "list" ? "list" : "grid");
