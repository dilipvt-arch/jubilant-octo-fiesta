import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseUploadedFile } from "@/lib/parseDocument";
import { ingestDocument } from "@/lib/ingest";
import type { DocumentKind } from "@/lib/types";

export const maxDuration = 300;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const documents = await prisma.document.findMany({
    where: { projectId },
    orderBy: { sourceDate: "asc" },
  });
  return NextResponse.json({ documents });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const form = await req.formData();
  const kindRaw = form.get("kind");
  const kind: DocumentKind = kindRaw === "correspondence" ? "correspondence" : "instruction";
  const file = form.get("file");
  const pastedText = form.get("text");
  const subjectField = form.get("subject");
  const senderField = form.get("sender");
  const sourceDateField = form.get("sourceDate");

  let filename: string;
  let rawText: string;
  let parsedSender: string | null = null;
  let parsedSubject: string | null = null;
  let parsedDate: Date | null = null;

  if (file instanceof File && file.size > 0) {
    filename = file.name;
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseUploadedFile(buffer, filename);
    rawText = parsed.text;
    parsedSender = parsed.sender;
    parsedSubject = parsed.subject;
    parsedDate = parsed.sourceDate;
  } else if (typeof pastedText === "string" && pastedText.trim().length > 0) {
    rawText = pastedText;
    filename =
      typeof subjectField === "string" && subjectField.trim()
        ? `${subjectField.trim()}.txt`
        : `pasted-${kind}-${Date.now()}.txt`;
  } else {
    return NextResponse.json(
      { error: "Provide either a file upload or pasted text." },
      { status: 400 }
    );
  }

  if (!rawText || !rawText.trim()) {
    return NextResponse.json(
      { error: "No text could be extracted from the provided document." },
      { status: 400 }
    );
  }

  const subject =
    typeof subjectField === "string" && subjectField.trim() ? subjectField.trim() : parsedSubject;
  const sender =
    typeof senderField === "string" && senderField.trim() ? senderField.trim() : parsedSender;

  let sourceDate: Date;
  if (typeof sourceDateField === "string" && sourceDateField.trim()) {
    const d = new Date(sourceDateField);
    sourceDate = isNaN(d.getTime()) ? new Date() : d;
  } else if (parsedDate) {
    sourceDate = parsedDate;
  } else {
    sourceDate = new Date();
  }

  const document = await prisma.document.create({
    data: {
      projectId,
      filename,
      kind,
      sourceDate,
      sender,
      subject,
      rawText,
      status: "processing",
    },
  });

  try {
    await ingestDocument(document.id);
  } catch (err) {
    return NextResponse.json(
      {
        document,
        warning:
          "The document was saved, but automatic extraction failed: " +
          (err instanceof Error ? err.message : "unknown error"),
      },
      { status: 207 }
    );
  }

  const finalDocument = await prisma.document.findUnique({ where: { id: document.id } });
  return NextResponse.json({ document: finalDocument }, { status: 201 });
}
