"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

type Props = {
    file: File | null;
    onChange: (file: File | null) => void;
    label?: string;
    accept?: string;
};

/** Drag-and-drop photo field with a live preview. */
export default function PhotoPicker({ file, onChange, label = "Add a photo", accept = ".jpg,.jpeg,.png,.webp" }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

    // Free the preview URL when the file changes or the component unmounts
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    // Clearing the parent's file also clears the native input
    useEffect(() => {
        if (!file && inputRef.current) inputRef.current.value = "";
    }, [file]);

    if (file && preview) {
        return (
            <div className="relative overflow-hidden rounded-2xl ring-1 ring-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Selected photo preview" className="w-full max-h-72 object-contain" />
                <div className="absolute inset-x-0 bottom-0 theme-fixed flex items-center justify-between gap-3 bg-gradient-to-t from-slate-900/70 to-transparent px-4 pb-3 pt-8 text-white">
                    <span className="text-sm font-medium truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>
                    <button
                        type="button"
                        onClick={() => onChange(null)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur hover:bg-white/30"
                    >
                        <X className="w-3.5 h-3.5" /> Remove
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped && dropped.type.startsWith("image/")) onChange(dropped);
            }}
            className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
                dragging ? "border-brand-500 bg-brand-50" : "border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40"
            }`}
        >
            <span className="w-12 h-12 rounded-2xl bg-surface ring-1 ring-slate-200 shadow-sm text-brand-600 flex items-center justify-center">
                <ImagePlus className="w-6 h-6" />
            </span>
            <p className="text-sm font-semibold text-slate-700">{label}</p>
            <p className="text-xs text-slate-500">Drag it here, or click to choose · JPG, PNG or WEBP</p>
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                onChange={(e) => onChange(e.target.files?.[0] ?? null)}
                className="absolute inset-0 opacity-0 cursor-pointer"
                aria-label={label}
            />
        </div>
    );
}
