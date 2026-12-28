import { Text } from "./ui/Text";

interface Props {
  /** False when something else already tells screen readers about it. */
  alert?: boolean;
  children: string;
}

/** Says what went wrong, above the button to try again. Shows nothing without an error. */
export const ErrorText = ({ alert = true, children }: Props) =>
  children ? (
    <Text className="error-text" tone="danger" verbatim role={alert ? "alert" : undefined}>
      {children}
    </Text>
  ) : null;
