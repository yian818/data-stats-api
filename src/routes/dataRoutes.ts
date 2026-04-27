import { Router } from 'express';
import { dataController } from '../controllers/DataController';
import { validateBody, validateQuery } from '../middlewares/validation';
import {
  dataReportSchema,
  queryParamsSchema,
  statisticsQuerySchema,
  deleteParamsSchema,
  exportParamsSchema,
} from '../schemas/validation';

const router = Router();

// 数据上报
router.post(
  '/report',
  validateBody(dataReportSchema),
  dataController.reportData
);

// 数据查询
router.get(
  '/query',
  validateQuery(queryParamsSchema),
  dataController.queryRecords
);

// 统计查询
router.get(
  '/statistics',
  validateQuery(statisticsQuerySchema),
  dataController.getStatistics
);

// 数据导出
router.get(
  '/export',
  validateQuery(exportParamsSchema),
  dataController.exportRecords
);

// 数据删除
router.delete(
  '/',
  validateBody(deleteParamsSchema),
  dataController.deleteRecords
);

export default router;
