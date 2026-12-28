import type { ElementType, ReactNode } from "react";
import { classes, type Size, type Tone } from "./props";
import "./Badge.css";

interface Props {
  as?: ElementType;
  tone?: Tone;
  size?: Size;
  className?: string;
  children: ReactNode;
}

/** A few words on a coloured strip: a status, an address. */
export function Badge({ as: Tag = "span", tone = "plain", size = "m", className, children }: Props) {
  return <Tag className={classes("badge", `tone-${tone}`, `size-${size}`, className)}>{children}</Tag>;
}
