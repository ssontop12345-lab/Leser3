import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPERVISOR_WELCOME_DATA,
  SUPERVISOR_VS_PARTNER_COMPARISON,
  SUPERVISOR_DASHBOARD_MAP,
  SUPERVISOR_SECTION_TIPS,
  SUPERVISOR_TRAINING_FAQS,
  DEFAULT_TRAINING_MATERIALS,
  SUPERVISOR_ADVISOR_SUGGESTIONS,
  buildSupervisorLessons,
  simulateSupervisorEarnings,
  computeTrainingProgressSummary,
  detectSupervisorTrainingUpdates,
  answerSupervisorAdvisorQuestion,
  type SupervisorTrainingParams,
  type SupervisorAdvisorContext,
} from './supervisorTraining';

const SAMPLE_PARAMS: SupervisorTrainingParams = {
  commissionSupervisor: 5000,
  commissionPersonal: 7000,
  pointsPerOrder: 2,
  productPrice: 135000,
  shippingBaghdad: 5000,
  shippingProvinces: 7000,
  attributionDays: 30,
  currency: 'د.ع',
};

const SAMPLE_ADVISOR_CTX: SupervisorAdvisorContext = {
  commissionSupervisor: 5000,
  commissionPersonal: 7000,
  pointsPerOrder: 2,
  productPrice: 135000,
  attributionDays: 30,
  recruitUrl: 'https://laserbeauty.example/join-team?sup=SUP123',
  recruitsCount: 3,
  activeDeliveredRecruitsCount: 1,
  deliveredOrdersCount: 4,
  availableBalance: 15000,
};

test('Welcome screen copy matches required title, subtitle, CTA, and 7 clarity points', () => {
  assert.equal(SUPERVISOR_WELCOME_DATA.title, 'أهلاً بكِ في مركز مشرفة الاستقطاب');
  assert.match(SUPERVISOR_WELCOME_DATA.subtitle, /^هنا تبدئين ببناء فريقكِ من المسوّقات/);
  assert.equal(SUPERVISOR_WELCOME_DATA.primaryCta, 'ابدئي التدريب');
  assert.equal(SUPERVISOR_WELCOME_DATA.highlights.length, 7);
});

test('buildSupervisorLessons creates all 10 lessons and interpolates live parameters', () => {
  const lessons = buildSupervisorLessons(SAMPLE_PARAMS);
  assert.equal(lessons.length, 10);
  assert.deepEqual(
    lessons.map((l) => l.id),
    [
      'lesson_1',
      'lesson_2',
      'lesson_3',
      'lesson_4',
      'lesson_5',
      'lesson_6',
      'lesson_7',
      'lesson_8',
      'lesson_9',
      'lesson_10',
    ],
  );
  assert.equal(lessons[0].title, 'ما هي LASER BEAUTY؟');
  assert.equal(lessons[1].title, 'ما وظيفة مشرفة الاستقطاب؟');
  assert.equal(lessons[5].title, 'كيف تربحين أنتِ كمشرفة استقطاب؟');
  assert.equal(lessons[9].title, 'ابدئي الآن');

  // Verify dynamic rate interpolation when commissionSupervisor is updated
  const updatedLessons = buildSupervisorLessons({
    ...SAMPLE_PARAMS,
    commissionSupervisor: 6500,
  });
  const lesson6Text = `${updatedLessons[5].keyPoints.join(' ')} ${updatedLessons[5].sections.map((s) => s.body).join(' ')}`;
  assert.match(lesson6Text, /6,500/);
});

test('Comparison table, dashboard map, section tips, and 16 honest FAQs are complete', () => {
  assert.equal(SUPERVISOR_VS_PARTNER_COMPARISON.length >= 5, true);
  assert.equal(SUPERVISOR_DASHBOARD_MAP.length, 9);
  assert.ok(SUPERVISOR_SECTION_TIPS.overview);
  assert.ok(SUPERVISOR_SECTION_TIPS.wallet);
  assert.equal(SUPERVISOR_TRAINING_FAQS.length, 16);

  const faqText = SUPERVISOR_TRAINING_FAQS.map((f) => `${f.q} ${f.a}`).join('\n');
  assert.match(faqText, /لا يوجد راتب ثابت/);
  assert.match(faqText, /لا يوجد ربح مضمون/);
});

test('simulateSupervisorEarnings calculates direct delivered orders accurately and clamps negatives', () => {
  assert.deepEqual(
    simulateSupervisorEarnings({
      directPartners: 1,
      deliveredOrdersPerPartner: 10,
      commissionSupervisor: 5000,
    }),
    {
      directPartners: 1,
      deliveredOrdersPerPartner: 10,
      totalDeliveredOrders: 10,
      totalCommission: 50000,
    },
  );

  assert.deepEqual(
    simulateSupervisorEarnings({
      directPartners: 5,
      deliveredOrdersPerPartner: 10,
      commissionSupervisor: 5000,
    }),
    {
      directPartners: 5,
      deliveredOrdersPerPartner: 10,
      totalDeliveredOrders: 50,
      totalCommission: 250000,
    },
  );

  assert.deepEqual(
    simulateSupervisorEarnings({
      directPartners: -2,
      deliveredOrdersPerPartner: 4,
      commissionSupervisor: 5000,
    }),
    {
      directPartners: 0,
      deliveredOrdersPerPartner: 4,
      totalDeliveredOrders: 0,
      totalCommission: 0,
    },
  );
});

test('DEFAULT_TRAINING_MATERIALS includes both start_here and grow_team tracks', () => {
  const startHere = DEFAULT_TRAINING_MATERIALS.filter((m) => m.track === 'start_here');
  const growTeam = DEFAULT_TRAINING_MATERIALS.filter((m) => m.track === 'grow_team');
  assert.equal(startHere.length >= 2, true);
  assert.equal(growTeam.length >= 2, true);
});

test('computeTrainingProgressSummary and detectSupervisorTrainingUpdates work deterministically', () => {
  const lessonIds = buildSupervisorLessons(SAMPLE_PARAMS).map((l) => l.id);

  const emptySummary = computeTrainingProgressSummary(null, lessonIds.length, lessonIds);
  assert.equal(emptySummary.welcomeSeen, false);
  assert.equal(emptySummary.completedCount, 0);
  assert.equal(emptySummary.nextLessonId, 'lesson_1');

  const midSummary = computeTrainingProgressSummary(
    {
      uid: 'sup1',
      welcomeSeen: true,
      completedLessonIds: ['lesson_1', 'lesson_2', 'lesson_2', 'invalid_id'],
      seenCommissionSupervisor: 5000,
      seenTrainingVersion: 1,
      seenMaterialCount: 6,
    },
    lessonIds.length,
    lessonIds,
  );
  assert.equal(midSummary.welcomeSeen, true);
  assert.equal(midSummary.completedCount, 2);
  assert.equal(midSummary.percent, 20);
  assert.equal(midSummary.nextLessonId, 'lesson_3');
  assert.equal(midSummary.isAllCompleted, false);

  const noUpdates = detectSupervisorTrainingUpdates({
    progress: {
      uid: 'sup1',
      welcomeSeen: true,
      completedLessonIds: ['lesson_1'],
      seenCommissionSupervisor: 5000,
      seenTrainingVersion: 1,
      seenMaterialCount: 6,
    },
    currentCommissionSupervisor: 5000,
    currentTrainingVersion: 1,
    activeMaterialCount: 6,
  });
  assert.equal(noUpdates.hasUpdates, false);

  const withUpdates = detectSupervisorTrainingUpdates({
    progress: {
      uid: 'sup1',
      welcomeSeen: true,
      completedLessonIds: ['lesson_1'],
      seenCommissionSupervisor: 5000,
      seenTrainingVersion: 1,
      seenMaterialCount: 6,
    },
    currentCommissionSupervisor: 6000,
    currentTrainingVersion: 2,
    activeMaterialCount: 7,
  });
  assert.equal(withUpdates.hasUpdates, true);
  assert.equal(withUpdates.commissionChanged, true);
  assert.equal(withUpdates.trainingContentUpdated, true);
  assert.equal(withUpdates.messages.length, 2);
});

test('Smart Guided Advisor answers all 7 suggested questions and upholds honest policy rules', () => {
  assert.equal(SUPERVISOR_ADVISOR_SUGGESTIONS.length, 7);

  for (const question of SUPERVISOR_ADVISOR_SUGGESTIONS) {
    const reply = answerSupervisorAdvisorQuestion(question, SAMPLE_ADVISOR_CTX);
    assert.ok(reply.topic.length > 0);
    assert.ok(reply.answer.length > 10);
    assert.ok(reply.steps.length >= 2);
    assert.ok(reply.actions.length >= 1);
    assert.match(reply.policyNote, /بدون راتب ثابت/);
  }

  const salaryReply = answerSupervisorAdvisorQuestion('هل يوجد راتب ثابت أو ربح مضمون؟', SAMPLE_ADVISOR_CTX);
  assert.match(salaryReply.answer, /لا يوجد فيه راتب ثابت ولا ربح مضمون/);

  const inactiveReply = answerSupervisorAdvisorQuestion('ليش بعض المسوّقات سجلن وما بدأن؟', SAMPLE_ADVISOR_CTX);
  assert.match(inactiveReply.answer, /2 مسوّقة/);

  const linkReply = answerSupervisorAdvisorQuestion('شنو أكتب حتى أنشر رابط الاستقطاب؟', SAMPLE_ADVISOR_CTX);
  assert.match(linkReply.steps.join('\n'), /https:\/\/laserbeauty\.example\/join-team\?sup=SUP123/);
});
