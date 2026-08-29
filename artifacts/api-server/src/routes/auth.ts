import { Router, type IRouter } from "express";
import {
  authenticate,
  changePassword,
  clearSession,
  isAdminAuthenticated,
  requireAdmin,
} from "../lib/auth";

const router: IRouter = Router();

router.get("/auth/session", (req, res) => {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password) {
    res.status(400).json({ error: "Password is required." });
    return;
  }
  if (!(await authenticate(password, res, req))) {
    res.status(401).json({ error: "Password is incorrect." });
    return;
  }
  res.json({ authenticated: true });
});

router.post("/auth/logout", (req, res) => {
  clearSession(req, res);
  res.json({ authenticated: false });
});

async function updatePassword(req: Parameters<typeof requireAdmin>[0], res: Parameters<typeof requireAdmin>[1]) {
  const oldPassword = typeof req.body?.oldPassword === "string" ? req.body.oldPassword : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (newPassword.length < 8) {
    res.status(400).json({ error: "New password must be at least 8 characters." });
    return;
  }
  if (oldPassword === newPassword) {
    res.status(400).json({ error: "New password must be different from the old password." });
    return;
  }
  if (!(await changePassword(oldPassword, newPassword, res, req))) {
    res.status(401).json({ error: "Old password is incorrect." });
    return;
  }
  res.json({ updated: true });
}

router.post("/auth/password", requireAdmin, updatePassword);
router.post("/auth/forgot-password", updatePassword);

export default router;