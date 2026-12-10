import { Hono } from "hono";
import { home } from "./routes/home";
import { errorResponse } from "./routes/errors";

const app = new Hono<{ Bindings: Env }>();

app.route("/", home);
app.onError(errorResponse);

export default app;
