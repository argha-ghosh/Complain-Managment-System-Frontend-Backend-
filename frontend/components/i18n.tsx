"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { LANG_COOKIE, translate, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

/** The language comes from the server (the `lang` cookie), so the first paint is already right. */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
    return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
    return useContext(LangContext);
}

export function useT() {
    const lang = useLang();
    return useCallback((text: string) => translate(lang, text), [lang]);
}

/** EN / বাং switch. Saves the choice for a year and re-renders the page in place. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
    const lang = useLang();
    const router = useRouter();
    const next: Lang = lang === "en" ? "bn" : "en";

    function change() {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.lang = next;
        router.refresh();
    }

    return (
        <button
            type="button"
            onClick={change}
            className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition ${className}`}
            title={next === "bn" ? "বাংলায় দেখুন" : "View in English"}
            aria-label={next === "bn" ? "বাংলায় দেখুন (Switch to Bangla)" : "Switch to English"}
            lang={next}
        >
            <Languages className="w-4 h-4" />
            {next === "bn" ? "বাং" : "EN"}
        </button>
    );
}
