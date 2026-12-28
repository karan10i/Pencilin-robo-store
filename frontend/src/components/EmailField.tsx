import type { ComponentProps } from "react";
import { Field } from "./Field";
import { TextInput } from "./ui/TextInput";

/** The pattern asks for a dot after the @, like the backend does. */
export function EmailField(input: ComponentProps<"input">) {
  return (
    <Field label="Email">
      {(control) => (
        <TextInput
          {...control}
          required
          type="email"
          autoComplete="email"
          maxLength={254}
          pattern=".+@.+\..+"
          title="An address such as name@example.com"
          {...input}
        />
      )}
    </Field>
  );
}
