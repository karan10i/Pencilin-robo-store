// The words that all components share. What they look like is set in src/styles/: brutal.css for the
// public pages and the dashboard, collage.css for the client area.

/**
 * What a colour means. A component that has a tone always starts from "plain".
 *
 * plain: paper · accent: the main thing to do · good: a yes · warn: careful, or waiting
 * danger: a no, or a problem · info: stands out, but asks for nothing
 */
export type Tone = "plain" | "accent" | "good" | "warn" | "danger" | "info";

/** How large: the text, the space inside, or the shadow. "m" is the usual one. */
export type Size = "s" | "m" | "l";

/** classes("button", wide && "wide") → "button wide". A className given to a component only places it in its parent. */
export const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
