import { Types } from 'mongoose';
import { AuditLog } from '../models';
import { Request } from 'express';

export async function logAudit(
  userId: string,
  action: string,
  entityType: string,
  options: {
    lcRecordId?: string;
    entityId?: string;
    details?: Record<string, unknown>;
    req?: Request;
  } = {}
): Promise<void> {
  await AuditLog.create({
    userId: new Types.ObjectId(userId),
    action,
    entityType,
    lcRecordId: options.lcRecordId ? new Types.ObjectId(options.lcRecordId) : undefined,
    entityId: options.entityId ? new Types.ObjectId(options.entityId) : undefined,
    details: options.details,
    ipAddress: options.req?.ip,
    userAgent: options.req?.get('user-agent'),
  });
}
