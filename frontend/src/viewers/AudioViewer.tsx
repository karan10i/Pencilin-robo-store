import { useState } from "react";
import { api } from "../api/client";
import type { Item } from "../api/types";
import { Loading, Problem, whyFailed } from "./shared";

export function AudioViewer({ item }: { item: Item }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  if (error) return <Problem>{error}</Problem>;
  return (
    <div className="v-audio">
      <p className="v-audio-name">{item.name}</p>
      <audio
        controls
        preload="metadata"
        src={api.viewUrl(item.path)}
        aria-label={item.name}
        hidden={!ready}
        onLoadedMetadata={() => setReady(true)}
        onError={async () => setError(await whyFailed(item.path, "This audio file can't be played here. You can download it."))}
      />
      {!ready && <Loading>Preparing the audio. The first time can take some seconds.</Loading>}
    </div>
  );
}
