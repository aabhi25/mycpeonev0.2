import type { ToolDefinition } from "./types";
import { db, candidatesTable, notesTable, applicationsTable, jobsTable } from "@workspace/db";
import { and, eq, desc } from "drizzle-orm";

export const getCandidateDetailTool: ToolDefinition = {
  name: "get_candidate_detail",
  description:
    "Fetch a single candidate's full profile: contact info, current role, parsed resume (skills, education, work history), recent recruiter notes, and which open jobs they've already applied to. Use this when the user names a specific candidate or asks 'tell me more about X'.",
  parameters: {
    type: "object",
    properties: {
      candidateId: {
        type: "number",
        description: "The candidate's numeric ID (from a prior search result).",
      },
    },
    required: ["candidateId"],
    additionalProperties: false,
  },
  humanLabel: (args) => `Looking up candidate #${args.candidateId}`,
  execute: async (ctx, args) => {
    const candidateId = Number(args.candidateId);
    const [c] = await db
      .select()
      .from(candidatesTable)
      .where(and(eq(candidatesTable.id, candidateId), eq(candidatesTable.businessId, ctx.businessId)))
      .limit(1);

    if (!c) {
      return {
        modelJson: { error: "Candidate not found in this workspace." },
      };
    }

    const [notes, apps] = await Promise.all([
      db
        .select()
        .from(notesTable)
        .where(and(eq(notesTable.candidateId, candidateId), eq(notesTable.businessId, ctx.businessId)))
        .orderBy(desc(notesTable.createdAt))
        .limit(5),
      db
        .select({
          id: applicationsTable.id,
          jobId: applicationsTable.jobId,
          stage: applicationsTable.stage,
          jobTitle: jobsTable.title,
        })
        .from(applicationsTable)
        .leftJoin(
          jobsTable,
          and(
            eq(jobsTable.id, applicationsTable.jobId),
            eq(jobsTable.businessId, ctx.businessId),
          ),
        )
        .where(
          and(
            eq(applicationsTable.candidateId, candidateId),
            eq(applicationsTable.businessId, ctx.businessId),
          ),
        ),
    ]);

    const detail = {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      currentTitle: c.currentTitle,
      currentCompany: c.currentCompany,
      location: c.location,
      yearsOfExperience: c.yearsOfExperience,
      source: c.source,
      avatarUrl: c.avatarUrl,
      skills: c.parsedResume?.skills ?? [],
      education: c.parsedResume?.education ?? [],
      workHistory: c.parsedResume?.workHistory ?? [],
      notes: notes.map((n) => ({
        author: n.author,
        body: n.body.slice(0, 500),
        createdAt: n.createdAt.toISOString(),
      })),
      applications: apps.map((a) => ({
        id: a.id,
        jobId: a.jobId,
        stage: a.stage,
        jobTitle: a.jobTitle,
      })),
    };

    return {
      modelJson: detail,
      uiBlock: { kind: "candidate_detail", payload: detail },
    };
  },
};
