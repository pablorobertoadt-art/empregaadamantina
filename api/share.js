const db = require('./_db');

// Página de compartilhamento individual: /vaga/:id e /candidato/:id
// (via rewrites do vercel.json). Serve um HTML mínimo com Open Graph
// específico da vaga/candidato — assim, ao colar o link no Facebook ou
// WhatsApp, aparece o card grande com foto, título e descrição daquela
// vaga — e redireciona a pessoa para a página principal.
// A imagem é a mesma og.jpeg da marca (1200x630); título/descrição mudam.

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

module.exports = async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'empregaadamantina.netlify.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const base = `${proto}://${host}`;
  const url = new URL(req.url, base);
  const type = url.searchParams.get('type') === 'candidate' ? 'candidate' : 'job';
  const id = url.searchParams.get('id') || '';

  let title = 'Empregos em Adamantina SP — EmpregaAdamantina';
  let description = 'Vagas de emprego e currículos gratuitos em Adamantina e região. Contato direto pelo WhatsApp.';
  try {
    const data = await db.load();
    if (type === 'job') {
      const j = data.jobs.find((x) => x.id === id);
      if (j) {
        title = `Vaga: ${j.title} — ${j.company} (${j.city}) | EmpregaAdamantina`;
        description = `${j.requirements || 'Vaga aberta'}${j.salary ? ' · ' + j.salary : ''} · Candidate-se grátis pelo WhatsApp no EmpregaAdamantina.`;
      }
    } else {
      const c = data.candidates.find((x) => x.id === id);
      if (c) {
        title = `${c.name} procura trabalho em ${c.city} | EmpregaAdamantina`;
        description = `${c.profession || c.area}${c.experience ? ' · ' + c.experience : ''} · Fale pelo WhatsApp no EmpregaAdamantina.`;
      }
    }
  } catch { /* mantém card genérico */ }
  description = description.slice(0, 200);
  const pageUrl = `${base}/${type === 'job' ? 'vaga' : 'candidato'}/${id}`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!DOCTYPE html>
<html lang="pt-BR"><head>
<meta charset="UTF-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="EmpregaAdamantina">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:image" content="${base}/og.jpeg">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="pt_BR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${base}/og.jpeg">
<meta http-equiv="refresh" content="0;url=/">
</head><body>
<p>${esc(title)}</p>
<p><a href="/">Abrir o EmpregaAdamantina</a></p>
</body></html>`);
};
