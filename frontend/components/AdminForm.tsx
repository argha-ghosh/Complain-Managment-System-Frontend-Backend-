"use client";

import z from "zod";
import { useState, type SyntheticEvent } from "react";
import PhotoPicker from "@/components/PhotoPicker";
import { Alert, Button, Field, Input, Select } from "@/components/ui";

// Mirrors the backend's AdminDTO rules
export const AdminSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().regex(/^[a-zA-Z0-9._-]+@citycorporation\.bd$/, "Email must end with @citycorporation.bd"),
    password: z.string().min(6, "Password must be at least 6 characters").regex(/[A-Z]/, "Password needs at least one uppercase letter"),
    gender: z.enum(["male", "female"], { message: "Select a gender" }),
    phone_number: z.string().regex(/^01[0-9]{9}$/, "Phone must start with 01 and be 11 digits"),
});

export type AdminFormValues = z.infer<typeof AdminSchema>;

type Props = {
    submitLabel: string;
    allowPhoto?: boolean;
    /** Return a promise; resolve with a success message, reject with an error message */
    onSubmit: (values: AdminFormValues, photo: File | null) => Promise<string>;
};

const empty = { name: "", email: "", password: "", gender: "", phone_number: "" };

export default function AdminForm({ submitLabel, allowPhoto, onSubmit }: Props) {
    const [form, setForm] = useState(empty);
    const [photo, setPhoto] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setSuccess("");
        const result = AdminSchema.safeParse(form);
        if (!result.success) {
            setError(result.error.issues[0]?.message || "Validation error");
            return;
        }
        if (photo && photo.size > 300_000) {
            setError("Photo must be under 300 KB.");
            return;
        }
        setLoading(true);
        onSubmit(result.data, photo)
            .then((msg) => {
                setSuccess(msg);
                setForm(empty);
                setPhoto(null);
            })
            .catch((msg: string) => setError(msg))
            .finally(() => setLoading(false));
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Full name">
                <Input value={form.name} onChange={set("name")} placeholder="Full name" />
            </Field>
            <Field label="Email" hint="Must be a @citycorporation.bd address">
                <Input type="email" value={form.email} onChange={set("email")} placeholder="name@citycorporation.bd" />
            </Field>
            <Field label="Password" hint="6+ characters with at least one uppercase letter">
                <Input type="password" value={form.password} onChange={set("password")} placeholder="Password" autoComplete="new-password" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
                <Field label="Gender">
                    <Select value={form.gender} onChange={set("gender")}>
                        <option value="">Select</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                    </Select>
                </Field>
                <Field label="Phone">
                    <Input value={form.phone_number} onChange={set("phone_number")} placeholder="01XXXXXXXXX" maxLength={11} />
                </Field>
            </div>
            {allowPhoto && (
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold text-slate-700">Photo <span className="font-normal text-slate-400">(optional, under 300 KB)</span></span>
                    <PhotoPicker file={photo} onChange={setPhoto} label="Add a profile photo" />
                </div>
            )}
            <Alert kind="error">{error}</Alert>
            <Alert kind="success">{success}</Alert>
            <Button type="submit" loading={loading} className="w-full">{loading ? "Saving…" : submitLabel}</Button>
        </form>
    );
}
