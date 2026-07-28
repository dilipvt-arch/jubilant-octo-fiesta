"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function UploadDocumentForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [kind, setKind] = useState<"instruction" | "correspondence">("instruction");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "warning" | "success"; text: string } | null>(
    null
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    const formData = new FormData(e.currentTarget);

    try {
      const res = await fetch(`/api/projects/${projectId}/documents`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (res.status === 207) {
        setMessage({ type: "warning", text: data.warning });
      } else if (!res.ok) {
        throw new Error(data.error || "Failed to process document.");
      } else {
        setMessage({ type: "success", text: "Document processed and instructions extracted." });
      }
      formRef.current?.reset();
      router.refresh();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="rounded-lg border border-[var(--border)] bg-white p-5 shadow-sm"
    >
      <h2 className="font-serif text-lg text-[var(--navy)]">Add drafting instructions or correspondence</h2>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">Document type</span>
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as "instruction" | "correspondence")}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="instruction">Drafting instructions</option>
            <option value="correspondence">Correspondence / email</option>
          </select>
        </label>

        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">Date sent (optional)</span>
          <input
            type="date"
            name="sourceDate"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">Subject / title (optional)</span>
          <input
            type="text"
            name="subject"
            placeholder="e.g. Re: eligibility criteria for Clause 5"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </label>

        <label className="text-sm">
          <span className="mb-1 block font-medium text-gray-700">Sender (optional)</span>
          <input
            type="text"
            name="sender"
            placeholder="e.g. Policy Officer, Dept of Health"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </label>
      </div>

      <div className="mt-4 flex gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={mode === "file"}
            onChange={() => setMode("file")}
          />
          Upload a file (.txt, .eml, .docx, .pdf)
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={mode === "paste"}
            onChange={() => setMode("paste")}
          />
          Paste text
        </label>
      </div>

      <div className="mt-3">
        {mode === "file" ? (
          <input
            type="file"
            name="file"
            accept=".txt,.md,.eml,.docx,.pdf"
            className="block w-full text-sm"
          />
        ) : (
          <textarea
            name="text"
            rows={8}
            placeholder="Paste the drafting instructions or email text here…"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        )}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-[var(--navy)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--navy-light)] disabled:opacity-50"
        >
          {submitting ? "Extracting instructions…" : "Upload and extract"}
        </button>
        {submitting && (
          <span className="text-xs text-gray-500">
            Claude is reading the document clause by clause — this can take a moment.
          </span>
        )}
      </div>

      {message && (
        <p
          className={`mt-3 text-sm ${
            message.type === "error"
              ? "text-red-600"
              : message.type === "warning"
              ? "text-amber-600"
              : "text-green-700"
          }`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
