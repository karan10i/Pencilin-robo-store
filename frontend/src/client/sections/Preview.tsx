import { useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import type { Item } from "../../api/types";
import { ButtonRow } from "../../components/ButtonRow";
import { Dialog } from "../../components/Dialog";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";
import { nameOf } from "../../lib/paths";
import { Opening } from "./Opening";
import { PreviewWindow } from "./PreviewWindow";

interface Props {
  path: string | null; // of the open file
  files: Item[]; // the files of the list, in the order shown
  openUrl: (item: Item) => string;
}

/** The file that is open on top of the list, if any. */
export function Preview({ path, files, openUrl }: Props) {
  const lastOpen = useRef<Item>(undefined);
  const [closing, setClosing] = useState<Item>();
  const item = files.find((file) => file.path === path);

  // Watches the address, not the Close button, so the back button closes the document in the same way.
  useLayoutEffect(() => {
    if (!path) setClosing(lastOpen.current);
    lastOpen.current = item;
  }, [path, item]);

  if (path) return <OpenFile path={path} files={files} openUrl={openUrl} />;
  return closing && <Opening key={closing.path} item={closing} closing onDone={() => setClosing(undefined)} />;
}

function OpenFile({ path, files, openUrl }: Props & { path: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const at = files.findIndex((file) => file.path === path);

  const close = () => {
    // Opened from the list: go back, so the back button doesn't open the file again.
    if (location.state?.fromList) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete("open");
    navigate(`?${next}`, { replace: true });
  };

  if (at < 0) {
    return (
      <Dialog title="File not found" onClose={close}>
        <Text>“{nameOf(path)}” is not here any more. It may have been moved, renamed or deleted.</Text>
        <ButtonRow>
          <Button tone="accent" onClick={close}>
            OK
          </Button>
        </ButtonRow>
      </Dialog>
    );
  }

  const show = (item: Item | undefined) => {
    if (item) navigate(openUrl(item), { replace: true, state: location.state });
  };
  return (
    <PreviewWindow
      item={files[at]}
      onClose={close}
      onPrevious={at > 0 ? () => show(files[at - 1]) : undefined}
      onNext={at < files.length - 1 ? () => show(files[at + 1]) : undefined}
    />
  );
}
