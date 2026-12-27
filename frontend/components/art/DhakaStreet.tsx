/**
 * Original illustration: a Dhaka street. A citizen photographs a pothole,
 * the report pops up, and an engineer is already at work behind the cones.
 * Every colour is an --ill-* variable from globals.css, so it follows dark mode
 * (at night the windows light up).
 */

const BASE = 255; // where buildings meet the footpath

// Distant skyline: [x, width, height]
const FAR: [number, number, number][] = [
  [0, 70, 120],
  [60, 50, 160],
  [105, 60, 110],
  [280, 90, 100],
  [365, 55, 175],
  [420, 70, 130],
  [600, 65, 160],
  [660, 90, 120],
  [745, 50, 185],
  [790, 80, 115],
  [940, 70, 150],
  [1005, 60, 130],
  [1060, 90, 165],
  [1145, 60, 120],
];

// Nearer buildings with windows and shops
const MID = [
  { x: 10, w: 115, h: 120, c: "il-b1", tank: true },
  { x: 130, w: 95, h: 150, c: "il-b2" },
  { x: 230, w: 120, h: 100, c: "il-b3", tank: true },
  { x: 480, w: 100, h: 135, c: "il-b1" },
  { x: 585, w: 130, h: 95, c: "il-b2", tank: true },
  { x: 895, w: 110, h: 140, c: "il-b3" },
  { x: 1010, w: 120, h: 105, c: "il-b1", tank: true },
  { x: 1135, w: 80, h: 130, c: "il-b2" },
];

function Windows({ x, w, top }: { x: number; w: number; top: number }) {
  const out = [];
  for (let y = top + 14; y <= BASE - 60; y += 22)
    for (let cx = x + 12; cx <= x + w - 20; cx += 20)
      out.push(
        <rect
          key={`${cx}-${y}`}
          x={cx}
          y={y}
          width={10}
          height={12}
          rx={1.5}
          className={(cx * 7 + y * 3) % 5 === 0 ? "il-winlit" : "il-win"}
        />,
      );
  return <>{out}</>;
}

function Shopfront({ x, w }: { x: number; w: number }) {
  const stripes = [];
  for (let sx = x + 4; sx < x + w - 6; sx += 12)
    stripes.push(
      <rect
        key={sx}
        x={sx}
        y={BASE - 38}
        width={6}
        height={9}
        className="il-awn-b"
      />,
    );
  return (
    <>
      <rect
        x={x + 10}
        y={BASE - 52}
        width={w - 20}
        height={9}
        rx={1.5}
        className="il-sign"
      />
      <rect x={x} y={BASE - 38} width={w} height={9} className="il-awn-a" />
      {stripes}
      <rect
        x={x + 8}
        y={BASE - 29}
        width={w - 16}
        height={29}
        className="il-shop"
      />
    </>
  );
}

function Tree({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 4} y={205} width={8} height={52} className="il-trunk" />
      <circle cx={x - 20} cy={202} r={18} className="il-leaf2" />
      <circle cx={x + 20} cy={198} r={20} className="il-leaf2" />
      <circle cx={x} cy={188} r={26} className="il-leaf" />
    </g>
  );
}

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="il-cloud">
      <circle cx={0} cy={0} r={18} />
      <circle cx={22} cy={-8} r={22} />
      <circle cx={46} cy={0} r={16} />
      <rect x={-10} y={0} width={66} height={14} rx={7} />
    </g>
  );
}

function Cone({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 12} ${y} L${x - 3} ${y - 32} L${x + 3} ${y - 32} L${x + 12} ${y} Z`}
        className="il-cone"
      />
      <path
        d={`M${x - 8} ${y - 12} L${x + 8} ${y - 12} L${x + 6} ${y - 20} L${x - 6} ${y - 20} Z`}
        className="il-white"
      />
      <rect
        x={x - 16}
        y={y}
        width={32}
        height={5}
        rx={1.5}
        className="il-cone"
      />
    </g>
  );
}

function Wheel({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        strokeWidth={4}
        className="il-stroke-ink"
      />
      {[0, 45, 90, 135].map((a) => (
        <line
          key={a}
          x1={cx + r * Math.cos((a * Math.PI) / 180)}
          y1={cy + r * Math.sin((a * Math.PI) / 180)}
          x2={cx - r * Math.cos((a * Math.PI) / 180)}
          y2={cy - r * Math.sin((a * Math.PI) / 180)}
          strokeWidth={1.2}
          className="il-stroke-metal"
        />
      ))}
      <circle cx={cx} cy={cy} r={3.5} className="il-metal" />
    </g>
  );
}

export default function DhakaStreet({
  className = "",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 1200 360"
      preserveAspectRatio="xMidYMax slice"
      className={`ill ${className}`}
      role="img"
      aria-label="Illustration of a Dhaka street: a resident photographs a pothole while an engineer repairs it"
    >
      <defs>
        <linearGradient id="ill-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--color-surface)" }} />
          <stop offset="1" style={{ stopColor: "var(--ill-sky)" }} />
        </linearGradient>
        <filter id="ill-shadow" x="-20%" y="-30%" width="140%" height="170%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* Sky */}
      <rect width="1200" height="360" fill="url(#ill-sky-grad)" />
      <circle cx={1085} cy={70} r={34} className="il-sun" />
      <Cloud x={250} y={70} />
      <Cloud x={640} y={46} s={0.8} />
      <Cloud x={930} y={95} s={0.65} />
      <path
        d="M520 92 q6 -6 12 0 q6 -6 12 0 M552 78 q5 -5 10 0 q5 -5 10 0"
        fill="none"
        strokeWidth={1.6}
        strokeLinecap="round"
        className="il-stroke-wire"
      />

      {/* Distant skyline, with a mosque */}
      {FAR.map(([x, w, h]) => (
        <rect
          key={x}
          x={x}
          y={BASE - h}
          width={w}
          height={h}
          className="il-far"
        />
      ))}
      <rect x={168} y={170} width={84} height={85} className="il-far2" />
      <path d="M172 172 Q210 112 248 172 Z" className="il-far2" />
      <rect x={207} y={104} width={6} height={14} className="il-far2" />
      <rect x={258} y={108} width={11} height={147} className="il-far2" />
      <path d="M256 110 L263.5 88 L271 110 Z" className="il-far2" />

      {/* Street buildings */}
      {MID.map((b) => (
        <g key={b.x}>
          <rect
            x={b.x}
            y={BASE - b.h}
            width={b.w}
            height={b.h}
            className={b.c}
          />
          <rect
            x={b.x - 3}
            y={BASE - b.h - 4}
            width={b.w + 6}
            height={5}
            className="il-ledge"
          />
          {b.tank && (
            <rect
              x={b.x + b.w - 34}
              y={BASE - b.h - 18}
              width={20}
              height={14}
              rx={2}
              className="il-tank"
            />
          )}
          <Windows x={b.x} w={b.w} top={BASE - b.h} />
          <Shopfront x={b.x} w={b.w} />
        </g>
      ))}

      <Tree x={405} />
      <Tree x={745} />
      <Tree x={860} />

      {/* Electric poles and their famous tangle of wires */}
      {[445, 965].map((x) => (
        <g key={x}>
          <rect
            x={x - 2.5}
            y={128}
            width={5}
            height={129}
            className="il-pole"
          />
          <rect x={x - 16} y={138} width={32} height={4} className="il-pole" />
        </g>
      ))}
      <g fill="none" strokeWidth={1.5} className="il-stroke-wire">
        <path d="M0 148 Q220 178 445 140 Q700 176 965 140 Q1090 168 1200 150" />
        <path d="M0 158 Q220 190 445 148 Q700 188 965 148 Q1090 178 1200 160" />
        <path d="M432 141 c-14 10 6 22 -6 30 c-10 7 12 12 4 18" />
        <path d="M952 142 c12 8 -8 18 6 26" />
      </g>

      {/* Footpath and road */}
      <rect x={0} y={BASE} width={1200} height={17} className="il-walk" />
      <rect x={0} y={BASE + 15} width={1200} height={5} className="il-kerb" />
      <rect x={0} y={BASE + 20} width={1200} height={90} className="il-road" />
      {Array.from({ length: 18 }, (_, i) => (
        <rect
          key={i}
          x={i * 70 - 10}
          y={322}
          width={40}
          height={5}
          rx={2}
          className="il-mark"
        />
      ))}

      {/* Waterlogged gutter by a blocked drain */}
      <rect
        x={452}
        y={BASE + 13}
        width={38}
        height={6}
        rx={1}
        className="il-metal"
      />
      <ellipse cx={475} cy={292} rx={46} ry={7} className="il-water" />
      <ellipse
        cx={462}
        cy={292}
        rx={14}
        ry={2.5}
        fill="none"
        strokeWidth={1.2}
        className="il-stroke-white"
      />
      <ellipse
        cx={492}
        cy={291}
        rx={8}
        ry={1.6}
        fill="none"
        strokeWidth={1.2}
        className="il-stroke-white"
      />

      {/* The pothole, taped off */}
      <ellipse cx={595} cy={302} rx={48} ry={10} className="il-hole-in" />
      <ellipse cx={593} cy={303} rx={35} ry={6} className="il-hole" />
      <path
        d="M548 300 l-12 -4 M640 304 l14 3 l6 -4 M600 312 l4 8"
        fill="none"
        strokeWidth={1.5}
        className="il-stroke-hole"
      />
      <line
        x1={538}
        y1={284}
        x2={655}
        y2={286}
        strokeWidth={3}
        strokeDasharray="8 6"
        className="il-stroke-cone"
      />
      <Cone x={538} y={304} />
      <Cone x={655} y={306} />

      {/* Rickshaw */}
      <g>
        <Wheel cx={290} cy={320} r={24} />
        <Wheel cx={402} cy={326} r={18} />
        <path
          d="M290 320 L332 302 L402 326 M372 296 L392 326"
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          className="il-stroke-ink"
        />
        <rect
          x={262}
          y={282}
          width={70}
          height={22}
          rx={3}
          className="il-hood2"
        />
        <rect x={266} y={288} width={62} height={4} className="il-hood3" />
        <path
          d="M258 286 Q262 234 300 230 Q334 230 338 286 Z"
          className="il-hood"
        />
        <path
          d="M268 262 Q298 246 330 262 M272 276 Q298 262 334 276"
          fill="none"
          strokeWidth={3}
          className="il-stroke-hood2"
        />
        <circle cx={298} cy={246} r={5} className="il-hood2" />
        <rect x={366} y={284} width={16} height={5} rx={2} className="il-ink" />
        <path
          d="M375 284 L390 258"
          strokeWidth={10}
          strokeLinecap="round"
          className="il-stroke-shirt2"
        />
        <path
          d="M377 288 L392 306 L386 318 M380 288 L388 300 L397 312"
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          className="il-stroke-skin"
        />
        <path
          d="M390 262 L410 270"
          strokeWidth={4}
          strokeLinecap="round"
          className="il-stroke-skin"
        />
        <path
          d="M406 266 L414 272"
          strokeWidth={3}
          strokeLinecap="round"
          className="il-stroke-ink"
        />
        <circle cx={394} cy={250} r={7.5} className="il-skin" />
        <path d="M386 248 Q394 238 402 247 Z" className="il-white" />
      </g>

      {/* Bus heading out of frame */}
      <g>
        <rect
          x={1015}
          y={236}
          width={220}
          height={84}
          rx={12}
          className="il-bus"
        />
        <rect x={1015} y={290} width={220} height={9} className="il-bus2" />
        {[1030, 1068, 1106, 1144].map((x) => (
          <rect
            key={x}
            x={x}
            y={250}
            width={30}
            height={26}
            rx={3}
            className="il-buswin"
          />
        ))}
        <rect
          x={1182}
          y={250}
          width={24}
          height={46}
          rx={2}
          className="il-buswin"
        />
        <circle cx={1060} cy={322} r={17} className="il-ink" />
        <circle cx={1060} cy={322} r={7} className="il-metal" />
        <circle cx={1170} cy={322} r={17} className="il-ink" />
        <circle cx={1170} cy={322} r={7} className="il-metal" />
      </g>

      {/* Engineer at work */}
      <g>
        <rect
          x={684}
          y={280}
          width={8}
          height={26}
          rx={2}
          className="il-pant"
        />
        <rect
          x={695}
          y={280}
          width={8}
          height={26}
          rx={2}
          className="il-pant"
        />
        <rect
          x={678}
          y={248}
          width={30}
          height={38}
          rx={7}
          className="il-vest"
        />
        <rect x={678} y={266} width={30} height={4} className="il-white" />
        <path
          d="M682 256 L662 264"
          strokeWidth={7}
          strokeLinecap="round"
          className="il-stroke-vest"
        />
        <rect
          x={651}
          y={250}
          width={15}
          height={20}
          rx={2}
          className="il-ink"
        />
        <rect
          x={653}
          y={253}
          width={11}
          height={13}
          rx={1}
          className="il-buswin"
        />
        <circle cx={693} cy={238} r={9.5} className="il-skin" />
        <path d="M681 236 Q693 218 705 236 Z" className="il-hat" />
        <rect x={679} y={234} width={29} height={4} rx={2} className="il-hat" />
      </g>

      {/* Resident reporting it */}
      <g>
        <rect
          x={795}
          y={244}
          width={8}
          height={26}
          rx={2}
          className="il-pant"
        />
        <rect
          x={806}
          y={244}
          width={8}
          height={26}
          rx={2}
          className="il-pant"
        />
        <rect
          x={790}
          y={208}
          width={30}
          height={42}
          rx={9}
          className="il-shirt"
        />
        <path
          d="M796 218 L776 206"
          strokeWidth={8}
          strokeLinecap="round"
          className="il-stroke-shirt"
        />
        <rect
          x={764}
          y={192}
          width={13}
          height={20}
          rx={2.5}
          className="il-ink"
        />
        <path
          d="M760 200 L744 196 M760 205 L742 208 M761 210 L748 220"
          strokeWidth={2}
          strokeLinecap="round"
          className="il-stroke-mark"
        />
        <circle cx={805} cy={196} r={10.5} className="il-skin" />
        <path
          d="M794 194 Q805 178 816 194 L816 188 Q805 176 794 188 Z"
          className="il-ink"
        />
      </g>

      {/* Pin and the report it creates */}
      <path
        d="M770 190 Q774 182 784 172"
        fill="none"
        strokeWidth={1.6}
        strokeDasharray="3 5"
        strokeLinecap="round"
        className="il-stroke-pin"
      />
      {/* Shifted left so it stays in frame on phones */}
      <g transform="translate(-70 -8)">
        <g filter="url(#ill-shadow)">
          <rect
            x={818}
            y={112}
            width={186}
            height={62}
            rx={12}
            className="il-card"
          />
        </g>
        <path
          d="M846 160 C846 160 832 146 832 136 A14 14 0 0 1 860 136 C860 146 846 160 846 160 Z"
          className="il-pin"
        />
        <circle cx={846} cy={136} r={5} className="il-white" />
        <rect
          x={870}
          y={126}
          width={96}
          height={9}
          rx={4.5}
          className="il-line-strong"
        />
        <rect
          x={870}
          y={144}
          width={56}
          height={8}
          rx={4}
          className="il-line"
        />
        <rect
          x={934}
          y={142}
          width={56}
          height={13}
          rx={6.5}
          className="il-mark"
        />
        <path
          d="M944 148.5 l4 4 l7 -8"
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="il-stroke-ink"
        />
      </g>
    </svg>
  );
}
