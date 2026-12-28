import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Button } from "./ui/Button";
import "./Menu.css";

interface Props {
  label: string;
  /** Where the button is that opened it. */
  box: DOMRect;
  onClose: () => void;
  children: ReactNode;
}

/** A list of MenuItems beside a button. As a popover it closes on Escape and on a click elsewhere. */
export function Menu({ label, box, onClose, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const menu = ref.current!;
    menu.showPopover();
    // Below the button, or above it when there is no room.
    const below = box.bottom + menu.offsetHeight < window.innerHeight;
    menu.style.top = `${Math.max(4, below ? box.bottom : box.top - menu.offsetHeight)}px`;
    menu.style.left = `${Math.max(4, box.right - menu.offsetWidth)}px`;
    menu.querySelector<HTMLElement>(".button")?.focus({ preventScroll: true });
    const close = () => menu.hidePopover();
    // Close once the button has clearly moved away. The page may still settle by a few pixels.
    const top = window.scrollY;
    const onScroll = () => Math.abs(window.scrollY - top) > 20 && close();
    window.addEventListener("scroll", onScroll);
    window.addEventListener("resize", close);
    return () => {
      close();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", close);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="menu"
      popover="auto"
      role="group"
      aria-label={label}
      onClickCapture={(e) => {
        const onItem = (e.target as Element).closest(".button");
        if (onItem) ref.current!.hidePopover(); // gives the focus back to the button, before anything is done
      }}
      onToggle={(e) => e.newState === "closed" && onClose()}
    >
      {children}
    </div>
  );
}

/** Choosing one closes the menu. */
export const MenuItem = (props: ComponentProps<typeof Button>) => <Button variant="quiet" {...props} />;
