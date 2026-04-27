export interface DataRecord {
  id: string;
  eventType: string;
  eventName: string;
  userId: string;
  properties: Record<string, unknown>;
  timestamp: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  code: number;
  message: string;
  data?: T;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StatisticsResult {
  totalRecords: number;
  eventTypeDistribution: Record<string, number>;
  topEvents: Array<{ eventName: string; count: number }>;
  uniqueUsers: number;
  timeRange: {
    start: string;
    end: string;
  };
}

export interface QueryParams {
  eventType?: string;
  eventName?: string;
  userId?: string;
  startTime?: number;
  endTime?: number;
  page?: number;
  pageSize?: number;
  sortBy?: keyof DataRecord;
  sortOrder?: 'asc' | 'desc';
}

export enum ErrorCode {
  SUCCESS = 0,
  PARAM_ERROR = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  METHOD_NOT_ALLOWED = 405,
  CONFLICT = 409,
  PAYLOAD_TOO_LARGE = 413,
  UNSUPPORTED_MEDIA_TYPE = 415,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_ERROR = 500,
  NOT_IMPLEMENTED = 501,
  SERVICE_UNAVAILABLE = 503,
}

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.SUCCESS]: '操作成功',
  [ErrorCode.PARAM_ERROR]: '参数错误',
  [ErrorCode.UNAUTHORIZED]: '未授权，请先登录',
  [ErrorCode.FORBIDDEN]: '无权限访问该资源',
  [ErrorCode.NOT_FOUND]: '请求的资源不存在',
  [ErrorCode.METHOD_NOT_ALLOWED]: '请求方法不允许',
  [ErrorCode.CONFLICT]: '资源冲突',
  [ErrorCode.PAYLOAD_TOO_LARGE]: '请求体过大',
  [ErrorCode.UNSUPPORTED_MEDIA_TYPE]: '不支持的媒体类型',
  [ErrorCode.TOO_MANY_REQUESTS]: '请求过于频繁，请稍后再试',
  [ErrorCode.INTERNAL_ERROR]: '服务器内部错误',
  [ErrorCode.NOT_IMPLEMENTED]: '功能未实现',
  [ErrorCode.SERVICE_UNAVAILABLE]: '服务暂不可用',
};

