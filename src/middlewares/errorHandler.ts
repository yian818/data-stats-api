import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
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

    Object.setPrototypeOf(this, new.target.prototype);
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

const handleZodError = (error: ZodError): { code: number; statusCode: number; message: string; data: unknown } => {
  const errors = error.errors.map(e => ({
    field: e.path.join('.'),
    message: e.message,
    code: e.code,
  }));

  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: '参数校验失败',
    data: { errors },
  };
};

const handleSyntaxError = (error: SyntaxError & { statusCode?: number }): { code: number; statusCode: number; message: string } => {
  if (error.message.includes('Unexpected token')) {
    return {
      code: ErrorCode.PARAM_ERROR,
      statusCode: error.statusCode || 400,
      message: '请求体JSON格式错误',
    };
  }
  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: error.message || '语法错误',
  };
};

const handleTypeError = (error: TypeError): { code: number; statusCode: number; message: string; isOperational: boolean } => {
  if (error.message.includes('Cannot read property')) {
    logger.error(`[TypeError] ${error.message}`, { stack: error.stack });
    return {
      code: ErrorCode.INTERNAL_ERROR,
      statusCode: 500,
      message: '服务器内部错误',
      isOperational: false,
    };
  }
  logger.warn(`[TypeError] ${error.message}`);
  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: error.message || '类型错误',
    isOperational: true,
  };
};

const handleRangeError = (error: RangeError): { code: number; statusCode: number; message: string; isOperational: boolean } => {
  logger.error(`[RangeError] ${error.message}`, { stack: error.stack });
  return {
    code: ErrorCode.INTERNAL_ERROR,
    statusCode: 500,
    message: '数值范围错误',
    isOperational: false,
  };
};

const handleReferenceError = (error: ReferenceError): { code: number; statusCode: number; message: string; isOperational: boolean } => {
  logger.error(`[ReferenceError] ${error.message}`, { stack: error.stack });
  return {
    code: ErrorCode.INTERNAL_ERROR,
    statusCode: 500,
    message: '服务器内部错误',
    isOperational: false,
  };
};

export const globalErrorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let appError: AppError;
  let errorData: unknown = undefined;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof ZodError) {
    const handled = handleZodError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, true);
    errorData = handled.data;
  } else if (error instanceof SyntaxError) {
    const handled = handleSyntaxError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, true);
  } else if (error instanceof TypeError) {
    const handled = handleTypeError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational);
  } else if (error instanceof RangeError) {
    const handled = handleRangeError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational);
  } else if (error instanceof ReferenceError) {
    const handled = handleReferenceError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational);
  } else {
    appError = new AppError(
      '服务器内部错误',
      ErrorCode.INTERNAL_ERROR,
      500,
      false
    );
  }

  const logData = {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    errorName: error.constructor.name,
    errorMessage: error.message,
    errorStack: error.stack,
  };

  if (appError.isOperational) {
    logger.warn(`[OPERATIONAL ERROR] ${JSON.stringify(logData)}`);
  } else {
    logger.error(`[UNEXPECTED ERROR] ${JSON.stringify(logData)}`);
  }

  const response: ApiResponse = {
    success: false,
    code: appError.code,
    message: appError.message,
    timestamp: new Date().toISOString(),
  };

  if (errorData !== undefined) {
    response.data = errorData;
  }

  if (process.env.NODE_ENV === 'development' && !appError.isOperational) {
    response.data = {
      ...(response.data as object),
      stack: error.stack?.split('\n'),
      errorType: error.constructor.name,
    };
  }

  res.status(appError.statusCode).json(response);
};

