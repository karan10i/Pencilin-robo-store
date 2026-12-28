import type { ReactNode } from "react";
import type { Size } from "./props";
import "./Icon.css";

// Every icon is drawn with lines on a 24 by 24 grid and takes the colour of the text around it.
const shapes = {
  folder: <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2.4 2.5h8A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />,
  photo: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="1.5" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m3.5 17.5 5-4.5 3.5 3 4-4.5 4.5 4.5" />
    </>
  ),
  note: <path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 8.5h7M8.5 12h4" />,
  audio: (
    <>
      <path d="M9 17.5V5.5l10-2v12" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="15.5" r="2.5" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  document: <path d="M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 12.5h6.5M9 16h6.5" />,
  other: <path d="M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5" />,
  ask: <path d="M4 5h16v11.5h-8L7.5 20v-3.5H4zM8 9.2h8M8 12.4h5" />,
  plan: <path d="M4 5.5h16v5H4zM4 13.5h16v5H4zM7.5 8h.01M7.5 16h.01" />,
  signOut: <path d="M10 4H5v16h5M9.5 12H20M16 8l4 4-4 4" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  search: <path d="M16.2 16.2 20.5 20.5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z" />,
  upload: <path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4 15v5h16v-5" />,
  download: <path d="M12 4v11.5M7.5 11l4.5 4.5 4.5-4.5M4 15v5h16v-5" />,
  folderUp: <path d="M3 18.5V5.5h6L11.5 8H21v10.5zM12 16v-5M9.8 13l2.2-2.2 2.2 2.2" />,
  folderPlus: <path d="M3 18.5V5.5h6L11.5 8H21v10.5zM12 10.7v5M9.5 13.2h5" />,
  edit: <path d="m4.5 19.5 1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5" />,
  move: <path d="M3 18.5V5.5h6L11.5 8H21v10.5zM8.5 13.2h7M13 10.7l2.5 2.5-2.5 2.5" />,
  trash: <path d="M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5M10.3 10v6.5M13.7 10v6.5" />,
  more: <path d="M12 5.5h.01M12 12h.01M12 18.5h.01" strokeWidth="2.6" />,
  close: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />,
  previous: <path d="m14.5 5-7 7 7 7" />,
  next: <path d="m9.5 5 7 7-7 7" />,
  list: <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  grid: <path d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z" />,
  fullScreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  leaveFullScreen: <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
  display: <path d="M3 18 8 5.5 13 18M4.7 14h6.6M15 13.6a3 3 0 1 1 0 3.4M20.5 11.5V18" />,
  fitWidth: <path d="M3.5 5v14M20.5 5v14M7 12h10M9.5 9 6.8 12l2.7 3M14.5 9l2.7 3-2.7 3" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof shapes;

/** Decoration only: the button or link around it needs a text or an aria-label. Every Kind has an icon. */
export function Icon({ name, size = "s" }: { name: IconName; size?: Size }) {
  return (
    <svg
      className={`icon size-${size}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}
