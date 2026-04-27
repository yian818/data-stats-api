import { z } from 'zod';

const MAX_EXPORT_LIMIT = 10000;
const MIN_TIMESTAMP = 946684800000;
const MAX_TIMESTAMP = 4102444800000;
const MAX_PROPERTIES_DEPTH = 10;
const MAX_STRING_LENGTH = 500;
const MAX_KEY_LENGTH = 50;

const timestampSchema = z.coerce.number()
  .int()
  .positive()
  .min(MIN_TIMESTAMP, {
    message: `时间戳不能早于 ${new Date(MIN_TIMESTAMP).toISOString()}，请检查时间戳是否为毫秒级格式`,
  })
  .max(MAX_TIMESTAMP, {
    message: `时间戳不能晚于 ${new Date(MAX_TIMESTAMP).toISOString()}，请检查时间戳是否为毫秒级格式`,
  });

const eventTypeSchema = z.string()
  .min(1, { message: 'eventType不能为空' })
  .max(50, { message: 'eventType长度不能超过50个字符' })
  .regex(/^[a-zA-Z0-9_-]+$/, {
    message: 'eventType只能包含字母、数字、下划线和连字符',
  })
  .transform((val) => val.trim());

const eventNameSchema = z.string()
  .min(1, { message: 'eventName不能为空' })
  .max(100, { message: 'eventName长度不能超过100个字符' })
  .transform((val) => val.trim());

const userIdSchema = z.string()
  .min(1, { message: 'userId不能为空' })
  .max(50, { message: 'userId长度不能超过50个字符' })
  .transform((val) => val.trim());

function createPropertiesSchema(maxDepth: number = MAX_PROPERTIES_DEPTH): z.ZodType<Record<string, unknown>> {
  const baseValueSchema: z.ZodType<unknown> = z.lazy(() =>
    z.union([
      z.string().max(MAX_STRING_LENGTH, {
        message: `字符串长度不能超过 ${MAX_STRING_LENGTH} 个字符`,
      }).transform((val) => val.trim()),
      z.number(),
      z.boolean(),
      z.null(),
      z.array(z.lazy(() => baseValueSchema)),
      z.record(z.lazy(() => baseValueSchema)),
    ])
  );

  return z.record(z.string().max(MAX_KEY_LENGTH, {
    message: `属性键名长度不能超过 ${MAX_KEY_LENGTH} 个字符`,
  }), baseValueSchema)
    .optional()
    .default({});
}

const propertiesSchema = createPropertiesSchema();

export const dataReportSchema = z.object({
  eventType: eventTypeSchema,
  eventName: eventNameSchema,
  userId: userIdSchema,
  properties: propertiesSchema,
  timestamp: timestampSchema.optional(),
  idempotencyKey: z.string()
    .max(64, { message: '幂等键长度不能超过64个字符' })
    .optional()
    .transform((val) => val?.trim()),
}).strict({
  message: '请求体包含不允许的字段，请检查参数',
});

export const queryParamsSchema = z.object({
  eventType: z.string().max(50, { message: 'eventType长度不能超过50个字符' }).optional(),
  eventName: z.string().max(100, { message: 'eventName长度不能超过100个字符' }).optional(),
  userId: z.string().max(50, { message: 'userId长度不能超过50个字符' }).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  page: z.coerce.number()
    .int()
    .positive()
    .default(1)
    .refine((val) => val <= 10000, {
      message: '页码不能超过10000',
    }),
  pageSize: z.coerce.number()
    .int()
    .positive()
    .max(100, { message: '每页数量不能超过100' })
    .default(10),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId'], {
    errorMap: () => ({
      message: 'sortBy只能是: timestamp, createdAt, eventType, eventName, userId',
    }),
  }).optional(),
  sortOrder: z.enum(['asc', 'desc'], {
    errorMap: () => ({ message: 'sortOrder只能是: asc 或 desc' }),
  }).default('desc'),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: '查询时间范围无效，startTime必须小于或等于endTime',
    path: ['startTime', 'endTime'],
  }
);

export const statisticsQuerySchema = z.object({
  eventType: z.string().max(50, { message: 'eventType长度不能超过50个字符' }).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  topLimit: z.coerce.number()
    .int()
    .positive()
    .max(100, { message: 'topLimit不能超过100' })
    .default(10),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: '统计时间范围无效，startTime必须小于或等于endTime',
    path: ['startTime', 'endTime'],
  }
);

export const deleteParamsSchema = z.object({
  ids: z.array(z.string().uuid({
    message: 'ID格式无效，必须是有效的UUID',
  })).min(1, { message: '至少需要提供一个ID' }),
}).or(
  z.object({
    eventType: z.string()
      .min(1, { message: 'eventType不能为空' })
      .max(50, { message: 'eventType长度不能超过50个字符' }),
  })
).or(
  z.object({
    startTime: timestampSchema,
    endTime: timestampSchema,
  }).refine(
    (data) => data.startTime <= data.endTime,
    {
      message: '删除时间范围无效，startTime必须小于或等于endTime',
      path: ['startTime', 'endTime'],
    }
  )
);

export const exportParamsSchema = z.object({
  eventType: z.string().max(50, { message: 'eventType长度不能超过50个字符' }).optional(),
  eventName: z.string().max(100, { message: 'eventName长度不能超过100个字符' }).optional(),
  userId: z.string().max(50, { message: 'userId长度不能超过50个字符' }).optional(),
  startTime: timestampSchema.optional(),
  endTime: timestampSchema.optional(),
  format: z.enum(['csv', 'json'], {
    errorMap: () => ({ message: '导出格式只能是: csv 或 json' }),
  }).default('csv'),
  sortBy: z.enum(['timestamp', 'createdAt', 'eventType', 'eventName', 'userId'], {
    errorMap: () => ({
      message: 'sortBy只能是: timestamp, createdAt, eventType, eventName, userId',
    }),
  }).optional(),
  sortOrder: z.enum(['asc', 'desc'], {
    errorMap: () => ({ message: 'sortOrder只能是: asc 或 desc' }),
  }).default('desc'),
  limit: z.coerce.number()
    .int()
    .positive()
    .max(MAX_EXPORT_LIMIT, { message: `单次导出数量不能超过 ${MAX_EXPORT_LIMIT} 条` })
    .optional(),
}).refine(
  (data) => {
    if (data.startTime !== undefined && data.endTime !== undefined) {
      return data.startTime <= data.endTime;
    }
    return true;
  },
  {
    message: '导出时间范围无效，startTime必须小于或等于endTime',
    path: ['startTime', 'endTime'],
  }
);

export type DataReportInput = z.infer<typeof dataReportSchema>;
export type QueryParamsInput = z.infer<typeof queryParamsSchema>;
export type StatisticsQueryInput = z.infer<typeof statisticsQuerySchema>;
export type DeleteParamsInput = z.infer<typeof deleteParamsSchema>;
export type ExportParamsInput = z.infer<typeof exportParamsSchema>;

export const VALIDATION_CONSTANTS = {
  MAX_EXPORT_LIMIT,
  MIN_TIMESTAMP,
  MAX_TIMESTAMP,
  MAX_PROPERTIES_DEPTH,
  MAX_STRING_LENGTH,
  MAX_KEY_LENGTH,
};
