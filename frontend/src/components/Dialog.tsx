import { useId, type ReactNode } from "react";
import { useModal } from "../lib/useModal";
import { Heading } from "./ui/Heading";
import "./Dialog.css";

interface Props {
  title: string;
  /** Leave out while it can't be dismissed. */
  onClose?: () => void;
  children: ReactNode;
}

/** A small window over the page. It is open for as long as it is rendered. */
export function Dialog({ title, onClose, children }: Props) {
  const id = useId();
  const modal = useModal(onClose);
  return (
    <dialog className="dialog" aria-labelledby={id} {...modal}>
      <Heading as="h2" id={id}>
        {title}
      </Heading>
      {children}
    </dialog>
  );
}
