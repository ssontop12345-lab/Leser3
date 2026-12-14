import { Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import { Button, Card, CopyButton, Icon, KeyValueRow, Reveal, SectionHeading } from '../../components/ui/Primitives';
import { QrCodeCard } from '../../components/QrCodeCard';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';

export function SupervisorLinkPage() {
  const { supervisorAccount, publicSettings, partnerSettings, toast } = useApp();

  if (!supervisorAccount) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const recruitUrl = `${originPrefix}#/recruit/${supervisorAccount.code}`;
  const commissionRate = partnerSettings.commissionSupervisor ?? 5000;
  const attributionDays = partnerSettings.supervisorAttributionDays ?? publicSettings.attributionDays ?? 30;

  const handleShare = async () => {
    const shareMessage = `فرصة عمل حر بالتسويق بالعمولة من المنزل مع LASER BEAUTY 3.0\nسجّلي مجاناً عبر هذا الرابط:\n${recruitUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'انضمي لشريكات مبيعات LASER BEAUTY 3.0',
          text: shareMessage,
          url: recruitUrl,
        });
      } else {
        await navigator.clipboard?.writeText(shareMessage);
        toast('تم نسخ رسالة الاستقطاب والرابط.', 'info');
      }
    } catch {
      toast('تم إلغاء المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="رابط الاستقطاب المعتمد"
        title="رابطج الخاص ورمز الـ QR"
        desc="شاركي هذا الرابط مع المهتمات بالعمل بالتسويق بالعمولة؛ أول إحالة صالحة تُحفظ تلقائياً لمدة صلاحية الإحالة."
      />

      <SectionContextualTip sectionKey="link" />

      <Reveal>
        <Card pad={false} className="overflow-hidden">
          <div className="grid gap-5 p-5 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-orchid-deep">
                  كود المشرف: <span className="mark">{supervisorAccount.code}</span>
                </span>
                <span
                  className={
                    supervisorAccount.linkActive && supervisorAccount.status === 'active'
                      ? 'chip bg-[#dff3e7] text-[#1f6b45]'
                      : 'chip bg-[#fbe4e9] text-[#a84a5f]'
                  }
                >
                  {supervisorAccount.status !== 'active'
                    ? 'الحساب موقوف مؤقتاً'
                    : supervisorAccount.linkActive
                      ? 'الرابط مفعّل'
                      : 'الرابط معطّل مؤقتاً'}
                </span>
              </div>

              <div className="rounded-xl border border-dashed border-lilac bg-lilac-soft/35 p-3.5">
                <p className="text-[0.72rem] font-semibold text-mist">
                  رابط صفحة الاستقطاب المستقل
                </p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.82rem] text-orchid-deep">
                  {recruitUrl}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton
                  text={recruitUrl}
                  label="نسخ رابط الاستقطاب"
                  variant="primary"
                  size="md"
                />
                <CopyButton
                  text={supervisorAccount.code}
                  label="نسخ الكود"
                  variant="ghost"
                  size="md"
                />
                <Button variant="soft" onClick={() => void handleShare()} icon={<Share2 className="size-4" />}>
                  مشاركة مباشرة
                </Button>
              </div>

              <div className="space-y-1 border-t border-sand/80 pt-3">
                <KeyValueRow
                  k="إجمالي فتحات الرابط المسجّلة"
                  v={formatNumber(supervisorAccount.linkVisits)}
                />
                <KeyValueRow
                  k="عمولة المشرف للطلب المسلّم"
                  v={formatCurrency(commissionRate, publicSettings.currency)}
                />
                <KeyValueRow
                  k="نافذة حفظ الإحالة الصالحة"
                  v={`${formatNumber(attributionDays)} يوم (أول إحالة صالحة)`}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <QrCodeCard
                url={recruitUrl}
                title="رمز QR لصفحة الاستقطاب"
                subtitle="مناسب للبوسترات والستوري"
                downloadFileName={`laser-beauty-recruit-qr-${supervisorAccount.code}.png`}
              />
              <div className="rounded-xl border border-sand bg-shell/65 p-3.5 text-xs leading-relaxed text-mist">
                <p className="flex items-center gap-1.5 font-semibold text-plum">
                  <Icon name="shield" className="size-4 text-orchid" />
                  ملاحظة حول الإحالة
                </p>
                <p className="mt-1">
                  يعتمد النظام قاعدة أول إحالة صالحة ولا يسمح بالإحالة الذاتية أو ربط حسابات مسجلة
                  مسبقاً إلا بقرار موثّق من الإدارة.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
