import { Hono } from "hono";
import { areas } from "./routes/areas";
import { auth, requireSignIn } from "./routes/auth";
import { branches } from "./routes/branches";
import { checkins } from "./routes/checkins";
import { errorResponse, notFoundResponse } from "./routes/errors";
import { home } from "./routes/home";
import { nodes } from "./routes/nodes";
import { useTimeZone } from "./routes/timezone";
import { tree } from "./routes/tree";

const app = new Hono<{ Bindings: Env }>();

// First, the player's time zone (architecture.md § Times), then sign-in before
// every route (architecture.md § Shape, "Everything is behind sign-in").
app.use(useTimeZone);
app.use(requireSignIn);
app.route("/", auth);
app.route("/", home);
app.route("/", areas);
app.route("/", branches);
app.route("/", nodes);
app.route("/", checkins);
app.route("/", tree);
app.notFound(notFoundResponse);
app.onError(errorResponse);

export default app;
