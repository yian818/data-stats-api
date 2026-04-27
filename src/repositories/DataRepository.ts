import { v4 as uuidv4 } from 'uuid';
import { DataRecord, QueryParams, PaginatedResponse } from '../types';

export class DataRepository {
  private storage: Map<string, DataRecord> = new Map();

  create(data: Omit<DataRecord, 'id' | 'createdAt' | 'updatedAt'> & { timestamp?: number }): DataRecord {
    const now = new Date();
    const record: DataRecord = {
      id: uuidv4(),
      eventType: data.eventType,
      eventName: data.eventName,
      userId: data.userId,
      properties: data.properties || {},
      timestamp: data.timestamp || Date.now(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    this.storage.set(record.id, record);
    return record;
  }

  findById(id: string): DataRecord | undefined {
    return this.storage.get(id);
  }

  findAll(params: QueryParams): PaginatedResponse<DataRecord> {
    let records = Array.from(this.storage.values());

    if (params.eventType) {
      records = records.filter(r => r.eventType === params.eventType);
    }

    if (params.eventName) {
      records = records.filter(r => r.eventName === params.eventName);
    }

    if (params.userId) {
      records = records.filter(r => r.userId === params.userId);
    }

    if (params.startTime) {
      records = records.filter(r => r.timestamp >= params.startTime!);
    }

    if (params.endTime) {
      records = records.filter(r => r.timestamp <= params.endTime!);
    }

    if (params.sortBy && records.length > 0) {
      const sortOrder = params.sortOrder === 'desc' ? -1 : 1;
      records.sort((a, b) => {
        const aVal = a[params.sortBy!];
        const bVal = b[params.sortBy!];
        
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return (aVal - bVal) * sortOrder;
        }
        
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return aVal.localeCompare(bVal) * sortOrder;
        }
        
        const aStr = String(aVal);
        const bStr = String(bVal);
        return aStr.localeCompare(bStr) * sortOrder;
      });
    }

    const page = params.page || 1;
    const pageSize = params.pageSize || 10;
    const total = records.length;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const items = records.slice(start, end);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  findAllForExport(params: QueryParams): DataRecord[] {
    let records = Array.from(this.storage.values());

    if (params.eventType) {
      records = records.filter(r => r.eventType === params.eventType);
    }

    if (params.eventName) {
      records = records.filter(r => r.eventName === params.eventName);
    }

    if (params.userId) {
      records = records.filter(r => r.userId === params.userId);
    }

    if (params.startTime) {
      records = records.filter(r => r.timestamp >= params.startTime!);
    }

    if (params.endTime) {
      records = records.filter(r => r.timestamp <= params.endTime!);
    }

    if (params.sortBy && records.length > 0) {
      const sortOrder = params.sortOrder === 'desc' ? -1 : 1;
      records.sort((a, b) => {
        const aVal = a[params.sortBy!];
        const bVal = b[params.sortBy!];
        
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return (aVal - bVal) * sortOrder;
        }
        
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return aVal.localeCompare(bVal) * sortOrder;
        }
        
        const aStr = String(aVal);
        const bStr = String(bVal);
        return aStr.localeCompare(bStr) * sortOrder;
      });
    }

    return records;
  }

  deleteById(id: string): boolean {
    if (this.storage.has(id)) {
      this.storage.delete(id);
      return true;
    }
    return false;
  }

  deleteByIds(ids: string[]): number {
    let count = 0;
    for (const id of ids) {
      if (this.storage.has(id)) {
        this.storage.delete(id);
        count++;
      }
    }
    return count;
  }

  deleteByEventType(eventType: string): number {
    let count = 0;
    for (const [id, record] of this.storage.entries()) {
      if (record.eventType === eventType) {
        this.storage.delete(id);
        count++;
      }
    }
    return count;
  }

  deleteByTimeRange(startTime: number, endTime: number): number {
    let count = 0;
    for (const [id, record] of this.storage.entries()) {
      if (record.timestamp >= startTime && record.timestamp <= endTime) {
        this.storage.delete(id);
        count++;
      }
    }
    return count;
  }

  getStatistics(params: { eventType?: string; startTime?: number; endTime?: number; topLimit: number }): {
    totalRecords: number;
    eventTypeDistribution: Map<string, number>;
    eventNameCounts: Map<string, number>;
    uniqueUsers: Set<string>;
    timeRange: { start: string; end: string };
  } {
    let records = Array.from(this.storage.values());

    if (params.eventType) {
      records = records.filter(r => r.eventType === params.eventType);
    }

    if (params.startTime) {
      records = records.filter(r => r.timestamp >= params.startTime!);
    }

    if (params.endTime) {
      records = records.filter(r => r.timestamp <= params.endTime!);
    }

    const totalRecords = records.length;
    const eventTypeDistribution = new Map<string, number>();
    const eventNameCounts = new Map<string, number>();
    const uniqueUsers = new Set<string>();

    let minTimestamp: number | null = null;
    let maxTimestamp: number | null = null;

    for (const record of records) {
      eventTypeDistribution.set(
        record.eventType,
        (eventTypeDistribution.get(record.eventType) || 0) + 1
      );

      eventNameCounts.set(
        record.eventName,
        (eventNameCounts.get(record.eventName) || 0) + 1
      );

      uniqueUsers.add(record.userId);

      if (minTimestamp === null || record.timestamp < minTimestamp) {
        minTimestamp = record.timestamp;
      }
      if (maxTimestamp === null || record.timestamp > maxTimestamp) {
        maxTimestamp = record.timestamp;
      }
    }

    const timeRange = {
      start: minTimestamp !== null ? new Date(minTimestamp).toISOString() : '',
      end: maxTimestamp !== null ? new Date(maxTimestamp).toISOString() : '',
    };

    return {
      totalRecords,
      eventTypeDistribution,
      eventNameCounts,
      uniqueUsers,
      timeRange,
    };
  }
}

export const dataRepository = new DataRepository();
