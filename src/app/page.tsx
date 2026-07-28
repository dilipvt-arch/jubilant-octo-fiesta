import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { NewProjectForm } from "@/components/NewProjectForm";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { documents: true, provisions: true, inconsistencies: true } },
    },
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-serif text-3xl text-[var(--navy)]">Your projects</h1>
        <p className="mt-1 max-w-2xl text-gray-600">
          Upload drafting instructions and correspondence for a bill. The assistant extracts
          instructions clause by clause, tracks how they change over time, and flags
          inconsistencies for your review.
        </p>
      </div>

      <NewProjectForm />

      {projects.length === 0 ? (
        <p className="text-sm text-gray-500">No projects yet — create one above to get started.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="block rounded-lg border border-[var(--border)] bg-white p-5 shadow-sm transition hover:border-[var(--navy)] hover:shadow-md"
              >
                <h2 className="font-serif text-lg text-[var(--navy)]">{p.name}</h2>
                {p.description && <p className="mt-1 text-sm text-gray-600">{p.description}</p>}
                <div className="mt-3 flex gap-4 text-xs text-gray-500">
                  <span>{p._count.documents} document{p._count.documents === 1 ? "" : "s"}</span>
                  <span>{p._count.provisions} provision{p._count.provisions === 1 ? "" : "s"}</span>
                  {p._count.inconsistencies > 0 && (
                    <span className="badge bg-red-100 text-red-700">
                      {p._count.inconsistencies} inconsistenc{p._count.inconsistencies === 1 ? "y" : "ies"}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
