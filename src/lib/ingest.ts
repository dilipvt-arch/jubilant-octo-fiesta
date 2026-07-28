import { prisma } from "./prisma";
import { extractInstructions, detectInconsistencies } from "./extraction";
import type { DocumentKind } from "./types";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "provision";
}

/**
 * Runs the extraction + provision-matching + inconsistency-detection
 * pipeline for a single document that has already been persisted.
 * Safe to call again for the same document (it does not delete prior
 * entries from other documents, only recomputes inconsistencies for
 * provisions this document touches).
 */
export async function ingestDocument(documentId: string): Promise<void> {
  const document = await prisma.document.findUniqueOrThrow({
    where: { id: documentId },
  });

  await prisma.document.update({
    where: { id: documentId },
    data: { status: "processing", errorMessage: null },
  });

  try {
    const existingProvisions = await prisma.provision.findMany({
      where: { projectId: document.projectId },
      select: { identifier: true, title: true },
    });

    const documentLabel = document.subject || document.filename;

    const extraction = await extractInstructions({
      documentText: document.rawText,
      documentKind: document.kind as DocumentKind,
      documentLabel,
      existingProvisions,
    });

    const touchedProvisionIds = new Set<string>();

    for (const item of extraction.provisions) {
      const identifier = slugify(item.identifier);

      const provision = await prisma.provision.upsert({
        where: { projectId_identifier: { projectId: document.projectId, identifier } },
        update: {},
        create: {
          projectId: document.projectId,
          identifier,
          title: item.title,
        },
      });

      await prisma.instructionEntry.create({
        data: {
          provisionId: provision.id,
          documentId: document.id,
          action: item.action,
          summary: item.summary,
          quotedText: item.quotedText,
          effectiveDate: document.sourceDate,
        },
      });

      touchedProvisionIds.add(provision.id);
    }

    for (const provisionId of touchedProvisionIds) {
      await recomputeInconsistencies(provisionId);
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "processed" },
    });
  } catch (err) {
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "error",
        errorMessage: err instanceof Error ? err.message : "Unknown error during ingestion",
      },
    });
    throw err;
  }
}

export async function recomputeInconsistencies(provisionId: string): Promise<void> {
  const provision = await prisma.provision.findUniqueOrThrow({
    where: { id: provisionId },
  });

  const entries = await prisma.instructionEntry.findMany({
    where: { provisionId },
    include: { document: true },
    orderBy: { effectiveDate: "asc" },
  });

  await prisma.inconsistency.deleteMany({ where: { provisionId } });

  if (entries.length < 2) return;

  const result = await detectInconsistencies({
    provisionTitle: provision.title,
    entries: entries.map((e) => ({
      id: e.id,
      action: e.action,
      summary: e.summary,
      quotedText: e.quotedText,
      documentLabel: e.document.subject || e.document.filename,
      documentKind: e.document.kind as DocumentKind,
      sourceDate: e.effectiveDate.toISOString().slice(0, 10),
    })),
  });

  for (const inc of result.inconsistencies) {
    const validEntryIds = inc.entryIds.filter((id) => entries.some((e) => e.id === id));
    if (validEntryIds.length === 0) continue;
    await prisma.inconsistency.create({
      data: {
        projectId: provision.projectId,
        provisionId: provision.id,
        description: inc.description,
        severity: inc.severity,
        entryIdsJson: JSON.stringify(validEntryIds),
      },
    });
  }
}
