"use client";

// Export tables as CSV (download) or PDF (a print-ready page → "Save as PDF").

export type Column<T> = { header: string; value: (row: T) => string | number | null | undefined };

function cell(v: unknown): string {
    const s = v == null ? "" : String(v);
    // Excel would run a leading = + - @ as a formula
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function downloadCsv<T>(filename: string, rows: T[], columns: Column<T>[]) {
    const lines = [columns.map((c) => cell(c.header)).join(","), ...rows.map((r) => columns.map((c) => cell(c.value(r))).join(","))];
    // BOM so Excel opens UTF-8 (Bangla names) correctly
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escapeHtml = (s: unknown) =>
    String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** Opens a clean, printable report in a new tab and starts the print dialog. Returns false if pop-ups are blocked. */
export function printPdf<T>(title: string, rows: T[], columns: Column<T>[], subtitle?: string): boolean {
    const win = window.open("", "_blank");
    if (!win) return false;
    const generated = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  body { font: 12px/1.4 system-ui, "Segoe UI", sans-serif; color: #0f172a; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #019c87; padding-bottom: 8px; margin-bottom: 14px; }
  h1 { font-size: 20px; margin: 0; } .muted { color: #64748b; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #effefa; color: #0a6359; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr { break-inside: avoid; }
</style></head><body>
<header><div><h1>${escapeHtml(title)}</h1>${subtitle ? `<div class="muted">${escapeHtml(subtitle)}</div>` : ""}</div>
<div class="muted">Dhaka Road &amp; Drainage Issue Reporting System<br>Generated ${escapeHtml(generated)} · ${rows.length} rows</div></header>
<table><thead><tr>${columns.map((c) => `<th>${escapeHtml(c.header)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td>${escapeHtml(c.value(r))}</td>`).join("")}</tr>`).join("")}</tbody></table>
<script>window.onload = function () { window.print(); };</script>
</body></html>`);
    win.document.close();
    return true;
}
