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
  INTERNAL_ERROR = 500,
}
