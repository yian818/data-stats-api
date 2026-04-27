import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError, z } from 'zod';
import { ResponseUtil } from '../utils/response';
import { ErrorCode } from '../types';
import { logger } from '../utils/logger';

function formatZodError(error: ZodError): {
  primaryMessage: string;
  errors: Array<{
    field: string;
    message: string;
    code: string;
    expected?: string;
    received?: string;
  }>;
  suggestions?: string[];
} {
  const errors = error.errors.map((e) => {
    const field = e.path.length > 0 ? e.path.join('.') : 'root';
    let message = e.message;
    let code = e.code;
    let expected: string | undefined;
    let received: string | undefined;

    switch (e.code) {
      case 'invalid_type':
        expected = e.expected;
        received = e.received;
        if (e.expected === 'string' && e.received === 'undefined') {
          message = `字段'${field}'不能为空`;
        } else if (e.expected === 'string') {
          message = `字段'${field}'必须是字符串类型`;
        } else if (e.expected === 'number') {
          message = `字段'${field}'必须是数字类型`;
        } else if (e.expected === 'boolean') {
          message = `字段'${field}'必须是布尔类型`;
        } else if (e.expected === 'array') {
          message = `字段'${field}'必须是数组类型`;
        } else if (e.expected === 'object') {
          message = `字段'${field}'必须是对象类型`;
        }
        break;

      case 'too_small':
        if (e.type === 'string') {
          message = `字段'${field}'长度不能少于${e.minimum}个字符`;
        } else if (e.type === 'number') {
          message = `字段'${field}'不能小于${e.minimum}`;
        } else if (e.type === 'array') {
          message = `字段'${field}'至少需要${e.minimum}个元素`;
        }
        break;

      case 'too_big':
        if (e.type === 'string') {
          message = `字段'${field}'长度不能超过${e.maximum}个字符`;
        } else if (e.type === 'number') {
          message = `字段'${field}'不能大于${e.maximum}`;
        } else if (e.type === 'array') {
          message = `字段'${field}'最多允许${e.maximum}个元素`;
        }
        break;

      case 'invalid_string':
        if (e.validation === 'email') {
          message = `字段'${field}'格式无效，请输入有效的邮箱地址`;
        } else if (e.validation === 'uuid') {
          message = `字段'${field}'格式无效，请输入有效的UUID`;
        } else if (e.validation === 'url') {
          message = `字段'${field}'格式无效，请输入有效的URL`;
        } else if (e.validation === 'regex') {
          message = `字段'${field}'格式不符合要求`;
        }
        break;

      case 'invalid_enum_value':
        message = `字段'${field}'值无效，允许的值: ${e.options.join(', ')}`;
        break;

      case 'unrecognized_keys':
        message = `请求体包含不允许的字段: ${e.keys.join(', ')}`;
        break;

      case 'invalid_union':
        message = `字段'${field}'格式不匹配任何允许的类型`;
        break;

      case 'custom':
        message = e.message || `字段'${field}'校验失败`;
        break;
    }

    return {
      field,
      message,
      code,
      expected,
      received,
    };
  });

  const primaryMessage = errors.length > 0
    ? errors[0].message
    : '参数校验失败';

  const suggestions = generateSuggestions(error);

  return {
    primaryMessage,
    errors,
    suggestions: suggestions.length > 0 ? suggestions : undefined,
  };
}

function generateSuggestions(error: ZodError): string[] {
  const suggestions: string[] = [];

  for (const e of error.errors) {
    if (e.code === 'invalid_type' && e.received === 'undefined') {
      suggestions.push(`请检查必填字段是否已填写`);
      break;
    }
  }

  if (error.errors.some(e => e.code === 'invalid_string' && e.validation === 'uuid')) {
    suggestions.push('UUID格式示例: 550e8400-e29b-41d4-a716-446655440000');
  }

  if (error.errors.some(e => e.code === 'too_small' && e.type === 'string')) {
    suggestions.push('请检查字段是否有足够的长度');
  }

  if (error.errors.some(e => e.code === 'invalid_enum_value')) {
    suggestions.push('请检查字段值是否在允许的范围内');
  }

  if (error.errors.some(e => e.code === 'unrecognized_keys')) {
    suggestions.push('请移除不允许的字段或检查字段名拼写');
  }

  return suggestions;
}

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formatted = formatZodError(error);

        logger.warn(`[Validation] 请求体重校验失败: ${JSON.stringify(formatted.errors)}`);

        const response = ResponseUtil.error(
          formatted.primaryMessage,
          ErrorCode.PARAM_ERROR,
          {
            errors: formatted.errors,
            suggestions: formatted.suggestions,
            requestId: req.headers['x-request-id'],
          }
        );

        res.status(400).json(response);
      } else {
        next(error);
      }
    }
  };
};

export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.query);
      req.query = validated as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formatted = formatZodError(error);

        logger.warn(`[Validation] 查询参数校验失败: ${JSON.stringify(formatted.errors)}`);

        const response = ResponseUtil.error(
          formatted.primaryMessage,
          ErrorCode.PARAM_ERROR,
          {
            errors: formatted.errors,
            suggestions: formatted.suggestions,
            requestId: req.headers['x-request-id'],
          }
        );

        res.status(400).json(response);
      } else {
        next(error);
      }
    }
  };
};
