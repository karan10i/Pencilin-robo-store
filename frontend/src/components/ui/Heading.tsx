import type { HTMLAttributes, Ref } from "react";
import { classes, type Size } from "./props";
import "./Heading.css";

const usual = { h1: "xl", h2: "m", h3: "s", p: "m" } as const;

interface Props extends HTMLAttributes<HTMLHeadingElement> {
  /** "p" looks like a heading, but is none for screen readers. */
  as: keyof typeof usual;
  /** Without it, the usual size of that heading. */
  size?: Size | "xl";
  ref?: Ref<HTMLHeadingElement>;
}

/** A title, in the headline font of the look. */
export function Heading({ as: Tag, size = usual[Tag], className, ...rest }: Props) {
  return <Tag className={classes("heading", `size-${size}`, className)} {...rest} />;
}
