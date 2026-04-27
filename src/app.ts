import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requestLogger } from './middlewares/requestLogger';
import { notFoundHandler, globalErrorHandler, AppError } from './middlewares/errorHandler';
import { ErrorCode } from './types';
import dataRoutes from './routes/dataRoutes';
import { logger } from './utils/logger';
import { ResponseUtil } from './utils/response';

const app = express();

// 安全中间件
app.use(helmet());

// CORS配置
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// JSON解析 - 带错误处理
app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  express.json({ limit: '10mb' })(req, res, (err: any) => {
    if (err) {
      if (err instanceof SyntaxError) {
        logger.warn(`[JSON Parse Error] ${err.message} - IP: ${req.ip}`);
        const response = ResponseUtil.error('请求体JSON格式错误', ErrorCode.PARAM_ERROR);
        return res.status(400).json(response);
      }
      return next(err);
    }
    next();
  });
});

app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 请求日志
app.use(requestLogger);

// 健康检查
app.get('/health', (req, res) => {
  const response = ResponseUtil.success(
    {
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    },
    '服务运行正常'
  );
  res.json(response);
});

// API路由
app.use('/api/v1/data', dataRoutes);

// 404处理
app.use(notFoundHandler);

// 全局错误处理
app.use(globalErrorHandler);

export default app;
