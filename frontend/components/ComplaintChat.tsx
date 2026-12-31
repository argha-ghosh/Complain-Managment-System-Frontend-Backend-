"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { MessagesSquare, SendHorizontal } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import { useSessionRole, useSessionUser } from "@/lib/useSession";
import { useRealtime, type ChatMessage } from "@/lib/realtime";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { Alert, Avatar, Button, Card, CardTitle, SkeletonList } from "@/components/ui";
import { timeAgo } from "@/components/NotificationBell";

const ROLE_TONE: Record<string, string> = {
    citizen: "text-sky-700 bg-sky-50",
    zone_officer: "text-brand-700 bg-brand-50",
    admin: "text-violet-700 bg-violet-50",
    field_engineer: "text-amber-700 bg-amber-50",
};

/** Messages between the citizen, the staff and the assigned engineers about one complaint. */
export default function ComplaintChat({ complaintId, closed = false }: { complaintId: number; closed?: boolean }) {
    const [messages, setMessages] = useState<ChatMessage[] | null>(null);
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);
    const myRole = useSessionRole();
    const myId = useSessionUser()?.id ?? null;
    const list = useRef<HTMLDivElement>(null);

    const load = useCallback(() => {
        api.get<ChatMessage[]>(`/complaints/${complaintId}/messages`)
            .then((r) => setMessages(r.data))
            .catch((err) => {
                setMessages([]);
                setError(apiErrorMessage(err, "Couldn't load messages."));
            });
    }, [complaintId]);

    useEffect(load, [load]);

    useRealtime("chat:message", (e) => {
        if (e.complaintId !== complaintId) return;
        setMessages((m) => (m && !m.some((x) => x.id === e.message.id) ? [...m, e.message] : m));
    });

    useEffect(() => {
        const el = list.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [messages]);

    function send(e?: SyntheticEvent) {
        e?.preventDefault();
        const body = text.trim();
        if (!body) return;
        setSending(true);
        setError("");
        api.post<ChatMessage>(`/complaints/${complaintId}/messages`, { body })
            .then((r) => {
                setText("");
                setMessages((m) => (m && !m.some((x) => x.id === r.data.id) ? [...m, r.data] : m));
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't send the message.")))
            .finally(() => setSending(false));
    }

    function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.shiftKey) send(e);
    }

    return (
        <Card>
            <CardTitle icon={<MessagesSquare />} action={messages && messages.length > 0 && <span className="text-xs text-slate-400">{messages.length} message{messages.length === 1 ? "" : "s"}</span>}>
                Messages
            </CardTitle>
            <div ref={list} className="max-h-96 overflow-y-auto space-y-3 pr-1 -mt-2" aria-live="polite">
                {messages === null ? (
                    <SkeletonList rows={2} label="Loading messages…" />
                ) : messages.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">No messages yet. Ask a question or add a detail — everyone working on this complaint will see it.</p>
                ) : (
                    messages.map((m) => {
                        const mine = m.senderRole === myRole && m.senderId === myId;
                        return (
                            <div key={m.id} className={`flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                                <Avatar name={m.senderName} size="w-8 h-8" />
                                <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${mine ? "bg-brand-600 text-white rounded-tr-sm" : "bg-slate-100 text-slate-800 rounded-tl-sm"}`}>
                                    <p className={`text-xs mb-0.5 flex flex-wrap items-center gap-1.5 ${mine ? "text-brand-100" : "text-slate-500"}`}>
                                        <span className="font-semibold">{mine ? "You" : m.senderName}</span>
                                        {!mine && <span className={`rounded px-1.5 text-[10px] font-semibold ${ROLE_TONE[m.senderRole] ?? ""}`}>{ROLE_LABEL[m.senderRole as Role] ?? m.senderRole}</span>}
                                        <span>· {timeAgo(m.createdAt)}</span>
                                    </p>
                                    <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
            <Alert kind="error">{error}</Alert>
            {closed ? (
                <p className="mt-4 text-sm text-slate-500">This complaint is closed, so new messages are off.</p>
            ) : (
                <form onSubmit={send} className="mt-4 flex items-end gap-2">
                    <label className="sr-only" htmlFor={`chat-${complaintId}`}>Message</label>
                    <textarea
                        id={`chat-${complaintId}`}
                        rows={2}
                        maxLength={2000}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={onKey}
                        placeholder="Write a message…"
                        title="Enter to send, Shift+Enter for a new line"
                        className="flex-1 min-w-0 resize-none rounded-xl border-0 bg-surface ring-1 ring-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                    <Button type="submit" loading={sending} disabled={!text.trim()} aria-label="Send message">
                        {!sending && <SendHorizontal className="w-4 h-4" />}
                    </Button>
                </form>
            )}
        </Card>
    );
}
