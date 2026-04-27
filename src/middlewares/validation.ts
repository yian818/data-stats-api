import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ApiResponse, ErrorCode } from '../types';

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        
        const response: ApiResponse = {
          success: false,
          code: ErrorCode.PARAM_ERROR,
          message: '参数校验失败',
          data: { errors },
          timestamp: new Date().toISOString(),
        };
        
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
        const errors = error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        
        const response: ApiResponse = {
          success: false,
          code: ErrorCode.PARAM_ERROR,
          message: '参数校验失败',
          data: { errors },
          timestamp: new Date().toISOString(),
        };
        
        res.status(400).json(response);
      } else {
        next(error);
      }
    }
  };
};
