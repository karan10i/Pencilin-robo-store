import type { ComponentProps } from "react";
import { classes } from "./props";
import "./Input.css";

interface Props extends Omit<ComponentProps<"select">, "onChange" | "children"> {
  /** The value and the text of each choice. */
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  variant?: "solid" | "quiet";
}

export function Select({ options, onChange, variant = "solid", className, ...rest }: Props) {
  return (
    <select className={classes("input", "select", variant, className)} onChange={(e) => onChange(e.target.value)} {...rest}>
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
