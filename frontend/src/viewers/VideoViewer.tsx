import { useState } from "react";
import type { SyntheticEvent } from "react";
import { api } from "../api/client";
import type { Item } from "../api/types";
import { Loading, Problem, whyFailed } from "./shared";

const CANT_PLAY = "Your browser can't play this video. You can download it and open it in a video app.";

export function VideoViewer({ item }: { item: Item }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  function onLoadedMetadata(e: SyntheticEvent<HTMLVideoElement>) {
    // With an unknown video format, some browsers play the sound with no picture.
    if (e.currentTarget.videoWidth === 0) setError(CANT_PLAY);
    else setReady(true);
  }

  if (error) return <Problem>{error}</Problem>;
  return (
    <div className="v-video">
      <video
        controls
        playsInline
        preload="metadata"
        src={api.viewUrl(item.path)}
        aria-label={item.name}
        onLoadedMetadata={onLoadedMetadata}
        onError={async () => setError(await whyFailed(item.path, CANT_PLAY))}
      />
      {!ready && <Loading>Loading the video…</Loading>}
    </div>
  );
}
