"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type ThemeChoice = "light" | "dark" | "system";


const EVENT = "themechange";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function subscribe(onChange: () => void) {
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    const m = media();
    const onSystem = () => {
        apply(readChoice());
        onChange();
    };
    m.addEventListener("change", onSystem);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener("storage", onChange);
        m.removeEventListener("change", onSystem);
    };
}

function readChoice(): ThemeChoice {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
}

function apply(choice: ThemeChoice) {
    const dark = choice === "dark" || (choice === "system" && media().matches);
    document.documentElement.classList.toggle("dark", dark);
}

export function setTheme(choice: ThemeChoice) {
    localStorage.setItem("theme", choice);
    apply(choice);
    window.dispatchEvent(new Event(EVENT));
}

export function useTheme(): ThemeChoice {
    return useSyncExternalStore(subscribe, readChoice, () => "system");
}

const NEXT: Record<ThemeChoice, ThemeChoice> = { light: "dark", dark: "system", system: "light" };
const LABEL: Record<ThemeChoice, string> = { light: "Light theme", dark: "Dark theme", system: "Theme follows your device" };

/** Cycles light → dark → system. */
export function ThemeToggle({ className = "" }: { className?: string }) {
    const theme = useTheme();
    const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
    return (
        <button
            type="button"
            onClick={() => setTheme(NEXT[theme])}
            aria-label={`${LABEL[theme]}. Switch theme`}
            title={`${LABEL[theme]} — click to change`}
            className={`w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition ${className}`}
        >
            <Icon className="w-[18px] h-[18px]" />
        </button>
    );
}
