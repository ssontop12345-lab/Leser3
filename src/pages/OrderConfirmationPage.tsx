import { Link, useLocation, useParams } from 'react-router-dom';
import { BookOpen, Check, ShoppingBag } from 'lucide-react';
import { useApp, type SubmittedOrderSummary } from '../context/AppContext';
import { formatArabicDate, formatCurrency } from '../utils/calculations';
import {
  Card,
  CopyButton,
  Icon,
  Reveal,
  StatusBadge,
} from '../components/ui/Primitives';

export function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { getStoredOrderSummary, publicSettings } = useApp();

  const stateSummary = (location.state as { orderSummary?: SubmittedOrderSummary } | null)
    ?.orderSummary;
  const order = stateSummary ?? (id ? getStoredOrderSummary(id) : null);

  if (!order) {
    return (
      <div className="relative min-h-screen">
        <div className="ambient" />
        <main className="relative z-10 mx-auto max-w-xl px-4 py-16">
          <Card className="space-y-4 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
              <Icon name="shoppingBag" className="size-7" />
            </span>
            <h1 className="text-xl text-plum">وصلنا طلبج إذا دزّيتيه للتو</h1>
            <p className="text-sm leading-relaxed text-mist">
              لخصوصية بيانات الزبونات، تفاصيل الطلب تنعرض فقط بنفس الجلسة اللي انرسل منها الطلب.
              فريقنا يتصل بيج قريباً لتأكيد العنوان.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Link to="/store" className="btn btn-primary px-5 py-2.5 text-sm">
                <ShoppingBag className="size-4" />
                الرجوع للمتجر
              </Link>
              <Link to="/how-to-use" className="btn btn-ghost px-5 py-2.5 text-sm">
                <BookOpen className="size-4" />
                طريقة استخدام الجهاز
              </Link>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  const expectedDate = new Date(Date.now() + 4 * 86_400_000).toISOString();

  return (
    <div className="relative min-h-screen">
      <div className="ambient" />
      <main className="relative z-10 mx-auto max-w-3xl px-4 py-10">
        <Reveal>
          <Card pad={false} className="overflow-hidden">
            <div className="panel-dark relative px-5 py-8 text-center">
              <div className="absolute inset-x-0 top-0 mx-auto h-24 w-24 rounded-full bg-lilac/25 blur-2xl" />
              <span className="relative mx-auto grid size-16 place-items-center rounded-full bg-white/12 text-lilac">
                <Check className="size-8" strokeWidth={2.6} />
                <span className="flash-ring absolute inset-0 rounded-full ring-2 ring-lilac/70" />
              </span>
              <h1 className="mt-4 text-2xl text-cream">تسجّل طلبج بنجاح</h1>
              <p className="mt-1.5 text-[0.88rem] text-cream/80">
                رقم الطلب <b className="mark text-lilac">{order.orderCode}</b> — احتفظي بيه
                للمتابعة.
              </p>
            </div>

            <div className="grid gap-3 p-5 sm:grid-cols-2">
              <div className="rounded-xl border border-sand bg-white/75 p-3 text-xs sm:text-sm">
                <p className="text-mist">الاسم</p>
                <p className="font-semibold text-plum">{order.customerName}</p>
                <p className="mt-2 text-mist">رقم الهاتف</p>
                <p className="ltr-inline inline-block font-semibold text-plum">
                  {order.customerPhone}
                </p>
              </div>

              <div className="rounded-xl border border-sand bg-white/75 p-3 text-xs sm:text-sm">
                <p className="text-mist">العنوان</p>
                <p className="font-semibold text-plum">
                  {order.gov} — {order.area}
                </p>
                <p className="mt-1 leading-relaxed text-mist">{order.landmark}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-shell/70 p-3 text-xs sm:col-span-2 sm:text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status="new" />
                  <span className="text-mist">
                    الكمية: <b className="text-plum">{order.qty}</b>
                  </span>
                  <span className="text-mist">
                    · التوصيل:{' '}
                    <b className="text-plum">
                      {formatCurrency(order.shippingFee, publicSettings.currency)}
                    </b>
                  </span>
                </div>
                <span className="font-semibold text-orchid-deep tabular-nums">
                  الإجمالي عند الاستلام:{' '}
                  {formatCurrency(order.totalAmount, publicSettings.currency)}
                </span>
              </div>
            </div>

            <div className="px-5 pb-6">
              <h2 className="text-lg">شنو يصير هسه؟</h2>
              <ol className="mt-3 space-y-3">
                {[
                  {
                    t: 'اتصال التأكيد',
                    d: 'فريقنا يتصل بيج هاتفياً لتثبيت العنوان وموعد التوصيل قبل الشحن.',
                    i: 'phoneCall',
                  },
                  {
                    t: 'التجهيز والتوصيل',
                    d: `بعد التأكيد نجهز الجهاز ونرسله للمندوب خلال ${order.deliveryDays} (الموعد التقريبي ${formatArabicDate(expectedDate)}).`,
                    i: 'packageCheck',
                  },
                  {
                    t: 'الدفع عند الاستلام',
                    d: 'من يوصلج الطلب تدفعين المبلغ للمندوب نقداً عند الاستلام.',
                    i: 'wallet',
                  },
                ].map((step, idx) => (
                  <li
                    key={step.t}
                    className="flex gap-3 rounded-xl border border-sand bg-white/65 p-3"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                      <Icon name={step.i} />
                    </span>
                    <span className="text-xs leading-relaxed sm:text-[0.84rem]">
                      <b className="font-semibold text-plum">
                        {idx + 1}. {step.t}
                      </b>
                      <span className="mt-0.5 block text-mist">{step.d}</span>
                    </span>
                  </li>
                ))}
              </ol>

              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/store" className="btn btn-primary px-5 py-2.5 text-sm">
                  <ShoppingBag className="size-4" />
                  الرجوع للمتجر
                </Link>
                <CopyButton
                  text={order.orderCode}
                  label="نسخ رقم الطلب"
                  done="اننسخ"
                  variant="ghost"
                  size="md"
                />
                <Link to="/how-to-use" className="btn btn-ghost px-5 py-2.5 text-sm">
                  <BookOpen className="size-4" />
                  طريقة استخدام الجهاز
                </Link>
              </div>
            </div>
          </Card>
        </Reveal>
      </main>
    </div>
  );
}
