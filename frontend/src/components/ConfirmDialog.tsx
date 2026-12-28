import type { ReactNode } from "react";
import { ButtonRow } from "./ButtonRow";
import { Dialog } from "./Dialog";
import { ErrorText } from "./ErrorText";
import { Button } from "./ui/Button";
import type { Tone } from "./ui/props";

interface Props {
  title: string;
  /** What will happen. */
  children: ReactNode;
  /** What the button that does it says. */
  confirm: string;
  tone: Tone;
  cancel?: string;
  /** What the button says while the work is running. The dialog can't be closed then. */
  busy?: string | false;
  error?: string;
  /** The button that does it comes before Cancel, and so gets the focus. */
  confirmFirst?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks once more before doing something. */
export function ConfirmDialog(props: Props) {
  const { title, children, confirm, tone, cancel = "Cancel", busy, error = "", confirmFirst, onConfirm, onClose } = props;
  const buttons = [
    <Button key="cancel" disabled={Boolean(busy)} onClick={onClose}>
      {cancel}
    </Button>,
    <Button key="confirm" tone={tone} busy={busy} onClick={onConfirm}>
      {confirm}
    </Button>,
  ];
  return (
    <Dialog title={title} onClose={busy ? undefined : onClose}>
      {children}
      <ErrorText>{error}</ErrorText>
      <ButtonRow>{confirmFirst ? buttons.reverse() : buttons}</ButtonRow>
    </Dialog>
  );
}
