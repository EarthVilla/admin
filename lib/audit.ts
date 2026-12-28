import { getDb } from './mongodb';

export interface AuditEvent {
  action:
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGIN_LOCKED'
    | 'LOGOUT'
    | 'PROPERTY_CREATE'
    | 'PROPERTY_UPDATE'
    | 'PROPERTY_DELETE'
    | 'FILE_UPLOAD';
  actor: string;
  ip: string;
  targetId?: string;
  success: boolean;
  details?: string;
}

export async function logSecurityEvent(event: AuditEvent): Promise<void> {
  try {
    const db = await getDb();
    await db.collection('audit_logs').insertOne({
      ...event,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Never break request flow if audit logging fails
  }
}
