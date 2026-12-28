import type { ElementType, HTMLAttributes, Ref } from "react";
import { classes, type Size, type Tone } from "./props";
import "./Text.css";

interface Props extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** Without a size, tone or weight it is like the text around it. */
  size?: Size;
  tone?: Tone | "muted";
  weight?: "bold";
  /** Written by a person or the server: keeps its line breaks, and breaks words that are too long. */
  verbatim?: boolean;
  /** Cut off with dots after this many lines. */
  lines?: number;
  ref?: Ref<HTMLElement>;
}

/** A paragraph, or with `as` any other piece of text. */
export function Text({ as: Tag = "p", size, tone, weight, verbatim, lines, className, ...rest }: Props) {
  return (
    <Tag
      className={classes(
        "text",
        size && `size-${size}`,
        tone && `tone-${tone}`,
        weight,
        verbatim && "verbatim",
        lines === 1 ? "one-line" : lines !== undefined && "clamped",
        className,
      )}
      style={lines ? { WebkitLineClamp: lines } : undefined}
      {...rest}
    />
  );
}
