/**
 * Small original illustrations for the four steps on the home page and the
 * closing call to action. Colours are --ill-* variables (globals.css).
 */
import type { ReactNode } from "react";

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 240 140"
      className="ill block w-full h-auto"
      role="img"
      aria-label={label}
    >
      <rect width="240" height="140" rx="12" className="il-tile" />
      {children}
    </svg>
  );
}

function star(cx: number, cy: number, r: number) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(
      `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`,
    );
  }
  return pts.join(" ");
}

function Cone({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 10} ${y} L${x - 2.5} ${y - 28} L${x + 2.5} ${y - 28} L${x + 10} ${y} Z`}
        className="il-cone"
      />
      <path
        d={`M${x - 6.5} ${y - 10} L${x + 6.5} ${y - 10} L${x + 5} ${y - 17} L${x - 5} ${y - 17} Z`}
        className="il-white"
      />
      <rect
        x={x - 14}
        y={y}
        width={28}
        height={4}
        rx={1.5}
        className="il-cone"
      />
    </g>
  );
}

/** 1 · You report it: a phone photographing a pothole, with the complaint number. */
export function ReportArt() {
  return (
    <Frame label="A phone taking a photo of a pothole">
      <path
        d="M40 46 L62 56 M36 70 L60 70 M40 94 L62 84"
        strokeWidth={3}
        strokeLinecap="round"
        className="il-stroke-mark"
      />
      <rect x={86} y={12} width={68} height={118} rx={11} className="il-ink" />
      <rect
        x={92}
        y={22}
        width={56}
        height={88}
        rx={4}
        className="il-sky-fill"
      />
      <rect x={92} y={70} width={56} height={40} className="il-road" />
      <rect x={96} y={96} width={14} height={3} rx={1.5} className="il-mark" />
      <rect x={130} y={96} width={14} height={3} rx={1.5} className="il-mark" />
      <ellipse cx={120} cy={86} rx={16} ry={5} className="il-hole-in" />
      <ellipse cx={120} cy={87} rx={10} ry={2.6} className="il-hole" />
      <path
        d="M120 64 C120 64 110 55 110 48 A10 10 0 0 1 130 48 C130 55 120 64 120 64 Z"
        className="il-pin"
      />
      <circle cx={120} cy={48} r={3.5} className="il-white" />
      <circle cx={120} cy={120} r={4.5} className="il-white" />
      <rect
        x={150}
        y={26}
        width={70}
        height={26}
        rx={13}
        className="il-card il-card-edge"
      />
      <text x={185} y={43.5} textAnchor="middle" className="il-text">
        #1042
      </text>
    </Frame>
  );
}

/** 2 · An officer reviews it: a checklist with an urgency flag and a magnifier. */
export function ReviewArt() {
  return (
    <Frame label="A checklist being reviewed with a magnifying glass">
      <rect
        x={62}
        y={16}
        width={96}
        height={112}
        rx={7}
        className="il-card il-card-edge"
      />
      <rect x={94} y={10} width={32} height={14} rx={4} className="il-pin" />
      {[42, 64, 86].map((y, i) => (
        <g key={y}>
          <rect
            x={74}
            y={y}
            width={13}
            height={13}
            rx={3}
            className={i < 2 ? "il-pin" : "il-line"}
          />
          {i < 2 && (
            <path
              d={`M77 ${y + 6.5} l3 3 l5 -6`}
              fill="none"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="il-stroke-white"
            />
          )}
          <rect
            x={94}
            y={y + 2}
            width={i === 1 ? 40 : 52}
            height={8}
            rx={4}
            className="il-line"
          />
        </g>
      ))}
      <rect x={74} y={108} width={36} height={10} rx={5} className="il-hood" />
      <path
        d="M168 22 L168 58 M168 22 L192 29 L168 37"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="il-stroke-hood il-hood"
      />
      <circle
        cx={170}
        cy={92}
        r={20}
        strokeWidth={6}
        className="il-glass il-stroke-ink"
      />
      <path
        d="M185 107 L200 122"
        strokeWidth={8}
        strokeLinecap="round"
        className="il-stroke-ink"
      />
    </Frame>
  );
}

/** 3 · An engineer fixes it: a fresh patch, cones, a hard hat and a shovel. */
export function FixArt() {
  return (
    <Frame label="A road being patched between two traffic cones">
      <rect x={12} y={88} width={216} height={40} rx={8} className="il-road" />
      <rect x={24} y={106} width={26} height={4} rx={2} className="il-mark" />
      <rect x={190} y={106} width={26} height={4} rx={2} className="il-mark" />
      <rect x={84} y={98} width={72} height={20} rx={4} className="il-patch" />
      <rect
        x={84}
        y={98}
        width={72}
        height={20}
        rx={4}
        fill="none"
        strokeWidth={2}
        strokeDasharray="5 4"
        className="il-stroke-mark"
      />
      <Cone x={60} y={124} />
      <Cone x={180} y={124} />
      <path d="M96 62 Q120 26 144 62 Z" className="il-hat" />
      <rect x={88} y={58} width={64} height={8} rx={4} className="il-hat" />
      <rect
        x={117}
        y={34}
        width={6}
        height={22}
        rx={3}
        className="il-hat-band"
      />
      <path
        d="M166 24 L184 80"
        strokeWidth={5}
        strokeLinecap="round"
        className="il-stroke-trunk"
      />
      <path
        d="M176 78 L194 74 L198 92 Q190 100 182 96 Z"
        className="il-metal"
      />
      <path
        d="M58 30 l0 12 M52 36 l12 0 M204 44 l0 10 M199 49 l10 0"
        strokeWidth={2.5}
        strokeLinecap="round"
        className="il-stroke-mark"
      />
    </Frame>
  );
}

/** 4 · You rate the repair: a card marked done with four of five stars. */
export function RateArt() {
  return (
    <Frame label="A completed report rated four stars out of five">
      <rect
        x={36}
        y={28}
        width={168}
        height={90}
        rx={11}
        className="il-card il-card-edge"
      />
      <rect
        x={52}
        y={44}
        width={70}
        height={9}
        rx={4.5}
        className="il-line-strong"
      />
      <rect x={52} y={60} width={44} height={8} rx={4} className="il-line" />
      {[0, 1, 2, 3, 4].map((i) => (
        <polygon
          key={i}
          points={star(64 + i * 28, 94, 11)}
          className={i < 4 ? "il-mark" : "il-line"}
        />
      ))}
      <circle cx={196} cy={32} r={17} className="il-pin" />
      <path
        d="M188 32 l6 6 l10 -12"
        fill="none"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="il-stroke-white"
      />
    </Frame>
  );
}

/** Closing box: a pin dropped on a street map, with a pulse. */
export function MapPinArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={`ill ${className}`} aria-hidden>
      <rect width="160" height="120" rx="12" className="il-tile" />
      {[
        [14, 12, 40, 30],
        [62, 12, 46, 30],
        [118, 12, 30, 30],
        [14, 54, 40, 54],
        [118, 54, 30, 24],
        [118, 88, 30, 20],
      ].map(([x, y, w, h]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={4}
          className="il-block"
        />
      ))}
      <path
        d="M0 48 L160 48 M58 0 L58 120 M112 0 L112 120 M58 84 L160 84"
        strokeWidth={8}
        className="il-stroke-street"
      />
      <ellipse cx={86} cy={86} rx={22} ry={7} className="il-pulse" />
      <path
        d="M86 86 C86 86 68 66 68 54 A18 18 0 0 1 104 54 C104 66 86 86 86 86 Z"
        className="il-pin"
      />
      <circle cx={86} cy={54} r={6.5} className="il-white" />
    </svg>
  );
}
