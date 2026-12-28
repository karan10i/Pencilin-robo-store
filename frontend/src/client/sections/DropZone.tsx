import { useEffect, useState } from "react";
import { Disc } from "../../components/Disc";
import { nameOf } from "../../lib/paths";
import { fromDrop } from "../readFiles";
import { useUpload } from "../UploadProvider";
import "./DropZone.css";

/** While this is on the page, files can be dropped anywhere in the window. */
export function DropZone({ folder }: { folder: string }) {
  const upload = useUpload();
  const [over, setOver] = useState(false);

  useEffect(() => {
    const accepts = (e: DragEvent) =>
      e.dataTransfer?.types.includes("Files") && !document.querySelector("dialog[open]");
    const onOver = (e: DragEvent) => setOver(accepts(e) === true);
    const onLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setOver(false); // the pointer left the window
    };
    const onDrop = (e: DragEvent) => {
      setOver(false);
      if (accepts(e)) upload(folder, fromDrop(e.dataTransfer!));
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [folder, upload]);

  return (
    over && (
      <div className="drop-hint">
        <Disc />
        Drop to upload to {nameOf(folder) || "All files"}
      </div>
    )
  );
}
