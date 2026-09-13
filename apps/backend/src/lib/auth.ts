import { createMiddleware } from "hono/factory";
import { verifyToken, JwtPayload } from "./jwt";

export type AuthEnv = {
  Variables: {
    user: JwtPayload;
  };
};

/**
 * Require a valid `Authorization: Bearer <jwt>` header.
 * On success the decoded payload is available via `c.get("user")`.
 */
export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const header = c.req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = await verifyToken(token);
    c.set("user", payload);
    await next();
  } catch {
    return c.json({ error: "Invalid or expired token" }, 401);
  }
});
