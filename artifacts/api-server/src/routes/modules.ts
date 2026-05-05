import { Router, type IRouter } from "express";
import { ListModulesResponse } from "@workspace/api-zod";

const router: IRouter = Router();

export const MODULE_CATALOG = [
  {
    key: "recruitment",
    name: "Recruitment",
    description: "End-to-end ATS for sourcing, screening, and hiring talent.",
    status: "active" as const,
    icon: "briefcase",
    accent: "primary",
  },
  {
    key: "hr",
    name: "HR & Admin",
    description: "Employee directory, attendance, leave, payroll, and performance.",
    status: "coming_soon" as const,
    icon: "users",
    accent: "violet",
  },
  {
    key: "it",
    name: "IT",
    description: "Asset tracking, access control, ticketing, and software licenses.",
    status: "coming_soon" as const,
    icon: "cpu",
    accent: "amber",
  },
];

router.get("/modules", (req, res) => {
  // If there is a logged-in user, filter to what their business owns
  if (req.user && req.user.role !== "superadmin") {
    const allowed = new Set(req.user.allowedModules);
    res.json(ListModulesResponse.parse(MODULE_CATALOG.filter((m) => allowed.has(m.key))));
    return;
  }
  res.json(ListModulesResponse.parse(MODULE_CATALOG));
});

export default router;
