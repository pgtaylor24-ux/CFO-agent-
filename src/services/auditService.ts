import { prisma } from '@/lib/prisma'
import { AuditAction } from '@prisma/client'

interface AuditParams {
  action: AuditAction
  entityType: string
  entityId: string
  userId?: string
  before?: Record<string, unknown>
  after?: Record<string, unknown>
  metadata?: Record<string, unknown>
  ipAddress?: string
}

export async function logAudit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        userId: params.userId,
        before: params.before as never,
        after: params.after as never,
        metadata: params.metadata as never,
        ipAddress: params.ipAddress,
      },
    })
  } catch (err) {
    console.error('[AuditService] Failed to write audit log:', err)
  }
}

export async function logTimelineEvent(
  leadId: string,
  type: string,
  title: string,
  description?: string,
  metadata?: Record<string, unknown>,
  isAuto = false
): Promise<void> {
  try {
    await prisma.timelineEvent.create({
      data: {
        leadId,
        type,
        title,
        description,
        metadata: metadata as never,
        isAuto,
      },
    })
  } catch (err) {
    console.error('[AuditService] Failed to write timeline event:', err)
  }
}
