import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  answerSupervisorAdvisorQuestion,
  SUPERVISOR_ADVISOR_SUGGESTIONS,
  type SupervisorAdvisorReply,
} from '../../utils/supervisorTraining';
import { computeSupervisorPeriodStats } from '../../utils/recruitment';
import { Button, Card, CopyButton } from '../ui/Primitives';

interface AdvisorExchange {
  id: string;
  question: string;
  reply: SupervisorAdvisorReply;
}

export function SupervisorAdvisorPanel({ onNavigate }: { onNavigate?: () => void }) {
  const {
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorFunnelEvents,
    supervisorLedger,
    supervisorPayouts,
    publicSettings,
    partnerSettings,
  } = useApp();

  const [input, setInput] = useState('');
  const [history, setHistory] = useState<AdvisorExchange[]>(() => [
    {
      id: 'welcome_q',
      question: SUPERVISOR_ADVISOR_SUGGESTIONS[0],
      reply: answerSupervisorAdvisorQuestion(SUPERVISOR_ADVISOR_SUGGESTIONS[0], {
        commissionSupervisor: partnerSettings.commissionSupervisor ?? 5000,
        commissionPersonal: partnerSettings.commissionPersonal,
        pointsPerOrder: partnerSettings.pointsPerOrder,
        productPrice: publicSettings.price,
        attributionDays: partnerSettings.supervisorAttributionDays ?? 30,
        recruitUrl: '',
        recruitsCount: supervisorRecruits.length,
        activeDeliveredRecruitsCount: supervisorRecruits.filter(
          (r) => (r.supervisorDeliveredCount ?? 0) > 0,
        ).length,
        deliveredOrdersCount: supervisorAccount?.deliveredOrdersCount ?? 0,
        availableBalance: supervisorAccount?.balanceDue ?? 0,
      }),
    },
  ]);

  const advisorCtx = useMemo(() => {
    const originPrefix =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const recruitUrl = supervisorAccount?.code
      ? `${originPrefix}#/recruit/${supervisorAccount.code}`
      : '';
    const stats = supervisorAccount
      ? computeSupervisorPeriodStats({
          supervisor: supervisorAccount,
          recruits: supervisorRecruits,
          referrals: supervisorReferrals,
          ledger: supervisorLedger,
          payouts: supervisorPayouts,
          funnelEvents: supervisorFunnelEvents,
          period: 'all',
        })
      : null;

    return {
      commissionSupervisor: partnerSettings.commissionSupervisor ?? 5000,
      commissionPersonal: partnerSettings.commissionPersonal,
      pointsPerOrder: partnerSettings.pointsPerOrder,
      productPrice: publicSettings.price,
      attributionDays: partnerSettings.supervisorAttributionDays ?? 30,
      recruitUrl,
      recruitsCount: supervisorRecruits.length,
      activeDeliveredRecruitsCount: supervisorRecruits.filter(
        (r) => (r.supervisorDeliveredCount ?? 0) > 0,
      ).length,
      deliveredOrdersCount: stats?.deliveredOrdersCount ?? supervisorAccount?.deliveredOrdersCount ?? 0,
      availableBalance: stats?.availableBalance ?? supervisorAccount?.balanceDue ?? 0,
    };
  }, [
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorLedger,
    supervisorPayouts,
    supervisorFunnelEvents,
    partnerSettings.commissionSupervisor,
    partnerSettings.commissionPersonal,
    partnerSettings.pointsPerOrder,
    partnerSettings.supervisorAttributionDays,
    publicSettings.price,
  ]);

  const askQuestion = (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;
    const reply = answerSupervisorAdvisorQuestion(clean, advisorCtx);
    setHistory((prev) => [
      {
        id: `adv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        question: clean,
        reply,
      },
      ...prev.slice(0, 7),
    ]);
    setInput('');
  };

  return (
    <div className="space-y-4">
      <Card className="border-orchid/25 bg-gradient-to-l from-lilac-soft/40 via-white to-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orchid-deep to-orchid text-white shadow-sm">
              <Bot className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-plum">المساعد الذكي لمشرفة الاستقطاب</h2>
              <p className="mt-0.5 text-[0.82rem] leading-relaxed text-mist">
                اسألي أي سؤال عن الاستقطاب، إقناع المهتمات، متابعة فريقكِ، قراءة الإحصائيات أو
                العمولات — كل الإجابات منضبطة بقواعد LASER BEAUTY 3.0 المعتمدة.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1f6b45]/25 bg-[#e6f6ee] px-3 py-1 text-[0.72rem] font-semibold text-[#1f6b45]">
            <ShieldCheck className="size-3.5" />
            بدون وعود مضللة أو رواتب وهمية
          </span>
        </div>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتبي سؤالكِ هنا... مثل: شلون أشرح العمل لامرأة مهتمة؟"
            aria-label="اكتبي سؤالكِ للمساعد الذكي"
            className="field flex-1"
          />
          <Button type="submit" icon={<Send className="size-4" />} disabled={!input.trim()}>
            إرسال السؤال
          </Button>
        </form>

        <div className="mt-3">
          <p className="mb-2 flex items-center gap-1.5 text-[0.74rem] font-semibold text-mist">
            <Sparkles className="size-3.5 text-orchid" />
            أسئلة جاهزة — اضغطي على أي سؤال لإجابة فورية:
          </p>
          <div className="flex flex-wrap gap-2">
            {SUPERVISOR_ADVISOR_SUGGESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="cursor-pointer rounded-xl border border-sand bg-white px-3 py-1.5 text-[0.76rem] font-semibold text-plum transition hover:border-orchid hover:bg-lilac-soft/45 hover:text-orchid-deep"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {history.map((item) => (
          <Card key={item.id} className="space-y-3 bg-white/95">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/80 pb-2.5">
              <p className="text-[0.86rem] font-bold text-plum">سؤالكِ: {item.question}</p>
              <span className="rounded-full bg-lilac-soft px-2.5 py-0.5 text-[0.7rem] font-semibold text-orchid-deep">
                {item.reply.topic}
              </span>
            </div>

            <p className="text-[0.88rem] leading-relaxed text-plum">{item.reply.answer}</p>

            <div className="space-y-2 rounded-xl border border-sand/90 bg-shell/60 p-3.5">
              <p className="text-[0.76rem] font-bold text-orchid-deep">الخطوات العملية:</p>
              <ul className="space-y-1.5 text-[0.82rem] leading-relaxed text-plum">
                {item.reply.steps.map((step, i) => (
                  <li key={`${item.id}_s_${i}`} className="flex items-start justify-between gap-2">
                    <span>{step}</span>
                    {step.includes('«') && step.includes('»') && (
                      <CopyButton
                        text={step}
                        label="نسخ"
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                {item.reply.actions.map((act) => (
                  <Link
                    key={`${item.id}_${act.to}_${act.label}`}
                    to={act.to}
                    onClick={() => onNavigate?.()}
                    className="btn btn-soft px-3 py-1.5 text-[0.78rem]"
                  >
                    {act.label}
                    <ArrowLeft className="size-3.5" />
                  </Link>
                ))}
              </div>
              <p className="text-[0.7rem] text-mist">{item.reply.policyNote}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
