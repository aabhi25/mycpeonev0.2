import { useCallback, useEffect, useRef, useState } from "react";

export type ChatStep = {
  id: number;
  label: string;
  status: "running" | "done";
  tool?: string;
};

export type ChatCandidate = {
  id: number;
  name: string;
  title: string | null;
  company: string | null;
  location: string | null;
  avatarUrl: string | null;
  score: number;
  matchPct: number;
  yearsOfExperience: number;
  topSnippet: string | null;
  topSection: string | null;
  evidence?: { section: string; snippet: string }[];
};

export type ComparisonRow = {
  id: number;
  name: string;
  currentTitle: string | null;
  currentCompany: string | null;
  location: string | null;
  yearsOfExperience: number;
  totalTenureYears: number;
  skills: string[];
  topEducation: { degree: string; institution: string; year: number } | null;
  recentRoles: {
    title: string;
    company: string;
    startYear: number;
    endYear: number | null;
  }[];
  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];
};

export type ComparisonBlock = {
  focus: string | null;
  job: { id: number; title: string } | null;
  candidates: ComparisonRow[];
};

export type OutreachBlock = {
  candidateId: number;
  candidateName: string;
  candidateEmail: string;
  jobId: number | null;
  jobTitle: string | null;
  subject: string;
  body: string;
};

export type ClarifyBlock = {
  question: string;
  suggestions: string[];
};

export type CandidateDetailBlock = {
  id: number;
  name: string;
  email: string;
  phone: string;
  currentTitle: string | null;
  currentCompany: string | null;
  location: string | null;
  yearsOfExperience: number;
  skills: string[];
  workHistory: { title: string; company: string; startYear: number; endYear: number | null }[];
  notes: { author: string; body: string; createdAt: string }[];
  applications: { id: number; jobId: number; stage: string; jobTitle: string | null }[];
};

export type UiBlock =
  | { kind: "candidates"; payload: { items: ChatCandidate[]; query: string; roleTitle: string } }
  | { kind: "comparison"; payload: ComparisonBlock }
  | { kind: "outreach"; payload: OutreachBlock }
  | { kind: "clarify"; payload: ClarifyBlock }
  | { kind: "candidate_detail"; payload: CandidateDetailBlock };

export type ChatPhase =
  | "thinking"
  | "running_tool"
  | "composing_answer"
  | "done";

export type ChatMsg = {
  role: "user" | "assistant";
  content: string;
  steps?: ChatStep[];
  uiBlocks?: UiBlock[];
  phase?: ChatPhase;
};

export type ChatHook = {
  messages: ChatMsg[];
  isStreaming: boolean;
  error: string | null;
  threadId: number | null;
  send: (text: string, onFirstSend?: () => void) => void;
  reset: () => void;
};

type StreamHandlers = {
  onThread: (threadId: number) => void;
  onDelta: (text: string) => void;
  onStep: (step: ChatStep) => void;
  onUiBlock: (block: UiBlock) => void;
  onError: (msg: string) => void;
};

async function readStream(
  threadId: number | null,
  text: string,
  history: ChatMsg[],
  signal: AbortSignal,
  h: StreamHandlers,
): Promise<void> {
  // Use new thread-aware route when we have a threadId; fall back to /api/chat
  // (which auto-creates a thread) for the very first message.
  const url = threadId
    ? `/api/chat/threads/${threadId}/messages`
    : `/api/chat`;
  const body = threadId
    ? JSON.stringify({ content: text })
    : JSON.stringify({
        messages: history.map((m) => ({ role: m.role, content: m.content })),
      });

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body,
    signal,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = (await res.json()) as { message?: string };
      if (j?.message) msg = j.message;
    } catch {
      // ignore
    }
    h.onError(msg);
    return;
  }
  if (!res.body) {
    h.onError("No response stream");
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";

  while (true) {
    const r = await reader.read();
    if (r.done) break;
    buf += decoder.decode(r.value, { stream: true });

    let sep;
    while ((sep = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, sep);
      buf = buf.slice(sep + 2);
      let event = "message";
      let data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (!data) continue;
      try {
        const parsed = JSON.parse(data) as Record<string, unknown>;
        if (event === "thread") {
          const id = Number(parsed.id);
          if (Number.isFinite(id)) h.onThread(id);
        } else if (event === "delta" && typeof parsed.text === "string") {
          h.onDelta(parsed.text);
        } else if (event === "step") {
          const id = Number(parsed.id);
          const label = String(parsed.label ?? "");
          const status = parsed.status === "done" ? "done" : "running";
          const tool = typeof parsed.tool === "string" ? parsed.tool : undefined;
          if (Number.isFinite(id) && label) h.onStep({ id, label, status, tool });
        } else if (event === "ui_block") {
          const kind = String(parsed.kind ?? "");
          const payload = parsed.payload as unknown;
          if (
            kind === "candidates" ||
            kind === "comparison" ||
            kind === "outreach" ||
            kind === "clarify" ||
            kind === "candidate_detail"
          ) {
            h.onUiBlock({ kind, payload } as UiBlock);
          }
        } else if (event === "candidates") {
          // Backwards compatibility with old endpoint
          const items = Array.isArray(parsed.items) ? (parsed.items as ChatCandidate[]) : [];
          h.onUiBlock({
            kind: "candidates",
            payload: {
              items,
              query: String(parsed.query ?? ""),
              roleTitle: String(parsed.roleTitle ?? ""),
            },
          });
        } else if (event === "error") {
          h.onError(String(parsed.message ?? "Stream error"));
          return;
        } else if (event === "done") {
          return;
        }
      } catch {
        // ignore
      }
    }
  }
}

export function useDashboardChat(): ChatHook {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<number | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const updateLastAssistant = useCallback((mut: (m: ChatMsg) => ChatMsg) => {
    setMessages((curr) => {
      const next = curr.slice();
      const last = next[next.length - 1];
      if (last && last.role === "assistant") {
        next[next.length - 1] = mut(last);
      }
      return next;
    });
  }, []);

  const send = useCallback(
    (text: string, onFirstSend?: () => void) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: ChatMsg = { role: "user", content: trimmed };
      let historyForRequest: ChatMsg[] = [];
      setMessages((prev) => {
        // Settle any prior assistant turn so its animations stop.
        const settled = prev.map((m) =>
          m.role === "assistant" && m.phase !== "done"
            ? { ...m, phase: "done" as const }
            : m,
        );
        historyForRequest = [...settled, userMsg];
        return [
          ...historyForRequest,
          {
            role: "assistant",
            content: "",
            steps: [],
            uiBlocks: [],
            phase: "thinking" as const,
          },
        ];
      });
      setIsStreaming(true);
      setError(null);
      onFirstSend?.();

      const ctl = new AbortController();
      abortRef.current?.abort();
      abortRef.current = ctl;

      (async () => {
        try {
          await readStream(threadRef.current, trimmed, historyForRequest, ctl.signal, {
            onThread: (id) => {
              threadRef.current = id;
              setThreadId(id);
            },
            onDelta: (delta) => {
              updateLastAssistant((last) => ({
                ...last,
                content: last.content + delta,
                // First delta means the model is now streaming the answer —
                // leave phase as composing/running until done() so the timeline
                // stays visible above the streamed text.
                phase: last.phase === "thinking" ? "composing_answer" : last.phase,
              }));
            },
            onStep: (step) => {
              updateLastAssistant((last) => {
                const steps = (last.steps ?? []).slice();
                const idx = steps.findIndex((s) => s.id === step.id);
                if (idx >= 0) steps[idx] = step;
                else steps.push(step);
                // If every step is done and no answer text yet, we're in the
                // "composing answer" gap. Otherwise we're actively running tools.
                const allDone = steps.every((s) => s.status === "done");
                const phase: ChatPhase =
                  last.content.length > 0
                    ? last.phase ?? "composing_answer"
                    : allDone
                      ? "composing_answer"
                      : "running_tool";
                return { ...last, steps, phase };
              });
            },
            onUiBlock: (block) => {
              updateLastAssistant((last) => ({
                ...last,
                uiBlocks: [...(last.uiBlocks ?? []), block],
              }));
            },
            onError: (msg) => {
              setError(msg);
              setMessages((curr) => {
                const next = curr.slice();
                const last = next[next.length - 1];
                if (
                  last &&
                  last.role === "assistant" &&
                  last.content === "" &&
                  (!last.steps || last.steps.length === 0) &&
                  (!last.uiBlocks || last.uiBlocks.length === 0)
                ) {
                  next.pop();
                }
                return next;
              });
            },
          });
        } catch (err) {
          if ((err as Error).name !== "AbortError") {
            setError(err instanceof Error ? err.message : String(err));
          }
        } finally {
          if (abortRef.current === ctl) abortRef.current = null;
          setIsStreaming(false);
          // Settle the assistant turn so animations stop.
          setMessages((curr) => {
            const next = curr.slice();
            const last = next[next.length - 1];
            if (last && last.role === "assistant" && last.phase !== "done") {
              next[next.length - 1] = { ...last, phase: "done" };
            }
            return next;
          });
        }
      })();
    },
    [isStreaming, updateLastAssistant],
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    threadRef.current = null;
    setThreadId(null);
    setMessages([]);
    setError(null);
    setIsStreaming(false);
  }, []);

  return { messages, isStreaming, error, threadId, send, reset };
}
