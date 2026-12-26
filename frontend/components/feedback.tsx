"use client";

// Toasts and confirm dialogs, replacing the browser's alert() and confirm().
// Call them from anywhere in client code:
//   toast.success("Saved");   if (await confirmDialog({ title: "Delete?" })) …

import { useEffect, useRef, useSyncExternalStore } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/* ── Tiny store shared by the helpers and the hosts ───────────────────── */

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; message: string };
type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type ConfirmState = (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;

let toasts: ToastItem[] = [];
let confirmState: ConfirmState = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
};

function dismiss(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
}

function push(kind: ToastKind, message: string) {
    const id = nextId++;
    toasts = [...toasts.slice(-3), { id, kind, message }];
    emit();
    setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4000);
}

export const toast = {
    success: (message: string) => push("success", message),
    error: (message: string) => push("error", message),
    info: (message: string) => push("info", message),
};

/** Resolves true when the person confirms, false when they cancel. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
    confirmState?.resolve(false);
    return new Promise((resolve) => {
        confirmState = { ...options, resolve };
        emit();
    });
}

function closeConfirm(ok: boolean) {
    confirmState?.resolve(ok);
    confirmState = null;
    emit();
}

/* ── Hosts, rendered once in the root layout ─────────────────────────── */

const STYLE: Record<ToastKind, { Icon: typeof Info; ring: string; icon: string }> = {
    success: { Icon: CheckCircle2, ring: "ring-brand-200", icon: "text-brand-600" },
    error: { Icon: XCircle, ring: "ring-red-200", icon: "text-red-600" },
    info: { Icon: Info, ring: "ring-sky-200", icon: "text-sky-600" },
};

export function FeedbackHost() {
    const items = useSyncExternalStore(subscribe, () => toasts, () => toasts);
    const dialog = useSyncExternalStore(subscribe, () => confirmState, () => null);
    return (
        <>
            <div aria-live="polite" className="fixed z-[70] bottom-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none">
                {items.map((t) => {
                    const { Icon, ring, icon } = STYLE[t.kind];
                    return (
                        <div
                            key={t.id}
                            role={t.kind === "error" ? "alert" : "status"}
                            className={`pointer-events-auto flex items-start gap-3 rounded-xl bg-surface px-4 py-3 shadow-lift ring-1 ${ring} animate-toast-in`}
                        >
                            <Icon className={`w-5 h-5 shrink-0 mt-px ${icon}`} />
                            <p className="flex-1 text-sm text-slate-700">{t.message}</p>
                            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="shrink-0 -m-1 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    );
                })}
            </div>
            {dialog && <ConfirmModal {...dialog} />}
        </>
    );
}

function ConfirmModal({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger }: ConfirmOptions) {
    const confirmRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        confirmRef.current?.focus();
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeConfirm(false);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("keydown", onKey);
            previous?.focus?.();
        };
    }, []);
    return (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm animate-fade-in" onClick={() => closeConfirm(false)} aria-hidden />
            <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="relative w-full max-w-md rounded-2xl bg-surface p-6 shadow-lift ring-1 ring-slate-200 animate-fade-up">
                <div className="flex gap-4">
                    <div className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center ${danger ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-600"}`}>
                        {danger ? <AlertTriangle className="w-5 h-5" /> : <Info className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
                        {message && <p className="mt-1 text-sm text-slate-500">{message}</p>}
                    </div>
                </div>
                <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                    <button onClick={() => closeConfirm(false)} className="h-10 px-4 rounded-xl text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                        {cancelLabel}
                    </button>
                    <button
                        ref={confirmRef}
                        onClick={() => closeConfirm(true)}
                        className={`h-10 px-4 rounded-xl text-sm font-semibold text-white ${danger ? "bg-red-600 hover:bg-red-700" : "bg-brand-600 hover:bg-brand-700"}`}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
