import { config, money } from './config.js';

export const waLink = (text) => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}`;

export function orderTotal(pkg) {
  return config.packages[pkg]?.price ?? 0;
}

export { money };
