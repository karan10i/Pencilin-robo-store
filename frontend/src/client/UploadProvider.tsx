import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, upload } from "../api/client";
import type { Conflict } from "../api/types";
import { ButtonRow } from "../components/ButtonRow";
import { Dialog } from "../components/Dialog";
import { Button } from "../components/ui/Button";
import { Text } from "../components/ui/Text";
import { formatSize, list } from "../lib/format";
import { message } from "../lib/message";
import { join } from "../lib/paths";
import { filesChanged } from "../lib/useLoad";
import { stillHere } from "../stores/activity";
import { useDocuments } from "../stores/documents";
import type { Picked } from "./readFiles";
import { ConflictDialog, type Choice, type Question } from "./sections/ConflictDialog";
import { UploadPanel } from "./sections/UploadPanel";

export interface Job {
  id: number;
  file: File;
  path: string;
  conflict: Conflict;
  state: "waiting" | "done" | "failed";
  error?: string;
}

interface Problem {
  title: string;
  text: string;
}

type StartUpload = (folder: string, picked: Promise<Picked[]> | Picked[]) => Promise<void>;

const UploadContext = createContext<StartUpload>(async () => {});

/** Gives a function that uploads files into a folder. */
export const useUpload = () => useContext(UploadContext);

let nextId = 1;

// Files that computers put into folders by themselves. Nobody misses them.
const JUNK = [".DS_Store", "Thumbs.db", "desktop.ini"];

interface Props {
  accept: string[]; // the extensions that can be uploaded
  maxSize: number; // bytes in one file
  children: ReactNode;
}

/** Holds the upload queue. It sits above the pages, so uploads go on while you look around. */
export function UploadProvider({ accept, maxSize, children }: Props) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [sent, setSent] = useState(0); // bytes of the current file
  const [stopped, setStopped] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  const current = jobs.find((job) => job.state === "waiting");
  const busy = current !== undefined;

  // The first waiting file is uploaded. When it is done, the next one is first, and this runs again.
  useEffect(() => {
    if (!current) return;
    const stop = new AbortController();
    setSent(0);
    const { path, file, conflict } = current;
    const onProgress = (bytes: number) => {
      setSent(bytes);
      stillHere(); // a long upload keeps you signed in
    };
    upload(path, file, { conflict, onProgress, signal: stop.signal }).then(
      () => {
        useDocuments.getState().forget(path); // it may have replaced a file
        change({ state: "done" });
      },
      (e) => change({ state: "failed", error: message(e) }),
    );
    const change = (to: Partial<Job>) => {
      if (stop.signal.aborted) return;
      setJobs((all) => all.map((job) => (job.id === current.id ? { ...job, ...to } : job)));
    };
    return () => stop.abort(); // cancelled, or already finished
  }, [current?.id]);

  // Warn before the tab is closed, and refresh the lists when the queue is empty.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      filesChanged();
    };
  }, [busy]);

  // A file dropped where it can't be uploaded would otherwise replace the whole app in the tab.
  useEffect(() => {
    const ignore = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);

  const waiting = useRef<Job[]>([]);
  waiting.current = jobs.filter((job) => job.state === "waiting");

  const start = useCallback<StartUpload>(async (folder, picked) => {
    const refuse = (text: string) => setProblem({ title: "Can't upload", text });
    try {
      const chosen = (await picked).filter(({ file }) => !JUNK.includes(file.name));
      if (chosen.length === 0) {
        refuse("There are no files in what you chose. To make an empty folder, use New folder.");
        return;
      }

      // Leave out what the server would refuse, say which files those are, and go on with the rest.
      const wrongType = chosen.filter(({ file }) => !accept.some((end) => file.name.toLowerCase().endsWith(end)));
      const tooBig = chosen.filter((f) => !wrongType.includes(f) && f.file.size > maxSize);
      const files = chosen
        .filter((f) => !wrongType.includes(f) && !tooBig.includes(f))
        .map(({ file, path }) => ({ file, path: join(folder, path) }));
      const reasons = [
        wrongType.length > 0 && `Only ${list(accept)} files can be added for now. Left out: ${someNames(wrongType)}.`,
        tooBig.length > 0 && `One file can be at most ${formatSize(maxSize)}. Too large: ${someNames(tooBig)}.`,
      ].filter((reason) => reason !== false);
      if (reasons.length > 0) {
        setProblem({
          title: files.length > 0 ? "Some files were left out" : "Can't upload",
          text: reasons.join("\n"),
        });
      }
      if (files.length === 0) return;

      const [usage, onServer] = await Promise.all([api.usage(), api.check(files.map((f) => f.path))]);
      const taken = new Set([...onServer, ...waiting.current.map((job) => job.path)]);
      const fresh = files.filter((f) => !taken.has(f.path));
      const clashing = files.filter((f) => taken.has(f.path));

      // How much a replacement needs depends on the old file, so the server decides about those.
      const free = Math.max(0, usage.limit - usage.used - bytes(waiting.current));
      const fits = (need: number) => {
        if (need <= free) return true;
        refuse(
          `These files don't fit. They need ${formatSize(need)} and you have ${formatSize(free)} free. ` +
            "Nothing was uploaded. Choose fewer files or delete some first.",
        );
        return false;
      };
      if (!fits(bytes(fresh))) return;

      let conflict: Conflict = "fail";
      if (clashing.length > 0) {
        const choice = await new Promise<Choice>((answer) =>
          setQuestion({ taken: clashing.map((f) => f.path), total: files.length, answer }),
        );
        setQuestion(null);
        if (choice === "cancel") return;
        if (choice === "rename" && !fits(bytes(files))) return;
        if (choice === "skip") clashing.length = 0;
        else conflict = choice;
      }

      const added: Job[] = [
        ...fresh.map((f) => ({ ...f, conflict: "fail" as const })),
        ...clashing.map((f) => ({ ...f, conflict })),
      ].map((f) => ({ ...f, id: nextId++, state: "waiting" }));
      if (added.length === 0) return;
      setStopped(false);
      setJobs((all) => {
        const running = all.some((job) => job.state === "waiting");
        return [...all.filter((job) => running || job.state === "failed"), ...added];
      });
    } catch (e) {
      const unreadable = e instanceof DOMException;
      refuse(unreadable ? "Your browser couldn't read those files. Nothing was uploaded." : message(e));
    }
  }, [accept, maxSize]);

  return (
    <UploadContext value={start}>
      {children}

      {(jobs.length > 0 || stopped) && (
        <UploadPanel
          jobs={jobs}
          current={current}
          sent={sent}
          stopped={stopped}
          onCancel={() => {
            setStopped(true);
            setJobs((all) => all.filter((job) => job.state !== "waiting"));
          }}
          onRetry={() => {
            setStopped(false);
            setJobs((all) => all.map((job) => (job.state === "failed" ? { ...job, state: "waiting" } : job)));
          }}
          onClose={() => {
            setStopped(false);
            setJobs([]);
          }}
        />
      )}

      {question && <ConflictDialog {...question} />}

      {problem && (
        <Dialog title={problem.title} onClose={() => setProblem(null)}>
          <Text verbatim>{problem.text}</Text>
          <ButtonRow>
            <Button tone="accent" onClick={() => setProblem(null)}>
              OK
            </Button>
          </ButtonRow>
        </Dialog>
      )}
    </UploadContext>
  );
}

function someNames(files: Picked[]): string {
  const names = files.slice(0, 5).map(({ file }) => `“${file.name}”`);
  return list(files.length > 5 ? [...names, `${files.length - 5} more`] : names);
}

const bytes = (files: { file: File }[]) => files.reduce((sum, f) => sum + f.file.size, 0);
