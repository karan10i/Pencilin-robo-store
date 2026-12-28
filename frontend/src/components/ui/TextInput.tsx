import type { ComponentProps } from "react";
import { classes } from "./props";
import "./Input.css";

interface Props extends ComponentProps<"input"> {
  /** quiet: without an edge, for a field inside a bar. */
  variant?: "solid" | "quiet";
}

export function TextInput({ variant = "solid", className, ...rest }: Props) {
  return <input className={classes("input", variant, className)} {...rest} />;
}
