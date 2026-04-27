import { Request, Response, NextFunction } from 'express';
import { dataService } from '../services/DataService';
import { ApiResponse, ErrorCode } from '../types';
import { createObjectCsvStringifier } from 'csv-writer';

class DataController {
  async reportData(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.reportData(req.body);
      const response: ApiResponse = {
        success: true,
        code: ErrorCode.SUCCESS,
        message: '数据上报成功',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  async queryRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.queryRecords(req.query as any);
      const response: ApiResponse = {
        success: true,
        code: ErrorCode.SUCCESS,
        message: '查询成功',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  async getStatistics(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.getStatistics(req.query as any);
      const response: ApiResponse = {
        success: true,
        code: ErrorCode.SUCCESS,
        message: '统计查询成功',
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  async exportRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.exportRecords(req.query as any);
      
      if (result.format === 'csv') {
        const csvStringifier = createObjectCsvStringifier({
          header: [
            { id: 'id', title: 'ID' },
            { id: 'eventType', title: 'Event Type' },
            { id: 'eventName', title: 'Event Name' },
            { id: 'userId', title: 'User ID' },
            { id: 'properties', title: 'Properties' },
            { id: 'timestamp', title: 'Timestamp' },
            { id: 'createdAt', title: 'Created At' },
            { id: 'updatedAt', title: 'Updated At' },
          ],
        });
        
        const records = result.data.map(record => ({
          ...record,
          properties: JSON.stringify(record.properties),
          timestamp: new Date(record.timestamp).toISOString(),
        }));
        
        const csv = csvStringifier.stringifyRecords(records);
        const header = csvStringifier.getHeaderString();
        const fullCsv = header + '\n' + csv;
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=data-export-${Date.now()}.csv');
        res.send(fullCsv);
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename=data-export-${Date.now()}.json');
        res.json(result.data);
      }
    } catch (error) {
      next(error);
    }
  }

  async deleteRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.deleteRecords(req.body);
      const response: ApiResponse = {
        success: true,
        code: ErrorCode.SUCCESS,
        message: `删除成功，共删除 ${result.deletedCount} 条记录`,
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.json(response);
    } catch (error) {
      next(error);
    }
  }
}

export const dataController = new DataController();
