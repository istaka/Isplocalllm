import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, authorize } from '../middleware/auth';
import { upload } from '../middleware/upload';
import * as authController from '../controllers/authController';
import * as lcController from '../controllers/lcController';
import mongoose from 'mongoose';
import { checkAiServiceHealth } from '../services/aiService';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth attempts, try again later' },
});

// Health
router.get('/health', async (_req, res) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const aiStatus = (await checkAiServiceHealth()) ? 'reachable' : 'unreachable';
  res.json({
    status: mongoStatus === 'connected' ? 'ok' : 'degraded',
    services: { mongodb: mongoStatus, aiService: aiStatus },
  });
});

// Auth
router.post('/auth/register', authLimiter, authController.register);
router.post('/auth/login', authLimiter, authController.login);

// LC Records
router.post('/lc', authenticate, authorize('admin', 'analyst'), lcController.createLC);
router.get('/lc', authenticate, lcController.listLCs);
router.get('/lc/:id', authenticate, lcController.getLC);
router.delete('/lc/:id', authenticate, authorize('admin'), lcController.deleteLC);

// Documents
router.post(
  '/lc/:id/documents',
  authenticate,
  authorize('admin', 'analyst'),
  upload.single('file'),
  lcController.uploadDocument
);
router.get('/lc/:id/documents', authenticate, lcController.listDocuments);

// Processing
router.post('/lc/:id/process', authenticate, authorize('admin', 'analyst'), lcController.processLC);
router.get('/lc/:id/status', authenticate, lcController.getStatus);

// Validation
router.get('/lc/:id/validation', authenticate, lcController.getValidation);
router.post('/lc/:id/validate', authenticate, authorize('admin', 'analyst'), lcController.revalidate);

// Reports
router.post('/lc/:id/report', authenticate, lcController.generateReport);
router.get('/lc/:id/report/download', authenticate, lcController.downloadReport);

// Audit
router.get('/lc/:id/audit', authenticate, lcController.getAuditTrail);
router.get('/audit', authenticate, authorize('admin'), lcController.getGlobalAudit);

export default router;
