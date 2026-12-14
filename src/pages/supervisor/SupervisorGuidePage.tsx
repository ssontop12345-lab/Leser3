import { ArrowLeft, Bot, Check, GraduationCap, ShieldAlert, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/calculations';
import { Card, Icon, Reveal, SectionHeading } from '../../components/ui/Primitives';

export function SupervisorGuidePage() {
  const { publicSettings, partnerSettings } = useApp();
  const supervisorCommission = partnerSettings.commissionSupervisor ?? 5000;

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="الدليل والقواعد"
        title="قواعد مشرف الاستقطاب والالتزام والخصوصية"
        desc="المرجع المعتمد لطريقة حساب عمولات مشرف الاستقطاب، قواعد الإحالة، وحدود الخصوصية."
      />

      <Reveal>
        <Card className="border-orchid/30 bg-gradient-to-l from-lilac-soft/45 via-white to-white">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orchid text-white">
                <GraduationCap className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-plum">
                  هل تبحثين عن الشرح التفاعلي خطوة بخطوة؟
                </h2>
                <p className="mt-0.5 text-[0.8rem] leading-relaxed text-mist">
                  افتحي «دليل العمل والتدريب» لاستعراض الدروس العشرة التفاعلية، حاسبة العمولات،
                  الأسئلة الشائعة، أو اسألي المساعد الذكي مباشرة.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/supervisor/training" className="btn btn-primary px-4 py-2 text-[0.8rem]">
                دليل العمل والتدريب (١٠ دروس)
                <ArrowLeft className="size-4" />
              </Link>
              <Link
                to="/supervisor/training?tab=advisor"
                className="btn btn-soft px-4 py-2 text-[0.8rem]"
              >
                <Bot className="size-4" />
                المساعد الذكي
              </Link>
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2">
        <Reveal>
          <Card className="h-full space-y-3">
            <div className="flex items-center gap-2 text-orchid-deep">
              <Icon name="coins" className="size-5" />
              <h2 className="text-lg">قواعد احتساب عمولة مشرف الاستقطاب</h2>
            </div>
            <ul className="space-y-2 text-[0.82rem] leading-relaxed text-plum">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                <span>
                  تاخذين{' '}
                  <b>{formatCurrency(supervisorCommission, publicSettings.currency)}</b> ثابتة عن
                  كل طلب مسلّم ومحصّل تضيفه أو تبيعه الشريكة المستقطبة عبر رابطج المباشر.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                <span>
                  الشريكة المستقطبة تحافظ على عمولتها الشخصية الكاملة (
                  {formatCurrency(partnerSettings.commissionPersonal)}) +{' '}
                  {partnerSettings.pointsPerOrder} نقطة عن كل طلب مسلّم بدون أي نقصان.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                <span>
                  تمنع المنظومة تكدّس العمولات: عمولة المشرف تحل محل عمولة الفريق الاعتيادية، ولا
                  تُدفع عمولتان على نفس الطلب.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                <span>
                  إذا تحوّل الطلب بعد التسليم إلى ملغي أو مرتجع، تنعكس عمولة المشرف تلقائياً في
                  دفتر الأستاذ بدون الحاجة لأي تدخل يدوي.
                </span>
              </li>
            </ul>
          </Card>
        </Reveal>

        <Reveal delay={60}>
          <Card className="h-full space-y-3">
            <div className="flex items-center gap-2 text-[#8d3c50]">
              <ShieldAlert className="size-5" />
              <h2 className="text-lg">ضوابط الصدق وحماية الخصوصية</h2>
            </div>
            <ul className="space-y-2 text-[0.82rem] leading-relaxed text-plum">
              <li className="flex items-start gap-2">
                <X className="mt-0.5 size-4 shrink-0 text-[#a84a5f]" />
                <span>
                  ممنوع الوعد براتب ثابت أو دخل مضمون — العمل بالتسويق بالعمولة فقط على المبيعات
                  المسلّمة.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <X className="mt-0.5 size-4 shrink-0 text-[#a84a5f]" />
                <span>
                  ممنوع جمع أو تداول بيانات الزبائن (أسماء أو أرقام أو عناوين) أو معلومات التواصل
                  الشخصية للشريكات.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <X className="mt-0.5 size-4 shrink-0 text-[#a84a5f]" />
                <span>
                  لا تنضاف أي عمولة على النقرات أو التسجيلات وحدها بدون طلب مكتمل ومسلّم.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                <span>
                  صلاحية تعيين أو إيقاف المشرفين حصرية لدى الإدارة الرئيسية، وتبقى السجلات المالية
                  السابقة محفوظة في كل الأحوال.
                </span>
              </li>
            </ul>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
