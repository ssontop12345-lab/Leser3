import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfficialKnowledgeBundle,
  KNOWLEDGE_SOURCE_METADATA,
  queryKnowledgeTopics,
} from './knowledgeBase';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PRIVATE_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../data/defaults';

test('buildOfficialKnowledgeBundle reflects official LASER BEAUTY 3.0 pricing, usage, and dynamic overrides', () => {
  const defaultBundle = buildOfficialKnowledgeBundle();
  assert.equal(defaultBundle.brandName, 'LASER BEAUTY 3.0');
  assert.equal(defaultBundle.pricing.price, 50000);
  assert.equal(defaultBundle.pricing.shippingBaghdad, 3000);
  assert.equal(defaultBundle.pricing.shippingProvinces, 5000);
  assert.equal(defaultBundle.pricing.baghdadSingleUnitTotal, 53000);
  assert.equal(defaultBundle.pricing.provincesSingleUnitTotal, 55000);
  assert.equal(defaultBundle.usageGuide.beforeSteps.length, 8);
  assert.equal(defaultBundle.usageGuide.duringSteps.length, 8);
  assert.equal(defaultBundle.usageGuide.afterSteps.length, 4);

  const customBundle = buildOfficialKnowledgeBundle(
    {
      ...DEFAULT_PUBLIC_SETTINGS,
      price: 55000,
      shippingBaghdad: 4000,
      shippingProvinces: 6000,
      specs: {
        ...DEFAULT_PUBLIC_SETTINGS.specs,
        flashCount: '500,000 ومضة',
      },
    },
    {
      ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
      commissionPersonal: 8000,
      pointsPerOrder: 3,
    },
  );
  assert.equal(customBundle.pricing.baghdadSingleUnitTotal, 59000);
  assert.equal(customBundle.pricing.provincesSingleUnitTotal, 61000);
  assert.equal(customBundle.commissionsAndRewards.commissionPersonal, 8000);
  assert.equal(customBundle.commissionsAndRewards.pointsPerOrder, 3);
  assert.ok(
    customBundle.productFacts.confirmedSpecs.some(
      (s) => s.key === 'flashCount' && s.value === '500,000 ومضة',
    ),
  );
  assert.ok(!customBundle.productFacts.unconfirmedSpecLabels.includes('عدد الومضات'));
  assert.ok(customBundle.productFacts.unconfirmedSpecLabels.includes('مستويات الطاقة'));
});

test('Knowledge base enforces compliance rules and never exposes wholesale internalCost', () => {
  const bundle = buildOfficialKnowledgeBundle(
    DEFAULT_PUBLIC_SETTINGS,
    DEFAULT_PARTNER_PROGRAM_SETTINGS,
  );
  const serialized = JSON.stringify(bundle);
  assert.ok(!serialized.includes('internalCost'));
  assert.ok(!serialized.includes(String(DEFAULT_PRIVATE_SETTINGS.internalCost)));
  assert.ok(KNOWLEDGE_SOURCE_METADATA.excludesSensitiveFields.includes('privateSettings.internalCost'));

  const complianceIds = bundle.complianceRules.map((r) => r.id);
  assert.ok(complianceIds.includes('ipl_realistic_framing'));
  assert.ok(complianceIds.includes('no_100_percent_guarantees'));
  assert.ok(complianceIds.includes('no_invented_specs'));
  assert.ok(complianceIds.includes('commission_and_payout_honesty'));

  // All reply guidance links straight to existing Marketing Library quick-replies tab
  assert.equal(bundle.replyGuidance.length, 4);
  for (const entry of bundle.replyGuidance) {
    assert.equal(entry.libraryCategory, 'reply');
    assert.equal(entry.targetRoute, '/partner/marketing?category=reply');
  }
});

test('queryKnowledgeTopics filters deterministically by domain, keyword, and role scope', () => {
  const bundle = buildOfficialKnowledgeBundle();
  const pricingTopics = queryKnowledgeTopics(bundle, { domain: 'pricing_delivery' });
  assert.equal(pricingTopics.length, 1);
  assert.equal(pricingTopics[0].id, 'topic_pricing_delivery');

  const partnerSearch = queryKnowledgeTopics(bundle, {
    role: 'partner',
    keyword: 'ماستر كارد',
  });
  assert.ok(partnerSearch.some((t) => t.id === 'topic_partner_commissions'));

  const guestTopics = queryKnowledgeTopics(bundle, { role: 'guest' });
  assert.ok(guestTopics.every((t) => t.audience !== 'supervisor'));
});
