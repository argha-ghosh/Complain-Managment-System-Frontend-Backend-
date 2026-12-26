"use client";

// Shared pieces of the sign-in and sign-up pages, so both look the same

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";

export type RoleOption<T extends string> = {
    value: T;
    label: string;
    blurb: string;
    Icon: LucideIcon;
    /** Greyed-out tile: still selectable, used for roles that can't do this action themselves */
    muted?: boolean;
};

/** 2×2 grid of role tiles (radio group). */
export function RolePicker<T extends string>({ legend, options, value, onChange }: { legend: string; options: RoleOption<T>[]; value: T; onChange: (v: T) => void }) {
    return (
        <fieldset>
            <legend className="text-sm font-semibold text-slate-700 mb-2.5">{legend}</legend>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={legend}>
                {options.map(({ value: v, label, blurb, Icon, muted }) => {
                    const active = v === value;
                    return (
                        <button
                            key={v}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onChange(v)}
                            className={`group relative flex flex-col sm:flex-row items-center gap-2 sm:gap-3 rounded-xl p-3 text-center sm:text-left transition ${
                                active ? "bg-brand-50 ring-2 ring-brand-500 shadow-sm" : "bg-surface ring-1 ring-slate-200 hover:ring-slate-300 hover:bg-slate-50"
                            } ${muted && !active ? "opacity-70" : ""}`}
                        >
                            <span
                                className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center transition ${
                                    active ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow" : "bg-slate-100 text-slate-500 group-hover:text-slate-700"
                                }`}
                            >
                                <Icon className="w-5 h-5" />
                            </span>
                            <span className="min-w-0">
                                <span className={`block text-sm font-bold leading-tight ${active ? "text-brand-900" : "text-slate-800"}`}>{label}</span>
                                <span className="hidden sm:block text-xs text-slate-500 truncate">{blurb}</span>
                            </span>
                            {active && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-brand-500" aria-hidden />}
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}

const authInputClass =
    "w-full h-12 rounded-xl bg-surface pl-10 text-sm text-slate-800 placeholder:text-slate-400 ring-1 ring-slate-300 shadow-sm transition " +
    "hover:ring-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

/** Tall input with a leading icon; password inputs get a show/hide button. */
export function AuthInput({ icon: Icon, type = "text", className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & { icon: LucideIcon }) {
    const [show, setShow] = useState(false);
    const isPassword = type === "password";
    return (
        <span className="relative block flex-1">
            <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input {...props} type={isPassword && show ? "text" : type} className={`${authInputClass} ${isPassword ? "pr-12" : "pr-4"} ${className}`} />
            {isPassword && (
                <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    aria-label={show ? "Hide password" : "Show password"}
                >
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
            )}
        </span>
    );
}

/** Label + control + optional hint, spaced like the sign-in page. */
export function AuthField({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">{label}</span>
            {children}
            {hint && <span className="text-xs text-slate-400">{hint}</span>}
        </div>
    );
}
