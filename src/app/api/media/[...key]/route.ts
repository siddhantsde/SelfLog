import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireUserSession } from "@/lib/server-session";

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const session = await requireUserSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { key } = await context.params;
    const objectKey = key.join("/");

    if (!objectKey.startsWith(`users/${session.user.id}/`)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { env } = await getCloudflareContext({ async: true });
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const head = await env.MEDIA_BUCKET.head(objectKey);
      if (!head) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      const totalSize = head.size;
      const match = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader.trim());
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          return new Response(null, {
            status: 416,
            headers: {
              "Content-Range": `bytes */${totalSize}`,
            },
          });
        }
        const length = end - start + 1;
        const rangedObj = await env.MEDIA_BUCKET.get(objectKey, {
          range: { offset: start, length },
        });
        if (!rangedObj) {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        const contentType =
          rangedObj.httpMetadata?.contentType ||
          (objectKey.endsWith(".m4a") || objectKey.endsWith(".mp4")
            ? "audio/mp4"
            : objectKey.endsWith(".webm")
            ? "audio/webm"
            : "image/webp");

        return new Response(rangedObj.body, {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Content-Length": String(length),
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, max-age=31536000, immutable",
          },
        });
      }
    }

    const obj = await env.MEDIA_BUCKET.get(objectKey);
    if (!obj) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const contentType =
      obj.httpMetadata?.contentType ||
      (objectKey.endsWith(".m4a") || objectKey.endsWith(".mp4")
        ? "audio/mp4"
        : objectKey.endsWith(".webm")
        ? "audio/webm"
        : "image/webp");

    return new Response(obj.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(obj.size),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("GET /api/media/[...key] failed:", error);
    return NextResponse.json(
      { error: "Failed to load media." },
      { status: 500 }
    );
  }
}
