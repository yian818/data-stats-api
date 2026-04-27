import app from './app';
import { logger } from './utils/logger';

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// 优雅关闭处理
const gracefulShutdown = (signal: string) => {
  logger.info(`收到 ${signal} 信号，正在关闭服务器...`);
  
  server.close(() => {
    logger.info('服务器已关闭');
    process.exit(0);
  });
  
  // 强制关闭超时
  setTimeout(() => {
    logger.error('强制关闭服务器');
    process.exit(1);
  }, 5000);
};

// 启动服务器
const server = app.listen(PORT, () => {
  logger.info(`🚀 服务器已启动`);
  logger.info(`📍 环境: ${NODE_ENV}`);
  logger.info(`🔗 地址: http://localhost:${PORT}`);
  logger.info(`📚 API文档: http://localhost:${PORT}/api/v1/data`);
  logger.info(`💡 健康检查: http://localhost:${PORT}/health`);
});

// 监听终止信号
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// 监听未捕获的异常
process.on('uncaughtException', (error: Error) => {
  logger.error(`未捕获的异常: ${error.message}`, error);
  process.exit(1);
});

// 监听未处理的Promise拒绝
process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  logger.error(`未处理的Promise拒绝: ${reason}`, { promise });
  process.exit(1);
});

export { server };
