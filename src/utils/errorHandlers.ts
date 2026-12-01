import { auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };

  // Auto-Fallback System: Prevent Denial of Service
  if (errorMessage.includes('resource-exhausted') || errorMessage.includes('Quota exceeded') || errorMessage.includes('offline') || errorMessage.includes('unavailable') || errorMessage.includes('network')) {
    localStorage.setItem('aha_quota_fallback', Date.now().toString());
    window.dispatchEvent(new Event('aha_quota_fallback_active'));
    return;
  }

  // Permissions errors shouldn't crash the whole app either
  if (errorMessage.includes('Missing or insufficient permissions')) {
    window.dispatchEvent(new CustomEvent('aha_toast', { detail: 'Permission Denied: Please update rules in Firebase Console' }));
    return;
  }

  throw new Error(JSON.stringify(errInfo));
}
