export async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();

  let data: (T & { error?: string }) | null = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as T & { error?: string };
    } catch {
      const trimmed = rawText.trim().toLowerCase();
      if (trimmed.startsWith("<!doctype") || trimmed.startsWith("<html")) {
        throw new Error(
          "The server took too long to respond or is restarting. Please wait a few seconds and try again."
        );
      }
      throw new Error(
        `Unexpected server response (HTTP ${res.status}). Please try again.`
      );
    }
  }

  if (!res.ok) {
    throw new Error(
      data?.error || `Request failed (HTTP ${res.status}). Please try again.`
    );
  }

  if (!data) {
    throw new Error("Empty response from server. Please try again.");
  }

  return data;
}
