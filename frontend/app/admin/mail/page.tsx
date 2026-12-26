"use client";

import z from "zod";
import { useState, type SyntheticEvent } from "react";
import api, { apiErrorMessage } from "@/lib/api";
import { Mail, Send } from "lucide-react";
import { Alert, Button, Card, Field, Input, PageHeader, PageShell, TextArea } from "@/components/ui";

const MailSchema = z.object({
    email: z.string().trim().email("Enter a valid email address"),
    subject: z.string().trim().min(1, "Subject is required"),
    text: z.string().trim().min(1, "Message is required"),
});

export default function AdminMailPage() {
    const [form, setForm] = useState({ email: "", subject: "", text: "" });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    function send(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        const result = MailSchema.safeParse(form);
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        setLoading(true);
        api.post("/admin/sendmail", result.data)
            .then(() => {
                setSuccess(`Email sent to ${result.data.email}.`);
                setForm({ email: "", subject: "", text: "" });
            })
            .catch((err) => setError(apiErrorMessage(err, "Could not send the email.")))
            .finally(() => setLoading(false));
    }

    return (
        <PageShell width="max-w-2xl">
            <PageHeader eyebrow="Administrator" icon={<Mail />} title="Send email" subtitle="Sent from the city corporation's Gmail account." />
            <Card className="sm:!p-8">
                <form onSubmit={send} className="space-y-4">
                    <Field label="To"><Input type="email" value={form.email} onChange={set("email")} placeholder="recipient@example.com" /></Field>
                    <Field label="Subject"><Input value={form.subject} onChange={set("subject")} placeholder="Subject" /></Field>
                    <Field label="Message" hint={`${form.text.length} characters`}><TextArea rows={8} value={form.text} onChange={set("text")} placeholder="Write your message..." /></Field>
                    <Alert kind="error">{error}</Alert>
                    <Alert kind="success">{success}</Alert>
                    <div className="flex justify-end"><Button type="submit" loading={loading}>{!loading && <Send />} {loading ? "Sending…" : "Send email"}</Button></div>
                </form>
            </Card>
        </PageShell>
    );
}
