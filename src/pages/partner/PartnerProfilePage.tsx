import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Star } from 'lucide-react';
import { GOVERNORATES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isValidFullName,
  isValidIraqiPhone,
} from '../../utils/calculations';
import {
  Avatar,
  Button,
  Card,
  CopyButton,
  Field,
  Icon,
  Input,
  KeyValueRow,
  KpiCard,
  Reveal,
  SectionHeading,
  Select,
} from '../../components/ui/Primitives';

export function PartnerProfilePage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    publicSettings,
    partnerSettings,
    updatePartnerProfile,
    logout,
    toast,
  } = useApp();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(partnerAccount?.displayName ?? '');
  const [phone, setPhone] = useState(partnerAccount?.phone ?? '');
  const [gov, setGov] = useState(partnerAccount?.gov ?? GOVERNORATES[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (partnerAccount) {
      setDisplayName(partnerAccount.displayName);
      setPhone(partnerAccount.phone);
      setGov(partnerAccount.gov);
    }
  }, [partnerAccount]);

  const stats = useMemo(() => {
    if (!partnerAccount) return null;
    return computePartnerComputedStats({
      partner: partnerAccount,
      personalOrders: partnerOrders,
      teamOrders,
      teamMembers,
      payouts: partnerPayouts,
      partnerSettings,
    });
  }, [partnerAccount, partnerOrders, teamOrders, teamMembers, partnerPayouts, partnerSettings]);

  if (!partnerAccount || !stats) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = `${originPrefix}#/store/${partnerAccount.slug}`;

  const saveProfile = async () => {
    if (!isValidFullName(displayName)) {
      toast('اكتبي اسمج الكامل (اسم ثنائي على الأقل).', 'warn');
      return;
    }
    if (!isValidIraqiPhone(phone)) {
      toast('رقم الهاتف العراقي لازم يبدأ بـ 07 ويتكون من 11 رقم.', 'warn');
      return;
    }
    setSaving(true);
    try {
      await updatePartnerProfile({ displayName, phone, gov });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 p-5">
            <Avatar
              src={partnerAccount.avatar}
              name={partnerAccount.displayName}
              size={78}
              ring
            />

            <div className="min-w-0 flex-1">
              <p className="mark text-[0.64rem] text-lilac">شريكة مبيعات · LASER BEAUTY 3.0</p>
              <h1 className="mt-1.5 text-[1.6rem] leading-tight text-cream">
                {partnerAccount.displayName}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.76rem] text-cream/75">
                <span className="ltr-inline mark">{partnerAccount.phone}</span>·
                <span>{partnerAccount.gov}</span>·
                <span>عضوة من {formatArabicDate(partnerAccount.createdAt)}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="chip border border-white/20 bg-white/10 text-cream">
                  <Icon name="link" className="size-3.5" />
                  {partnerAccount.code}
                </span>
                <span className="chip border border-white/20 bg-white/10 text-cream">
                  <Star className="size-3.5" />
                  {formatNumber(partnerAccount.pointsBalance)} نقطة
                </span>
                <CopyButton text={storeLink} label="نسخ رابط المتجر" variant="soft" />
              </div>
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="طلباتي المسلّمة"
          value={formatNumber(stats.deliveredCount)}
          icon="packageCheck"
        />
        <KpiCard
          label="الرصيد المتاح للسحب"
          value={formatCurrency(stats.availableBalance, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
        />
        <KpiCard
          label="شريكات فريقي"
          value={formatNumber(teamMembers.length)}
          icon="users"
          tone="plum"
        />
        <KpiCard
          label="زيارات رابطي"
          value={formatNumber(partnerAccount.visits)}
          icon="mouseClick"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal>
          <Card>
            <SectionHeading overline="بيانات حسابج" title="تعديل المعلومات" className="mb-3" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الاسم الكامل" required className="sm:col-span-2">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
              <Field label="رقم الهاتف العراقي" required>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  className="ltr-inline text-right"
                />
              </Field>
              <Field label="المحافظة">
                <Select value={gov} onChange={(e) => setGov(e.target.value)}>
                  {GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                disabled={saving}
                onClick={saveProfile}
                icon={<Icon name="check" className="size-4" />}
              >
                {saving ? 'دا نحفظ...' : 'حفظ التغييرات'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setDisplayName(partnerAccount.displayName);
                  setPhone(partnerAccount.phone);
                  setGov(partnerAccount.gov);
                  toast('رجعت البيانات الأصلية.', 'info');
                }}
              >
                تراجع
              </Button>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading overline="تفاصيل الاشتراك" title="ملخص حساب الشريكة" className="mb-3" />
            <div className="rounded-xl bg-shell/70 p-3">
              <KeyValueRow
                k="الإيميل المسجّل"
                v={<span className="ltr-inline text-xs">{partnerAccount.email || '—'}</span>}
              />
              <KeyValueRow
                k="حالة الحساب"
                v={partnerAccount.status === 'active' ? 'نشطة' : 'موقوفة مؤقتاً'}
              />
              <KeyValueRow k="كودج الخاص" v={partnerAccount.code} />
              <KeyValueRow k="طريقة السحب المعتمدة" v="ماستر كارد فقط" />
              <KeyValueRow
                k="تاريخ الانضمام"
                v={formatArabicDate(partnerAccount.createdAt)}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-mist">
              إذا احتجتي تعديل ارتباط الإحالة أو استفسار عن حوالة، تواصلي مع إدارة LASER BEAUTY 3.0.
            </p>
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg">روابط سريعة</h3>
              <p className="mt-1 text-[0.78rem] text-mist">
                تكدرين ترجعين للدليل أو المحفظة أو تسجلين الخروج من هنا.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/partner/guide" className="btn btn-ghost px-4 py-2.5 text-[0.82rem]">
                <Icon name="lightbulb" className="size-4" />
                شلون تبدين شغلج؟
              </Link>
              <Link to="/partner/earnings" className="btn btn-ghost px-4 py-2.5 text-[0.82rem]">
                <Icon name="wallet" className="size-4" />
                محفظتي
              </Link>
              <Button
                variant="soft"
                onClick={() => {
                  void logout().then(() => navigate('/partner/login'));
                }}
                icon={<LogOut className="size-4" />}
              >
                تسجيل الخروج
              </Button>
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
