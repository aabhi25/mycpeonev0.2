import { useEffect, useRef, useState, type ComponentType, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import {
  Send,
  Sparkles,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Check,
  MapPin,
  Briefcase,
  ExternalLink,
  Mail,
  Copy,
  GitCompare,
  HelpCircle,
  Search,
  SlidersHorizontal,
  FileText,
  Bookmark,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCandidateQuickView } from "@/components/candidate-quick-view-dialog";
import type {
  ChatCandidate,
  ChatHook,
  ChatMsg,
  ChatStep,
  ClarifyBlock,
  ComparisonBlock,
  OutreachBlock,
  UiBlock,
} from "./use-dashboard-chat";

type ToolMeta = { icon: ComponentType<{ className?: string }>; label: string };

const TOOL_META: Record<string, ToolMeta> = {
  search_candidates:        { icon: Search,             label: "Searching candidates" },
  refine_search:            { icon: SlidersHorizontal,  label: "Refining results" },
  get_candidate_detail:     { icon: FileText,           label: "Reading profile" },
  compare_candidates:       { icon: GitCompare,         label: "Comparing candidates" },
  list_open_jobs:           { icon: Briefcase,          label: "Looking up jobs" },
  get_job_detail:           { icon: Briefcase,          label: "Looking up jobs" },
  save_shortlist:           { icon: Bookmark,           label: "Saving shortlist" },
  draft_outreach_email:     { icon: Mail,               label: "Drafting outreach" },
  summarize_candidate_notes:{ icon: Sparkles,           label: "Summarizing notes" },
  clarify_with_user:        { icon: HelpCircle,         label: "Asking a clarifying question" },
};

const DEFAULT_META: ToolMeta = { icon: Wand2, label: "Thinking" };

type ViewProps = {
  chat: ChatHook;
  variant: "compact" | "fullpage";
  onEnterFullpage?: () => void;
  onExitFullpage?: () => void;
};

const SUGGESTIONS = [
  "Senior tax accountant with 5+ years US tax provision experience",
  "CPA-qualified audit senior, Big 4 background",
  "Offshore tax associate with Form 5471/5472 experience",
  "Manager-level accountant fluent in US GAAP and IFRS",
];

function StepIcon({ tool, status, settled }: { tool?: string; status: "running" | "done"; settled: boolean }) {
  const meta = (tool && TOOL_META[tool]) || DEFAULT_META;
  const Icon = meta.icon;
  if (status === "done") {
    return (
      <span
        className={`inline-flex items-center justify-center h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ${
          settled ? "" : "chat-check-pop"
        }`}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center h-6 w-6 rounded-full bg-primary/15 text-primary ${
        settled ? "" : "chat-icon-pulse"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}

function ShimmerText({ children, active }: { children: ReactNode; active: boolean }) {
  if (!active) return <span className="text-foreground">{children}</span>;
  return <span className="chat-shimmer-text">{children}</span>;
}

function StepRow({ step, settled }: { step: ChatStep; settled: boolean }) {
  const meta = (step.tool && TOOL_META[step.tool]) || null;
  const label = meta?.label ?? step.label;
  const isDone = step.status === "done";
  return (
    <div
      className={`flex items-center gap-2.5 text-xs ${settled ? "" : "chat-row-enter"}`}
    >
      <StepIcon tool={step.tool} status={step.status} settled={settled} />
      <ShimmerText active={!isDone && !settled}>{label}</ShimmerText>
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-muted/40 px-4 py-2.5 w-fit chat-row-enter">
      <span className="text-xs text-muted-foreground">Thinking</span>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 rounded-full bg-primary chat-dot chat-dot-1" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary chat-dot chat-dot-2" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary chat-dot chat-dot-3" />
      </span>
    </div>
  );
}

function FinalAnswerSkeleton({ leaving = false }: { leaving?: boolean }) {
  return (
    <div
      className={`rounded-2xl bg-muted/40 px-4 py-3 space-y-2 ${leaving ? "chat-skeleton-leave" : "chat-row-enter"}`}
      aria-label="Composing answer"
    >
      <div className="h-2.5 rounded-full bg-muted-foreground/15 chat-shimmer-bar w-[88%]" />
      <div className="h-2.5 rounded-full bg-muted-foreground/15 chat-shimmer-bar w-[72%]" />
      <div className="h-2.5 rounded-full bg-muted-foreground/15 chat-shimmer-bar w-[55%]" />
      <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
        <Sparkles className="h-3 w-3 text-primary" />
        <span>Composing answer…</span>
      </div>
    </div>
  );
}

function scoreColor(pct: number): string {
  if (pct >= 80) return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
  if (pct >= 60) return "bg-primary/15 text-primary border-primary/30";
  if (pct >= 40) return "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30";
  return "bg-muted text-muted-foreground border-border";
}

function CandidateCard({ c }: { c: ChatCandidate }) {
  const { open } = useCandidateQuickView();
  return (
    <button
      type="button"
      onClick={() => open(c.id)}
      className="group block w-full text-left rounded-xl border bg-card p-3 hover:border-primary/50 hover:shadow-sm transition-all"
      data-testid={`chat-candidate-${c.id}`}
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-sm font-semibold text-primary">
          {c.avatarUrl ? (
            <img src={c.avatarUrl} alt={c.name} className="h-10 w-10 rounded-full object-cover" />
          ) : (
            c.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
              {c.name}
            </div>
            <div className={`text-xs font-semibold rounded-md border px-1.5 py-0.5 ${scoreColor(c.matchPct)}`}>
              {c.matchPct}%
            </div>
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
            {c.title && (
              <span className="flex items-center gap-1 truncate">
                <Briefcase className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">
                  {c.title}{c.company ? ` · ${c.company}` : ""}
                </span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
            {c.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {c.location}
              </span>
            )}
            {c.yearsOfExperience > 0 && <span>{c.yearsOfExperience} yrs exp</span>}
          </div>
          {c.topSnippet && (
            <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 italic">
              "{c.topSnippet}"
            </p>
          )}
        </div>
        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-1" />
      </div>
    </button>
  );
}

function CandidateComparisonCard({ block }: { block: ComparisonBlock }) {
  const { open } = useCandidateQuickView();
  const cands = block.candidates;
  if (cands.length === 0) return null;
  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/30 text-xs font-medium text-muted-foreground">
        <GitCompare className="h-3.5 w-3.5" />
        <span>
          Comparing {cands.length} candidates
          {block.job ? ` for ${block.job.title}` : ""}
          {block.focus ? ` — focus: ${block.focus}` : ""}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x">
        {cands.slice(0, 3).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => open(c.id)}
            className="block w-full text-left p-3 hover:bg-accent/5 transition-colors"
            data-testid={`comparison-candidate-${c.id}`}
          >
            <div className="font-semibold text-sm truncate">{c.name}</div>
            <div className="text-xs text-muted-foreground truncate mt-0.5">
              {c.currentTitle ?? "—"}
              {c.currentCompany ? ` · ${c.currentCompany}` : ""}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {c.location ?? "—"} · {c.yearsOfExperience} yrs
            </div>
            {c.matchedRequiredSkills.length > 0 && (
              <div className="mt-2">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                  Matches
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.matchedRequiredSkills.slice(0, 6).map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {c.missingRequiredSkills.length > 0 && (
              <div className="mt-2">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                  Missing
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.missingRequiredSkills.slice(0, 4).map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {c.recentRoles.length > 0 && (
              <div className="mt-2 text-[11px] text-muted-foreground line-clamp-2">
                {c.recentRoles[0].title} at {c.recentRoles[0].company}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function OutreachDraftCard({ block }: { block: OutreachBlock }) {
  const [copied, setCopied] = useState<"subject" | "body" | "all" | null>(null);
  const handleCopy = async (val: string, kind: "subject" | "body" | "all") => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      // ignore
    }
  };
  const fullEmail = `Subject: ${block.subject}\n\n${block.body}`;
  return (
    <div className="rounded-xl border bg-card overflow-hidden" data-testid={`outreach-${block.candidateId}`}>
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-muted/30">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground min-w-0">
          <Mail className="h-3.5 w-3.5 flex-shrink-0" />
          <span className="truncate">
            Draft for <span className="text-foreground font-semibold">{block.candidateName}</span>
            {block.jobTitle ? ` · ${block.jobTitle}` : ""}
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => handleCopy(fullEmail, "all")}
          data-testid="outreach-copy-all"
        >
          <Copy className="h-3 w-3 mr-1" />
          {copied === "all" ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="p-3 space-y-2">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">To</div>
          <div className="text-xs font-mono text-foreground">{block.candidateEmail}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Subject</div>
          <button
            type="button"
            onClick={() => handleCopy(block.subject, "subject")}
            className="text-sm text-foreground text-left w-full hover:bg-accent/30 rounded px-1 -mx-1 py-0.5 transition-colors"
            title="Click to copy"
          >
            {block.subject}
            {copied === "subject" && (
              <span className="ml-2 text-[10px] text-emerald-600 dark:text-emerald-400">copied</span>
            )}
          </button>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Body</div>
          <button
            type="button"
            onClick={() => handleCopy(block.body, "body")}
            className="text-sm text-foreground whitespace-pre-wrap text-left w-full hover:bg-accent/30 rounded px-2 -mx-2 py-1.5 transition-colors leading-relaxed"
            title="Click to copy"
          >
            {block.body}
            {copied === "body" && (
              <span className="block mt-1 text-[10px] text-emerald-600 dark:text-emerald-400">copied</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function ClarifyCard({
  block,
  onPick,
  disabled,
}: {
  block: ClarifyBlock;
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="rounded-xl border bg-primary/5 border-primary/20 p-3" data-testid="clarify-block">
      <div className="flex items-start gap-2">
        <HelpCircle className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
        <p className="text-sm text-foreground">{block.question}</p>
      </div>
      {block.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3 pl-6">
          {block.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => onPick(s)}
              className="text-xs px-2.5 py-1 rounded-full border bg-card hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              data-testid={`clarify-chip-${s.slice(0, 14)}`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UiBlockRenderer({
  block,
  onPickClarify,
  disabled,
}: {
  block: UiBlock;
  onPickClarify: (text: string) => void;
  disabled: boolean;
}) {
  if (block.kind === "candidates") {
    const items = block.payload.items;
    if (items.length === 0) return null;
    return (
      <div className="grid grid-cols-1 gap-2">
        {items.map((c) => (
          <CandidateCard key={c.id} c={c} />
        ))}
      </div>
    );
  }
  if (block.kind === "comparison") {
    return <CandidateComparisonCard block={block.payload} />;
  }
  if (block.kind === "outreach") {
    return <OutreachDraftCard block={block.payload} />;
  }
  if (block.kind === "clarify") {
    return <ClarifyCard block={block.payload} onPick={onPickClarify} disabled={disabled} />;
  }
  if (block.kind === "candidate_detail") {
    return <CandidateDetailBlock block={block.payload} />;
  }
  return null;
}

function CandidateDetailBlock({ block: d }: { block: import("./use-dashboard-chat").CandidateDetailBlock }) {
  const { open } = useCandidateQuickView();
  return (
    <button
      type="button"
      onClick={() => open(d.id)}
      className="group block w-full text-left rounded-xl border bg-card p-3 hover:border-primary/50 hover:shadow-sm transition-all"
      data-testid={`candidate-detail-${d.id}`}
    >
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold text-sm group-hover:text-primary transition-colors">
              {d.name}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {d.currentTitle ?? "—"}
              {d.currentCompany ? ` · ${d.currentCompany}` : ""}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {d.location ?? "—"} · {d.yearsOfExperience} yrs · {d.skills.length} skills
            </div>
          </div>
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        {d.skills.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {d.skills.slice(0, 8).map((s) => (
              <span
                key={s}
                className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground border"
              >
                {s}
              </span>
            ))}
          </div>
        )}
    </button>
  );
}

function renderInlineMarkdown(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) {
      return <strong key={i}>{p.slice(2, -2)}</strong>;
    }
    return <span key={i}>{p}</span>;
  });
}

function AssistantTurn({
  m,
  onPickClarify,
  disabled,
}: {
  m: ChatMsg;
  onPickClarify: (text: string) => void;
  disabled: boolean;
}) {
  const hasSteps = m.steps && m.steps.length > 0;
  const hasBlocks = m.uiBlocks && m.uiBlocks.length > 0;
  const hasContent = m.content.length > 0;
  // If the only ui block is a clarify, hide the duplicated assistant text
  // (we already showed the question inside the ClarifyCard).
  const onlyClarify =
    hasBlocks && m.uiBlocks!.length === 1 && m.uiBlocks![0].kind === "clarify";
  const showContent = hasContent && !onlyClarify;
  const settled = m.phase === "done" || m.phase === undefined;
  const showThinking = m.phase === "thinking" && !hasSteps && !hasBlocks && !hasContent;
  const wantsComposing =
    m.phase === "composing_answer" && !hasContent && !onlyClarify;

  // Keep the skeleton mounted briefly after the first delta so it can
  // cross-fade out instead of pop-disappearing.
  const [skeletonLeaving, setSkeletonLeaving] = useState(false);
  const [showComposing, setShowComposing] = useState(false);
  useEffect(() => {
    if (wantsComposing) {
      setShowComposing(true);
      setSkeletonLeaving(false);
    } else if (showComposing && !skeletonLeaving) {
      setSkeletonLeaving(true);
      const t = setTimeout(() => setShowComposing(false), 220);
      return () => clearTimeout(t);
    }
  }, [wantsComposing, showComposing, skeletonLeaving]);

  return (
    <div className="space-y-3">
      {showThinking && <ThinkingIndicator />}
      {hasSteps && (
        <div className="rounded-xl border bg-muted/30 px-3 py-2.5 space-y-2">
          {m.steps!.map((s) => (
            <StepRow key={s.id} step={s} settled={settled} />
          ))}
        </div>
      )}
      {hasBlocks &&
        m.uiBlocks!.map((b, i) => (
          <UiBlockRenderer key={i} block={b} onPickClarify={onPickClarify} disabled={disabled} />
        ))}
      {showComposing && <FinalAnswerSkeleton leaving={skeletonLeaving} />}
      {showContent && (
        <div className="rounded-2xl bg-muted px-4 py-2.5 text-sm text-foreground whitespace-pre-wrap break-words">
          {renderInlineMarkdown(m.content)}
        </div>
      )}
    </div>
  );
}

export function DashboardChat({ chat, variant, onEnterFullpage, onExitFullpage }: ViewProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (variant === "fullpage" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chat.messages, chat.isStreaming, variant]);

  const submit = (text: string) => {
    if (!text.trim() || chat.isStreaming) return;
    setInput("");
    chat.send(text, variant === "compact" ? onEnterFullpage : undefined);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit(input);
    }
  };

  const inputBar = (
    <div className="chat-bar-wrap" data-streaming={chat.isStreaming ? "true" : "false"}>
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <linearGradient id="chat-spark-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--primary))" />
            <stop offset="100%" stopColor="hsl(var(--accent))" />
          </linearGradient>
        </defs>
      </svg>
      <div className="chat-bar-glow" aria-hidden="true" />
      <div className="chat-bar-border">
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 rounded-[0.7rem] bg-card p-2 shadow-sm transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring/60 focus-within:ring-offset-0"
        >
          <Sparkles
            className="h-4 w-4 ml-2 mb-2.5 flex-shrink-0 chat-icon-gradient"
            strokeWidth={2.25}
          />
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              variant === "compact"
                ? "Ask the hiring copilot — find candidates, compare, draft outreach"
                : "Refine your search, compare candidates, or draft outreach…"
            }
            rows={1}
            disabled={chat.isStreaming}
            data-testid="chat-input"
            className="flex-1 resize-none bg-transparent px-1 py-2 text-sm placeholder:text-muted-foreground focus:outline-none disabled:opacity-60 max-h-40"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!input.trim() || chat.isStreaming}
            data-testid="chat-send"
            className="rounded-lg chat-send-gradient text-primary-foreground border-0"
          >
            {chat.isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </div>
    </div>
  );

  if (variant === "compact") {
    return inputBar;
  }

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)] -mx-2">
      <div className="flex items-center justify-between mb-3 px-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Hiring Copilot</h2>
        </div>
        <div className="flex items-center gap-2">
          {chat.messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={chat.reset} data-testid="chat-new">
              New conversation
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onExitFullpage} data-testid="chat-exit">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Dashboard
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto rounded-xl border bg-card/30 p-4 space-y-4"
      >
        {chat.messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4 py-12">
            <div className="rounded-full bg-primary/10 p-3">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Your in-house hiring expert</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-md">
                Find candidates, compare profiles, save shortlists and draft outreach —
                all grounded in your firm's existing database.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => submit(s)}
                  className="text-left text-xs px-3 py-2 rounded-lg border bg-card hover:border-primary/50 hover:bg-accent/5 transition-colors"
                  data-testid={`chat-suggestion-${s.slice(0, 12)}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          chat.messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "user" ? (
                <div className="max-w-[80%] rounded-2xl bg-primary text-primary-foreground px-4 py-2.5 text-sm whitespace-pre-wrap break-words">
                  {m.content}
                </div>
              ) : (
                <div className="max-w-[88%] w-full">
                  <AssistantTurn
                    m={m}
                    onPickClarify={(text) => submit(text)}
                    disabled={chat.isStreaming}
                  />
                </div>
              )}
            </div>
          ))
        )}
        {chat.error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{chat.error}</span>
          </div>
        )}
      </div>

      <div className="mt-3 px-2">{inputBar}</div>
    </div>
  );
}
