import { useRef, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";
import { ButtonRow } from "../../components/ButtonRow";
import { Button } from "../../components/ui/Button";
import { features } from "../../features";
import { fromInput } from "../readFiles";
import { useUpload } from "../UploadProvider";
import { NewFolderDialog } from "./ItemDialogs";
import "./AddButtons.css";

/** Everything that adds something to a folder. */
export function AddButtons({ folder, accept }: { folder: string; accept: string[] }) {
  const upload = useUpload();
  const navigate = useNavigate();
  const files = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLInputElement>(null);
  const [naming, setNaming] = useState(false);

  const onPicked = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) upload(folder, fromInput(e.target.files));
    e.target.value = ""; // so the same file can be chosen again
  };

  return (
    <ButtonRow className="add-buttons">
      <Button tone="accent" icon="upload" onClick={() => files.current!.click()}>
        Upload files
      </Button>
      <Button variant="quiet" icon="folderUp" onClick={() => directory.current!.click()}>
        Upload folder
      </Button>
      <Button variant="quiet" icon="folderPlus" onClick={() => setNaming(true)}>
        New folder
      </Button>
      {features.notes && (
        <Button variant="quiet" icon="note" onClick={() => navigate(`/note?${new URLSearchParams({ in: folder })}`)}>
          New note
        </Button>
      )}
      <input ref={files} type="file" multiple hidden accept={accept.join(",")} onChange={onPicked} />
      <input ref={directory} type="file" hidden onChange={onPicked} {...{ webkitdirectory: "" }} />
      {naming && <NewFolderDialog folder={folder} onClose={() => setNaming(false)} />}
    </ButtonRow>
  );
}
