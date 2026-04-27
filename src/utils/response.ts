import { ApiResponse, ErrorCode } from '../types';

export class ResponseUtil {
  static success<T>(data?: T, message: string = '操作成功'): ApiResponse<T> {
    return {
      success: true,
      code: ErrorCode.SUCCESS,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  static created<T>(data?: T, message: string = '创建成功'): ApiResponse<T> {
    return {
      success: true,
      code: ErrorCode.SUCCESS,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  static error(
    message: string = '操作失败',
    code: number = ErrorCode.INTERNAL_ERROR,
    data?: unknown
  ): ApiResponse {
    return {
      success: false,
      code,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  static paginated<T>(
    items: T[],
    total: number,
    page: number,
    pageSize: number,
    message: string = '查询成功'
  ): ApiResponse<{
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const totalPages = Math.ceil(total / pageSize);
    return {
      success: true,
      code: ErrorCode.SUCCESS,
      message,
      data: {
        items,
        total,
        page,
        pageSize,
        totalPages,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
