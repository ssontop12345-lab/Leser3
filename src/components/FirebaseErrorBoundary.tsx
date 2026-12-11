import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'صار خطأ غير متوقع بالنظام.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App Boundary Error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'صار خلل مؤقت بتحميل البيانات، حاولي تحديث الصفحة.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.toLowerCase().includes('permission')) {
            friendly = 'ما عندج صلاحية لعرض هاي البيانات حالياً. تأكدي من تسجيل الدخول بالحساب الصحيح.';
          } else {
            friendly = 'تعذّر الاتصال بقاعدة البيانات حالياً، حاولي مرة ثانية.';
          }
        }
      } catch {
        // plain error message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-cream p-6 text-right" dir="rtl">
          <div className="card max-w-md space-y-4 p-6">
            <div className="mark text-xs text-orchid">LASER BEAUTY 3.0</div>
            <h1 className="text-xl text-plum">عذراً، صار خطأ بسيط</h1>
            <p className="text-sm leading-relaxed text-mist">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-primary px-5 py-2.5 text-sm"
            >
              تحديث الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
