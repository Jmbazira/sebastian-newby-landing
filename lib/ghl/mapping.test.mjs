/**
 * Tests for the GHL field mapping.
 *
 * Run: node --test lib/ghl/mapping.test.mjs
 *
 * These exist because GHL fails silently on a mismatch. A wrong dropdown string
 * doesn't error — the field just stays empty — so the only way to catch it is
 * to assert the exact strings here and compare them against the GHL config.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGhlPayload, personaFromTraffic, validate, KEYS } from './mapping.js';

const base = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  phone: '07700 900123',
  qualified: true,
  outcome: 'A',
  ruleFired: 'R4',
  readiness: 87,
  answers: {
    persona: 'INVESTOR_FUNDED',
    capital: 'HIGH',
    income: 'INCOME_OK',
    eligibility: 'ELIG_STRONG',
    deal: 'DEAL_LIVE',
    timeline: 'T_NOW',
    want: 'WANT_EXEC'
  }
};
const lead = (over = {}) => ({ ...base, ...over });

/* ------------------------------------------------------------- identity --- */

test('splits a full name into first and last for GHL', () => {
  const p = toGhlPayload(lead());
  assert.equal(p.first_name, 'Jane');
  assert.equal(p.last_name, 'Doe');
});

test('a single-word name leaves last_name empty rather than duplicating', () => {
  const p = toGhlPayload(lead({ name: 'Cher' }));
  assert.equal(p.first_name, 'Cher');
  assert.equal(p.last_name, '');
});

test('a three-part name keeps the remainder together', () => {
  const p = toGhlPayload(lead({ name: 'Jane Mary Doe' }));
  assert.equal(p.first_name, 'Jane');
  assert.equal(p.last_name, 'Mary Doe');
});

/* --------------------------------------------------------------- gating --- */

test('qualified sends "Qualified", anything else sends "Waitlist"', () => {
  assert.equal(toGhlPayload(lead({ qualified: true }))[KEYS.qualifierResult], 'Qualified');
  assert.equal(toGhlPayload(lead({ qualified: false }))[KEYS.qualifierResult], 'Waitlist');
});

test('npf_outcome is sent so outcome C can be told apart from a real waitlist', () => {
  const c = toGhlPayload(lead({ qualified: false, outcome: 'C', ruleFired: 'R6' }));
  const e = toGhlPayload(lead({ qualified: false, outcome: 'E', ruleFired: 'R11' }));
  assert.equal(c[KEYS.qualifierResult], 'Waitlist');
  assert.equal(e[KEYS.qualifierResult], 'Waitlist');
  assert.equal(c[KEYS.outcome], 'C');   // the distinction the workflows need
  assert.equal(e[KEYS.outcome], 'E');
});

/* -------------------------------------------------------------- capital --- */

test('capital sends both a number for filtering and an honest label', () => {
  const p = toGhlPayload(lead({ answers: { ...base.answers, capital: 'HIGH' } }));
  assert.equal(p[KEYS.capital], 50000);
  assert.equal(p[KEYS.capitalBand], '£50,000+');
});

test('every capital band maps', () => {
  const expected = {
    HIGH: [50000, '£50,000+'],
    MID:  [30000, '£30,000-£49,999'],
    LOW:  [10000, '£10,000-£29,999'],
    NONE: [0,     'Under £10,000']
  };
  for (const [band, [num, label]] of Object.entries(expected)) {
    const p = toGhlPayload(lead({ answers: { ...base.answers, capital: band } }));
    assert.equal(p[KEYS.capitalBand], label, band);
    // NONE maps to 0, which must survive the empty-value filter
    if (band === 'NONE') assert.equal(p[KEYS.capital], 0);
    else assert.equal(p[KEYS.capital], num, band);
  }
});

/* --------------------------------------------------------------- income --- */

test('declared_income (monetary) is never sent — there is no figure to send', () => {
  const p = toGhlPayload(lead());
  assert.equal(p.declared_income, undefined,
    'sending text to a Monetary field would fail silently in GHL');
  assert.equal(p[KEYS.incomeBand], '£25,000+ or self-employed 2+ years');
});

test('all three income states map to a band label', () => {
  for (const [v, label] of Object.entries({
    INCOME_OK: '£25,000+ or self-employed 2+ years',
    INCOME_LOW: 'Under £25,000',
    INCOME_FLAG: 'Self-employed, under 2 years'
  })) {
    const p = toGhlPayload(lead({ answers: { ...base.answers, income: v } }));
    assert.equal(p[KEYS.incomeBand], label, v);
  }
});

/* ---------------------------------------------------------- eligibility --- */

test('"Not sure" leaves btl_eligible blank instead of recording a false No', () => {
  const p = toGhlPayload(lead({ answers: { ...base.answers, eligibility: 'ELIG_UNKNOWN' } }));
  assert.equal(p[KEYS.btlEligible], undefined,
    'an unsure lead must not look ineligible');
  assert.equal(p[KEYS.eligibilityDetail], 'Not sure');
});

test('clean credit is Yes, adverse credit is No', () => {
  const yes = ['ELIG_STRONG', 'ELIG_OK'];
  const no  = ['ELIG_FLAG'];
  yes.forEach((v) => assert.equal(
    toGhlPayload(lead({ answers: { ...base.answers, eligibility: v } }))[KEYS.btlEligible], 'Yes', v));
  no.forEach((v) => assert.equal(
    toGhlPayload(lead({ answers: { ...base.answers, eligibility: v } }))[KEYS.btlEligible], 'No', v));
});

/* ----------------------------------------------------------------- deal --- */

test('has_deal is Yes only when a deal actually exists', () => {
  const map = {
    DEAL_LIVE: 'Yes', DEAL_SOFT: 'Yes',
    DEAL_NONE_DIFY: 'No', DEAL_NONE_DIWY: 'No'
  };
  for (const [v, want] of Object.entries(map)) {
    const p = toGhlPayload(lead({ answers: { ...base.answers, deal: v } }));
    assert.equal(p[KEYS.hasDeal], want, v);
    assert.ok(p[KEYS.dealDetail], 'detail should always be populated');
  }
});

/* ---------------------------------------------------------- persona type --- */

test('persona_type comes from traffic source, not the quiz', () => {
  assert.equal(personaFromTraffic({ utm_medium: 'referral' }), 'Referred Investor');
  assert.equal(personaFromTraffic({ utm_source: 'instagram' }), 'Social Media Discoverer');
  assert.equal(personaFromTraffic({ utm_source: 'facebook', utm_medium: 'cpc' }), 'Social Media Discoverer');
  assert.equal(personaFromTraffic({ utm_source: 'skool' }), 'Community Member');
  assert.equal(personaFromTraffic({ utm_source: 'google', utm_medium: 'cpc' }), 'Results Seeker');
  assert.equal(personaFromTraffic({}), 'Results Seeker');
});

test('persona_type is case and whitespace tolerant', () => {
  assert.equal(personaFromTraffic({ utm_source: '  Instagram ' }), 'Social Media Discoverer');
  assert.equal(personaFromTraffic({ utm_medium: 'REFERRAL' }), 'Referred Investor');
});

test('the four persona values are exactly the GHL dropdown choices', () => {
  const allowed = ['Referred Investor', 'Social Media Discoverer',
                   'Community Member', 'Results Seeker'];
  const samples = [{}, { utm_medium: 'referral' }, { utm_source: 'tiktok' },
                   { utm_source: 'community' }, { utm_source: 'anything-else' }];
  samples.forEach((s) => assert.ok(allowed.includes(personaFromTraffic(s)),
    'unexpected persona: ' + personaFromTraffic(s)));
});

/* ------------------------------------------------------------ attribution --- */

test('utm parameters pass through for reporting', () => {
  const p = toGhlPayload(lead({ utm: { utm_source: 'instagram', utm_campaign: 'brr-aug' } }));
  assert.equal(p.utm_source, 'instagram');
  assert.equal(p.utm_campaign, 'brr-aug');
});

/* -------------------------------------------------------------- validate --- */

test('validate mirrors the GHL trigger requirements', () => {
  assert.equal(validate(lead()).ok, true);
  assert.deepEqual(validate(lead({ email: '' })).missing, ['email']);
  assert.deepEqual(validate(lead({ qualified: undefined })).missing, ['qualified']);
  assert.equal(validate({}).missing.length, 2, 'email and qualified are the required pair');
});

test('phone is optional, but a supplied one must be real', () => {
  /* The waitlist form asks for name and email only — GHL dedupes on email,
     so a lead without a phone still has to reach the CRM. */
  assert.equal(validate(lead({ phone: '' })).ok, true, 'absent phone is fine');
  assert.equal(validate(lead({ phone: undefined })).ok, true);

  /* A typo is not the same as an omission: it fails here rather than
     arriving in GHL as an unusable number. */
  assert.deepEqual(validate(lead({ phone: '123' })).missing, ['phone']);
});

test('a sourcer payload maps without the skipped questions', () => {
  const p = toGhlPayload({
    name: 'Sam Sourcer', email: 's@example.com', phone: '07700 900456',
    qualified: false, outcome: 'D', ruleFired: 'R1', readiness: 0,
    answers: { persona: 'SOURCER', deal: 'DEAL_NONE_DIFY', timeline: 'T_NOW', want: 'WANT_PIPELINE' }
  });
  assert.equal(p[KEYS.outcome], 'D');
  assert.equal(p[KEYS.capital], undefined, 'skipped questions must not send blanks');
  assert.equal(p[KEYS.incomeBand], undefined);
  assert.equal(p[KEYS.btlEligible], undefined);
  assert.equal(p[KEYS.hasDeal], 'No');
});

test('no undefined or empty values are ever sent', () => {
  const p = toGhlPayload({ name: '', email: 'x@y.co', phone: '07700900123', qualified: false });
  Object.entries(p).forEach(([k, v]) => {
    if (k === 'first_name' || k === 'last_name') return;   // may legitimately be ''
    assert.notEqual(v, undefined, k);
    assert.notEqual(v, '', k);
  });
});
