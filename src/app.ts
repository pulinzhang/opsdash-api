import express, {
  Request,
  Response,
  NextFunction,
  type Express,
} from 'express';
import morgan from 'morgan';
import cors from 'cors';

import authRouter from './routes/auth';
import usersRouter from './routes/users';
import shiftsRouter from './routes/shifts';
import tasksRouter from './routes/tasks';
import logsRouter from './routes/logs';
import handoverLogsRouter from './routes/handoverLogs';
import incidentsRouter from './routes/incidents';
import reportsRouter from './routes/reports';
import dashboardRouter from './routes/dashboard';
import {
  successResponse,
  errorResponse,
  notFoundResponse,
} from './utils/response';

const app: Express = express();

// Middlewares
const corsOptions: cors.CorsOptions = {
  /**
   * If `CORS_ORIGIN` is unset, allow any origin (reflected).
   * If set, it can be a comma-separated list of allowed origins.
   */
  origin: (origin, callback) => {
    const configured = process.env.CORS_ORIGIN?.trim();

    // Allow non-browser clients (no Origin header) and allow-all mode.
    if (!origin || !configured || configured === '*') {
      return callback(null, true);
    }

    const allowList = configured
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (allowList.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: process.env.CORS_CREDENTIALS === 'true',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());
app.use(morgan('dev'));

// Health check
app.get('/health', (_req: Request, res: Response) => {
  return successResponse(res, { status: 'ok' }, 'Service is healthy');
});

// API routes
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/shifts', shiftsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/logs', logsRouter);
app.use('/api/handover-logs', handoverLogsRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/dashboard', dashboardRouter);

// 404 handler
app.use((_req: Request, res: Response) => {
  return notFoundResponse(res, 'Route not found');
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  const status = (err as Error & { status?: number }).status || 500;
  return errorResponse(
    res,
    err.message || 'Internal Server Error',
    status,
    process.env.NODE_ENV === 'development' ? err.stack : undefined
  );
});

export default app;
