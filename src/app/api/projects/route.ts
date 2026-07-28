import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { documents: true, provisions: true, inconsistencies: true } },
    },
  });
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : null;

  if (!name) {
    return NextResponse.json({ error: "A project name is required." }, { status: 400 });
  }

  const project = await prisma.project.create({
    data: { name, description: description || null },
  });

  return NextResponse.json({ project }, { status: 201 });
}
