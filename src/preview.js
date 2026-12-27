import express from 'express';
import { readFileSync } from 'node:fs';
import { sign, sameOriginOk } from './auth.js';
import { createRateLimit, safeEq } from './helpers.js';

export function mountPreview(app) {
  const password = process.env.PREVIEW_PASSWORD;
  const expected = 'Basic ' + Buffer.from('preview:' + password).toString('base64');
  const logo = readFileSync(new URL('../public/img/logo-full.webp',import.meta.url)).toString('base64');
  const ttl = 24 * 60 * 60 * 1000;
  const name = '__Host-pt_preview';
  const signature = exp => sign('pt-preview:' + exp + ':' + password);
  const validSession = req => {
    const match = (req.headers.cookie || '').match(/(?:^|;\s*)__Host-pt_preview=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
    return match && Number(match[1]) > Date.now() && safeEq(signature(match[1]), match[2]);
  };
  const login = (res, error = '') => res.set({
    'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    'Referrer-Policy': 'same-origin'
  }).render('preview', {logo, error});
  app.use((req,res,next) => {
    res.set({'X-Robots-Tag':'noindex, nofollow','Cache-Control':'private, no-store'});
    next();
  });
  app.post('/_preview/login', createRateLimit({windowMs:60000, max:15, onLimit: res =>
    login(res,'Please wait a minute before trying again.')}),
    express.urlencoded({extended:false,limit:'2kb'}), (req,res) => {
      if (!sameOriginOk(req)) return res.sendStatus(403);
      const value = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      if (!safeEq(value,password)) return login(res,'That password didn’t match. Try copying the preview password again.');
      const exp = String(Date.now() + ttl);
      res.cookie(name, exp + '.' + signature(exp), {
        secure:true, httpOnly:true, sameSite:'lax', path:'/', maxAge:ttl
      });
      return res.redirect(303,'/en/');
    });
  app.use((req,res,next) => {
    // Keep authenticated command-line checks working without a browser pop-up.
    if (!validSession(req) && !safeEq(req.get('authorization') || '',expected)) {
      if (req.method==='GET' && req.accepts('html') && (req.get('accept') || '').includes('text/html')) return login(res);
      return res.status(401).end();
    }
    if (!['HEAD','GET','OPTIONS'].includes(req.method) &&
        req.path!=='/admin/login' && req.path!=='/admin/logout') return res.status(403).end();
    next();
  });
}
