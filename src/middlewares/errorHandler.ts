import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiResponse, ErrorCode, ERROR_MESSAGES } from '../types';
import { logger } from '../utils/logger';
import { ResponseUtil } from '../utils/response';

export class AppError extends Error {
  public readonly code: number;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: Record<string, unknown>;
  public readonly hint?: string;
  public readonly suggestion?: string;

  constructor(
    message: string,
    code: number = ErrorCode.INTERNAL_ERROR,
    statusCode: number = 500,
    isOperational: boolean = true,
    options?: {
      details?: Record<string, unknown>;
      hint?: string;
      suggestion?: string;
    }
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.details = options?.details;
    this.hint = options?.hint;
    this.suggestion = options?.suggestion;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new AppError(
    `请求的资源不存在: ${req.method} ${req.originalUrl}`,
    ErrorCode.NOT_FOUND,
    404,
    true,
    {
      hint: '请检查URL是否正确，或参考API文档',
      suggestion: `可用的API路径: /api/v1/data/*, /health`,
    }
  );
  next(error);
};

function getErrorContext(error: Error, req: Request): Record<string, unknown> {
  return {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    errorName: error.constructor.name,
    errorMessage: error.message,
  };
}

const handleZodError = (error: ZodError): { code: number; statusCode: number; message: string; data: unknown } => {
  const errors = error.errors.map(e => ({
    field: e.path.join('.'),
    message: e.message,
    code: e.code,
  }));

  const primaryMessage = errors.length > 0
    ? errors[0].message
    : '参数校验失败';

  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: primaryMessage,
    data: { errors },
  };
};

const handleSyntaxError = (error: SyntaxError & { statusCode?: number; body?: string }): { code: number; statusCode: number; message: string; hint?: string; suggestion?: string } => {
  if (error.message.includes('Unexpected token') || error.message.includes('JSON')) {
    return {
      code: ErrorCode.PARAM_ERROR,
      statusCode: error.statusCode || 400,
      message: '请求体JSON格式错误',
      hint: '常见问题: 缺少引号、逗号使用错误、括号不匹配、特殊字符未转义',
      suggestion: '正确格式示例: {"key": "value", "number": 123}',
    };
  }
  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: error.message || '语法错误',
  };
};

const handleTypeError = (error: TypeError): { code: number; statusCode: number; message: string; isOperational: boolean; hint?: string } => {
  if (error.message.includes('Cannot read property') ||
      error.message.includes('Cannot set property') ||
      error.message.includes('is not a function')) {
    logger.error(`[TypeError - System] ${error.message}`, { stack: error.stack });
    return {
      code: ErrorCode.INTERNAL_ERROR,
      statusCode: 500,
      message: '服务器内部错误',
      isOperational: false,
    };
  }

  if (error.message.includes('Invalid argument') ||
      error.message.includes('Argument type') ||
      error.message.includes('is not iterable')) {
    return {
      code: ErrorCode.PARAM_ERROR,
      statusCode: 400,
      message: error.message || '参数类型错误',
      isOperational: true,
      hint: '请检查参数类型是否正确',
    };
  }

  logger.warn(`[TypeError - Operational] ${error.message}`);
  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: error.message || '类型错误',
    isOperational: true,
  };
};

const handleRangeError = (error: RangeError): { code: number; statusCode: number; message: string; isOperational: boolean; hint?: string; suggestion?: string } => {
  if (error.message.includes('Maximum call stack') ||
      error.message.includes('Invalid array length')) {
    logger.error(`[RangeError - System] ${error.message}`, { stack: error.stack });
    return {
      code: ErrorCode.INTERNAL_ERROR,
      statusCode: 500,
      message: '服务器内部错误',
      isOperational: false,
    };
  }

  if (error.message.includes('toFixed') ||
      error.message.includes('Number') ||
      error.message.includes('precision')) {
    return {
      code: ErrorCode.PARAM_ERROR,
      statusCode: 400,
      message: '数值范围错误',
      isOperational: true,
      hint: error.message,
      suggestion: '请确保数值在有效范围内',
    };
  }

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

const handleEvalError = (error: EvalError): { code: number; statusCode: number; message: string; isOperational: boolean } => {
  logger.error(`[EvalError] ${error.message}`, { stack: error.stack });
  return {
    code: ErrorCode.INTERNAL_ERROR,
    statusCode: 500,
    message: '服务器内部错误',
    isOperational: false,
  };
};

const handleURIError = (error: URIError): { code: number; statusCode: number; message: string; isOperational: boolean; hint?: string } => {
  return {
    code: ErrorCode.PARAM_ERROR,
    statusCode: 400,
    message: 'URI格式错误',
    isOperational: true,
    hint: error.message,
  };
};

export const globalErrorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let appError: AppError;
  const context = getErrorContext(error, req);

  if (error instanceof AppError) {
    appError = error;

    if (appError.isOperational) {
      logger.warn(`[OPERATIONAL ERROR] ${JSON.stringify({ ...context, message: error.message })}`);
    } else {
      logger.error(`[UNEXPECTED ERROR] ${JSON.stringify({ ...context, stack: error.stack })}`);
    }
  } else if (error instanceof ZodError) {
    const handled = handleZodError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, true);
    appError.details = handled.data as Record<string, unknown>;
    logger.warn(`[VALIDATION ERROR] ${JSON.stringify({ ...context, errors: handled.data })}`);
  } else if (error instanceof SyntaxError) {
    const handled = handleSyntaxError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, true, {
      hint: handled.hint,
      suggestion: handled.suggestion,
    });
    logger.warn(`[SYNTAX ERROR] ${JSON.stringify({ ...context, hint: handled.hint })}`);
  } else if (error instanceof TypeError) {
    const handled = handleTypeError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational, {
      hint: handled.hint,
    });
  } else if (error instanceof RangeError) {
    const handled = handleRangeError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational, {
      hint: handled.hint,
      suggestion: handled.suggestion,
    });
  } else if (error instanceof ReferenceError) {
    const handled = handleReferenceError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational);
  } else if (error instanceof EvalError) {
    const handled = handleEvalError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational);
  } else if (error instanceof URIError) {
    const handled = handleURIError(error);
    appError = new AppError(handled.message, handled.code, handled.statusCode, handled.isOperational, {
      hint: handled.hint,
    });
  } else {
    appError = new AppError(
      ERROR_MESSAGES[ErrorCode.INTERNAL_ERROR],
      ErrorCode.INTERNAL_ERROR,
      500,
      false
    );
    logger.error(`[UNKNOWN ERROR] ${JSON.stringify({ ...context, stack: error.stack })}`);
  }

  const responseData: Record<string, unknown> = {};

  if (appError.details) {
    Object.assign(responseData, appError.details);
  }

  if (appError.hint) {
    responseData.hint = appError.hint;
  }

  if (appError.suggestion) {
    responseData.suggestion = appError.suggestion;
  }

  if (process.env.NODE_ENV === 'development') {
    responseData.requestId = req.headers['x-request-id'];
    responseData.timestamp = new Date().toISOString();

    if (!appError.isOperational) {
      responseData.stack = error.stack?.split('\n');
      responseData.errorType = error.constructor.name;
    }
  }

  const response = ResponseUtil.error(
    appError.message,
    appError.code,
    Object.keys(responseData).length > 0 ? responseData : undefined
  );

  res.status(appError.statusCode).json(response);
};
