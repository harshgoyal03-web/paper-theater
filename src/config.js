// ─────────────────────────────────────────────────────────────
//  Paper Theater (PT) — site configuration
//  Everything a non-developer may want to change lives here
//  (or in environment variables, which override these values).
// ─────────────────────────────────────────────────────────────

import { randomBytes } from 'node:crypto';

const isProd = process.env.NODE_ENV === 'production';
const generatedPassword = randomBytes(9).toString('base64url');
const generatedSecret = randomBytes(32).toString('hex');

export const config = {
  brand: {
    name: 'Paper Theater',
    display: 'Paper Theater',
    short: 'PT',
    long: 'Paper Theater — Digital Invitation House',
    tagline: 'Invitations that set the stage.',
    monogram: 'PT',
    instagram: process.env.INSTAGRAM || '_papertheater',
    email: process.env.CONTACT_EMAIL || 'hello.papertheater@gmail.com',
    year: new Date().getFullYear(),
  },

  // WhatsApp number in international format, digits only (no +, spaces or dashes).
  whatsapp: (process.env.WHATSAPP_NUMBER || '919729621420').replace(/\D/g, ''),

  currency: { symbol: '₹', code: 'INR' },
  timezone: process.env.EVENT_TIMEZONE || 'Asia/Kolkata',

  // Package prices. Shown everywhere on the site from this single place.
  packages: {
    opening: { price: 599, rsvp: false },
    invitation: { price: 1499, rsvp: false },
    custom: { price: 2499, rsvp: true },
  },

  languages: ['en', 'ru', 'es', 'ar'],
  defaultLanguage: 'en',
  rtl: ['ar'],

  admin: {
    password: process.env.ADMIN_PASSWORD || (isProd ? generatedPassword : 'pt-admin'),
    passwordGenerated: isProd && !process.env.ADMIN_PASSWORD,
    passwordIsDefault: !isProd && !process.env.ADMIN_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET || generatedSecret,
    sessionSecretGenerated: !process.env.SESSION_SECRET,
  },

  port: Number(process.env.PORT || 4321),
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/+$/, ''),
};

const amount = new Intl.NumberFormat('en-IN');
export const money = (n) => `${config.currency.symbol}${amount.format(n)}`;
