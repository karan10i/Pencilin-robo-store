import { useEffect, useRef, useState } from "react";
import { useBlocker, useLocation, useNavigate, useSearchParams } from "react-router";
import { api, upload } from "../api/client";
import { message } from "../lib/message";
import { fileUrl, folderUrl, join, nameOf, nameProblem, parentOf, splitName } from "../lib/paths";
import { filesChanged } from "../lib/useLoad";

interface Saved {
  path: string; // "" for a note that was never saved
  title: string;
  text: string;
}

const empty: Saved = { path: "", title: "", text: "" };

/** The note of this address, what was typed since, and saving it. */
export function useNote() {
  const [params] = useSearchParams();
  const path = params.get("path") ?? "";
  const folder = path ? parentOf(path) : (params.get("in") ?? "/");
  const navigate = useNavigate();
  const inApp = useLocation().key !== "default"; // false when the page was opened directly

  const [saved, setSaved] = useState<Saved>(empty);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  // A save can give the note a new address. Keep the form while the address catches up.
  const moving = useRef(false);
  const loaded = path === saved.path || moving.current;
  const dirty = loaded && (title !== saved.title || text !== saved.text);

  useEffect(() => {
    moving.current = false;
    if (loaded) return;
    let live = true;
    setLoadError("");
    api.editableText(path).then(
      (content) => {
        if (!live) return;
        const file = { path, title: splitName(nameOf(path))[0], text: content.replaceAll("\r\n", "\n") };
        setSaved(file);
        setTitle(file.title);
        setText(file.text);
      },
      (e) => live && setLoadError(message(e)),
    );
    return () => {
      live = false;
    };
  }, [path, attempt]);

  // Ask before unsaved changes are lost: inside the app, and when the tab is closed.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    if (state === "saving") return;
    const newTitle = title.trim() || "Untitled note";
    const problem = nameProblem(newTitle);
    if (problem) {
      setError(problem);
      return;
    }
    setState("saving");
    setError("");
    try {
      const file = new Blob([text], { type: "text/plain" });
      let savedPath = saved.path;
      if (!savedPath) {
        savedPath = (await upload(join(folder, newTitle + ".md"), file, { conflict: "rename" })).path;
      } else {
        if (text !== saved.text) {
          await upload(savedPath, file, { conflict: "replace" });
          setSaved({ ...saved, text });
        }
        if (newTitle !== saved.title) {
          const target = join(folder, newTitle + splitName(nameOf(savedPath))[1]);
          await api.move(savedPath, target);
          savedPath = target;
        }
      }
      const savedTitle = splitName(nameOf(savedPath))[0];
      moving.current = savedPath !== path;
      setSaved({ path: savedPath, title: savedTitle, text });
      setTitle((now) => (now === title ? savedTitle : now)); // unless you typed on while it was saving
      setState("saved");
      if (savedPath !== path) navigate(`/note?${new URLSearchParams({ path: savedPath })}`, { replace: true });
    } catch (e) {
      setError(message(e));
      setState("idle");
    }
    filesChanged();
  };

  // Ctrl+S or Cmd+S. Set again after each render, so it always saves the current text.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== "s") return;
      e.preventDefault();
      if (dirty) save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const close = () => {
    if (inApp) navigate(-1);
    else navigate(path ? fileUrl(path) : folderUrl(folder));
  };

  return {
    title,
    setTitle,
    text,
    setText,
    isNew: !saved.path,
    loaded,
    loadError,
    loadAgain: () => setAttempt(attempt + 1),
    dirty,
    state,
    error,
    save,
    close,
    leaving: blocker.state === "blocked" ? blocker : null,
  };
}
