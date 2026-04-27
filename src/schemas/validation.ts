import { z } from 'zod';

const MAX_EXPORT_LIMIT = 10000;
const MIN_TIMESTAMP = 946684800000; // 2000-01-01
const MAX_TIMESTAMP = 4102444800000; // 2100-01-01

const timestampSchema = z.coerce.number()
  .int()
  .positive()
  .min(MIN_TIMESTAMP, `时间戳不能早于 ${new Date(MIN_TIMESTAMP).toISOString()}`)
  .max(MAX_TIMESTAMP, `时间戳不能晚于 ${new Date(MAX_TIMESTAMP).toISOString()}`);

export const dataReportSchema = z.object({
  eventType: z.string().min(1, 'eventType不能为空').max(50, 'eventType长度不能超过50'),
  eventName: z.string().min(1, 'eventName不能为空').max(100, 'eventName长度不能超过100'),
  userId: z.string().min(1, 'userId不能为空').max(50, 'userId长度不能超过50'),
  properties: z.record(z.unknown()).optional(),
  timestamp: timestampSchema.optional(),
});

export const queryParamsSchema = z.object({
  eventType: z.string().max(50).optional(),
  eventName: z.string().max(100).optional(),
  userId: z.string().max(50).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(10),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: 'startTime不能大于endTime',
    path: ['startTime', 'endTime'],
  }
);

export const statisticsQuerySchema = z.object({
  eventType: z.string().max(50).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  topLimit: z.coerce.number().int().positive().max(100).default(10),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: 'startTime不能大于endTime',
    path: ['startTime', 'endTime'],
  }
);

export const deleteParamsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, '至少需要一个ID'),
}).or(
  z.object({
    eventType: z.string().max(50),
  })
).or(
  z.object({
    startTime: timestampSchema,
    endTime: timestampSchema,
  }).refine(
    (data) => data.startTime <= data.endTime,
    {
      message: 'startTime不能大于endTime',
      path: ['startTime', 'endTime'],
    }
  )
);

export const exportParamsSchema = z.object({
  eventType: z.string().max(50).optional(),
  eventName: z.string().max(100).optional(),
  userId: z.string().max(50).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  format: z.enum(['csv', 'json']).default('csv'),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  limit: z.coerce.number().int().positive().max(MAX_EXPORT_LIMIT).default(MAX_EXPORT_LIMIT).optional(),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: 'startTime不能大于endTime',
    path: ['startTime', 'endTime'],
  }
);

export type DataReportInput = z.infer<typeof dataReportSchema>;
export type QueryParamsInput = z.infer<typeof queryParamsSchema>;
export type StatisticsQueryInput = z.infer<typeof statisticsQuerySchema>;
export type DeleteParamsInput = z.infer<typeof deleteParamsSchema>;
export type ExportParamsInput = z.infer<typeof exportParamsSchema>;
