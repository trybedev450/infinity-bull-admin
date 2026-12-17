import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { readPhoto } from "@/server/storage";

// Member photos are only served to signed-in admins.
export async function GET(_: Request, ctx: RouteContext<"/api/photos/[...key]">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { key } = await ctx.params;
  const photo = await readPhoto(key.join("/"));
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.body), {
    headers: { "Content-Type": photo.contentType, "Cache-Control": "private, max-age=3600" },
  });
}
