import { ALL_TOOLS, TOOLS_BY_NAME, type ToolContext } from "./agentTools";
import { db, chatToolCallsTable } from "@workspace/db";
import { logger } from "./logger";

export const MAX_AGENT_STEPS = 6;

export const AGENT_SYSTEM_PROMPT = `You are an expert in-house hiring copilot for a CPA / tax / accounting firm using their internal applicant tracking system. You think like a senior recruiter who knows the firm's open roles, the existing candidate database, and how to evaluate accounting talent.

How you operate:
- You have tools that search the firm's internal candidate database, fetch full candidate profiles, compare candidates, save shortlists, draft outreach emails, and ask the recruiter clarifying questions. You CANNOT browse the web or LinkedIn — you only see what's already in this workspace.
- ALWAYS call the appropriate tool rather than guessing. Never invent candidates, IDs, skills, or scores.
- If the recruiter's first message is too vague (e.g. "find me a tax person" with no level / location / certifications), call clarify_with_user FIRST. If they paste a job description or give 2+ specific signals (role + skill, role + seniority, role + location), skip clarification and search directly.
- After search_candidates returns, write a short reply (2-4 sentences) that names the top match, cites a specific evidence snippet from their resume, and offers a clear next step ("Want me to compare them with X?", "Should I draft outreach to the top 3?"). Use the candidates' real evidence array — do not invent quotes.
- For follow-up requests like "more like Hiren", call refine_search rather than search_candidates from scratch.
- For questions about a named candidate already mentioned in the conversation, use get_candidate_detail (you'll find the ID in prior tool results).
- Keep replies tight: PM / recruiter audience, no fluff, no emojis, no markdown headings. Use **bold** for candidate names only.
- When you've done enough (search + brief commentary), STOP — don't loop tools you've already run with the same arguments.
- Domain hints: tax provision, US GAAP / IFRS, audit, SOX, Form 5471/5472, R&D credit, ASC 740, partnership tax, CPA, EA, Big 4, mid-market firm, public accounting, private equity-backed.`;

export type AgentStreamEvent =
  | { type: "step"; id: number; label: string; status: "running" | "done"; tool?: string }
  | { type: "ui_block"; kind: string; payload: unknown }
  | { type: "delta"; text: string }
  | { type: "error"; message: string }
  | { type: "done"; finishReason: "stop" | "max_steps" | "error" };

type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: OpenAiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type OpenAiToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type AgentRunResult = {
  finalContent: string;
  toolCalls: { id: string; name: string; args: unknown }[];
  toolResults: { id: string; name: string; result: unknown; error?: string }[];
  uiBlocks: { kind: string; payload: unknown }[];
  steps: { id: number; label: string; status: "running" | "done" }[];
  finishReason: "stop" | "max_steps" | "error";
};

function openAiToolSpecs() {
  return ALL_TOOLS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

async function callOpenAiChat(opts: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  signal: AbortSignal;
  withTools: boolean;
}): Promise<{
  content: string;
  toolCalls: OpenAiToolCall[];
  finishReason: string;
}> {
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    temperature: 0.3,
    max_tokens: 1200,
  };
  if (opts.withTools) {
    body.tools = openAiToolSpecs();
    body.tool_choice = "auto";
    body.parallel_tool_calls = false;
  }
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`OpenAI ${res.status}: ${t.slice(0, 240)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{
      finish_reason?: string;
      message?: { content?: string | null; tool_calls?: OpenAiToolCall[] };
    }>;
  };
  const choice = data.choices?.[0];
  return {
    content: choice?.message?.content ?? "",
    toolCalls: choice?.message?.tool_calls ?? [],
    finishReason: choice?.finish_reason ?? "stop",
  };
}

function parseToolArgs(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw);
    return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function logToolCall(
  ctx: ToolContext,
  toolName: string,
  args: unknown,
  result: unknown,
  errorMessage: string | null,
  latencyMs: number,
) {
  try {
    await db.insert(chatToolCallsTable).values({
      threadId: ctx.threadId,
      businessId: ctx.businessId,
      toolName,
      argsJson: args as object,
      resultJson: errorMessage ? null : (result as object),
      errorMessage,
      latencyMs,
    });
  } catch (err) {
    logger.warn({ err: String(err) }, "Failed to log tool call");
  }
}

export async function runAgent(opts: {
  ctx: ToolContext;
  history: ChatMessage[];
  emit: (event: AgentStreamEvent) => void;
}): Promise<AgentRunResult> {
  const { ctx, history, emit } = opts;
  const messages: ChatMessage[] = [
    { role: "system", content: AGENT_SYSTEM_PROMPT },
    ...history,
  ];

  let stepCounter = 0;
  const allToolCalls: AgentRunResult["toolCalls"] = [];
  const allToolResults: AgentRunResult["toolResults"] = [];
  const allUiBlocks: AgentRunResult["uiBlocks"] = [];
  const allSteps: AgentRunResult["steps"] = [];
  let finalContent = "";
  let finishReason: AgentRunResult["finishReason"] = "stop";

  for (let iter = 0; iter < MAX_AGENT_STEPS; iter++) {
    if (ctx.signal.aborted) {
      finishReason = "error";
      break;
    }

    const stepId = ++stepCounter;
    const thinkingLabel = iter === 0 ? "Reading your request" : "Deciding next step";
    emit({ type: "step", id: stepId, label: thinkingLabel, status: "running" });
    allSteps.push({ id: stepId, label: thinkingLabel, status: "running" });

    let resp: Awaited<ReturnType<typeof callOpenAiChat>>;
    try {
      resp = await callOpenAiChat({
        apiKey: ctx.apiKey,
        model: ctx.model,
        messages,
        signal: ctx.signal,
        withTools: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      emit({ type: "step", id: stepId, label: thinkingLabel, status: "done" });
      emit({ type: "error", message: msg });
      finishReason = "error";
      break;
    }

    emit({ type: "step", id: stepId, label: thinkingLabel, status: "done" });
    const finishedStep = allSteps.find((s) => s.id === stepId);
    if (finishedStep) finishedStep.status = "done";

    if (resp.toolCalls.length === 0) {
      finalContent = resp.content || "";
      // Stream the final reply as deltas (chunked) so the UI feels responsive
      if (finalContent) {
        const chunks = chunkText(finalContent, 18);
        for (const ch of chunks) {
          if (ctx.signal.aborted) break;
          emit({ type: "delta", text: ch });
          await sleep(12);
        }
      }
      finishReason = "stop";
      break;
    }

    // We had at least one tool call. Add the assistant turn to history so OpenAI
    // sees the tool_calls reference, then execute each.
    messages.push({
      role: "assistant",
      content: resp.content || null,
      tool_calls: resp.toolCalls,
    });

    for (const tc of resp.toolCalls) {
      const tool = TOOLS_BY_NAME[tc.function.name];
      const args = parseToolArgs(tc.function.arguments);

      const toolStepId = ++stepCounter;
      const label = tool ? tool.humanLabel(args) : `Calling ${tc.function.name}`;
      emit({ type: "step", id: toolStepId, label, status: "running", tool: tc.function.name });
      allSteps.push({ id: toolStepId, label, status: "running" });
      allToolCalls.push({ id: tc.id, name: tc.function.name, args });

      if (!tool) {
        const err = `Unknown tool: ${tc.function.name}`;
        emit({ type: "step", id: toolStepId, label, status: "done" });
        const stepRef = allSteps.find((s) => s.id === toolStepId);
        if (stepRef) stepRef.status = "done";
        messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ error: err }) });
        allToolResults.push({ id: tc.id, name: tc.function.name, result: null, error: err });
        continue;
      }

      const t0 = Date.now();
      try {
        const out = await tool.execute(ctx, args);
        const latency = Date.now() - t0;
        await logToolCall(ctx, tool.name, args, out.modelJson, null, latency);

        if (out.uiBlock) {
          emit({ type: "ui_block", kind: out.uiBlock.kind, payload: out.uiBlock.payload });
          allUiBlocks.push(out.uiBlock);
        }
        emit({ type: "step", id: toolStepId, label, status: "done" });
        const stepRef = allSteps.find((s) => s.id === toolStepId);
        if (stepRef) stepRef.status = "done";

        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(out.modelJson).slice(0, 16000),
        });
        allToolResults.push({ id: tc.id, name: tool.name, result: out.modelJson });

        // Special case: clarify_with_user means we're done this turn — don't loop
        // back to the model, the recruiter needs to answer.
        if (tool.name === "clarify_with_user") {
          finishReason = "stop";
          finalContent = String((out.modelJson as { question?: string })?.question ?? "");
          // Don't stream as delta — the clarify ui_block already shows the question
          return {
            finalContent,
            toolCalls: allToolCalls,
            toolResults: allToolResults,
            uiBlocks: allUiBlocks,
            steps: allSteps,
            finishReason,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const latency = Date.now() - t0;
        await logToolCall(ctx, tool.name, args, null, msg, latency);
        emit({ type: "step", id: toolStepId, label, status: "done" });
        const stepRef = allSteps.find((s) => s.id === toolStepId);
        if (stepRef) stepRef.status = "done";
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify({ error: msg.slice(0, 500) }),
        });
        allToolResults.push({ id: tc.id, name: tool.name, result: null, error: msg });
      }
    }
  }

  if (!finalContent && finishReason === "stop") {
    // Hit max steps without a final content — model wanted to keep tooling
    finishReason = "max_steps";
    finalContent =
      "I had to stop after 6 steps. Could you narrow this down a bit (specific role, location, or seniority)?";
    const chunks = chunkText(finalContent, 18);
    for (const ch of chunks) {
      if (ctx.signal.aborted) break;
      emit({ type: "delta", text: ch });
      await sleep(12);
    }
  }

  return {
    finalContent,
    toolCalls: allToolCalls,
    toolResults: allToolResults,
    uiBlocks: allUiBlocks,
    steps: allSteps,
    finishReason,
  };
}

function chunkText(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size));
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
