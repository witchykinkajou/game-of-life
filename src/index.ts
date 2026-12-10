import { Hono } from "hono";
import { areas } from "./routes/areas";
import { branches } from "./routes/branches";
import { errorResponse, notFoundResponse } from "./routes/errors";
import { home } from "./routes/home";
import { nodes } from "./routes/nodes";

const app = new Hono<{ Bindings: Env }>();

app.route("/", home);
app.route("/", areas);
app.route("/", branches);
app.route("/", nodes);
app.notFound(notFoundResponse);
app.onError(errorResponse);

export default app;
