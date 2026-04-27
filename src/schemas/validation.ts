import { z } from 'zod';

export const dataReportSchema = z.object({
  eventType: z.string().min(1, 'eventType不能为空').max(50, 'eventType长度不能超过50'),
  eventName: z.string().min(1, 'eventName不能为空').max(100, 'eventName长度不能超过100'),
  userId: z.string().min(1, 'userId不能为空').max(50, 'userId长度不能超过50'),
  properties: z.record(z.unknown()).optional(),
  timestamp: z.number().int().positive().optional(),
});

export const queryParamsSchema = z.object({
  eventType: z.string().max(50).optional(),
  eventName: z.string().max(100).optional(),
  userId: z.string().max(50).optional(),
  startTime: z.coerce.number().int().positive().optional(),
  endTime: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(10),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const statisticsQuerySchema = z.object({
  eventType: z.string().max(50).optional(),
  startTime: z.coerce.number().int().positive().optional(),
  endTime: z.coerce.number().int().positive().optional(),
  topLimit: z.coerce.number().int().positive().max(100).default(10),
});

export const deleteParamsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, '至少需要一个ID'),
}).or(
  z.object({
    eventType: z.string().max(50),
  })
).or(
  z.object({
    startTime: z.coerce.number().int().positive(),
    endTime: z.coerce.number().int().positive(),
  })
);

export const exportParamsSchema = z.object({
  eventType: z.string().max(50).optional(),
  eventName: z.string().max(100).optional(),
  userId: z.string().max(50).optional(),
  startTime: z.coerce.number().int().positive().optional(),
  endTime: z.coerce.number().int().positive().optional(),
  format: z.enum(['csv', 'json']).default('csv'),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type DataReportInput = z.infer<typeof dataReportSchema>;
export type QueryParamsInput = z.infer<typeof queryParamsSchema>;
export type StatisticsQueryInput = z.infer<typeof statisticsQuerySchema>;
export type DeleteParamsInput = z.infer<typeof deleteParamsSchema>;
export type ExportParamsInput = z.infer<typeof exportParamsSchema>;
