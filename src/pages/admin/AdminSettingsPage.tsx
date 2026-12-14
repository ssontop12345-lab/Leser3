import { useEffect, useState } from 'react';
import { Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PRIVATE_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { PartnerProgramSettings, PrivateSettings, PublicSettings } from '../../types';
import { formatCurrency } from '../../utils/calculations';
import {
  Button,
  Card,
  Field,
  Icon,
  Input,
  KeyValueRow,
  Reveal,
  SectionHeading,
  Textarea,
} from '../../components/ui/Primitives';

export function AdminSettingsPage() {
  const {
    publicSettings,
    partnerSettings,
    privateSettings,
    savePublicSettings,
    savePartnerProgramSettings,
    savePrivateSettings,
    toast,
  } = useApp();

  const [pubDraft, setPubDraft] = useState<PublicSettings>(publicSettings);
  const [progDraft, setProgDraft] = useState<PartnerProgramSettings>(partnerSettings);
  const [privDraft, setPrivDraft] = useState<PrivateSettings>(privateSettings);

  const [savingPub, setSavingPub] = useState(false);
  const [savingProg, setSavingProg] = useState(false);
  const [savingPriv, setSavingPriv] = useState(false);

  useEffect(() => {
    setPubDraft(publicSettings);
  }, [publicSettings]);

  useEffect(() => {
    setProgDraft(partnerSettings);
  }, [partnerSettings]);

  useEffect(() => {
    setPrivDraft(privateSettings);
  }, [privateSettings]);

  const parseIntVal = (raw: string) => Math.max(0, Math.round(Number(raw.replace(/[^\d]/g, '')) || 0));

  const handleSavePublic = async () => {
    if (pubDraft.price <= 0) {
      toast('سعر الجهاز لازم يكون أكبر من صفر.', 'warn');
      return;
    }
    const cleanDays = Math.min(365, Math.max(1, Math.round(pubDraft.attributionDays || 30)));
    setSavingPub(true);
    try {
      await savePublicSettings({
        ...pubDraft,
        attributionDays: cleanDays,
        supportPhone: (pubDraft.supportPhone ?? '').trim(),
        privacyNotice: (pubDraft.privacyNotice ?? '').trim(),
      });
    } finally {
      setSavingPub(false);
    }
  };

  const handleSaveProgram = async () => {
    if (progDraft.commissionPersonal < 0 || progDraft.commissionTeam < 0) {
      toast('العمولات لازم تكون أرقام صحيحة.', 'warn');
      return;
    }
    setSavingProg(true);
    try {
      await savePartnerProgramSettings({
        ...progDraft,
        minWithdrawal: 0,
      });
    } finally {
      setSavingProg(false);
    }
  };

  const handleSavePrivate = async () => {
    if (privDraft.internalCost < 0) {
      toast('التكلفة الداخلية غير صحيحة.', 'warn');
      return;
    }
    setSavingPriv(true);
    try {
      await savePrivateSettings(privDraft);
    } finally {
      setSavingPriv(false);
    }
  };

  const directOrderProfit = pubDraft.price - privDraft.internalCost;
  const soloPartnerOrderProfit = pubDraft.price - privDraft.internalCost - progDraft.commissionPersonal;
  const teamPartnerOrderProfit =
    pubDraft.price -
    privDraft.internalCost -
    progDraft.commissionPersonal -
    progDraft.commissionTeam;
  const supervisorPartnerOrderProfit =
    pubDraft.price -
    privDraft.internalCost -
    progDraft.commissionPersonal -
    (progDraft.commissionSupervisor ?? 5000);

  return (
    <div className="space-y-6">
      <SectionHeading
        overline="إعدادات المنظومة"
        title="الأسعار، التوصيل، المواصفات، العمولات، والتكلفة الداخلية"
        desc="كل تعديل ينحفظ بقاعدة البيانات وينعكس فوراً على المتجر وبوابة الشريكات. التكلفة الداخلية تبقى مخفية للإدارة فقط."
        action={
          <Button
            variant="ghost"
            onClick={() => {
              setPubDraft(DEFAULT_PUBLIC_SETTINGS);
              setProgDraft(DEFAULT_PARTNER_PROGRAM_SETTINGS);
              setPrivDraft(DEFAULT_PRIVATE_SETTINGS);
              toast('رجعت المسودات للقيم الافتراضية — اضغطي حفظ بكل قسم لتثبيتها.', 'info');
            }}
            icon={<RotateCcw className="size-4" />}
          >
            القيم الافتراضية
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-5">
          {/* 1. Storefront & Public Specs */}
          <Reveal>
            <Card>
              <h3 className="text-lg">١) المتجر والأسعار والمواصفات المثبتة</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="اسم المنتج للزبونة" className="sm:col-span-2">
                  <Input
                    value={pubDraft.productName}
                    onChange={(e) => setPubDraft({ ...pubDraft, productName: e.target.value })}
                  />
                </Field>

                <Field label="سعر الجهاز (د.ع)" required>
                  <Input
                    value={pubDraft.price}
                    onChange={(e) =>
                      setPubDraft({ ...pubDraft, price: parseIntVal(e.target.value) })
                    }
                    inputMode="numeric"
                  />
                </Field>

                <Field label="مدة التوصيل التقديرية">
                  <Input
                    value={pubDraft.deliveryDays}
                    onChange={(e) => setPubDraft({ ...pubDraft, deliveryDays: e.target.value })}
                  />
                </Field>

                <Field label="توصيل بغداد (د.ع)">
                  <Input
                    value={pubDraft.shippingBaghdad}
                    onChange={(e) =>
                      setPubDraft({ ...pubDraft, shippingBaghdad: parseIntVal(e.target.value) })
                    }
                    inputMode="numeric"
                  />
                </Field>

                <Field label="توصيل باقي المحافظات (د.ع)">
                  <Input
                    value={pubDraft.shippingProvinces}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        shippingProvinces: parseIntVal(e.target.value),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>

                <Field
                  label="مدة احتساب رابط الإحالة (أيام)"
                  hint="الافتراضي ٣٠ يوم — أول إحالة صالحة"
                >
                  <Input
                    value={pubDraft.attributionDays ?? 30}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        attributionDays: Math.min(365, Math.max(1, parseIntVal(e.target.value) || 1)),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>

                <Field label="رقم دعم / تواصل المتجر (اختياري)" hint="يظهر بتذييل المتجر عند تعبئته">
                  <Input
                    value={pubDraft.supportPhone ?? ''}
                    onChange={(e) => setPubDraft({ ...pubDraft, supportPhone: e.target.value })}
                    placeholder="0770 000 0000"
                    className="ltr-inline text-right"
                  />
                </Field>

                <Field label="نص سياسة الخصوصية بالمتجر" className="sm:col-span-2">
                  <Textarea
                    value={pubDraft.privacyNotice ?? ''}
                    onChange={(e) => setPubDraft({ ...pubDraft, privacyNotice: e.target.value })}
                    placeholder="توضيح جمع الاسم والهاتف والعنوان فقط لتوصيل الطلب عند الاستلام..."
                    className="min-h-16"
                  />
                </Field>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 p-3 text-xs font-medium text-plum">
                  <input
                    type="checkbox"
                    checked={pubDraft.productAvailable}
                    onChange={(e) =>
                      setPubDraft({ ...pubDraft, productAvailable: e.target.checked })
                    }
                    className="size-4 accent-[#7b5ea7]"
                  />
                  الجهاز متوفر حالياً للطلب
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 p-3 text-xs font-medium text-plum">
                  <input
                    type="checkbox"
                    checked={pubDraft.scheduleEnabled}
                    onChange={(e) =>
                      setPubDraft({ ...pubDraft, scheduleEnabled: e.target.checked })
                    }
                    className="size-4 accent-[#7b5ea7]"
                  />
                  جدول الجلسات الأسبوعي مفعّل
                </label>

                {!pubDraft.scheduleEnabled && (
                  <Field label="رسالة إيقاف التذكير بالجدول" className="sm:col-span-2">
                    <Textarea
                      value={pubDraft.schedulePauseMessage}
                      onChange={(e) =>
                        setPubDraft({ ...pubDraft, schedulePauseMessage: e.target.value })
                      }
                    />
                  </Field>
                )}
              </div>

              <h4 className="mt-5 text-sm font-semibold text-plum">
                حقول المواصفات التقنية المثبتة (اتركيها فارغة إذا غير مؤكدة)
              </h4>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Field label="عدد الومضات">
                  <Input
                    value={pubDraft.specs.flashCount}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, flashCount: e.target.value },
                      })
                    }
                    placeholder="يُكتب فقط بعد تأكيده من الدليل"
                  />
                </Field>
                <Field label="مستويات الطاقة">
                  <Input
                    value={pubDraft.specs.energyLevels}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, energyLevels: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="مستشعر ملامسة البشرة">
                  <Input
                    value={pubDraft.specs.skinSensor}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, skinSensor: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="مساحة نافذة الوميض">
                  <Input
                    value={pubDraft.specs.flashWindowArea}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, flashWindowArea: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="الملحقات الموجودة بالعلبة">
                  <Input
                    value={pubDraft.specs.accessories}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, accessories: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="طريقة الطاقة والتشغيل">
                  <Input
                    value={pubDraft.specs.powerMethod}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, powerMethod: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="مواصفات إضافية مثبتة من الشركة" className="sm:col-span-2">
                  <Textarea
                    value={pubDraft.specs.extraSpecs}
                    onChange={(e) =>
                      setPubDraft({
                        ...pubDraft,
                        specs: { ...pubDraft.specs, extraSpecs: e.target.value },
                      })
                    }
                  />
                </Field>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-plum">الأسئلة الشائعة بالمتجر</h4>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setPubDraft({
                        ...pubDraft,
                        faqs: [...pubDraft.faqs, { q: '', a: '' }],
                      })
                    }
                    icon={<Plus className="size-3.5" />}
                  >
                    إضافة سؤال
                  </Button>
                </div>
                <div className="space-y-2.5">
                  {pubDraft.faqs.map((faq, idx) => (
                    <div key={idx} className="rounded-xl border border-sand bg-white/75 p-3 space-y-2">
                      <div className="flex gap-2">
                        <Input
                          value={faq.q}
                          onChange={(e) => {
                            const copy = [...pubDraft.faqs];
                            copy[idx] = { ...copy[idx], q: e.target.value };
                            setPubDraft({ ...pubDraft, faqs: copy });
                          }}
                          placeholder="السؤال..."
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setPubDraft({
                              ...pubDraft,
                              faqs: pubDraft.faqs.filter((_, i) => i !== idx),
                            })
                          }
                          icon={<Trash2 className="size-3.5 text-[#a84a5f]" />}
                        >
                          حذف
                        </Button>
                      </div>
                      <Textarea
                        value={faq.a}
                        onChange={(e) => {
                          const copy = [...pubDraft.faqs];
                          copy[idx] = { ...copy[idx], a: e.target.value };
                          setPubDraft({ ...pubDraft, faqs: copy });
                        }}
                        placeholder="الجواب..."
                        className="min-h-16"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <Button
                  disabled={savingPub}
                  onClick={() => void handleSavePublic()}
                  icon={<Icon name="check" className="size-4" />}
                >
                  {savingPub ? 'دا نحفظ...' : 'حفظ إعدادات المتجر والمواصفات'}
                </Button>
              </div>
            </Card>
          </Reveal>

          {/* 2. Partner Program Settings */}
          <Reveal>
            <Card>
              <h3 className="text-lg">٢) عمولات ونقاط ومكافآت شريكات المبيعات</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="العمولة الشخصية الثابتة (د.ع)">
                  <Input
                    value={progDraft.commissionPersonal}
                    onChange={(e) =>
                      setProgDraft({
                        ...progDraft,
                        commissionPersonal: parseIntVal(e.target.value),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="عمولة الفريق المستوى الأول (د.ع)">
                  <Input
                    value={progDraft.commissionTeam}
                    onChange={(e) =>
                      setProgDraft({
                        ...progDraft,
                        commissionTeam: parseIntVal(e.target.value),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="نقاط لكل طلب مسلّم">
                  <Input
                    value={progDraft.pointsPerOrder}
                    onChange={(e) =>
                      setProgDraft({ ...progDraft, pointsPerOrder: parseIntVal(e.target.value) })
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="الحد الأدنى للسحب (سياسة ثابتة)">
                  <div className="rounded-xl border border-sand bg-shell/70 px-3 py-2 text-xs font-semibold text-plum">
                    ٠ د.ع — السحب مفتوح لأي رصيد متاح أكبر من صفر
                  </div>
                </Field>
                <Field label="عمولة مشرف الاستقطاب (د.ع — للطلبات المستقبلية)">
                  <Input
                    value={progDraft.commissionSupervisor ?? 5000}
                    onChange={(e) =>
                      setProgDraft({
                        ...progDraft,
                        commissionSupervisor: parseIntVal(e.target.value),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="نافذة إحالة مشرف الاستقطاب (أيام)">
                  <Input
                    value={progDraft.supervisorAttributionDays ?? 30}
                    onChange={(e) =>
                      setProgDraft({
                        ...progDraft,
                        supervisorAttributionDays: Math.min(365, Math.max(1, parseIntVal(e.target.value) || 30)),
                      })
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="سقف المكافآت الكلي (د.ع)" className="sm:col-span-2">
                  <Input
                    value={progDraft.rewardCap}
                    onChange={(e) =>
                      setProgDraft({ ...progDraft, rewardCap: parseIntVal(e.target.value) })
                    }
                    inputMode="numeric"
                  />
                </Field>
              </div>

              <div className="mt-4 rounded-xl border border-dashed border-sand bg-shell/45 p-3">
                <p className="text-xs font-semibold text-plum">
                  ميزات التوسّع المستقبلية (معطّلة افتراضياً — لا تغيّر العمولات الثابتة)
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sand bg-white/80 px-2.5 py-2 text-[0.72rem] text-plum">
                    <input
                      type="checkbox"
                      checked={Boolean(progDraft.futureExtensionsEnabled)}
                      onChange={(e) =>
                        setProgDraft({
                          ...progDraft,
                          futureExtensionsEnabled: e.target.checked,
                        })
                      }
                      className="size-3.5 accent-[#7b5ea7]"
                    />
                    تفعيل التوسعات المستقبلية
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sand bg-white/80 px-2.5 py-2 text-[0.72rem] text-plum">
                    <input
                      type="checkbox"
                      checked={Boolean(progDraft.seasonalBonusEnabled)}
                      onChange={(e) =>
                        setProgDraft({
                          ...progDraft,
                          seasonalBonusEnabled: e.target.checked,
                        })
                      }
                      className="size-3.5 accent-[#7b5ea7]"
                    />
                    بونص موسمي مستقبلي
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sand bg-white/80 px-2.5 py-2 text-[0.72rem] text-plum">
                    <input
                      type="checkbox"
                      checked={Boolean(progDraft.leaderIncentiveEnabled)}
                      onChange={(e) =>
                        setProgDraft({
                          ...progDraft,
                          leaderIncentiveEnabled: e.target.checked,
                        })
                      }
                      className="size-3.5 accent-[#7b5ea7]"
                    />
                    حوافز قائدات مستقبلاً
                  </label>
                </div>
              </div>

              <h4 className="mt-4 text-sm font-semibold text-plum">فئات مكافآت النقاط</h4>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {progDraft.rewardTiers.map((tier, idx) => (
                  <div key={tier.id} className="rounded-xl border border-sand bg-white/75 p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="النقاط">
                        <Input
                          value={tier.points}
                          onChange={(e) => {
                            const copy = [...progDraft.rewardTiers];
                            copy[idx] = { ...copy[idx], points: parseIntVal(e.target.value) };
                            setProgDraft({ ...progDraft, rewardTiers: copy });
                          }}
                          inputMode="numeric"
                        />
                      </Field>
                      <Field label="المبلغ (د.ع)">
                        <Input
                          value={tier.rewardAmount}
                          onChange={(e) => {
                            const copy = [...progDraft.rewardTiers];
                            copy[idx] = {
                              ...copy[idx],
                              rewardAmount: parseIntVal(e.target.value),
                            };
                            setProgDraft({ ...progDraft, rewardTiers: copy });
                          }}
                          inputMode="numeric"
                        />
                      </Field>
                    </div>
                    <Input
                      value={tier.title}
                      onChange={(e) => {
                        const copy = [...progDraft.rewardTiers];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setProgDraft({ ...progDraft, rewardTiers: copy });
                      }}
                      placeholder="عنوان المكافأة"
                    />
                    <Input
                      value={tier.desc}
                      onChange={(e) => {
                        const copy = [...progDraft.rewardTiers];
                        copy[idx] = { ...copy[idx], desc: e.target.value };
                        setProgDraft({ ...progDraft, rewardTiers: copy });
                      }}
                      placeholder="وصف مختصر"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <Button
                  disabled={savingProg}
                  onClick={() => void handleSaveProgram()}
                  icon={<Icon name="check" className="size-4" />}
                >
                  {savingProg ? 'دا نحفظ...' : 'حفظ برنامج الشريكات'}
                </Button>
              </div>
            </Card>
          </Reveal>
        </div>

        {/* 3. Admin-Only Private Settings & Margin Preview */}
        <div className="space-y-5">
          <Reveal>
            <Card className="border-[#eaa9b7]/60 bg-gradient-to-br from-white via-[#fff9fb] to-shell">
              <div className="flex items-center gap-2 text-[#8d3c50]">
                <Lock className="size-4" />
                <span className="text-xs font-bold">سري — للإدارة فقط</span>
              </div>
              <h3 className="mt-2 text-lg">٣) التكلفة الداخلية لشراء الجهاز</h3>
              <p className="mt-1 text-xs leading-relaxed text-mist">
                محفوظة بمسار محمي للإدارة فقط، وما تنكشف أبداً للزبونات أو شريكات المبيعات.
              </p>

              <Field label="تكلفة شراء الجهاز على الشركة (د.ع)" className="mt-3">
                <Input
                  value={privDraft.internalCost}
                  onChange={(e) =>
                    setPrivDraft({ internalCost: parseIntVal(e.target.value) })
                  }
                  inputMode="numeric"
                />
              </Field>

              <Button
                className="mt-4"
                disabled={savingPriv}
                onClick={() => void handleSavePrivate()}
                icon={<Icon name="check" className="size-4" />}
              >
                {savingPriv ? 'دا نحفظ...' : 'حفظ التكلفة الداخلية'}
              </Button>
            </Card>
          </Reveal>

          <Reveal delay={60}>
            <Card>
              <h3 className="text-lg">معاينة أثر الأسعار والعمولات (للجهاز الواحد)</h3>
              <div className="mt-3 space-y-1">
                <KeyValueRow
                  k="سعر الزبونة ببغداد (شامل التوصيل)"
                  v={formatCurrency(pubDraft.price + pubDraft.shippingBaghdad, pubDraft.currency)}
                />
                <KeyValueRow
                  k="سعر الزبونة بالمحافظات"
                  v={formatCurrency(
                    pubDraft.price + pubDraft.shippingProvinces,
                    pubDraft.currency,
                  )}
                />
                <KeyValueRow
                  k="ربح الشركة (طلب مباشر بدون شريكة)"
                  v={formatCurrency(directOrderProfit, pubDraft.currency)}
                />
                <KeyValueRow
                  k="ربح الشركة (طلب شريكة بدون داعية)"
                  v={formatCurrency(soloPartnerOrderProfit, pubDraft.currency)}
                />
                <KeyValueRow
                  k="ربح الشركة (طلب شريكة + عمولة فريق L1)"
                  v={formatCurrency(teamPartnerOrderProfit, pubDraft.currency)}
                />
                <KeyValueRow
                  k="ربح الشركة (طلب شريكة + عمولة مشرف استقطاب)"
                  v={formatCurrency(supervisorPartnerOrderProfit, pubDraft.currency)}
                />
              </div>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
