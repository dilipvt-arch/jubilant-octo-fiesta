import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ACTION_LABELS, type InstructionAction, type Severity } from "@/lib/types";

export const dynamic = "force-dynamic";

function formatDate(d: Date): string {
  return new Date(d).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const ACTION_COLORS: Record<InstructionAction, string> = {
  add: "bg-green-100 text-green-700",
  amend: "bg-amber-100 text-amber-700",
  delete: "bg-red-100 text-red-700",
  clarify: "bg-sky-100 text-sky-700",
  retain: "bg-gray-100 text-gray-700",
  query: "bg-purple-100 text-purple-700",
};

const SEVERITY_COLORS: Record<Severity, string> = {
  low: "bg-yellow-50 border-yellow-300 text-yellow-800",
  medium: "bg-orange-50 border-orange-300 text-orange-800",
  high: "bg-red-50 border-red-300 text-red-800",
};

export default async function ProvisionPage({
  params,
}: {
  params: Promise<{ projectId: string; provisionId: string }>;
}) {
  const { projectId, provisionId } = await params;

  const provision = await prisma.provision.findFirst({
    where: { id: provisionId, projectId },
    include: {
      entries: { include: { document: true }, orderBy: { effectiveDate: "asc" } },
      inconsistencies: { orderBy: { createdAt: "desc" } },
      project: true,
    },
  });

  if (!provision) notFound();

  const inconsistencies = provision.inconsistencies.map((inc) => ({
    ...inc,
    entryIds: JSON.parse(inc.entryIdsJson) as string[],
  }));

  const flaggedEntryIds = new Set(inconsistencies.flatMap((i) => i.entryIds));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={`/projects/${projectId}`} className="text-sm text-[var(--navy)] hover:underline">
          ← {provision.project.name}
        </Link>
        <h1 className="mt-2 font-serif text-3xl text-[var(--navy)]">{provision.title}</h1>
        <p className="mt-1 text-xs uppercase tracking-wide text-gray-500">{provision.identifier}</p>
      </div>

      {inconsistencies.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-serif text-lg text-[var(--navy)]">Flagged inconsistencies</h2>
          {inconsistencies.map((inc) => (
            <div
              key={inc.id}
              className={`rounded-md border px-4 py-3 text-sm ${SEVERITY_COLORS[inc.severity as Severity] ?? SEVERITY_COLORS.medium}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold uppercase tracking-wide text-xs">
                  {inc.severity} severity
                </span>
              </div>
              <p className="mt-1">{inc.description}</p>
            </div>
          ))}
        </section>
      )}

      <section>
        <h2 className="font-serif text-lg text-[var(--navy)]">Instruction timeline</h2>
        <ol className="mt-4 flex flex-col gap-4 border-l-2 border-[var(--border)] pl-6">
          {provision.entries.map((entry) => {
            const isFlagged = flaggedEntryIds.has(entry.id);
            return (
              <li key={entry.id} className="relative">
                <span
                  className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-white ${
                    isFlagged ? "bg-red-500" : "bg-[var(--navy)]"
                  }`}
                />
                <div
                  className={`rounded-md border bg-white p-4 shadow-sm ${
                    isFlagged ? "border-red-300 ring-1 ring-red-200" : "border-[var(--border)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-gray-800">
                      {formatDate(entry.effectiveDate)} — {entry.document.subject || entry.document.filename}
                    </span>
                    <span className={`badge ${ACTION_COLORS[entry.action as InstructionAction] ?? ""}`}>
                      {ACTION_LABELS[entry.action as InstructionAction] ?? entry.action}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    {entry.document.kind === "instruction" ? "Drafting instructions" : "Correspondence"}
                    {entry.document.sender ? ` · ${entry.document.sender}` : ""}
                  </div>
                  <p className="mt-2 text-sm text-gray-800">{entry.summary}</p>
                  {entry.quotedText && (
                    <blockquote className="mt-2 border-l-2 border-[var(--gold)] pl-3 text-sm italic text-gray-600">
                      “{entry.quotedText}”
                    </blockquote>
                  )}
                  {isFlagged && (
                    <p className="mt-2 text-xs font-medium text-red-600">
                      ⚠ Involved in a flagged inconsistency — see above.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
