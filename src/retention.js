// Dry-run evaluation of privacy/terms retention windows (src/i18n/en.js).
// Never mutates or deletes records; callers inspect the report and honour extensions.

const DAY_MS = 24 * 60 * 60 * 1000;
const UNCONFIRMED_DAYS = 30;
const POST_EVENT_OPEN_DAYS = 30;
const IST_OFFSET = 330 * 60_000;
const UNCONFIRMED_STATUSES = new Set(['new', 'awaiting_approval', 'awaiting_payment', 'cancelled']);

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export const optionalDate = v => v === undefined || v === '' || isIsoDate(v);
export const todayIst = () => new Date(Date.now() + IST_OFFSET).toISOString().slice(0, 10);

function parseStamp(v) {
  if (typeof v !== 'string' || !isIsoDate(v.slice(0, 10))) return null;
  if (v.length === 10) return endOfDayIst(v);
  // Postgres stores UTC text without a zone. Other timestamps include their zone.
  const time = Date.parse(v.includes(' ') ? v.replace(' ', 'T') + 'Z' : v);
  return Number.isFinite(time) ? time : null;
}

// Keep the local time of contact and clamp leap day to February 28 next year.
function anniversaryIst(ms) {
  const date = new Date(ms + IST_OFFSET);
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.getTime() - IST_OFFSET;
}

function addIsoDays(isoDate, days) {
  const d = new Date(Date.parse(isoDate + 'T00:00:00Z') + days * DAY_MS);
  return d.toISOString().slice(0, 10);
}

// Deadlines give the full calendar day in Asia/Kolkata (UTC+05:30).
const endOfDayIst = (isoDate) => Date.parse(isoDate + 'T23:59:59.999+05:30');

function parseDetails(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}

function latestStamp(values) {
  let max = null;
  for (const v of values) {
    const t = parseStamp(v);
    if (t !== null && (max === null || t > max)) max = t;
  }
  return max;
}

export function evaluateOrderRetention(order, nowMs = Date.now()) {
  const det = parseDetails(order.details);
  const startDate = order.event_date || '';
  const endDate = det.endDate || startDate;
  const openExt = det.openUntil || '';
  const retainExt = det.retainUntil || '';
  if (![startDate, det.endDate, det.lastContact, det.openUntil, det.retainUntil].every(optionalDate)
      || (det.endDate && (!startDate || endDate < startDate))) {
    return { action: 'needs_date_review', reason: 'invalid_date' };
  }
  const isConfirmed = Boolean(order.paid_at) || ['paid', 'in_progress', 'delivered'].includes(order.status);
  const isUnconfirmed = !isConfirmed && !order.published && UNCONFIRMED_STATUSES.has(order.status || 'new');

  // Unconfirmed orders use the original submission date, even after internal edits.
  if (isUnconfirmed) {
    const created = parseStamp(order.created_at);
    if (created === null) return { action: 'needs_date_review', reason: 'missing_timestamp' };
    const ageDays = Math.floor((nowMs - created) / DAY_MS);
    if (nowMs < created + UNCONFIRMED_DAYS * DAY_MS) {
      return { action: 'keep', reason: 'within_30d_unconfirmed_window', ageDays };
    }
    if (retainExt && nowMs <= endOfDayIst(retainExt)) {
      return { action: 'extended', reason: 'unconfirmed_extension_active', until: retainExt, ageDays };
    }
    return { action: 'delete_unconfirmed', reason: 'unconfirmed_inactive_over_30d', ageDays };
  }

  // 2. Confirmed or published orders without an event date are never auto-closed or auto-deleted.
  if (!endDate) {
    return { action: 'needs_date_review', reason: 'missing_event_date' };
  }

  const baseCloseDate = addIsoDays(endDate, POST_EVENT_OPEN_DAYS);
  const effectiveCloseDate = openExt > baseCloseDate ? openExt : baseCloseDate;
  const closeDeadlineMs = endOfDayIst(effectiveCloseDate);

  // 3. Published invitations: stay online through event end + 30 days (or openUntil).
  if (order.published) {
    if (nowMs <= closeDeadlineMs) {
      if (openExt && openExt > baseCloseDate && nowMs > endOfDayIst(baseCloseDate)) {
        return { action: 'extended', reason: 'open_extension_active', until: effectiveCloseDate };
      }
      return { action: 'keep', reason: 'within_open_window', closeDate: effectiveCloseDate };
    }
    return { action: 'close_invitation', reason: 'past_post_event_window', closeDate: effectiveCloseDate };
  }

  // Client actions and explicit contact count. Guest replies and admin saves do not.
  const lastContactMs = latestStamp([
    order.created_at, order.approved_at, order.paid_at, det.clientActivityAt, det.lastContact,
  ]);
  if (nowMs <= endOfDayIst(baseCloseDate)) {
    return { action: 'keep', reason: 'event_window_active', closeDate: baseCloseDate };
  }
  if (lastContactMs === null) return { action: 'needs_date_review', reason: 'missing_timestamp' };
  const inactiveDays = Math.floor((nowMs - lastContactMs) / DAY_MS);
  if (nowMs < anniversaryIst(lastContactMs)) {
    return { action: 'keep', reason: 'within_12m_last_contact', inactiveDays };
  }
  if (retainExt && nowMs <= endOfDayIst(retainExt)) {
    return { action: 'extended', reason: 'retention_extension_active', until: retainExt, inactiveDays };
  }
  return { action: 'delete_retained', reason: 'closed_and_inactive_over_12m', inactiveDays, closeDate: baseCloseDate };
}

export function evaluateRetention(orders, { now = Date.now(), report } = {}) {
  const nowMs = typeof now === 'number' ? now : parseStamp(String(now)) ?? Date.now();
  report ??= {
    evaluatedAt: new Date(nowMs).toISOString(),
    total: 0,
    closeDue: [],
    deleteUnconfirmedDue: [],
    deleteRetainedDue: [],
    extended: [],
    needsDateReview: [],
  };
  report.total += orders.length;
  for (const o of orders) {
    const res = evaluateOrderRetention(o, nowMs);
    const item = { code: o.code, status: o.status, eventDate: o.event_date || '', ...res };
    if (res.action === 'close_invitation') report.closeDue.push(item);
    else if (res.action === 'delete_unconfirmed') report.deleteUnconfirmedDue.push(item);
    else if (res.action === 'delete_retained') report.deleteRetainedDue.push(item);
    else if (res.action === 'extended') report.extended.push(item);
    else if (res.action === 'needs_date_review') report.needsDateReview.push(item);
  }
  return report;
}
