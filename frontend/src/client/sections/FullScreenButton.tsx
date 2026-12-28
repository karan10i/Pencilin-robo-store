import { useEffect, useState } from "react";
import { IconButton } from "../../components/ui/IconButton";

/** Makes the sheet of the open file fill the screen, and back. */
export function FullScreenButton() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const onChange = () => setOn(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!document.fullscreenEnabled) return null; // iPhones
  const text = on ? "Leave full screen" : "Full screen";
  return (
    <IconButton
      icon={on ? "leaveFullScreen" : "fullScreen"}
      label={text}
      title={text}
      onClick={(e) => (on ? document.exitFullscreen() : e.currentTarget.closest(".preview-sheet")!.requestFullscreen())}
    />
  );
}
