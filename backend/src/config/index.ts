import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/swash_lc',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  uploadDir: process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
  reportsDir: process.env.REPORTS_DIR || path.join(process.cwd(), 'reports'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  maxFileSize: 20 * 1024 * 1024, // 20MB
};
