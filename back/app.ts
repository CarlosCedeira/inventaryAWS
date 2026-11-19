interface AppRequest {
  headers: { cookie?: string; origin?: string };
  method: string;
}

interface AppResponse {
  status: (statusCode: number) => AppResponse;
  json: (body: unknown) => AppResponse;
}

type Next = () => void;
type Middleware = (req: AppRequest, res: AppResponse, next: Next) => unknown;
interface App {
  use: (...handlers: unknown[]) => App;
  listen: (port: number, host: string, callback: () => void) => Server;
}
interface Server {
  closeAllConnections: () => void;
  close: (callback: (error?: Error) => void) => void;
}

const express = require("express") as (() => App) & { json: () => Middleware };
const helmet = require("helmet");
const cors = require("cors");
const { loginLimiter } = require("./middleware/rateLimit") as { loginLimiter: Middleware };
const { requestContext } = require("./middleware/requestContext") as { requestContext: Middleware };
const { errorHandler } = require("./middleware/errorHandler") as { errorHandler: unknown };
const { COOKIE_NAME } = require("./modules/auth/auth.cookies") as { COOKIE_NAME: string };

const app = express();

app.use(helmet());
const corsOriginConfig = process.env.CORS_ORIGIN || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173,http://127.0.0.1:5173,http://192.168.0.15:5173");
if (!corsOriginConfig) throw new Error("Falta CORS_ORIGIN en producción");
const allowedOrigins = corsOriginConfig
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin: string | undefined, callback: (error: Error | null, allowed?: boolean) => void) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origen no permitido por CORS"));
  },
  credentials: true,
}));
app.use((req: AppRequest, res: AppResponse, next: Next) => {
  const usesSessionCookie = (req.headers.cookie || "").includes(`${COOKIE_NAME}=`);
  const isStateChangingMethod = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);

  // Con cookie de sesión, los cambios deben venir del frontend autorizado.
  // Las pruebas y la compatibilidad temporal con Authorization no usan cookie.
  if (usesSessionCookie && isStateChangingMethod && process.env.NODE_ENV === "production") {
    const origin = req.headers.origin;
    if (!origin || !allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: "Origen no permitido" });
    }
  }
  next();
});
app.use(express.json());
app.use(requestContext);

const authRoutes = require("./modules/auth/auth.routes");
if (process.env.NODE_ENV === "test") {
  app.use("/auth", authRoutes);
} else {
  app.use("/auth", loginLimiter, authRoutes);
}
app.use("/productos", require("./modules/inventory/inventory.routes"));
app.use("/movimientos", require("./modules/movements/movements.routes"));
app.use("/ventas", require("./modules/sales/sales.routes"));
app.use("/clientes", require("./modules/clients/clients.routes"));
app.use("/usuarios", require("./modules/users/users.routes"));
app.use(errorHandler);

export = app;
