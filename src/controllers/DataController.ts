import { Request, Response, NextFunction } from 'express';
import { dataService } from '../services/DataService';
import { ResponseUtil } from '../utils/response';
import { createObjectCsvStringifier } from 'csv-writer';
import { logger } from '../utils/logger';
import { AppError } from '../middlewares/errorHandler';

class DataController {
  async reportData(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.reportData(req.body);
      const response = ResponseUtil.created(result, '数据上报成功');
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  async queryRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.queryRecords(req.query as any);
      const response = ResponseUtil.paginated(
        result.items,
        result.total,
        result.page,
        result.pageSize,
        '查询成功'
      );
      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  async getStatistics(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.getStatistics(req.query as any);
      const response = ResponseUtil.success(result, '统计查询成功');
      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  async exportRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.exportRecords(req.query as any);
      
      logger.info(`[DataController] 开始导出文件 - count: ${result.count}, format: ${result.format}`);
      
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
        
        logger.info(`[DataController] CSV导出完成 - 记录数: ${records.length}`);
        
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename=data-export-${Date.now()}.csv`);
        res.setHeader('X-Export-Count', result.count.toString());
        res.setHeader('X-Export-Format', 'csv');
        res.send(fullCsv);
      } else {
        logger.info(`[DataController] JSON导出完成 - 记录数: ${result.data.length}`);
        
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename=data-export-${Date.now()}.json`);
        res.setHeader('X-Export-Count', result.count.toString());
        res.setHeader('X-Export-Format', 'json');
        res.json(result.data);
      }
    } catch (error) {
      if (error instanceof AppError) {
        logger.warn(`[DataController] 导出失败 - ${error.message}`);
        const response = ResponseUtil.error(error.message, error.code);
        res.status(error.statusCode).json(response);
      } else {
        next(error);
      }
    }
  }

  async deleteRecords(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dataService.deleteRecords(req.body);
      const response = ResponseUtil.success(
        result,
        `删除成功，共删除 ${result.deletedCount} 条记录`
      );
      res.json(response);
    } catch (error) {
      next(error);
    }
  }
}

export const dataController = new DataController();
