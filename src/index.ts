import { Hono } from "hono";
import { branches } from "./routes/branches";
import { errorResponse, notFoundResponse } from "./routes/errors";
import { home } from "./routes/home";
import { tree } from "./routes/tree";

const app = new Hono<{ Bindings: Env }>();

app.route("/", home);
app.route("/", branches);
app.route("/", tree);
app.notFound(notFoundResponse);
app.onError(errorResponse);

export default app;
