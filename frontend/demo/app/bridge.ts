// Talks to the bar around the app (../bar/), which is another page.
import { zip } from "../documents/zip";
import { accounts } from "../server/accounts";
import { api, DOWNLOAD, folderContent, originalFile } from "../server/client";
import { ADMIN, CLIENT } from "../server/config";
import { inbox } from "../server/mail";
import { message } from "../../src/lib/message";
import { markActive, secondsIdle } from "../../src/stores/lastActive";
import { useSession } from "../../src/stores/session";

/** What the bar asks for. */
type Request = { go: "visitor" | "inbox" | "admin" | "client" } | { idleSeconds: number };

/** What the bar is told, every second. */
export interface Status {
  role: "admin" | "customer" | null;
  mails: number;
  idleSeconds: number;
  secondsLeft: number | null; // until the session ends
}

const tell = (data: { status: Status } | { download: { name: string; data: Blob } } | { problem: string }) =>
  window.parent.postMessage(data, "*"); // the bar has no address of its own to name here

export function connectBar(navigate: (page: string) => Promise<void>) {
  async function signIn({ email, password }: typeof ADMIN) {
    if (useSession.getState().me?.email !== email) {
      await api.login(email, password);
      await useSession.getState().signedIn();
    }
  }

  async function go(where: "visitor" | "inbox" | "admin" | "client") {
    if (where === "inbox") return navigate("/test-inbox");
    if (where === "visitor") {
      await navigate("/");
      return useSession.getState().signOut();
    }
    if (where === "admin") {
      if (useSession.getState().me?.role !== "admin") await signIn(ADMIN);
      return navigate("/admin");
    }
    await signIn(CLIENT);
    return navigate("/files/");
  }

  /** The app reads idle_seconds only when someone signs in, so change it there as well. */
  function setIdleSeconds(seconds: number) {
    accounts.idleSeconds = seconds;
    const { me } = useSession.getState();
    if (me) useSession.setState({ me: { ...me, idle_seconds: seconds }, secondsLeft: null });
    markActive();
    if (me?.role) api.stillHere().catch(() => {});
  }

  window.addEventListener("message", ({ source, data }: MessageEvent<Request>) => {
    if (source !== window.parent) return;
    if ("go" in data) go(data.go).catch((e) => tell({ problem: message(e) }));
    else setIdleSeconds(data.idleSeconds);
    sendStatus();
  });

  function sendStatus() {
    const role = useSession.getState().me?.role ?? null;
    const { idleSeconds } = accounts;
    const secondsLeft = role && Math.max(0, Math.ceil(idleSeconds - secondsIdle()));
    tell({ status: { role, mails: inbox.length, idleSeconds, secondsLeft } });
  }
  setInterval(sendStatus, 1000);
  useSession.subscribe(sendStatus);
  sendStatus();

  document.addEventListener("click", (e) => {
    const address = (e.target as Element).closest("a[download]")?.getAttribute("href");
    if (!address?.startsWith(DOWNLOAD)) return;
    e.preventDefault();
    download(decodeURIComponent(address.slice(DOWNLOAD.length))).catch((e) => tell({ problem: message(e) }));
  });
}

async function download(path: string) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const content = folderContent(path);
  if (content[0]?.data) return tell({ download: { name, data: originalFile(path) } });
  const entries = await Promise.all(
    content.map(async ({ path, data }) =>
      data ? { path, bytes: new Uint8Array(await data.arrayBuffer()) } : { path: `${path}/`, bytes: new Uint8Array() },
    ),
  );
  tell({ download: { name: `${name}.zip`, data: zip(entries) } });
}
