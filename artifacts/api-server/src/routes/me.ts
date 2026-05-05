import { Router, type IRouter } from "express";
import { GetCurrentUserResponse } from "@workspace/api-zod";
import { asyncHandler } from "../lib/asyncHandler";

const router: IRouter = Router();

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const data = GetCurrentUserResponse.parse({
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      avatarUrl: req.user.avatarUrl,
      businessId: req.user.businessId,
      businessName: req.user.businessName,
      allowedModules: req.user.allowedModules,
    });
    res.json(data);
  }),
);

export default router;
