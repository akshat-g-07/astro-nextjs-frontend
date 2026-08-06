import type { PublicSiteConfig } from "@/types/system-flag";

import { ApiError } from "@/lib/api/errors";
import { getPublicSiteConfig, getSystemFlag } from "@/lib/api/systemflag";

export const dynamic = "force-dynamic";

type DebugData =
  | { ok: true; config: PublicSiteConfig; flagCount: number }
  | { ok: false; message: string };

async function loadDebugData(): Promise<DebugData> {
  try {
    const [config, flags] = await Promise.all([
      getPublicSiteConfig(),
      getSystemFlag(),
    ]);
    return { ok: true, config, flagCount: flags.length };
  } catch (error) {
    const message =
      error instanceof ApiError
        ? `${error.message} (status ${error.status}, code ${error.code})`
        : String(error);
    return { ok: false, message };
  }
}

const boxStyle = {
  padding: 16,
  borderRadius: 8,
  overflowX: "auto",
} as const;

/**
 * Day 2 connectivity proof: renders live `getSystemFlag` data from the Laravel API.
 * Remove or gate this route before production.
 */
export default async function DebugPage() {
  const result = await loadDebugData();

  if (!result.ok) {
    return (
      <main style={{ padding: 24, fontFamily: "monospace", lineHeight: 1.6 }}>
        <h1>API connectivity ✗</h1>
        <p>Could not reach the Laravel API.</p>
        <pre style={{ ...boxStyle, background: "#fdecea" }}>
          {result.message}
        </pre>
        <p>
          Check <code>NEXT_PUBLIC_API_BASE_URL</code> in <code>.env.local</code>
          .
        </p>
      </main>
    );
  }

  return (
    <main style={{ padding: 24, fontFamily: "monospace", lineHeight: 1.6 }}>
      <h1>API connectivity ✓</h1>
      <p>
        Loaded <strong>{result.flagCount}</strong> system flags from the Laravel
        API.
      </p>
      <h2>Public site config</h2>
      <pre style={{ ...boxStyle, background: "#f5f5f5" }}>
        {JSON.stringify(result.config, null, 2)}
      </pre>
    </main>
  );
}
