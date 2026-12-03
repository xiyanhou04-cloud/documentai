import { CopilotRuntime, createCopilotRuntimeHandler } from "@copilotkit/runtime/v2";
import { HttpAgent } from "@ag-ui/client";
import { checkOrigin, connection } from "@/lib/server";
 
export const runtime = "nodejs";
export const maxDuration = 180;
const allowed = /^\/api\/copilotkit\/(info|agent\/document_ai\/run)\/?$/;
 
async function handle(request: Request) {
  try {
        checkOrigin(request);
        if (!allowed.test(new URL(request.url).pathname)) {
          return new Response(null, { status: 404 });
        }
        const service = await connection();
        const runtime = new CopilotRuntime({
          agents: {
            document_ai: new HttpAgent({
              url: `${service.url}/run`,
              headers: service.headers,
            }),
          },
        });
        const handler = createCopilotRuntimeHandler({
          runtime,
          basePath: "/api/copilotkit",
        });
        const response = await handler(request);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Accel-Buffering", "no");
        return response;
  } catch {
        return Response.json(
          { error: "The agent service is unavailable." },
          { status: 503 },
        );
  }
}
export const GET = handle;
export const POST = handle;
