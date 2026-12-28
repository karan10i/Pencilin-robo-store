import type { ComponentProps } from "react";
import { Icon } from "./ui/Icon";
import { classes } from "./ui/props";
import { TextInput } from "./ui/TextInput";
import "./SearchBox.css";

interface Props extends ComponentProps<"input"> {
  /** What it searches. Shown in the empty box. */
  label: string;
  /** Shows a magnifying glass, where nothing else says that this is a search. */
  icon?: boolean;
}

export function SearchBox({ label, icon, className, ...input }: Props) {
  return (
    <div className={classes("search-box", icon && "with-icon", className)}>
      {icon && <Icon name="search" />}
      <TextInput type="search" aria-label={label} placeholder={label} {...input} />
    </div>
  );
}
