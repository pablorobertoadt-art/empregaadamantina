// Servidor apenas para desenvolvimento/teste local (npm run dev).
// Na Vercel, quem serve é a própria Vercel: public/ (estático) + api/ (funções).
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const REWRITES = {
  '/vagas-adamantina': '/?cidade=Adamantina',
  '/empregos-adamantina': '/?cidade=Adamantina',
  '/vagas-lucelia': '/?cidade=Lucélia',
  '/vagas-osvaldo-cruz': '/?cidade=Osvaldo Cruz',
  '/vagas-dracena': '/?cidade=Dracena',
  '/vagas-tupa': '/?cidade=Tupã',
  '/candidatos': '/?aba=candidatos',
};

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  const url = new URL(req.url, 'http://localhost');
  const shareMatch = url.pathname.match(/^\/(vaga|candidato)\/([a-z0-9]+)$/);
  if (shareMatch) {
    req.url = `/api/share?type=${shareMatch[1] === 'vaga' ? 'job' : 'candidate'}&id=${shareMatch[2]}`;
    return await require(path.join(__dirname, 'api', 'share.js'))(req, res);
  }
  if (REWRITES[url.pathname]) { res.writeHead(302, { Location: REWRITES[url.pathname] }); return res.end(); }
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5);
    if (!/^[a-z]+$/.test(name)) { res.writeHead(404); return res.end('{}'); }
    try {
      const handler = require(path.join(__dirname, 'api', name + '.js'));
      return await handler(req, res);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: String(e.message || e) }));
    }
  }
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  // cleanUrls (igual à Vercel): /sobre -> /sobre.html
  if (!path.extname(file) && fs.existsSync(path.join(__dirname, 'public', file + '.html'))) file += '.html';
  const full = path.join(__dirname, 'public', file);
  if (!full.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Não encontrado');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, () => console.log(`EmpregaAdamantina local: http://localhost:${PORT}`));
