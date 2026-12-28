import type { Ref } from "react";
import { Card } from "./ui/Card";
import { classes, type Tone } from "./ui/props";

interface Props {
  tone: Tone;
  /** Makes screen readers read it when it appears: alert at once, status after what they are reading. */
  role?: "alert" | "status";
  /** With tabIndex={-1}, to move the focus to it. */
  ref?: Ref<HTMLElement>;
  tabIndex?: -1;
  className?: string;
  children: string;
}

/** A coloured message above the content of a page. */
export function Notice({ tone, className, ...rest }: Props) {
  return <Card as="p" tone={tone} padding="s" className={classes("notice", className)} {...rest} />;
}
