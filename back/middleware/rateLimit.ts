interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: { error: string };
  standardHeaders: boolean;
  legacyHeaders: boolean;
}

const rateLimit = require("express-rate-limit") as (options: RateLimitOptions) => unknown;

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 5, // máximo 5 intentos
  message: {
    error: "Demasiados intentos de login. Intenta más tarde.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export { loginLimiter };
