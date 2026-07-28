import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UploadDocumentForm } from "@/components/UploadDocumentForm";

export const dynamic = "force-dynamic";

function formatDate(d: Date): string {
  return new Date(d).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      documents: { orderBy: { sourceDate: "asc" } },
      provisions: {
        include: {
          _count: { select: { entries: true } },
          inconsistencies: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!project) notFound();

  const totalInconsistencies = project.provisions.reduce(
    (sum, p) => sum + p.inconsistencies.length,
    0
  );

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/" className="text-sm text-[var(--navy)] hover:underline">
          ← All projects
        </Link>
        <h1 className="mt-2 font-serif text-3xl text-[var(--navy)]">{project.name}</h1>
        {project.description && <p className="mt-1 text-gray-600">{project.description}</p>}
        {totalInconsistencies > 0 && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {totalInconsistencies} unresolved inconsistenc{totalInconsistencies === 1 ? "y" : "ies"}{" "}
            across {project.provisions.filter((p) => p.inconsistencies.length > 0).length} provision(s).
            Review the flagged provisions below.
          </div>
        )}
      </div>

      <UploadDocumentForm projectId={project.id} />

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="font-serif text-xl text-[var(--navy)]">Documents</h2>
          {project.documents.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">No documents uploaded yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {project.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="rounded-md border border-[var(--border)] bg-white p-3 text-sm shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-gray-800">
                      {doc.subject || doc.filename}
                    </span>
                    <span
                      className={`badge ${
                        doc.kind === "instruction"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-purple-100 text-purple-700"
                      }`}
                    >
                      {doc.kind === "instruction" ? "Instructions" : "Correspondence"}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    {formatDate(doc.sourceDate)}
                    {doc.sender ? ` · ${doc.sender}` : ""}
                    {doc.status === "processing" && " · processing…"}
                    {doc.status === "error" && (
                      <span className="text-red-600"> · extraction failed: {doc.errorMessage}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-serif text-xl text-[var(--navy)]">Provisions</h2>
          {project.provisions.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">
              No provisions extracted yet — upload a document to get started.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {project.provisions.map((prov) => (
                <li key={prov.id}>
                  <Link
                    href={`/projects/${project.id}/provisions/${prov.id}`}
                    className="block rounded-md border border-[var(--border)] bg-white p-3 text-sm shadow-sm transition hover:border-[var(--navy)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-gray-800">{prov.title}</span>
                      {prov.inconsistencies.length > 0 && (
                        <span className="badge bg-red-100 text-red-700">
                          {prov.inconsistencies.length} flagged
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {prov._count.entries} instruction{prov._count.entries === 1 ? "" : "s"} in
                      timeline
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
