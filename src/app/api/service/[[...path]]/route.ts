import { checkOrigin, connection } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 180;
// const allowed = /^documents(?:\/[a-f0-9-]{36}(?:\/index)?)?$|^search$/;
const allowed =
  /^documents(?:\/[a-f0-9-]{36}(?:\/index)?)?$|^(?:search|web-search)$/;

async function handle(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  try {
    checkOrigin(request);
    const { path = [] } = await context.params;
    const resource = path.join("/");
    if (!allowed.test(resource)) return new Response(null, { status: 404 });
    const service = await connection();
    const headers = new Headers(service.headers);
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    const body =
      request.method === "GET" ? undefined : await request.arrayBuffer();
    if (body && body.byteLength > 6 * 1024 * 1024) {
      return Response.json({ detail: "Request too large." }, { status: 413 });
    }
    const response = await fetch(`${service.url}/${resource}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(180000)]),
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("content-type") || "application/json",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch {
    return Response.json(
      { detail: "Check the server and its configuration." },
      { status: 503 },
    );
  }
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
