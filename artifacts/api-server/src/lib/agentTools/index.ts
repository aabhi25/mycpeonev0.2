import type { ToolDefinition } from "./types";
import { clarifyWithUserTool } from "./clarifyWithUser";
import { searchCandidatesTool } from "./searchCandidates";
import { getCandidateDetailTool } from "./getCandidateDetail";
import { compareCandidatesTool } from "./compareCandidates";
import { refineSearchTool } from "./refineSearch";
import { listOpenJobsTool } from "./listOpenJobs";
import { getJobDetailTool } from "./getJobDetail";
import { saveShortlistTool } from "./saveShortlist";
import { draftOutreachEmailTool } from "./draftOutreachEmail";
import { summarizeCandidateNotesTool } from "./summarizeCandidateNotes";

export const ALL_TOOLS: ToolDefinition[] = [
  clarifyWithUserTool,
  searchCandidatesTool,
  refineSearchTool,
  getCandidateDetailTool,
  compareCandidatesTool,
  listOpenJobsTool,
  getJobDetailTool,
  saveShortlistTool,
  draftOutreachEmailTool,
  summarizeCandidateNotesTool,
];

export const TOOLS_BY_NAME: Record<string, ToolDefinition> = Object.fromEntries(
  ALL_TOOLS.map((t) => [t.name, t]),
);

export type { ToolDefinition, ToolContext, ToolResult, ToolUiBlock } from "./types";
