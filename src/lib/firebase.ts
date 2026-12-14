import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { isPrimaryAdminUser, PRIMARY_ADMIN_EMAIL } from '../utils/adminAuth';
import firebaseConfig from '../../firebase-applet-config.json';

export { isPrimaryAdminUser, PRIMARY_ADMIN_EMAIL };
export const BOOTSTRAP_ADMIN_EMAIL = PRIMARY_ADMIN_EMAIL;

export const app = initializeApp(firebaseConfig);
export const db =
  typeof window !== 'undefined'
    ? initializeFirestore(
        app,
        { experimentalForceLongPolling: true },
        firebaseConfig.firestoreDatabaseId,
      )
    : getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB limit to protect Firebase free quota
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB limit for recruitment images

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  const attempt = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };
  try {
    await attempt();
    return true;
  } catch (firstError) {
    const isBrowserOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    if (!isBrowserOffline) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        await attempt();
        return true;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
        return false;
      }
    }
    if (
      firstError instanceof Error &&
      firstError.message.includes('the client is offline') &&
      !isBrowserOffline
    ) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export interface UploadedVideoResult {
  downloadUrl: string;
  storagePath: string;
  storageSizeBytes: number;
  mimeType: string;
  fileName: string;
  fileFormat: string;
  fileSizeLabel: string;
}

export function mapStorageUploadError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (code === 'storage/canceled') {
    return 'تم إلغاء رفع الفيديو.';
  }
  if (code === 'storage/unauthorized') {
    return 'صلاحية رفع الفيديو غير مفعّلة في قواعد Firebase Storage — تأكدي من تسجيل الدخول بحساب الإدارة وتطبيق قواعد Storage.';
  }
  if (code === 'storage/quota-exceeded' || msg.includes('quota')) {
    return 'تم بلوغ حد التخزين المجاني في Firebase Storage.';
  }
  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/unknown' ||
    msg.includes('404') ||
    msg.includes('not found')
  ) {
    return 'خدمة Firebase Storage غير مفعّلة بعد على مشروع Firebase (خطأ 404). فعّل Storage من Firebase Console أو استخدمي رابط فيديو مباشر أو الفيديوهات الترويجية الجاهزة.';
  }
  return 'تعذّر رفع الفيديو لخدمة التخزين — تحققي من الاتصال أو إعداد Firebase Storage.';
}

export function startMarketingVideoUpload(
  file: File,
  onProgress?: (percent: number) => void,
): {
  task: UploadTask | null;
  cancel: () => void;
  promise: Promise<UploadedVideoResult>;
} {
  const mimeType = file.type || 'video/mp4';
  const ext = (file.name.split('.').pop() || 'mp4').toUpperCase();
  if (!mimeType.startsWith('video/') && !['MP4', 'MOV', 'WEBM', 'M4V'].includes(ext)) {
    return {
      task: null,
      cancel: () => undefined,
      promise: Promise.reject(new Error('اختاري ملف فيديو صالح (MP4 أو MOV أو WEBM).')),
    };
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    return {
      task: null,
      cancel: () => undefined,
      promise: Promise.reject(
        new Error('حجم الفيديو أكبر من الحد المسموح (25 MB) للحفاظ على الخطة المجانية بدون رسوم.'),
      ),
    };
  }

  const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'promo.mp4';
  const storagePath = `marketing-videos/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeBase}`;
  const fileRef = storageRef(storage, storagePath);
  const task = uploadBytesResumable(fileRef, file, {
    contentType: mimeType,
    cacheControl: 'public, max-age=3600',
  });

  const promise = new Promise<UploadedVideoResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
          onProgress?.(pct);
        }
      },
      (err) => {
        reject(new Error(mapStorageUploadError(err)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
          resolve({
            downloadUrl,
            storagePath,
            storageSizeBytes: file.size,
            mimeType,
            fileName: file.name,
            fileFormat: ext,
            fileSizeLabel: file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${sizeMb} MB`,
          });
        } catch (err) {
          reject(new Error(mapStorageUploadError(err)));
        }
      },
    );
  });

  return {
    task,
    cancel: () => task.cancel(),
    promise,
  };
}

export function startRecruitmentMediaUpload(
  file: File,
  mediaKind: 'image' | 'video',
  onProgress?: (percent: number) => void,
): {
  task: UploadTask | null;
  cancel: () => void;
  promise: Promise<UploadedVideoResult>;
} {
  const mimeType = file.type || (mediaKind === 'image' ? 'image/jpeg' : 'video/mp4');
  const ext = (file.name.split('.').pop() || (mediaKind === 'image' ? 'jpg' : 'mp4')).toUpperCase();

  if (mediaKind === 'image') {
    if (!mimeType.startsWith('image/') && !['JPG', 'JPEG', 'PNG', 'WEBP'].includes(ext)) {
      return {
        task: null,
        cancel: () => undefined,
        promise: Promise.reject(new Error('اختاري صورة صالحة (JPG أو PNG أو WEBP).')),
      };
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      return {
        task: null,
        cancel: () => undefined,
        promise: Promise.reject(new Error('حجم الصورة أكبر من الحد المسموح (5 MB).')),
      };
    }
  } else {
    if (!mimeType.startsWith('video/') && !['MP4', 'MOV', 'WEBM', 'M4V'].includes(ext)) {
      return {
        task: null,
        cancel: () => undefined,
        promise: Promise.reject(new Error('اختاري ملف فيديو صالح (MP4 أو MOV أو WEBM).')),
      };
    }
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      return {
        task: null,
        cancel: () => undefined,
        promise: Promise.reject(
          new Error('حجم الفيديو أكبر من الحد المسموح (25 MB) للحفاظ على الخطة المجانية بدون رسوم.'),
        ),
      };
    }
  }

  const safeBase =
    file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) ||
    (mediaKind === 'image' ? 'recruit.jpg' : 'recruit.mp4');
  const storagePath = `recruitment-media/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeBase}`;
  const fileRef = storageRef(storage, storagePath);
  const task = uploadBytesResumable(fileRef, file, {
    contentType: mimeType,
    cacheControl: 'public, max-age=3600',
  });

  const promise = new Promise<UploadedVideoResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
          onProgress?.(pct);
        }
      },
      (err) => {
        reject(new Error(mapStorageUploadError(err)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
          resolve({
            downloadUrl,
            storagePath,
            storageSizeBytes: file.size,
            mimeType,
            fileName: file.name,
            fileFormat: ext,
            fileSizeLabel:
              file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${sizeMb} MB`,
          });
        } catch (err) {
          reject(new Error(mapStorageUploadError(err)));
        }
      },
    );
  });

  return {
    task,
    cancel: () => task.cancel(),
    promise,
  };
}

export async function deleteStorageObjectByPath(path?: string | null): Promise<void> {
  if (!path || (!path.startsWith('marketing-videos/') && !path.startsWith('recruitment-media/'))) {
    return;
  }
  try {
    await deleteObject(storageRef(storage, path));
  } catch {
    // Non-fatal if bucket not provisioned or file already removed
  }
}

