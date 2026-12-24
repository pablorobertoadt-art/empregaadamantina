// Adaptador Netlify: expõe os handlers de api/*.js (formato Vercel req/res)
// como Netlify Function em /.netlify/functions/api/<rota>, com redirect de
// /api/* configurado no netlify.toml. Nenhuma lógica de negócio muda.
const handlers = {
  jobs: require('../../api/jobs'),
  candidates: require('../../api/candidates'),
  stats: require('../../api/stats'),
  config: require('../../api/config'),
  remove: require('../../api/remove'),
  report: require('../../api/report'),
  admin: require('../../api/admin'),
  share: require('../../api/share'),
  testimonials: require('../../api/testimonials'),
};

exports.handler = async (event) => {
  const route = (event.path || '').split('/').filter(Boolean).pop();
  const fn = handlers[route];
  if (!fn) {
    return { statusCode: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ error: 'Rota não encontrada.' }) };
  }
  const headers = {};
  for (const [k, v] of Object.entries(event.headers || {})) headers[k.toLowerCase()] = v;
  let body = {};
  if (event.body) { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body); } catch { body = {}; } }
  const qs = new URLSearchParams(event.queryStringParameters || {}).toString();
  const req = {
    url: (event.path || '/') + (qs ? '?' + qs : ''),
    method: event.httpMethod,
    headers,
    query: event.queryStringParameters || {},
    body,
    socket: { remoteAddress: headers['x-nf-client-connection-ip'] || headers['x-forwarded-for'] || 'netlify' },
  };
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      end(payload) {
        resolve({ statusCode: this.statusCode, headers: this.headers, body: payload == null ? '' : String(payload) });
      },
    };
    Promise.resolve(fn(req, res)).catch(() => {
      resolve({ statusCode: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ error: 'Erro interno. Tente de novo.' }) });
    });
  });
};
