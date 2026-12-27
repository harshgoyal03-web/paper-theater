import { timingSafeEqual } from 'node:crypto';
import { config, money } from './config.js';
import { translator, fill } from './i18n/index.js';
import { projects, studio } from './studio.js';
import { waLink } from './whatsapp.js';

export const clip = (v, n = 200) => String(v ?? '').trim().slice(0, n);

export const baseUrl = (req) => config.publicUrl || `${req.protocol}://${req.get('host')}`;

export const csvCell = (v) => {
  const s = String(v ?? '');
  const safe = /^(?:[\t\r\n]|\s*[=+\-@])/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function safeEq(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export const VALID_STATUSES = [
  'new', 'awaiting_approval', 'awaiting_payment',
  'paid', 'in_progress', 'delivered', 'cancelled',
];

export const safeBackQuery = (v) => {
  const m = String(v || '').match(/^\?status=([a-z_]+)$/);
  return m && VALID_STATUSES.includes(m[1]) ? `?status=${m[1]}` : '';
};

export function createRateLimit({ windowMs, max, onLimit }) {
  const hits = new Map();
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, Math.min(windowMs, 5 * 60 * 1000));
  sweep.unref?.();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry && hits.size >= 20000) return res.set('Retry-After', '60').sendStatus(429);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    if (entry.count > max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retrySec));
      if (onLimit) return onLimit(res);
      if (req.path.startsWith('/api/')) {
        return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      }
      return res.status(429).render('admin/login', {
        error: `Too many sign-in attempts. Please wait ${Math.ceil(retrySec / 60)} minute(s) and try again.`,
      });
    }
    next();
  };
}

export function locals(req, res, lang) {
  const t = translator(lang);
  const rest = req.path.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/';
  const origin = baseUrl(req);
  const absUrl = (p = '/') => `${origin}${p.startsWith('/') ? p : '/' + p}`;
  const canonicalPath = req.path.startsWith(`/${lang}/`) || req.path === `/${lang}` ? req.path : `/${lang}${rest}`;
  Object.assign(res.locals, {
    lang, t, config: { ...config, admin: undefined }, money, projects, studio: studio[lang], waLink, fill, query: req.query || {},
    selectedPlan: ['opening', 'invitation', 'custom'].includes(req.query.package) ? req.query.package : 'invitation',
    dir: config.rtl.includes(lang) ? 'rtl' : 'ltr',
    u: (p = '/') => `/${lang}${p}`,
    altPath: (l) => `/${l}${rest}`,
    absUrl,
    canonicalUrl: absUrl(canonicalPath),
    ogImageUrl: absUrl('/img/paper-theater.png?v=walnut1'),
    path: req.path,
    wa: (key, extra) => waLink(t(`wa.${key}`, extra)),
  });
  return t;
}

export function orderMessage(t, o, d) {
  const pkgName = t(`packages.${o.package}.name`);
  return t('wa.order', {
    code: o.code,
    design: d ? d.name : t('order.customTitle'),
    package: pkgName,
    notes: [
      o.opening_colour && 'Opening colour: ' + o.opening_colour,
      o.brief && 'Requested changes: ' + o.brief,
      o.rsvp && 'Guest replies included',
    ].filter(Boolean).map((line) => '\n' + line).join(''),
    names: [o.name_a, o.name_b].filter(Boolean).join(' & ') + (o.age ? ` (${o.age})` : ''),
    date: o.event_date || '—',
    total: money(o.total),
  });
}

export function sampleInvitation(t, d) {
  const wedding = d.occ === 'wedding';
  const date = new Date(Date.now() + 1000 * 60 * 60 * 24 * 120);
  const iso = date.toISOString().slice(0, 10);
  const prog = t(wedding ? 'invite.sampleProgramme' : 'invite.sampleBirthdayProgramme');
  return {
    occ: d.occ, a: d.sample.a, b: d.sample.b || '', age: d.sample.age || '',
    date: iso, time: wedding ? '16:00' : '19:00',
    venueName: t('invite.sampleVenue').split(',')[0], venueAddress: t('invite.sampleVenue'), mapLink: '',
    message: t('invite.sampleMessage'),
    programme: prog.map(([title, time, details]) => ({ title, time, details })),
    dress: t('invite.sampleDress'), gifts: '', children: '', photos: '', contactName: '', contactPhone: '',
    faq: [], rsvp: true,
    questionnaire: { companion: true, children: true, meal: 'Meat, Fish, Vegetarian', drink: '', replyBy: '' },
    music: 'template', musicUrl: '', calendarUrl: '',
  };
}

export function orderInvitation(t, o, d) {
  const det = o.details || {};
  return {
    occ: d ? d.occ : det.occ || 'wedding',
    a: o.name_a, b: o.name_b, age: o.age, date: o.event_date, time: det.time || '',
    venueName: det.venueName || '', venueAddress: det.venueAddress || '', mapLink: det.mapLink || '',
    message: det.message || '', programme: det.programme || [],
    dress: det.dress || '', gifts: det.gifts || '', children: det.children || '', photos: det.photos || '',
    contactName: det.contactName || '', contactPhone: det.contactPhone || '',
    faq: (det.faq || '').split('\n').map((l) => l.split('|')).filter((p) => p.length >= 2 && p[0].trim()).slice(0, 8).map(([q, ...a]) => ({ q: q.trim(), a: a.join('|').trim() })),
    rsvp: !!o.rsvp, questionnaire: det.questionnaire || {},
    music: det.music || 'template', musicUrl: det.musicUrl || '',
    calendarUrl: o.event_date ? `/i/${o.code}/calendar.ics` : '',
  };
}

const icsDate = (date, time) => `${date.replace(/-/g, '')}T${(time || '12:00').replace(':', '')}00`;
const addHours = (time, h) => {
  const [hh, mm] = time.split(':').map(Number);
  return `${String(Math.min(23, hh + h)).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}`;
};
const icsEsc = (s) => String(s || '').replace(/[\\;,]/g, (m) => '\\' + m).replace(/\r\n?|\n/g, '\\n');

export function buildIcs(o) {
  const t = translator(o.lang || 'en');
  const det = o.details || {};
  const timeOk = /^\d{2}:\d{2}$/.test(det.time || '') ? det.time : '12:00';
  const endDateOk = /^\d{4}-\d{2}-\d{2}$/.test(det.endDate || '') ? det.endDate : o.event_date;
  const endTimeOk = /^\d{2}:\d{2}$/.test(det.endTime || '') ? det.endTime : addHours(timeOk, 4);
  const start = icsDate(o.event_date, timeOk);
  const end = icsDate(endDateOk, endTimeOk);
  const title = o.name_b ? `${o.name_a} & ${o.name_b}` : `${o.name_a}`;
  const tz = config.timezone || 'Asia/Kolkata';
  const isIst = tz === 'Asia/Kolkata';
  const dtPrefix = isIst ? `;TZID=${tz}` : '';
  const vtimezone = isIst ? [
    'BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD',
    'DTSTART:19700101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'TZNAME:IST',
    'END:STANDARD', 'END:VTIMEZONE',
  ] : [];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsEsc(config.brand.name)}//Invitation//EN`,
    `X-WR-TIMEZONE:${tz}`, ...vtimezone, 'BEGIN:VEVENT',
    `UID:${o.code}@papertheater`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART${dtPrefix}:${start}`, `DTEND${dtPrefix}:${end}`, `SUMMARY:${icsEsc(title)}`,
    `LOCATION:${icsEsc([det.venueName, det.venueAddress].filter(Boolean).join(', '))}`,
    `DESCRIPTION:${icsEsc(t('invite.invited'))}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

