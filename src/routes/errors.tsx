import type { Context } from "hono";
import { routePath } from "hono/route";
import { ErrorPage } from "../views/ErrorPage";
import { NotFoundPage } from "../views/NotFoundPage";

// privacy.md § Logs: the method, the route pattern and the error name only.
// Never the URL, query string, error message or stack.
export function errorResponse(err: Error, c: Context): Response | Promise<Response> {
  console.error(JSON.stringify({ message: "request failed", method: c.req.method, route: routePath(c), error: err.name }));
  const retryHref = c.req.method === "GET" ? c.req.path : "/";
  return c.html(<ErrorPage retryHref={retryHref} />, 500);
}

// No route, or an unknown area or branch.
export function notFoundResponse(c: Context): Response | Promise<Response> {
  return c.html(<NotFoundPage />, 404);
}
