import { useId, type ReactNode } from "react";
import { Text } from "./ui/Text";
import "./Field.css";

interface ControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

interface Props {
  label: string;
  hint?: string;
  error?: string;
  /** A small button on the line of the label. */
  action?: ReactNode;
  /** Gives the input. Pass it these props, which tie it to the label, the hint and the error. */
  children: (control: ControlProps) => ReactNode;
}

/** An input with its label above it, and a hint or an error below. */
export function Field({ label, hint, error, action, children }: Props) {
  const id = useId();
  const below = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, "aria-describedby": below && `${id}-below`, "aria-invalid": error ? true : undefined })}
      {below && (
        <Text id={`${id}-below`} size={error ? undefined : "s"} tone={error ? "danger" : "muted"} role={error && "alert"}>
          {below}
        </Text>
      )}
      {action && <div className="field-action">{action}</div>}
    </div>
  );
}
