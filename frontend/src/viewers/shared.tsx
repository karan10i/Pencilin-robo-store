// Small pieces that several viewers use.
import type { ReactNode } from "react";
import { api, SIGNED_OUT } from "../api/client";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { Text } from "../components/ui/Text";

export function Loading({ children = "Loading…" }: { children?: ReactNode }) {
  return (
    <div className="v-message" role="status">
      <Spinner />
      <Text>{children}</Text>
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <div className="v-message" role="alert">
      <Text>{children}</Text>
    </div>
  );
}

/**
 * Images, audio and video report that a file failed, but not what the server said.
 * This asks the server again for the first byte only, and returns its message, or `otherwise`
 * when the server did send the file.
 */
export async function whyFailed(path: string, otherwise: string): Promise<string> {
  try {
    const r = await fetch(api.viewUrl(path), { headers: { Range: "bytes=0-0" } });
    if (r.ok || r.status === 416) { // 416: the file is empty
      r.body?.cancel();
      return otherwise;
    }
    if (r.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
    const body = await r.json().catch(() => null);
    return typeof body?.detail === "string" ? body.detail : otherwise;
  } catch {
    return "Can't reach the server. Check your connection.";
  }
}

export function ZoomButtons(props: { label: string; onOut: () => void; onFit: () => void; onIn: () => void }) {
  return (
    <div className="v-zoom" role="group" aria-label="Zoom">
      <Button variant="quiet" onClick={props.onOut} aria-label="Zoom out">
        −
      </Button>
      <Button variant="quiet" onClick={props.onFit} aria-label={`Fit to the area. Zoom is ${props.label}`} title="Fit">
        {props.label}
      </Button>
      <Button variant="quiet" onClick={props.onIn} aria-label="Zoom in">
        +
      </Button>
    </div>
  );
}
