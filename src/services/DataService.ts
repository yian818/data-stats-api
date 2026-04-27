import { dataRepository } from '../repositories/DataRepository';
import { DataRecord, PaginatedResponse, StatisticsResult, QueryParams } from '../types';
import {
  DataReportInput,
  QueryParamsInput,
  StatisticsQueryInput,
  DeleteParamsInput,
  ExportParamsInput,
} from '../schemas/validation';
import { logger } from '../utils/logger';
import { AppError } from '../middlewares/errorHandler';
import { ErrorCode } from '../types';

const MAX_EXPORT_LIMIT = 10000;

export class DataService {
  async reportData(input: DataReportInput): Promise<DataRecord> {
    logger.info(`[DataService] 开始上报数据 - eventType: ${input.eventType}, eventName: ${input.eventName}`);
    
    const result = dataRepository.create({
      eventType: input.eventType,
      eventName: input.eventName,
      userId: input.userId,
      properties: input.properties || {},
      timestamp: input.timestamp,
    });
    
    logger.info(`[DataService] 数据上报成功 - id: ${result.id}`);
    return result;
  }

  async queryRecords(input: QueryParamsInput): Promise<PaginatedResponse<DataRecord>> {
    logger.info(`[DataService] 开始查询数据 - page: ${input.page}, pageSize: ${input.pageSize}`);
    
    const params: QueryParams = {
      eventType: input.eventType,
      eventName: input.eventName,
      userId: input.userId,
      startTime: input.startTime,
      endTime: input.endTime,
      page: input.page,
      pageSize: input.pageSize,
      sortBy: input.sortBy as keyof DataRecord,
      sortOrder: input.sortOrder,
    };
    
    const result = dataRepository.findAll(params);
    logger.info(`[DataService] 数据查询完成 - total: ${result.total}, page: ${result.page}`);
    return result;
  }

  async getStatistics(input: StatisticsQueryInput): Promise<StatisticsResult> {
    logger.info(`[DataService] 开始统计查询 - eventType: ${input.eventType || 'all'}, topLimit: ${input.topLimit}`);
    
    const stats = dataRepository.getStatistics({
      eventType: input.eventType,
      startTime: input.startTime,
      endTime: input.endTime,
      topLimit: input.topLimit,
    });

    const eventTypeDistribution: Record<string, number> = {};
    for (const [key, value] of stats.eventTypeDistribution.entries()) {
      eventTypeDistribution[key] = value;
    }

    const topEvents: Array<{ eventName: string; count: number }> = Array.from(
      stats.eventNameCounts.entries()
    )
      .map(([eventName, count]) => ({ eventName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, input.topLimit);

    const result: StatisticsResult = {
      totalRecords: stats.totalRecords,
      eventTypeDistribution,
      topEvents,
      uniqueUsers: stats.uniqueUsers.size,
      timeRange: stats.timeRange,
    };
    
    logger.info(`[DataService] 统计查询完成 - totalRecords: ${result.totalRecords}, uniqueUsers: ${result.uniqueUsers}`);
    return result;
  }

  async exportRecords(input: ExportParamsInput): Promise<{ data: DataRecord[]; format: string; count: number }> {
    logger.info(`[DataService] 开始导出数据 - format: ${input.format}, limit: ${input.limit || 'none'}`);
    
    const params: QueryParams = {
      eventType: input.eventType,
      eventName: input.eventName,
      userId: input.userId,
      startTime: input.startTime,
      endTime: input.endTime,
      sortBy: input.sortBy as keyof DataRecord,
      sortOrder: input.sortOrder,
    };
    
    let records = dataRepository.findAllForExport(params);
    
    // 应用导出限制
    if (input.limit && input.limit > 0) {
      if (input.limit > MAX_EXPORT_LIMIT) {
        throw new AppError(
          `导出数量不能超过 ${MAX_EXPORT_LIMIT} 条`,
          ErrorCode.PARAM_ERROR,
          400
        );
      }
      records = records.slice(0, input.limit);
    } else if (records.length > MAX_EXPORT_LIMIT) {
      throw new AppError(
        `导出数据量过大，当前有 ${records.length} 条，单次最多导出 ${MAX_EXPORT_LIMIT} 条。请使用筛选条件或 limit 参数限制导出数量。`,
        ErrorCode.PARAM_ERROR,
        400
      );
    }
    
    logger.info(`[DataService] 数据导出完成 - count: ${records.length}, format: ${input.format}`);
    return {
      data: records,
      format: input.format,
      count: records.length,
    };
  }

  async deleteRecords(input: DeleteParamsInput): Promise<{ deletedCount: number }> {
    let deletedCount = 0;
    let deleteType = '';

    if ('ids' in input) {
      deleteType = 'by_ids';
      logger.info(`[DataService] 开始删除数据 - type: ${deleteType}, count: ${input.ids.length}`);
      deletedCount = dataRepository.deleteByIds(input.ids);
    } else if ('eventType' in input) {
      deleteType = 'by_eventType';
      logger.info(`[DataService] 开始删除数据 - type: ${deleteType}, eventType: ${input.eventType}`);
      deletedCount = dataRepository.deleteByEventType(input.eventType);
    } else if ('startTime' in input && 'endTime' in input) {
      deleteType = 'by_timeRange';
      logger.info(`[DataService] 开始删除数据 - type: ${deleteType}, startTime: ${input.startTime}, endTime: ${input.endTime}`);
      deletedCount = dataRepository.deleteByTimeRange(input.startTime, input.endTime);
    }

    logger.info(`[DataService] 数据删除完成 - type: ${deleteType}, deletedCount: ${deletedCount}`);
    return { deletedCount };
  }
}

export const dataService = new DataService();

