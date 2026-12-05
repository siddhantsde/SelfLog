import { getCloudflareContext } from "@opennextjs/cloudflare";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export class GeminiApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(`Gemini API error (${status}): ${detail}`);
    this.status = status;
    this.detail = detail;
  }
}

export async function getGeminiApiKey(): Promise<string> {
  let cfKey: string | undefined;
  try {
    const ctx = await getCloudflareContext({ async: true });
    const envVars = ctx.env as unknown as Record<string, string | undefined>;
    cfKey = envVars?.GEMINI_API_KEY;
  } catch {
    // Fallback to process.env outside Cloudflare context
  }

  const rawKey = cfKey || process.env.GEMINI_API_KEY || "";
  const apiKey = rawKey.trim();
  if (!apiKey) {
    throw new GeminiApiError(
      500,
      "GEMINI_API_KEY is missing on the server."
    );
  }
  return apiKey;
}

export function sanitizeAudioMimeType(mimeType: string | undefined): string {
  const base = (mimeType || "").split(";")[0].trim().toLowerCase();
  if (!base) return "audio/webm";
  if (base === "audio/x-m4a" || base === "audio/m4a") return "audio/mp4";
  return base;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function stripMarkdownFences(text: string): string {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

export async function generateGeminiJson<T>(parts: GeminiPart[]): Promise<T> {
  const apiKey = await getGeminiApiKey();

  const sanitizedParts = parts.map((part) => {
    if ("inlineData" in part) {
      return {
        inlineData: {
          mimeType: sanitizeAudioMimeType(part.inlineData.mimeType),
          data: part.inlineData.data,
        },
      };
    }
    return part;
  });

  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: sanitizedParts,
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  const rawBody = await response.text();

  if (!response.ok) {
    let googleMessage = rawBody;
    try {
      const errJson = JSON.parse(rawBody) as {
        error?: { message?: string; status?: string };
      };
      if (errJson?.error?.message) {
        googleMessage = errJson.error.message;
      }
    } catch {
      // keep rawBody
    }
    console.error(
      `[Gemini REST Error] HTTP ${response.status}: ${googleMessage}`
    );
    throw new GeminiApiError(response.status, googleMessage);
  }

  let data: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  try {
    data = JSON.parse(rawBody);
  } catch {
    console.error("[Gemini REST Error] Non-JSON response:", rawBody);
    throw new GeminiApiError(502, "Invalid JSON envelope from Gemini.");
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error("[Gemini REST Error] Empty candidate text:", rawBody);
    throw new GeminiApiError(502, "Empty response text from Gemini.");
  }

  try {
    return JSON.parse(stripMarkdownFences(text)) as T;
  } catch (parseErr) {
    console.error("[Gemini REST Error] Failed to parse JSON payload:", text);
    throw new GeminiApiError(
      502,
      parseErr instanceof Error ? parseErr.message : "Malformed JSON output."
    );
  }
}
