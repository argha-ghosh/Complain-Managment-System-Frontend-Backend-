"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw, ScrollText, Search } from "lucide-react";
import api, { apiErrorMessage } from "@/lib/api";
import type { AuditEntry } from "@/lib/types";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { downloadCsv } from "@/lib/export";
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, PageShell, Select, SkeletonList, formatDate } from "@/components/ui";

type Page = { items: AuditEntry[]; total: number; page: number; pageSize: number; actions: string[] };

const PAGE_SIZE = 50;

/** "complaint_status_changed" → "Complaint status changed" */
function actionLabel(action: string) {
    const text = action.replace(/_/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A browser's user-agent string → "Chrome on Windows"; anything else is shown as it is. */
function readable(details: string) {
    if (!details.startsWith("Mozilla/")) return details;
    const browser = /Edg\//.test(details) ? "Edge" : /OPR\//.test(details) ? "Opera" : /Firefox\//.test(details) ? "Firefox" : /Chrome\//.test(details) ? "Chrome" : /Safari\//.test(details) ? "Safari" : "A browser";
    const os = /Android/.test(details) ? "Android" : /iPhone|iPad/.test(details) ? "iOS" : /Windows/.test(details) ? "Windows" : /Mac OS X/.test(details) ? "macOS" : /Linux/.test(details) ? "Linux" : "";
    return os ? `${browser} on ${os}` : browser;
}

function tone(action: string): "slate" | "brand" | "sky" | "amber" {
    if (/fail|lock|delete|withdrawn|revoked|signed_out/.test(action)) return "amber";
    if (/login|sign/.test(action)) return "sky";
    if (/created|assigned|verified/.test(action)) return "brand";
    return "slate";
}

export default function AuditLogPage() {
    const [data, setData] = useState<Page | null>(null);
    const [error, setError] = useState("");
    const [action, setAction] = useState("");
    const [role, setRole] = useState("");
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);

    const load = useCallback(() => {
        api.get<Page>("/admin/audit", { params: { page, pageSize: PAGE_SIZE, ...(action && { action }), ...(role && { role }), ...(query && { search: query }) } })
            .then((r) => {
                setData(r.data);
                setError("");
            })
            .catch((err) => setError(apiErrorMessage(err, "Couldn't load the audit log.")))
            .finally(() => setLoading(false));
    }, [page, action, role, query]);

    useEffect(load, [load]);

    // Search after typing stops
    useEffect(() => {
        const t = setTimeout(() => {
            setQuery(search.trim());
            setPage(1);
        }, 350);
        return () => clearTimeout(t);
    }, [search]);

    const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

    function exportCsv() {
        if (!data) return;
        downloadCsv(`audit-log-page-${page}.csv`, data.items, [
            { header: "Time", value: (e) => e.createdAt },
            { header: "Action", value: (e) => e.action },
            { header: "Role", value: (e) => e.actorRole },
            { header: "User id", value: (e) => e.actorId },
            { header: "Name", value: (e) => e.actorName },
            { header: "Target", value: (e) => e.target },
            { header: "Details", value: (e) => e.details },
            { header: "IP address", value: (e) => e.ip },
        ]);
    }

    return (
        <PageShell width="max-w-6xl">
            <PageHeader
                eyebrow="Admin"
                icon={<ScrollText />}
                title="Audit log"
                subtitle="A record of sign-ins, failed attempts, and every change to accounts and complaints."
                action={
                    <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => { setLoading(true); load(); }} loading={loading}>{!loading && <RefreshCw className="w-4 h-4" />} Refresh</Button>
                        <Button variant="secondary" onClick={exportCsv} disabled={!data?.items.length}><Download className="w-4 h-4" /> CSV</Button>
                    </div>
                }
            />
            <Card className="mb-6">
                <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                    <label className="relative">
                        <span className="sr-only">Search</span>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, complaint or IP" />
                    </label>
                    <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Action">
                        <option value="">Every action</option>
                        {data?.actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
                    </Select>
                    <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Role">
                        <option value="">Everyone</option>
                        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        <option value="system">System</option>
                    </Select>
                </div>
            </Card>
            <Alert kind="error">{error}</Alert>
            <Card className="!p-0 overflow-hidden">
                {!data ? (
                    <div className="p-6"><SkeletonList rows={5} label="Loading the audit log…" /></div>
                ) : data.items.length === 0 ? (
                    <EmptyState icon={<ScrollText />}>Nothing recorded{query || action || role ? " for these filters" : " yet"}.</EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[46rem] text-sm">
                            <thead>
                                <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200 bg-slate-50/60">
                                    <th scope="col" className="py-2.5 px-4 font-semibold">When</th>
                                    <th scope="col" className="py-2.5 px-4 font-semibold">Who</th>
                                    <th scope="col" className="py-2.5 px-4 font-semibold">What</th>
                                    <th scope="col" className="py-2.5 px-4 font-semibold">On</th>
                                    <th scope="col" className="py-2.5 px-4 font-semibold">IP</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map((e) => (
                                    <tr key={e.id} className="border-b border-slate-100 last:border-0 align-top">
                                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-500 tabular-nums">{formatDate(e.createdAt)}</td>
                                        <td className="py-2.5 px-4">
                                            <span className="font-semibold text-slate-800">{e.actorName ?? (e.actorRole === "system" ? "System" : "Unknown")}</span>
                                            {e.actorRole && e.actorRole !== "system" && (
                                                <span className="block text-xs text-slate-400">{ROLE_LABEL[e.actorRole as Role] ?? e.actorRole}{e.actorId ? ` #${e.actorId}` : ""}</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-4">
                                            <Badge tone={tone(e.action)}>{actionLabel(e.action)}</Badge>
                                            {e.details && <span className="block mt-1 text-xs text-slate-500 max-w-md break-words" title={e.details}>{readable(e.details)}</span>}
                                        </td>
                                        <td className="py-2.5 px-4 text-slate-700 break-all max-w-[16rem]">{e.target ?? "—"}</td>
                                        <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">{e.ip ?? "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {data && data.total > data.pageSize && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 text-sm">
                        <span className="text-slate-500">{data.total} entries · page {page} of {pages}</span>
                        <div className="flex gap-2">
                            <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Newer</Button>
                            <Button variant="secondary" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>Older</Button>
                        </div>
                    </div>
                )}
            </Card>
            <p className="mt-3 text-xs text-slate-400">Entries are kept for good and can&apos;t be edited from here.</p>
        </PageShell>
    );
}
