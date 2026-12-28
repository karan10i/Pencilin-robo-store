// The picture on the landing page: an open steel cupboard, the kind many Indian homes keep papers in.
import "./Cupboard.css";

// The files standing on a shelf. x and width in the drawing, height up from the shelf.
const files = [
  { shelf: 226, x: 186, w: 44, h: 134, color: "buff", label: "House" },
  { shelf: 226, x: 230, w: 44, h: 120, color: "white", label: "Marks" },
  { shelf: 226, x: 274, w: 52, h: 140, color: "blue", label: "Letters" },
  { shelf: 226, x: 326, w: 40, h: 112, color: "red", label: "Tax" },
  { shelf: 554, x: 184, w: 50, h: 136, color: "red", label: "Work" },
  { shelf: 554, x: 234, w: 42, h: 122, color: "buff", label: "Bank" },
];

export function Cupboard() {
  return (
    <svg className="cupboard" viewBox="36 2 630 613" role="img" aria-label="An open cupboard with labelled files and a document">
      {/* hard shadow */}
      <path d="M526 60 L638 22 L660 30 V640 L526 590 V640 H186 V572 H526 Z" className="ink" />

      {/* feet and body */}
      <path d="M186 560 h44 v36 h-44z M456 560 h44 v36 h-44z" className="ink" />
      <rect x="160" y="42" width="360" height="530" className="steel line" />
      <rect x="180" y="62" width="320" height="492" className="inside line" />

      {/* doors */}
      <path d="M160 42 L42 8 V612 L160 572 Z" className="steel line" />
      <path d="M140 74 L64 52 V300 L140 298 Z M140 326 L64 330 V568 L140 542 Z" className="panel line" />
      <path d="M520 42 L638 8 V612 L520 572 Z" className="steel line" />
      <path d="M540 74 L616 52 V268 L540 270 Z M540 366 L616 370 V568 L540 542 Z" className="panel line" />

      {/* handle and key on the right door */}
      <path d="M596 292 h20 v52 h-20z" className="white line" />
      <circle cx="560" cy="306" r="11" className="ink" />
      <path d="M560 306 v34" className="string" />
      <path d="M542 340 h36 v44 l-18 14 l-18 -14z" className="red line" />

      {/* shelves */}
      <path d="M180 226 H500 M180 390 H500" className="shelf" />

      {files.map((f) => (
        <g key={f.label}>
          <rect x={f.x} y={f.shelf - f.h} width={f.w} height={f.h - 4} className={`${f.color} line`} />
          <text
            className={f.color === "blue" ? "on-blue" : undefined}
            transform={`translate(${f.x + f.w / 2 + 8} ${f.shelf - 18}) rotate(-90)`}
          >
            {f.label}
          </text>
        </g>
      ))}
      {/* one file leaning on the others */}
      <path d="M372 222 L408 100 L446 112 L410 222 Z" className="white line" />

      {/* a bundle tied with red tape */}
      <path d="M204 352 h186 v34 h-186z" className="buff line" />
      <path d="M214 320 h170 v32 h-170z" className="white line" />
      <path d="M200 290 h180 v30 h-180z" className="blue line" />
      <path d="M284 290 h20 v96 h-20z" className="red line" />
      <path d="M294 290 C246 292 240 242 266 246 C286 250 292 274 294 290 C296 274 302 250 322 246 C348 242 342 292 294 290 Z" className="red line" />

      {/* the document in front */}
      <path d="M316 356 h164 l44 44 v214 h-208z" className="ink" />
      <path d="M302 342 h160 l44 44 v212 h-204z" className="white line" />
      <path d="M462 342 v44 h44z" className="buff line" />
      <path d="M326 376 h84 v34 h-84z" className="red line" />
      <text x="345" y="401">PDF</text>
      <path d="M326 440 h156 M326 468 h156 M326 496 h156 M326 524 h156 M326 552 h96" className="writing" />
    </svg>
  );
}
