import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Used by the member picker (e.g. choosing a referrer). Searches name or Membership ID.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return Response.json([]);
  const members = await db.member.findMany({
    where: {
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { membershipId: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true, fullName: true, membershipId: true, status: true },
    orderBy: { fullName: "asc" },
    take: 10,
  });
  return Response.json(members);
}
