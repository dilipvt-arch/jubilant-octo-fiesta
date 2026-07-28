import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string; provisionId: string }> }
) {
  const { projectId, provisionId } = await params;

  const provision = await prisma.provision.findFirst({
    where: { id: provisionId, projectId },
    include: {
      entries: {
        include: { document: true },
        orderBy: { effectiveDate: "asc" },
      },
      inconsistencies: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!provision) {
    return NextResponse.json({ error: "Provision not found." }, { status: 404 });
  }

  const inconsistencies = provision.inconsistencies.map((inc) => ({
    ...inc,
    entryIds: JSON.parse(inc.entryIdsJson) as string[],
  }));

  return NextResponse.json({ provision: { ...provision, inconsistencies } });
}
