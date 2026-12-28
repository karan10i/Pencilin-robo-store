import type { ReactNode } from "react";
import { classes } from "./ui/props";
import "./ButtonRow.css";

interface Props {
  className?: string;
  children: ReactNode;
}

/** Buttons next to each other. They go to the next line when there is no room. */
export function ButtonRow({ className, children }: Props) {
  return <div className={classes("button-row", className)}>{children}</div>;
}
