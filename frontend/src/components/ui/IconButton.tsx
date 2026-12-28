import type { ComponentProps } from "react";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import { classes } from "./props";
import "./IconButton.css";

interface Props extends Omit<ComponentProps<"button">, "children"> {
  icon: IconName;
  /** What it does, for screen readers. Add a title to show it to everyone. */
  label: string;
}

/** A square button that only shows an icon. */
export function IconButton({ label, className, ...rest }: Props) {
  return <Button variant="quiet" aria-label={label} className={classes("icon-button", className)} {...rest} />;
}
