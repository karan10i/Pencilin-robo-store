import type { ComponentProps } from "react";
import { classes } from "./ui/props";
import "./Form.css";

interface Props extends Omit<ComponentProps<"form">, "onSubmit"> {
  /** Called instead of sending the form to another page. */
  onSubmit: (form: HTMLFormElement) => void;
}

/** Fields below each other, sent with Enter or a Button of type="submit". */
export function Form({ onSubmit, className, ...rest }: Props) {
  return (
    <form
      className={classes("form", className)}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(e.currentTarget);
      }}
      {...rest}
    />
  );
}
