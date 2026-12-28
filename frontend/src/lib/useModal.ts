import { useLayoutEffect, useRef, type SyntheticEvent } from "react";

/**
 * The props for a <dialog> that is open for as long as it is rendered.
 * Escape asks the parent to stop rendering it, instead of only hiding it.
 * Without onClose the dialog can't be dismissed.
 */
export function useModal(onClose?: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  // Closing it before it is removed gives the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return {
    ref,
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      if (e.target !== e.currentTarget) return;
      e.preventDefault();
      onClose?.();
    },
    // Browsers let a second Escape through and close the dialog themselves.
    onClose: (e: SyntheticEvent<HTMLDialogElement>) => {
      if (e.target !== e.currentTarget || e.currentTarget.open) return;
      if (onClose) onClose();
      else e.currentTarget.showModal();
    },
  };
}
