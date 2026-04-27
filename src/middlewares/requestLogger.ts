import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  const { method, url, ip, headers } = req;
  
  logger.info(`[REQUEST] ${method} ${url} - IP: ${ip}`);
  logger.debug(`[REQUEST DETAILS] Headers: ${JSON.stringify(headers)}`);
  
  // 记录请求体（敏感信息已过滤）
  if (req.body && Object.keys(req.body).length > 0) {
    const sanitizedBody = { ...req.body };
    // 过滤敏感字段
    const sensitiveFields = ['password', 'token', 'secret', 'authorization'];
    for (const field of sensitiveFields) {
      if (sanitizedBody[field]) {
        sanitizedBody[field] = '***';
      }
    }
    logger.debug(`[REQUEST BODY] ${JSON.stringify(sanitizedBody)}`);
  }
  
  // 记录响应
  const originalSend = res.send.bind(res);
  const originalJson = res.json.bind(res);
  
  let responseBody: unknown = null;
  
  res.send = function(body: unknown) {
    responseBody = body;
    return originalSend(body);
  };
  
  res.json = function(body: unknown) {
    responseBody = body;
    return originalJson(body);
  };
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const { statusCode } = res;
    
    const logMessage = `[RESPONSE] ${method} ${url} - Status: ${statusCode} - Duration: ${duration}ms`;
    
    if (statusCode >= 500) {
      logger.error(logMessage);
    } else if (statusCode >= 400) {
      logger.warn(logMessage);
    } else {
      logger.info(logMessage);
    }
    
    // 记录响应体
    if (responseBody) {
      try {
        const bodyStr = typeof responseBody === 'string' 
          ? responseBody 
          : JSON.stringify(responseBody);
        // 截断过长的响应
        const truncated = bodyStr.length > 1000 
          ? bodyStr.substring(0, 1000) + '...' 
          : bodyStr;
        logger.debug(`[RESPONSE BODY] ${truncated}`);
      } catch (e) {
        logger.debug(`[RESPONSE BODY] Unable to log response body`);
      }
    }
  });
  
  next();
};
