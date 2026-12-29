type Box = { x: number; y: number; width: number; title: string; note: string; strong?: boolean };

type Drawing = {
  width: number;
  height: number;
  boxes: Box[];
  steps: string[]; // The lines every answer takes, and the last one when it passes.
  detour: string[]; // The lines it takes when it fails.
  pass: string; // The whole route of an answer that passes the checks, for the moving dot.
  fail: string; // The whole route of one that does not.
  labels: { x: number; y: number; text: string; anchor?: "middle" }[];
};

const BOX_HEIGHT = 76;

const WIDE: Drawing = {
  width: 1088,
  height: 292,
  boxes: [
    { x: 1, y: 30, width: 200, title: "Your app", note: "asks as it does today" },
    { x: 297, y: 30, width: 200, title: "Small model", note: "answers first", strong: true },
    { x: 593, y: 30, width: 200, title: "Checks", note: "your rules, every answer" },
    { x: 887, y: 30, width: 200, title: "Your app", note: "gets the answer" },
    { x: 593, y: 208, width: 200, title: "Big model", note: "answers instead" },
  ],
  steps: ["M205 68 H291", "M501 68 H587", "M797 68 H881"],
  detour: ["M693 110 V202", "M797 246 H987 V112"],
  pass: "M201 68 H887",
  fail: "M201 68 H693 V246 H987 V106",
  labels: [
    { x: 840, y: 54, text: "Pass", anchor: "middle" },
    { x: 709, y: 162, text: "Fail" },
  ],
};

const TALL: Drawing = {
  width: 320,
  height: 560,
  boxes: [
    { x: 1, y: 1, width: 190, title: "Your app", note: "asks as it does today" },
    { x: 1, y: 125, width: 190, title: "Small model", note: "answers first", strong: true },
    { x: 1, y: 249, width: 190, title: "Checks", note: "your rules, every answer" },
    { x: 129, y: 373, width: 190, title: "Big model", note: "answers instead" },
    { x: 1, y: 483, width: 190, title: "Your app", note: "gets the answer" },
  ],
  steps: ["M64 81 V119", "M64 205 V243", "M64 329 V477"],
  detour: ["M195 287 H256 V367", "M256 453 V521 H197"],
  pass: "M64 77 V483",
  fail: "M64 77 V287 H256 V521 H191",
  labels: [
    { x: 24, y: 412, text: "Pass" },
    { x: 214, y: 276, text: "Fail" },
  ],
};

// What happens to one answer: straight through when it passes, by way of the big model when it does not.
export function RouteDiagram() {
  return (
    <figure>
      <Diagram drawing={WIDE} className="hidden md:block" />
      <Diagram drawing={TALL} className="mx-auto max-w-[340px] md:hidden" />
      <figcaption className="sr-only">
        Your app asks the small model first. If the answer passes your checks, the app gets it. If not, the big model
        answers instead.
      </figcaption>
    </figure>
  );
}

function Diagram({ drawing, className }: { drawing: Drawing; className: string }) {
  const arrow = `arrow-${drawing.width}`;
  return (
    <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} className={`w-full ${className}`} aria-hidden>
      <marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" orient="auto">
        <path d="M2.5 1.5 8 5 2.5 8.5" className="fill-none stroke-[#a5a39f]" strokeWidth={1.4} />
      </marker>
      {[...drawing.steps, ...drawing.detour].map((line) => (
        <path
          key={line}
          d={line}
          className="fill-none stroke-[#a5a39f]"
          strokeDasharray={drawing.detour.includes(line) ? "4 5" : undefined}
          markerEnd={`url(#${arrow})`}
        />
      ))}
      <circle r="5" className="traveller fill-emerald-300" style={{ offsetPath: `path("${drawing.pass}")` }} />
      <circle
        r="5"
        className="traveller fill-rose-300"
        style={{ offsetPath: `path("${drawing.fail}")`, animationDelay: "3.5s", opacity: 0 }}
      />
      {drawing.boxes.map((box, index) => (
        <g key={index}>
          <rect
            x={box.x}
            y={box.y}
            width={box.width}
            height={BOX_HEIGHT}
            rx={18}
            className={box.strong ? "fill-text" : "fill-panel stroke-white/15"}
          />
          <text x={box.x + 22} y={box.y + 34} className={`text-[17px] font-medium ${box.strong ? "fill-bg" : "fill-text"}`}>
            {box.title}
          </text>
          <text x={box.x + 22} y={box.y + 56} className={`text-[14px] ${box.strong ? "fill-bg/70" : "fill-text/60"}`}>
            {box.note}
          </text>
        </g>
      ))}
      {drawing.labels.map((label) => (
        <text key={label.text} x={label.x} y={label.y} textAnchor={label.anchor} className="fill-text/70 text-[14px]">
          {label.text}
        </text>
      ))}
    </svg>
  );
}
