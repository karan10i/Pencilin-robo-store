import { useState, type ComponentProps } from "react";
import { Field } from "./Field";
import { Button } from "./ui/Button";
import { TextInput } from "./ui/TextInput";

interface Props extends ComponentProps<"input"> {
  label: string;
  hint?: string;
}

/** A password that can be shown while typing it. */
export function PasswordField({ label, hint, ...input }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      action={
        <Button variant="link" size="s" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>
          {shown ? "Hide" : "Show"}
        </Button>
      }
    >
      {(control) => (
        <TextInput
          {...control}
          required
          type={shown ? "text" : "password"}
          maxLength={200}
          spellCheck={false}
          autoCapitalize="none"
          {...input}
        />
      )}
    </Field>
  );
}
