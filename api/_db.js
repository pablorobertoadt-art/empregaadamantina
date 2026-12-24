// Camada de dados isolada do EmpregaAdamantina.
//
// Produção (Vercel, custo zero): Upstash Redis no plano gratuito, conectado
// pelo Vercel Marketplace (Storage). As variáveis de ambiente são criadas
// automaticamente pela Vercel. Aceitamos os dois formatos:
//   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
//   KV_REST_API_URL / KV_REST_API_TOKEN  (formato antigo "Vercel KV")
//
// Desenvolvimento local: sem essas variáveis, usa arquivo JSON local
// (data/db.json). Em produção na Vercel SEM o Redis conectado, a API
// responde 503 com instrução clara — nunca finge que salvou.
//
// Modelo simples da v1: o banco inteiro (vagas + candidatos) fica em uma
// única chave JSON. Suficiente para o volume inicial de uma cidade/região.
// Se crescer muito, migrar para tabelas/coleções separadas.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KEY = 'empregaadamantina:db:v1';
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const IS_VERCEL = !!process.env.VERCEL;
const LOCAL_FILE = path.join(__dirname, '..', 'data', 'db.json');

function emptyDb() { return { jobs: [], candidates: [], reports: [], testimonials: [] }; }
// Normaliza bancos antigos (sem reports/_rate) sem perder dados.
function normalize(db) {
  db = db && typeof db === 'object' ? db : {};
  return { jobs: db.jobs || [], candidates: db.candidates || [], reports: db.reports || [], testimonials: db.testimonials || [], _rate: db._rate || {} };
}

async function redis(command) {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = await res.json();
  return data.result;
}

async function load() {
  if (REDIS_URL && REDIS_TOKEN) {
    const raw = await redis(['GET', KEY]);
    if (!raw) return emptyDb();
    try { return normalize(JSON.parse(raw)); }
    catch { return emptyDb(); }
  }
  if (IS_VERCEL) {
    const err = new Error('Banco de dados não conectado. Conecte o Upstash Redis (grátis) no painel da Vercel: Storage > Create > Upstash Redis.');
    err.status = 503; throw err;
  }
  try { return normalize(JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'))); }
  catch { return emptyDb(); }
}

async function save(db) {
  if (REDIS_URL && REDIS_TOKEN) {
    await redis(['SET', KEY, JSON.stringify(db)]);
    return;
  }
  if (IS_VERCEL) {
    const err = new Error('Banco de dados não conectado. Conecte o Upstash Redis (grátis) no painel da Vercel: Storage > Create > Upstash Redis.');
    err.status = 503; throw err;
  }
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(db, null, 2));
}

// --- utilidades compartilhadas ---
function id() { return crypto.randomBytes(6).toString('hex'); }
function managementCode() {
  // Código curto e fácil de guardar: ex. EA-7K3P9Q
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[crypto.randomInt(chars.length)];
  return `EA-${c}`;
}
function hashCode(code) {
  return crypto.createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex');
}
function clean(v, max) {
  return String(v == null ? '' : v).replace(/<[^>]*>/g, '').trim().slice(0, max);
}
function whatsapp(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}
function validWhatsapp(d) { return /^55\d{10,11}$/.test(d); }

function publicJob(j) {
  const { codeHash, ...rest } = j; return rest;
}
function publicCandidate(c) {
  const { codeHash, ...rest } = c; return rest;
}
function publicTestimonial(t) {
  const { codeHash, ...rest } = t; return rest;
}

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let raw = '';
    req.on('data', (ch) => { raw += ch; if (raw.length > 50000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}
function handleError(res, err) {
  send(res, err.status || 500, { error: err.status ? err.message : 'Erro interno. Tente de novo.' });
}

// --- segurança ---
// CSRF/origem: POSTs só são aceitos da própria origem (quando o navegador envia Origin).
function checkOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return new URL(origin).host === host;
  } catch { return false; }
}
// Comparação em tempo constante entre hashes de código.
function codeMatches(code, storedHash) {
  const a = Buffer.from(hashCode(code));
  const b = Buffer.from(String(storedHash || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Rate limiting persistido (IP apenas como hash, sem guardar IP em texto puro).
async function rateLimit(req, bucket, limit, windowMs) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  const key = crypto.createHash('sha256').update(bucket + ':' + ip).digest('hex').slice(0, 32);
  const now = Date.now();
  const data = await load();
  data._rate = data._rate || {};
  const hits = (data._rate[key] || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  data._rate[key] = hits;
  // limpeza oportunista de chaves velhas
  for (const k of Object.keys(data._rate)) {
    data._rate[k] = data._rate[k].filter((t) => now - t < windowMs);
    if (!data._rate[k].length) delete data._rate[k];
  }
  await save(data);
  return true;
}
// Anti-spam: honeypot já tratado nos endpoints + tempo mínimo de preenchimento.
function tooFast(body) {
  const started = Number(body && body._startedAt);
  return Number.isFinite(started) && started > 0 && (Date.now() - started) < 1500;
}

function resolveReportsFor(data, type, id) {
  (data.reports || []).forEach((r) => {
    if (r.type === type && r.itemId === id && r.status === 'pendente') {
      r.status = 'resolvida'; r.resolvedAt = new Date().toISOString();
    }
  });
}

module.exports = { load, save, id, managementCode, hashCode, clean, whatsapp, validWhatsapp, publicJob, publicCandidate, publicTestimonial, send, readBody, handleError, checkOrigin, codeMatches, rateLimit, tooFast, resolveReportsFor };
