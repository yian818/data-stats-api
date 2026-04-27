import { dataRepository } from '../repositories/DataRepository';
import { DataRecord, PaginatedResponse, StatisticsResult, QueryParams } from '../types';
import {
  DataReportInput,
  QueryParamsInput,
  StatisticsQueryInput,
  DeleteParamsInput,
  ExportParamsInput,
} from '../schemas/validation';

export class DataService {
  async reportData(input: DataReportInput): Promise<DataRecord> {
    return dataRepository.create({
      eventType: input.eventType,
      eventName: input.eventName,
      userId: input.userId,
      properties: input.properties || {},
      timestamp: input.timestamp,
    });
  }

  async queryRecords(input: QueryParamsInput): Promise<PaginatedResponse<DataRecord>> {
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
    return dataRepository.findAll(params);
  }

  async getStatistics(input: StatisticsQueryInput): Promise<StatisticsResult> {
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

    return {
      totalRecords: stats.totalRecords,
      eventTypeDistribution,
      topEvents,
      uniqueUsers: stats.uniqueUsers.size,
      timeRange: stats.timeRange,
    };
  }

  async exportRecords(input: ExportParamsInput): Promise<{ data: DataRecord[]; format: string }> {
    const params: QueryParams = {
      eventType: input.eventType,
      eventName: input.eventName,
      userId: input.userId,
      startTime: input.startTime,
      endTime: input.endTime,
      sortBy: input.sortBy as keyof DataRecord,
      sortOrder: input.sortOrder,
    };
    const records = dataRepository.findAllForExport(params);
    return {
      data: records,
      format: input.format,
    };
  }

  async deleteRecords(input: DeleteParamsInput): Promise<{ deletedCount: number }> {
    let deletedCount = 0;

    if ('ids' in input) {
      deletedCount = dataRepository.deleteByIds(input.ids);
    } else if ('eventType' in input) {
      deletedCount = dataRepository.deleteByEventType(input.eventType);
    } else if ('startTime' in input && 'endTime' in input) {
      deletedCount = dataRepository.deleteByTimeRange(input.startTime, input.endTime);
    }

    return { deletedCount };
  }
}

export const dataService = new DataService();
