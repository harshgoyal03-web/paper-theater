// Synthetic tests for dry-run retention rules & extension handling (zero DB mutations).
import assert from 'node:assert/strict';
import { evaluateRetention, evaluateOrderRetention, isIsoDate } from '../src/retention.js';

export function checkRetention() {
  const now = '2027-06-15T12:00:00Z';
  const fixtures = [
    // 1. Unconfirmed orders (30-day rule)
    { code: 'UNC-FRESH', status: 'new', published: 0, created_at: '2027-05-25 10:00:00' },
    { code: 'UNC-STALE', status: 'new', published: 0, created_at: '2027-04-01 10:00:00' },
    { code: 'UNC-ACTIVE', status: 'awaiting_payment', published: 0, created_at: '2027-04-01 10:00:00', updated_at: '2027-06-05 09:00:00' },
    { code: 'UNC-EXT', status: 'awaiting_approval', published: 0, created_at: '2027-04-01 10:00:00', details: JSON.stringify({ retainUntil: '2027-07-01' }) },

    // 2. Paid order accidentally left in cancelled/new status must NOT be treated as unconfirmed
    { code: 'PAID-SAFE', status: 'cancelled', published: 0, paid_at: '2027-04-01 10:00:00', event_date: '2027-08-01', created_at: '2027-04-01 09:00:00' },

    // 3. Published invitations (event_date + 30 days rule + multi-day endDate + openUntil extension)
    { code: 'LIVE-OPEN', status: 'delivered', published: 1, paid_at: '2027-05-01 10:00:00', event_date: '2027-05-20', created_at: '2027-05-01 10:00:00' },
    { code: 'LIVE-CLOSE', status: 'delivered', published: 1, paid_at: '2027-03-01 10:00:00', event_date: '2027-05-10', created_at: '2027-03-01 10:00:00' },
    { code: 'LIVE-MULTIDAY', status: 'delivered', published: 1, paid_at: '2027-03-01 10:00:00', event_date: '2027-05-10', details: JSON.stringify({ endDate: '2027-05-20' }), created_at: '2027-03-01 10:00:00' },
    { code: 'LIVE-EXT', status: 'delivered', published: 1, paid_at: '2027-02-01 10:00:00', event_date: '2027-04-01', details: JSON.stringify({ openUntil: '2027-08-01' }), created_at: '2027-02-01 10:00:00' },
    { code: 'LIVE-NODATE', status: 'paid', published: 1, paid_at: '2027-01-01 10:00:00', event_date: '', created_at: '2027-01-01 10:00:00' },

    // 4. Advance booking (>12 months quiet before future wedding) must NEVER be flagged for deletion
    { code: 'ADVANCE-2028', status: 'paid', published: 0, paid_at: '2026-03-01 10:00:00', event_date: '2028-02-14', created_at: '2026-03-01 10:00:00' },

    // 5. Still-published old event (>12m old) closes FIRST before ever becoming eligible for deletion
    { code: 'OLD-STILL-PUB', status: 'delivered', published: 1, paid_at: '2025-10-01 10:00:00', event_date: '2025-12-01', created_at: '2025-10-01 10:00:00' },

    // 6. Closed past events (12-month post-contact deletion rule + RSVP activity + retainUntil extension)
    { code: 'RET-DELETE', status: 'delivered', published: 0, paid_at: '2025-11-01 10:00:00', event_date: '2026-01-15', updated_at: '2026-02-20 10:00:00', created_at: '2025-11-01 10:00:00' },
    { code: 'RET-RSVP-RECENT', status: 'delivered', published: 0, paid_at: '2025-11-01 10:00:00', event_date: '2026-01-15', last_rsvp_at: '2026-10-01 10:00:00', created_at: '2025-11-01 10:00:00' },
    { code: 'RET-EXT', status: 'delivered', published: 0, paid_at: '2025-11-01 10:00:00', event_date: '2026-01-15', updated_at: '2026-02-20 10:00:00', details: JSON.stringify({ retainUntil: '2027-12-31' }), created_at: '2025-11-01 10:00:00' },
  ];

  const report = evaluateRetention(fixtures, { now });
  assert.deepEqual(report.deleteUnconfirmedDue.map((x) => x.code), ['UNC-STALE', 'UNC-ACTIVE']);
  assert.deepEqual(report.closeDue.map((x) => x.code), ['LIVE-CLOSE', 'OLD-STILL-PUB']);
  assert.deepEqual(report.deleteRetainedDue.map((x) => x.code), ['RET-DELETE', 'RET-RSVP-RECENT']);
  assert.deepEqual(report.extended.map((x) => x.code), ['UNC-EXT', 'LIVE-EXT', 'RET-EXT']);
  assert.deepEqual(report.needsDateReview.map((x) => x.code), ['LIVE-NODATE']);
  // Exact instants, including a leap year and the end of a calendar day in India.
  const old = { ...fixtures[12], updated_at: now, last_rsvp_at: now };
  const due = (order, at) => evaluateOrderRetention(order, Date.parse(at)).action;
  assert(!isIsoDate('2027-02-30') && !isIsoDate('2027-02-29') && isIsoDate('2028-02-29'));
  assert.equal(due(fixtures[1], '2027-05-01T09:59:59.999Z'), 'keep');
  assert.equal(due(fixtures[1], '2027-05-01T10:00:00Z'), 'delete_unconfirmed');
  assert.equal(due({ ...old, details: { lastContact: '2026-06-15' } }, now), 'keep');
  assert.equal(due({ ...old, details: { lastContact: '2026-06-15' } }, '2027-06-15T18:30:00Z'), 'delete_retained');
  const edited = { ...old, details: { clientActivityAt: '2027-05-10T10:00:00Z' } };
  assert.equal(due(edited, '2028-05-10T09:59:59Z'), 'keep');
  assert.equal(due(edited, '2028-05-10T10:00:00Z'), 'delete_retained');
  const leap = { ...old, details: { clientActivityAt: '2028-02-29T07:00:00Z' } };
  assert.equal(due(leap, '2029-02-28T07:00:00Z'), 'delete_retained');
  assert.equal(due({ ...old, details: { openUntil: '2028-01-01' } }, now), 'delete_retained');
  assert.equal(due({ ...old, published: 1, details: { retainUntil: '2028-01-01' } }, now), 'close_invitation');
  assert.equal(due({ ...old, event_date: '2027-02-30' }, now), 'needs_date_review');
  assert.equal(due({ ...old, details: { endDate: '2025-12-01' } }, now), 'needs_date_review');
  assert.equal(due(fixtures[6], '2027-06-09T18:29:59.999Z'), 'keep');
  assert.equal(due(fixtures[6], '2027-06-09T18:30:00Z'), 'close_invitation');
  console.log('Dry-run retention verified across', fixtures.length, 'lifecycles plus calendar and extension boundaries.');
}
