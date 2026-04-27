import { Request, Response, NextFunction } from 'express';
import { ApiResponse, ErrorCode } from '../types';
import { logger } from '../utils/logger';

export class AppError extends Error {
  public readonly code: number;
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    code: number = ErrorCode.INTERNAL_ERROR,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    // 保持原型链
    Object.setPrototypeOf(this, new.target.prototype);

    // 捕获堆栈跟踪
    Error.captureStackTrace(this, this.constructor);
  }
}

export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new AppError(
    `请求的资源不存在: ${req.method} ${req.originalUrl}`,
    ErrorCode.NOT_FOUND,
    404
  );
  next(error);
};

export const globalErrorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else {
    // 非预期错误
    appError = new AppError(
      '服务器内部错误',
      ErrorCode.INTERNAL_ERROR,
      500,
      false
    );
  }

  // 记录错误日志
  const logData = {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    errorMessage: error.message,
    errorStack: error.stack,
  };

  if (appError.isOperational) {
    logger.warn(`[OPERATIONAL ERROR] ${JSON.stringify(logData)}`);
  } else {
    logger.error(`[UNEXPECTED ERROR] ${JSON.stringify(logData)}`);
  }

  // 构建响应
  const response: ApiResponse = {
    success: false,
    code: appError.code,
    message: appError.message,
    timestamp: new Date().toISOString(),
  };

  // 开发环境下返回详细错误信息
  if (process.env.NODE_ENV === 'development' && !appError.isOperational) {
    response.data = {
      stack: error.stack?.split('\n'),
    };
  }

  res.status(appError.statusCode).json(response);
};
