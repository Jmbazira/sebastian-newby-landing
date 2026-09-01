/**
 * Quiz answers -> GoHighLevel custom fields.
 *
 * Kept separate from the request handler so the translation can be unit tested
 * without a network call. Every value GHL receives is decided here.
 *
 * ⚠ GHL fails SILENTLY on a mismatch: an unrecognised key, or a dropdown value
 * whose spelling or casing differs, simply doesn't populate — no error. So the
 * strings below must match the GHL field configuration exactly. When the fields
 * are created, verify the keys as GHL displays them (it often prefixes them)
 * and update KEYS.
 */

/* ------------------------------------------------------------------ keys ---
   The custom field keys as configured in GHL. Change these, not the code
   below, if GHL reports different keys. */
export const KEYS = {
  capital: 'capital_available',
  capitalBand: 'capital_band',
  incomeBand: 'declared_income_band',
  readiness: 'readiness_score',
  btlEligible: 'btl_eligible',
  eligibilityDetail: 'eligibility_detail',
  hasDeal: 'has_deal',
  dealDetail: 'deal_detail',
  qualifierResult: 'qualifier_result',
  readinessBand: 'readiness_band',
  personaType: 'persona_type',
  outcome: 'npf_outcome',
  rule: 'npf_rule',
  timeline: 'timeline_band',
  want: 'primary_need'
};

/* --------------------------------------------------------------- capital ---
   The quiz captures a BAND, not a figure. Two fields are sent:
   - capital_available: the band's floor, because the GHL field is Monetary and
     a number is needed for filtering and comparison.
   - capital_band: the honest label. Prefer this one in team notifications —
     "£50,000+" rather than "£50000", which is what a HIGH lead with £2m would
     otherwise appear as. */
const CAPITAL_FLOOR = { HIGH: 50000, MID: 30000, LOW: 10000, NONE: 0 };
const CAPITAL_LABEL = {
  HIGH: '£50,000+',
  MID: '£30,000-£49,999',
  LOW: '£10,000-£29,999',
  NONE: 'Under £10,000'
};

/* ---------------------------------------------------------------- income ---
   There is no income figure to send — the quiz asks a banded question. These
   labels are intended for a DROPDOWN field, so its choices must match exactly.
   `declared_income` (Monetary) is deliberately NOT sent: a text value would
   fail silently against a Monetary field. */
const INCOME_LABEL = {
  INCOME_OK: '£25,000+ or self-employed 2+ years',
  INCOME_LOW: 'Under £25,000',
  INCOME_FLAG: 'Self-employed, under 2 years'
};

/* ----------------------------------------------------------- eligibility ---
   The GHL field is Yes/No but the quiz has four states. "Not sure" is neither,
   so btl_eligible is LEFT BLANK for it rather than recorded as a false "No" —
   a lead who is merely unsure should not look ineligible. The full answer
   always goes to eligibility_detail. */
const ELIGIBLE_YESNO = {
  ELIG_STRONG: 'Yes',
  ELIG_OK: 'Yes',
  ELIG_FLAG: 'No'
  // ELIG_UNKNOWN intentionally absent
};
const ELIGIBLE_LABEL = {
  ELIG_STRONG: 'Owns a home or BTL, no adverse credit',
  ELIG_OK: 'Renting, no adverse credit',
  ELIG_FLAG: 'Some adverse credit',
  ELIG_UNKNOWN: 'Not sure'
};

/* ------------------------------------------------------------------ deal --- */
const DEAL_YESNO = {
  DEAL_LIVE: 'Yes',
  DEAL_SOFT: 'Yes',
  DEAL_NONE_DIFY: 'No',
  DEAL_NONE_DIWY: 'No'
};
const DEAL_LABEL = {
  DEAL_LIVE: 'Offer in or agreed',
  DEAL_SOFT: 'Found one, not offered yet',
  DEAL_NONE_DIFY: 'No - wants deals brought to them',
  DEAL_NONE_DIWY: 'No - wants to learn sourcing'
};

const TIMELINE_LABEL = {
  T_NOW: 'Ready now',
  T_SOON: 'Next 1-3 months',
  T_LATER: '3-6 months',
  T_COLD: 'Just researching'
};

const WANT_LABEL = {
  WANT_EXEC: 'Structure and finance a deal I bring',
  WANT_PIPELINE: 'Deals brought to me, pre-assessed',
  WANT_REVIEW: 'A verdict on one specific deal',
  WANT_SOURCING: 'Learning to find and package deals'
};

/* ----------------------------------------------------------- persona type ---
   NOT derived from the quiz. The quiz's persona question captures investment
   stance (funded / unfunded / sourcer / learner); persona_type in the GHL spec
   is a TRAFFIC SOURCE taxonomy, so it comes from UTM parameters instead.

   ⚠ These rules are an assumption, not client-supplied. Confirm which campaigns
   map to which persona and edit this table. */
const SOCIAL_SOURCES = ['facebook', 'fb', 'instagram', 'ig', 'tiktok', 'youtube',
                        'linkedin', 'twitter', 'x'];
const COMMUNITY_SOURCES = ['community', 'skool', 'circle', 'whatsapp', 'telegram',
                           'discord', 'slack'];

export function personaFromTraffic(utm = {}) {
  const source = String(utm.utm_source || '').toLowerCase().trim();
  const medium = String(utm.utm_medium || '').toLowerCase().trim();

  if (medium === 'referral' || source === 'referral' || medium === 'affiliate') {
    return 'Referred Investor';
  }
  if (SOCIAL_SOURCES.includes(source) || medium === 'social' || medium === 'paid_social') {
    return 'Social Media Discoverer';
  }
  if (COMMUNITY_SOURCES.includes(source) || medium === 'community') {
    return 'Community Member';
  }
  return 'Results Seeker';   // direct, organic, paid search, email, anything else
}

/* --------------------------------------------------------------- validate ---
   Mirrors the GHL webhook trigger's required fields. Returning the reasons
   rather than throwing lets the handler answer with something useful. */
export function validate(lead = {}) {
  const missing = [];
  const email = String(lead.email || '').trim();
  const phone = String(lead.phone || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) missing.push('email');
  /* Phone is optional: the waitlist form does not ask for one, and GHL can
     dedupe on email alone. When one IS supplied it still has to be real,
     so a typo fails here rather than silently reaching the CRM. */
  if (phone && phone.replace(/\D/g, '').length < 10) missing.push('phone');
  if (typeof lead.qualified !== 'boolean') missing.push('qualified');

  return { ok: missing.length === 0, missing };
}

/* ------------------------------------------------------------------- map --- */
function splitName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  return { first: parts.shift() || '', last: parts.join(' ') };
}

/** Build the payload POSTed to the GHL inbound webhook. */
export function toGhlPayload(lead = {}) {
  const a = lead.answers || {};
  const { first, last } = splitName(lead.name);
  const out = {
    first_name: first,
    last_name: last,
    email: String(lead.email || '').trim(),
    phone: String(lead.phone || '').trim()
  };

  const set = (key, value) => {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  };

  /* Gating field. Everything that is not A or B is "Not Ready" per the Fit
     Call build spec — but npf_outcome is sent alongside so workflows can tell
     a capital-rich outcome C apart from a genuine outcome E waitlist.

     readiness_band is the field the workflows branch on. The exact strings
     matter: GHL compares them literally and fails silently on a mismatch, so
     "Ready" / "Not Ready" must match the account's field configuration
     character for character. */
  set(KEYS.readinessBand, lead.qualified ? 'Ready' : 'Not Ready');

  /* DEPRECATED — the previous taxonomy, kept only while the old
     "Qualified Lead Intake" workflow is still published. Delete this line
     (and KEYS.qualifierResult) once workflow 01 is live and the old intake
     workflow has been removed. Two names for one state is what the spec
     blames for the previous failed build; this is a migration window, not a
     permanent arrangement. */
  set(KEYS.qualifierResult, lead.qualified ? 'Qualified' : 'Waitlist');
  set(KEYS.outcome, lead.outcome);
  set(KEYS.rule, lead.ruleFired);
  if (typeof lead.readiness === 'number') set(KEYS.readiness, lead.readiness);

  if (a.capital) {
    set(KEYS.capital, CAPITAL_FLOOR[a.capital]);
    set(KEYS.capitalBand, CAPITAL_LABEL[a.capital]);
  }
  if (a.income) set(KEYS.incomeBand, INCOME_LABEL[a.income]);
  if (a.eligibility) {
    set(KEYS.btlEligible, ELIGIBLE_YESNO[a.eligibility]);   // blank if unsure
    set(KEYS.eligibilityDetail, ELIGIBLE_LABEL[a.eligibility]);
  }
  if (a.deal) {
    set(KEYS.hasDeal, DEAL_YESNO[a.deal]);
    set(KEYS.dealDetail, DEAL_LABEL[a.deal]);
  }
  if (a.timeline) set(KEYS.timeline, TIMELINE_LABEL[a.timeline]);
  if (a.want) set(KEYS.want, WANT_LABEL[a.want]);

  set(KEYS.personaType, personaFromTraffic(lead.utm));

  /* Attribution, passed straight through for reporting. */
  const utm = lead.utm || {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((k) => {
    set(k, utm[k]);
  });

  return out;
}
