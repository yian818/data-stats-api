import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requestLogger } from './middlewares/requestLogger';
import { notFoundHandler, globalErrorHandler, AppError } from './middlewares/errorHandler';
import {
  idempotencyMiddleware,
  duplicateCheckMiddleware,
  dataSanitizationMiddleware,
  requestValidationMiddleware,
} from './middlewares/idempotency';
import { ErrorCode } from './types';
import dataRoutes from './routes/dataRoutes';
import { logger } from './utils/logger';
import { ResponseUtil } from './utils/response';

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
  credentials: true,
  exposedHeaders: ['X-Export-Count', 'X-Export-Format'],
}));

app.use(requestValidationMiddleware);

app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  express.json({ limit: '10mb' })(req, res, (err: any) => {
    if (err) {
      if (err instanceof SyntaxError) {
        logger.warn(`[JSON Parse Error] ${err.message} - IP: ${req.ip}`);
        const response = ResponseUtil.error(
          '请求体JSON格式错误，请检查JSON语法',
          ErrorCode.PARAM_ERROR,
          {
            hint: '常见问题：缺少引号、逗号使用错误、括号不匹配',
            example: '正确格式: {"key": "value"}',
          }
        );
        return res.status(400).json(response);
      }
      if (err.type === 'entity.too.large') {
        logger.warn(`[Payload Too Large] IP: ${req.ip}`);
        const response = ResponseUtil.error(
          '请求体过大，最大允许10MB',
          ErrorCode.PARAM_ERROR,
          {
            limit: '10MB',
            suggestion: '请减小请求体大小或分批上传',
          }
        );
        return res.status(413).json(response);
      }
      return next(err);
    }
    next();
  });
});

app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(requestLogger);

app.use(idempotencyMiddleware);

app.get('/health', (req, res) => {
  const response = ResponseUtil.success(
    {
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
    },
    '服务运行正常'
  );
  res.json(response);
});

app.use('/api/v1/data', duplicateCheckMiddleware);
app.use('/api/v1/data', dataSanitizationMiddleware);

app.use('/api/v1/data', dataRoutes);

app.use(notFoundHandler);

app.use(globalErrorHandler);

process.on('uncaughtException', (error: Error) => {
  logger.error(`[Uncaught Exception] ${error.message}`, {
    stack: error.stack,
    name: error.name,
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  logger.error(`[Unhandled Rejection]`, {
    reason: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
  process.exit(1);
});

export default app;
