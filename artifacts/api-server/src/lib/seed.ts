import bcrypt from "bcryptjs";
import {
  db,
  usersTable,
  businessesTable,
  businessModulesTable,
  userModulesTable,
  jobsTable,
  distributionsTable,
  activityTable,
} from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

const ALL_MODULES = ["recruitment", "hr", "it"] as const;

export async function ensureDatabaseExtensions() {
  // pgvector is required for semantic candidate search. Codify the
  // extension lifecycle here so every environment (dev, CI, prod)
  // self-heals at startup instead of relying on out-of-band setup.
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
}

export async function seedIfEmpty() {
  await ensureDatabaseExtensions();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable);
  if (count > 0) {
    logger.info("Database already seeded — skipping");
    return;
  }
  logger.info("Seeding database with demo data");

  const superHash = await bcrypt.hash("super123", 10);
  const priyaHash = await bcrypt.hash("priya123", 10);

  // Superadmin (no business)
  await db.insert(usersTable).values({
    name: "Platform Superadmin",
    email: "super@my-cpe.com",
    passwordHash: superHash,
    role: "superadmin",
    businessId: null,
    isActive: true,
    avatarUrl: null,
  });

  // Acme Corp business
  const [acme] = await db
    .insert(businessesTable)
    .values({ name: "Acme Corp", slug: "acme-corp", isActive: true })
    .returning();

  await db
    .insert(businessModulesTable)
    .values(ALL_MODULES.map((m) => ({ businessId: acme.id, moduleKey: m })));

  // Business admin: Priya Menon
  const [priya] = await db
    .insert(usersTable)
    .values({
      name: "Priya Menon",
      email: "priya@my-cpe.com",
      passwordHash: priyaHash,
      role: "business_admin",
      businessId: acme.id,
      isActive: true,
      avatarUrl: null,
    })
    .returning();

  await db
    .insert(userModulesTable)
    .values(ALL_MODULES.map((m) => ({ userId: priya.id, moduleKey: m })));

  const businessId = acme.id;

  const jobsData = [
    {
      title: "Tax Manager — US (1040 / 1120 / 1065)",
      department: "Tax",
      location: "Iselin, NJ (Hybrid)",
      employmentType: "full_time",
      experienceMin: 7,
      experienceMax: 12,
      salaryMin: 130000,
      salaryMax: 175000,
      description: `Acme Corp's US Tax practice is hiring a Tax Manager to lead engagements across individual, corporate, and partnership returns for our mid-market and high-net-worth client base.

About the role
You will own a book of US tax compliance and advisory engagements, manage a team of seniors and associates, and serve as the primary point of contact for clients during busy season.

What you will do
- Review complex Forms 1040, 1120, 1120S, and 1065, including multi-state allocations
- Plan and supervise federal and state tax compliance engagements end-to-end
- Coach seniors and associates on technical issues, workpaper quality, and client communication
- Identify tax planning opportunities and present recommendations to clients
- Partner with the audit and advisory teams on integrated client service

What we are looking for
- Active US CPA license (or EA with strong manager-level experience)
- 7+ years of US public accounting tax experience, including 2+ years at the manager level
- Deep working knowledge of CCH Axcess Tax and ProSystem fx
- Excellent client-facing communication and review skills`,
      skills: ["US Tax", "Form 1040", "Form 1120", "Form 1065", "CCH Axcess", "ProSystem fx", "CPA"],
      status: "published" as const,
    },
    {
      title: "Senior Accountant — US GAAP",
      department: "Accounting",
      location: "Remote (US)",
      employmentType: "full_time",
      experienceMin: 4,
      experienceMax: 7,
      salaryMin: 85000,
      salaryMax: 110000,
      description: `Join Acme Corp's outsourced accounting team as a Senior Accountant supporting US-based clients across SaaS, professional services, and e-commerce.

You will own the month-end close for a portfolio of clients, prepare US GAAP financial statements, and serve as the day-to-day accounting contact for client controllers and CFOs.

What you will do
- Lead the full month-end close cycle: journal entries, accruals, reconciliations, and variance analysis
- Prepare GAAP-compliant monthly and quarterly financial reporting packages
- Maintain the general ledger in QuickBooks Online and NetSuite across multiple clients
- Support annual audit requests and tax preparation hand-offs

What we are looking for
- 4+ years of US GAAP accounting experience, public or industry
- Hands-on expertise with QuickBooks Online and NetSuite
- Strong reconciliation discipline and attention to detail
- CPA or CPA candidate strongly preferred`,
      skills: ["US GAAP", "QuickBooks Online", "NetSuite", "Month-End Close", "Reconciliations", "Financial Reporting"],
      status: "published" as const,
    },
    {
      title: "Audit Senior — CPA Firm",
      department: "Audit & Assurance",
      location: "Chicago, IL",
      employmentType: "full_time",
      experienceMin: 3,
      experienceMax: 6,
      salaryMin: 90000,
      salaryMax: 120000,
      description: `Acme Corp is growing its Assurance practice and hiring an Audit Senior to lead fieldwork on financial statement audits, reviews, and compilations for privately-held clients.

What you will do
- Plan and execute audit engagements in accordance with US GAAS
- Perform risk assessments, design audit procedures, and supervise associates in the field
- Draft financial statements and footnote disclosures for partner review
- Communicate audit findings and internal control recommendations to client management

What we are looking for
- 3+ years of public accounting audit experience
- Active US CPA license or actively pursuing one
- Working knowledge of CaseWare or similar audit software
- Strong understanding of US GAAS and US GAAP for private entities`,
      skills: ["US GAAS", "CaseWare", "Audit Planning", "Risk Assessment", "CPA", "Financial Statements"],
      status: "published" as const,
    },
    {
      title: "International Tax Senior (Form 5471 / 5472)",
      department: "Tax",
      location: "New York, NY (Hybrid)",
      employmentType: "full_time",
      experienceMin: 5,
      experienceMax: 8,
      salaryMin: 110000,
      salaryMax: 145000,
      description: `Acme Corp's International Tax group advises US multinationals and inbound clients on cross-border tax compliance and planning.

What you will do
- Prepare and review Forms 5471, 5472, 8865, 8858, and related international disclosures
- Compute GILTI, Subpart F, FDII, and BEAT inclusions and the related foreign tax credit
- Support transfer pricing documentation and US tax provision work for foreign operations
- Research evolving international tax legislation and document positions

What we are looking for
- 5+ years of US international tax experience, public accounting preferred
- Strong working knowledge of Form 5471, Form 5472, GILTI, and Subpart F
- CPA, JD, or LL.M. in Taxation
- Experience with CCH Axcess or GoSystem Tax RS`,
      skills: ["International Tax", "Form 5471", "Form 5472", "GILTI", "Subpart F", "FDII", "CPA"],
      status: "draft" as const,
    },
    {
      title: "Offshore Tax Associate — US Returns",
      department: "Tax",
      location: "Ahmedabad, India (Hybrid)",
      employmentType: "full_time",
      experienceMin: 2,
      experienceMax: 4,
      salaryMin: 600000,
      salaryMax: 1100000,
      description: `Acme Corp's India Center of Excellence supports our US tax practice through busy season. We are hiring Tax Associates to prepare US individual and business returns under the supervision of US-based seniors and managers.

What you will do
- Prepare Forms 1040, 1120, 1120S, and 1065 in Drake, Lacerte, or ProConnect
- Self-review workpapers against US firm standards before submission to onshore reviewers
- Communicate open items and missing documentation through the firm's workflow tools
- Participate in technical training on US federal and state tax topics

What we are looking for
- 2+ years preparing US tax returns at an Indian KPO or shared services center
- Hands-on experience with Drake Tax, Lacerte, or ProConnect
- Comfortable working US East Coast hours during busy season (Jan–April, Sep–Oct)
- CA Inter, CPA candidate, or EA candidate preferred`,
      skills: ["US Individual Tax", "US Business Tax", "Drake Tax", "Lacerte", "ProConnect", "Form 1040", "Form 1065"],
      status: "closed" as const,
    },
  ];

  const insertedJobs = await db
    .insert(jobsTable)
    .values(
      jobsData.map((j) => ({
        ...j,
        businessId,
        publishedAt:
          j.status === "published"
            ? new Date(Date.now() - Math.floor(Math.random() * 14 * 24 * 3600 * 1000))
            : null,
        shareableLink:
          j.status === "published"
            ? `https://careers.my-cpe.com/${j.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
            : null,
      })),
    )
    .returning();

  for (const job of insertedJobs) {
    if (job.status === "published") {
      const platforms = ["LinkedIn", "Indeed", "Naukri", "Career Page"];
      await db.insert(distributionsTable).values(
        platforms.map((platform, idx) => ({
          jobId: job.id,
          businessId,
          platform,
          status: "posted",
          externalUrl: `https://${platform.toLowerCase().replace(/\s/g, "")}.com/jobs/${job.id}`,
          postedAt: new Date(Date.now() - idx * 3600 * 1000),
        })),
      );
    }
  }

  await db.insert(activityTable).values(
    insertedJobs
      .filter((j) => j.status === "published")
      .map((j) => ({
        businessId,
        type: "job_published",
        actor: "Priya Menon",
        message: `Published job: ${j.title}`,
        relatedJobId: j.id,
      })),
  );

  logger.info("Seed complete: 1 superadmin, 1 business (Acme Corp) with business_admin user; demo credentials surfaced on the login page");
}
