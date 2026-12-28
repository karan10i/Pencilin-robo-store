import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { api } from "../api/client";
import type { Item } from "../api/types";
import { Loading, Problem, whyFailed, ZoomButtons } from "./shared";

const MAX_ZOOM = 12;
const STEP = 1.4;

/** `zoom` 1 fits the area. `x` and `y` move the picture from the centre, in pixels. */
interface Place {
  zoom: number;
  x: number;
  y: number;
}
const FIT: Place = { zoom: 1, x: 0, y: 0 };

export function ImageViewer({ item }: { item: Item }) {
  const area = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [place, setPlace] = useState(FIT);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  /** Keeps the zoom in range and the picture inside the area. */
  function limit({ zoom, x, y }: Place): Place {
    const roomX = Math.max(0, (image.current!.offsetWidth * zoom - area.current!.clientWidth) / 2);
    const roomY = Math.max(0, (image.current!.offsetHeight * zoom - area.current!.clientHeight) / 2);
    return { zoom, x: Math.min(roomX, Math.max(-roomX, x)), y: Math.min(roomY, Math.max(-roomY, y)) };
  }

  const pan = (dx: number, dy: number) => setPlace((p) => limit({ ...p, x: p.x + dx, y: p.y + dy }));

  /** Zooms around a point on the screen, or around the centre. */
  function zoomBy(factor: number, at?: { x: number; y: number }) {
    const box = area.current!.getBoundingClientRect();
    const x = at ? at.x - box.left - box.width / 2 : 0;
    const y = at ? at.y - box.top - box.height / 2 : 0;
    setPlace((p) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, p.zoom * factor));
      const ratio = zoom / p.zoom;
      return limit({ zoom, x: x - (x - p.x) * ratio, y: y - (y - p.y) * ratio });
    });
  }

  useEffect(() => {
    if (!loaded) return;
    const box = area.current!;
    // React's onWheel can't stop the page from scrolling, so listen directly.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pixels = e.deltaMode === 0 ? e.deltaY : e.deltaY * 16;
      // A touchpad pinch arrives as a wheel event with ctrlKey and small steps.
      zoomBy(Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.002)), { x: e.clientX, y: e.clientY });
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    const resized = new ResizeObserver(() => setPlace(limit));
    resized.observe(box);
    return () => {
      box.removeEventListener("wheel", onWheel);
      resized.disconnect();
    };
  }, [loaded]);

  function onPointerDown(e: PointerEvent) {
    area.current!.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function onPointerMove(e: PointerEvent) {
    const before = fingers.current.get(e.pointerId);
    if (!before || !loaded) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    if (!other) return pan(now.x - before.x, now.y - before.y);
    // Two fingers: move by half of what this finger moved, and zoom by the change in distance.
    pan((now.x - before.x) / 2, (now.y - before.y) / 2);
    const distance = (a: typeof now) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
    zoomBy(distance(now) / distance(before), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
  }

  const onPointerEnd = (e: PointerEvent) => fingers.current.delete(e.pointerId);

  function onKeyDown(e: KeyboardEvent) {
    if (!loaded || e.ctrlKey || e.metaKey || e.altKey) return;
    const actions: Record<string, () => void> = {
      "+": () => zoomBy(STEP),
      "=": () => zoomBy(STEP),
      "-": () => zoomBy(1 / STEP),
      "0": () => setPlace(FIT),
    };
    if (place.zoom > 1) {
      actions.ArrowLeft = () => pan(60, 0);
      actions.ArrowRight = () => pan(-60, 0);
      actions.ArrowUp = () => pan(0, 60);
      actions.ArrowDown = () => pan(0, -60);
    }
    if (!actions[e.key]) return;
    e.preventDefault();
    e.stopPropagation(); // the page may use the arrow keys to go to the next file
    actions[e.key]();
  }

  if (error) return <Problem>{error}</Problem>;
  return (
    <div className="v-column" onKeyDown={onKeyDown}>
      <div
        ref={area}
        className="v-image"
        data-zoomed={place.zoom > 1}
        tabIndex={0}
        role="group"
        aria-label="Picture. Plus and minus zoom, 0 fits, arrow keys move."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={(e) => loaded && (place.zoom > 1 ? setPlace(FIT) : zoomBy(3, { x: e.clientX, y: e.clientY }))}
      >
        <img
          ref={image}
          src={api.viewUrl(item.path)}
          alt={item.name}
          draggable={false}
          style={{ transform: `translate(${place.x}px, ${place.y}px) scale(${place.zoom})` }}
          onLoad={() => setLoaded(true)}
          onError={async () => setError(await whyFailed(item.path, "This picture is damaged or in a format the browser can't show. You can download it."))}
        />
        {!loaded && <Loading>Loading the picture…</Loading>}
      </div>
      {loaded && (
        <div className="v-bar">
          <ZoomButtons
            label={`${Math.round(place.zoom * 100)}%`}
            onOut={() => zoomBy(1 / STEP)}
            onFit={() => setPlace(FIT)}
            onIn={() => zoomBy(STEP)}
          />
        </div>
      )}
    </div>
  );
}
