export interface OrderAttemptTokens {
  orderId: string;
  orderCode: string;
  clientRequestId: string;
}

export interface ParsedFirestoreError {
  code: string;
  message: string;
  path: string | null;
  isPermissionDenied: boolean;
  isNetworkOrUncertain: boolean;
  isAuthIssue: boolean;
  isInvalidArgument: boolean;
}

function randomToken(length: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, length);
  }
  const part = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  return part.slice(0, length);
}

export function createOrderAttemptTokens(): OrderAttemptTokens {
  const orderId = `ord_${randomToken(12)}`;
  const orderCode = `LB-${Math.floor(100000 + Math.random() * 900000)}`;
  const clientRequestId = `req_${randomToken(16)}`;
  return { orderId, orderCode, clientRequestId };
}

export class OrderTimeoutError extends Error {
  readonly code = 'deadline-exceeded';
  constructor(message = 'timeout waiting for server confirmation') {
    super(message);
    this.name = 'OrderTimeoutError';
  }
}

export class OrderOfflineError extends Error {
  readonly code = 'unavailable';
  constructor(message = 'the client is offline') {
    super(message);
    this.name = 'OrderOfflineError';
  }
}

export function withOrderTimeout<T>(promise: Promise<T>, timeoutMs = 18000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new OrderTimeoutError());
    }, timeoutMs);

    promise.then(
      (value) => {
        if (timer) clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function isValidFirestoreIdFormat(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function clampText(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return trimmed.slice(0, maxLength).trim();
}

export function parseFirestoreErrorInfo(err: unknown): ParsedFirestoreError {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const rawMessage = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err ?? '');

  let innerMessage = rawMessage;
  let path: string | null = null;
  let authEmailVerified: boolean | null | undefined;
  let authUserId: string | null | undefined;

  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: string;
        path?: string | null;
        authInfo?: { userId?: string | null; emailVerified?: boolean | null };
      };
      if (typeof parsed.error === 'string' && parsed.error) {
        innerMessage = parsed.error;
      }
      if (parsed.path !== undefined) {
        path = parsed.path;
      }
      authEmailVerified = parsed.authInfo?.emailVerified;
      authUserId = parsed.authInfo?.userId;
    } catch {
      // keep rawMessage
    }
  }

  const lower = `${rawCode} ${innerMessage}`.toLowerCase();

  const isPermissionDenied =
    rawCode === 'permission-denied' ||
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission_denied');

  const isAuthIssue =
    rawCode === 'unauthenticated' ||
    lower.includes('unauthenticated') ||
    authEmailVerified === false ||
    (isPermissionDenied && authUserId === null);

  const isNetworkOrUncertain =
    rawCode === 'unavailable' ||
    rawCode === 'deadline-exceeded' ||
    rawCode === 'aborted' ||
    lower.includes('unavailable') ||
    lower.includes('the client is offline') ||
    lower.includes('network-request-failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('deadline-exceeded') ||
    lower.includes('timeout');

  const isInvalidArgument =
    rawCode === 'invalid-argument' ||
    rawCode === 'failed-precondition' ||
    lower.includes('invalid-argument') ||
    lower.includes('failed-precondition');

  return {
    code: rawCode || (isPermissionDenied ? 'permission-denied' : isNetworkOrUncertain ? 'unavailable' : 'unknown'),
    message: innerMessage,
    path,
    isPermissionDenied,
    isNetworkOrUncertain,
    isAuthIssue,
    isInvalidArgument,
  };
}

export function isUncertainOrderError(err: unknown): boolean {
  return parseFirestoreErrorInfo(err).isNetworkOrUncertain;
}

export function mapOrderErrorToArabic(
  err: unknown,
  context: {
    isManual: boolean;
    partnerStatus?: string | null;
    emailVerified?: boolean | null;
    retryAfterUncertainNetwork?: boolean;
  },
): string {
  const parsed = parseFirestoreErrorInfo(err);
  const trimmedMsg = parsed.message.trim();

  // Preserve explicit domain Arabic validation/business errors thrown locally
  if (
    trimmedMsg &&
    !trimmedMsg.startsWith('{') &&
    /[\u0600-\u06FF]/.test(trimmedMsg) &&
    !parsed.isPermissionDenied &&
    !parsed.isNetworkOrUncertain
  ) {
    return trimmedMsg;
  }

  if (context.retryAfterUncertainNetwork && parsed.isPermissionDenied) {
    return context.isManual
      ? 'قد يكون هذا الطلب اليدوي قد حُفظ مسبقاً أثناء انقطاع الاتصال. تحققي من جدول «طلباتي المباشرة» قبل إعادة الإدخال لتجنب التكرار.'
      : 'قد يكون طلبج قد استُلم مسبقاً أثناء انقطاع الاتصال أو تعذّر التحقق من الصلاحية. حدّثي الصفحة أو تواصلي معنا قبل إرسال طلب جديد.';
  }

  if (context.isManual) {
    if (context.partnerStatus && context.partnerStatus !== 'active') {
      return 'حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تسجلين طلبات يدوية حالياً.';
    }
    if (context.emailVerified === false) {
      return 'بريد حساب كوكل غير موثق، سجّلي الخروج وأعيدي الدخول بحساب موثق لإرسال الطلبات.';
    }
    if (parsed.isAuthIssue && !parsed.isPermissionDenied) {
      return 'انتهت جلسة تسجيل الدخول، سجّلي الدخول بحساب كوكل مرة ثانية وحاولي مجدداً.';
    }
    if (parsed.isPermissionDenied) {
      return 'رفض الخادم حفظ الطلب اليدوي (صلاحية الحساب، حالة الشريكة، أو تطابق السعر). حدّثي الصفحة وتأكدي من تفعيل حسابج وحاولي مجدداً.';
    }
    if (parsed.isNetworkOrUncertain) {
      return 'تعذّر الوصول إلى الخادم بسبب انقطاع أو ضعف الاتصال بالإنترنت. بياناتج محفوظة — تأكدي من الشبكة واضغطي «تثبيت الطلب اليدوي» مجدداً.';
    }
    if (parsed.isInvalidArgument) {
      return 'بعض بيانات الطلب غير مطابقة لشروط الحفظ (راجعي الاسم والهاتف والعنوان والكمية).';
    }
    return 'صار خطأ غير متوقع أثناء إرسال الطلب اليدوي، حاولي مرة ثانية.';
  }

  if (parsed.isPermissionDenied) {
    return 'تعذّر حفظ الطلب بالخادم حالياً (قد يكون رابط الشريكة متوقفاً أو تغيّر سعر التوصيل). حدّثي الصفحة وتأكدي من البيانات ثم حاولي مجدداً.';
  }
  if (parsed.isNetworkOrUncertain) {
    return 'تعذّر الوصول إلى الخادم بسبب ضعف أو انقطاع الإنترنت. بياناتج محفوظة — تأكدي من الاتصال واضغطي «تأكيد وإرسال الطلب» مجدداً.';
  }
  if (parsed.isInvalidArgument) {
    return 'راجعي الاسم الكامل، رقم الهاتف العراقي الصحيح، والعنوان الكامل ثم حاولي مجدداً.';
  }
  return 'تعذّر إرسال الطلب حالياً، يرجى المحاولة مرة أخرى بعد لحظات.';
}
