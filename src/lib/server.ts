import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
 
export async function connection() {
  const secret = process.env.AUTH_SECRET || "";
  const token = process.env.AGENT_SERVICE_TOKEN || "";
  if (secret.length < 32 || token.length < 32) {
    throw new Error("Configure both server secrets first.");
  }
  const jar = await cookies();
  const raw = jar.get("documentai_course")?.value || "";
  const [id, signature] = raw.split(".");
  const sign = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  const expected = Buffer.from(sign(id || ""));
  const supplied = Buffer.from(signature || "");
  const valid =
    /^[a-f0-9-]{36}$/.test(id || "") &&
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied);
  const owner = valid ? id : randomUUID();
  if (!valid)
    jar.set("documentai_course", `${owner}.${sign(owner)}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: (process.env.APP_ORIGIN || "").startsWith("https:"),
      maxAge: 60 * 60 * 24 * 7,
    });
  return {
    owner: `session:${owner}`,
    url: process.env.AGENT_SERVICE_URL || "http://127.0.0.1:8000",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-documentai-owner": `session:${owner}`,
    },
  };
}
 
export function checkOrigin(request: Request) {
  const allowed = process.env.APP_ORIGIN || "http://127.0.0.1:3001";
  if (request.method !== "GET" && request.headers.get("origin") !== allowed) {
    throw new Error("Open this app from its configured origin.");
  }
}
