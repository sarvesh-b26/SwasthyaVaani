export type AiJobKind =
  | "lab_extract"
  | "lab_explain"
  | "rx_extract"
  | "rx_explain";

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

interface JobPollResponse<T> {
  status: "pending" | "done" | "error";
  result?: T;
  error?: string;
}

export async function postAiJob<T>(
  kind: AiJobKind,
  payload: unknown
): Promise<T> {
  const startJob = async (): Promise<string> => {
    try {
      const data = await postJson<{ jobId?: string }>(
        `/api/jobs/${kind}`,
        payload
      );
      if (!data.jobId) {
        throw new Error("Could not start document processing.");
      }
      return data.jobId;
    } catch (err) {
      // One quick retry if dev server was mid-restart on initial POST
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("restarting") || msg.includes("failed to fetch")) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const retry = await postJson<{ jobId?: string }>(
          `/api/jobs/${kind}`,
          payload
        );
        if (!retry.jobId) {
          throw new Error("Could not start document processing.");
        }
        return retry.jobId;
      }
      throw err;
    }
  };

  let jobId = await startJob();
  let restartedOnce = false;
  let consecutivePollErrors = 0;
  const deadline = Date.now() + 130_000;

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1100));

    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
        method: "GET",
        cache: "no-store",
      });

      if (res.status === 404 && !restartedOnce) {
        restartedOnce = true;
        jobId = await startJob();
        consecutivePollErrors = 0;
        continue;
      }

      const rawText = await res.text();
      const parsed = JSON.parse(rawText) as JobPollResponse<T> & {
        error?: string;
      };

      if (!res.ok) {
        throw new Error(
          parsed.error || `Request failed (HTTP ${res.status}). Please try again.`
        );
      }

      consecutivePollErrors = 0;

      if (parsed.status === "done" && parsed.result !== undefined) {
        return parsed.result;
      }

      if (parsed.status === "error") {
        throw new Error(
          parsed.error ||
            "The AI service is temporarily busy. Please tap again in a few seconds."
        );
      }
    } catch (err) {
      // Ignore brief transient poll hiccups (e.g., proxy blip or HTML 502/504)
      if (err instanceof SyntaxError || err instanceof TypeError) {
        consecutivePollErrors += 1;
        if (consecutivePollErrors < 4) {
          continue;
        }
        throw new Error(
          "The server took too long to respond or is restarting. Please wait a few seconds and try again."
        );
      }
      throw err;
    }
  }

  throw new Error(
    "The AI service took too long to respond. Please try again in a few seconds."
  );
}
