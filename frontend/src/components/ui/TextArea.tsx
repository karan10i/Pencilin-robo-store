import type { ComponentProps } from "react";
import { classes } from "./props";
import "./Input.css";

export function TextArea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={classes("input", "area", className)} {...rest} />;
}
