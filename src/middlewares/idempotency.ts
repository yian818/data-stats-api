import { Request, Response, NextFunction } from 'express';
import {
  checkIdempotencyKey,
  saveIdempotentResult,
  isDuplicateReport,
  validateProperties,
} from '../utils/idempotent';
import { logger } from '../utils/logger';
import { ResponseUtil } from '../utils/response';
import { ErrorCode } from '../types';
import { AppError } from './errorHandler';

export const idempotencyMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const idempotencyKey = req.headers['x-idempotency-key'] as string || req.body?.idempotencyKey;

  if (idempotencyKey) {
    const userId = req.body?.userId;
    const { isDuplicate, cachedResult } = checkIdempotencyKey(idempotencyKey, userId);

    if (isDuplicate && cachedResult) {
      logger.info(`[Idempotency] 幂等键命中，返回缓存结果 - key: ${idempotencyKey.substring(0, 20)}...`);
      return res.status(200).json(cachedResult);
    }

    const originalJson = res.json.bind(res);

    res.json = function(body: unknown) {
      if (res.statusCode < 400) {
        saveIdempotentResult(idempotencyKey, body, userId);
      }
      return originalJson(body);
    };
  }

  next();
};

export const duplicateCheckMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'POST' && req.path.includes('/report')) {
    const { userId, eventType, eventName, timestamp, properties } = req.body;

    if (userId && eventType && eventName) {
      const effectiveTimestamp = timestamp || Date.now();

      if (isDuplicateReport(userId, eventType, eventName, effectiveTimestamp, properties)) {
        const response = ResponseUtil.error(
          '检测到重复上报，请检查数据或使用幂等键',
          ErrorCode.CONFLICT,
          {
            hint: '如果是同一请求重试，请使用 X-Idempotency-Key 请求头',
            suggestion: '相同用户、事件类型、事件名称和时间戳的数据会被视为重复',
            howToUse: '在请求头中添加 X-Idempotency-Key: <your-unique-key>',
          }
        );
        return res.status(409).json(response);
      }
    }
  }

  next();
};

export const dataSanitizationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'POST' && req.body?.properties) {
    const validation = validateProperties(req.body.properties);

    if (!validation.isValid) {
      logger.warn(`[DataSanitization] properties验证失败: ${validation.error}`);
      throw new AppError(
        validation.error || 'properties数据无效',
        ErrorCode.PARAM_ERROR,
        400
      );
    }

    if (validation.cleaned) {
      req.body.properties = validation.cleaned;
      logger.debug(`[DataSanitization] properties已清洗`);
    }
  }

  next();
};

export const requestValidationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const contentType = req.headers['content-type'];

  if (req.method === 'POST' || req.method === 'PUT') {
    if (contentType && !contentType.includes('application/json')) {
      const response = ResponseUtil.error(
        '不支持的Content-Type，请使用 application/json',
        ErrorCode.PARAM_ERROR,
        {
          supported: ['application/json'],
          received: contentType,
        }
      );
      return res.status(415).json(response);
    }
  }

  next();
};
