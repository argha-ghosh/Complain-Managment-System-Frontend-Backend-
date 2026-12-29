"use client";

// Small, dependency-free charts. Colours come from the --series-N variables in
// globals.css (validated categorical slots, light and dark). Text always uses text colours.

import { useState, type ReactNode } from "react";

export type Series = { key: string; label: string; color: string };

function niceMax(v: number) {
    if (v <= 4) return 4;
    const pow = 10 ** Math.floor(Math.log10(v));
    const step = [1, 2, 2.5, 5, 10].find((m) => (m * pow) * 4 >= v)! * pow;
    return step * 4;
}

export function Legend({ series }: { series: Series[] }) {
    return (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Legend">
            {series.map((s) => (
                <li key={s.key} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
                    {s.label}
                </li>
            ))}
        </ul>
    );
}

/** Grouped columns over a category axis, e.g. reports per month. Hover/focus a group for its numbers. */
export function ColumnChart<T extends Record<string, string | number>>({ data, xKey, series, formatX, height = 220 }: {
    data: T[];
    xKey: keyof T;
    series: Series[];
    formatX?: (v: string) => string;
    height?: number;
}) {
    const [active, setActive] = useState<number | null>(null);
    const max = niceMax(Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0))));
    const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
    const label = (d: T) => (formatX ? formatX(String(d[xKey])) : String(d[xKey]));

    return (
        <div className="relative" onMouseLeave={() => setActive(null)}>
            <div className="flex gap-2">
                {/* y axis */}
                <div className="relative w-7 shrink-0 text-[10px] text-slate-400 tabular-nums" style={{ height }} aria-hidden>
                    {ticks.map((t) => (
                        <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>{t}</span>
                    ))}
                </div>
                <div className="relative flex-1 min-w-0">
                    {/* gridlines */}
                    <div className="absolute inset-x-0 top-0" style={{ height }} aria-hidden>
                        {ticks.map((t) => (
                            <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-slate-300" : "border-slate-100"}`} style={{ bottom: `${(t / max) * 100}%` }} />
                        ))}
                    </div>
                    <div className="relative flex" style={{ height }} role="list">
                        {data.map((d, i) => (
                            <div
                                key={String(d[xKey])}
                                role="listitem"
                                tabIndex={0}
                                aria-label={`${label(d)}: ${series.map((s) => `${s.label} ${d[s.key]}`).join(", ")}`}
                                onMouseEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                onBlur={() => setActive(null)}
                                className={`flex-1 flex items-end justify-center gap-0.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${active === i ? "bg-slate-100/70" : ""}`}
                            >
                                {series.map((s) => {
                                    const v = Number(d[s.key]) || 0;
                                    return (
                                        <div
                                            key={s.key}
                                            className="w-full max-w-3 sm:max-w-[14px] rounded-t transition-[height] duration-500"
                                            style={{ height: `${(v / max) * 100}%`, minHeight: v ? 2 : 0, background: s.color }}
                                        />
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                    {/* x axis */}
                    <div className="flex mt-1.5" aria-hidden>
                        {data.map((d, i) => (
                            <span key={String(d[xKey])} className={`flex-1 text-center text-[10px] text-slate-500 ${i % 2 ? "hidden sm:block" : ""}`}>{label(d)}</span>
                        ))}
                    </div>
                    {active !== null && data[active] && (
                        <div
                            className="pointer-events-none absolute z-10 top-0 rounded-xl bg-surface px-3 py-2 text-xs shadow-lift ring-1 ring-slate-200 whitespace-nowrap"
                            style={{ left: `${((active + 0.5) / data.length) * 100}%`, transform: `translateX(${active > data.length / 2 ? "-105%" : "5%"})` }}
                        >
                            <p className="font-bold text-slate-900 mb-1">{label(data[active])}</p>
                            {series.map((s) => (
                                <p key={s.key} className="flex items-center gap-2 text-slate-600">
                                    <span className="w-2 h-2 rounded-sm" style={{ background: s.color }} /> {s.label}
                                    <span className="ml-auto pl-3 font-semibold text-slate-900 tabular-nums">{data[active][s.key]}</span>
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/** Horizontal bars for one measure, value at the tip. `extra` adds a quiet note per row. */
export function BarList({ rows, color = "var(--series-1)", empty = "No data yet." }: {
    rows: { label: ReactNode; value: number; extra?: ReactNode; title?: string }[];
    color?: string;
    empty?: string;
}) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    if (!rows.length) return <p className="text-sm text-slate-500">{empty}</p>;
    return (
        <ul className="space-y-3">
            {rows.map((r, i) => (
                <li key={i} title={r.title} className="group">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium text-slate-700">{r.label}</span>
                        {r.extra && <span className="shrink-0 text-xs text-slate-500">{r.extra}</span>}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                        <div className="flex-1 h-2.5 rounded-r bg-slate-100">
                            <div className="h-full rounded-r transition-[width] duration-700 group-hover:brightness-110" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 3 : 0, background: color }} />
                        </div>
                        <span className="w-8 text-right text-sm font-semibold text-slate-900 tabular-nums">{r.value}</span>
                    </div>
                </li>
            ))}
        </ul>
    );
}

/** One whole split into parts (e.g. complaints by status), with a legend that carries the numbers. */
export function SegmentedBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
    const total = parts.reduce((s, p) => s + p.value, 0);
    if (!total) return <p className="text-sm text-slate-500">No complaints yet.</p>;
    return (
        <div>
            <div className="flex h-4 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
                {parts.filter((p) => p.value).map((p) => (
                    <div key={p.label} title={`${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`} style={{ flexGrow: p.value, background: p.color }} />
                ))}
            </div>
            <ul className="mt-4 grid min-[360px]:grid-cols-2 gap-3">
                {parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-2 text-sm">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: p.color }} aria-hidden />
                        <span className="text-slate-600">{p.label}</span>
                        <span className="ml-auto font-semibold text-slate-900 tabular-nums">{p.value}</span>
                        <span className="w-9 text-right text-xs text-slate-400 tabular-nums">{Math.round((p.value / total) * 100)}%</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
