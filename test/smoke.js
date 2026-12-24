// Testes de fumaça: sobe o servidor local numa porta livre, com banco
// temporário, e exercita os fluxos principais via HTTP.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DB = path.join(ROOT, 'data', 'db.json');
const PORT = 3457;
const BASE = `http://localhost:${PORT}`;
let failures = 0;
function check(name, cond) {
  console.log(`${cond ? '✅' : '❌'} ${name}`);
  if (!cond) failures++;
}
async function req(method, url, body, headers) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(headers || {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: res.headers };
}

(async () => {
  // banco limpo (preserva o anterior, se existir)
  const backup = fs.existsSync(DB) ? fs.readFileSync(DB) : null;
  if (backup) fs.unlinkSync(DB);

  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync('senha-de-teste-123', salt, 64, { N: 16384, r: 8, p: 1 });
  const env = { ...process.env, PORT: String(PORT), SUPPORT_WHATSAPP: '5518000000000', ADMIN_PASSWORD_HASH: `scrypt:${salt.toString('hex')}:${hash.toString('hex')}` };
  delete env.VERCEL; delete env.UPSTASH_REDIS_REST_URL; delete env.KV_REST_API_URL;
  const server = spawn('node', ['server.js'], { cwd: ROOT, env, stdio: 'pipe' });
  try {
    await new Promise((r) => setTimeout(r, 800));

    const home = await req('GET', '/');
    check('página inicial 200', home.status === 200);
    check('SEO: título empregos Adamantina', home.text.includes('Empregos em Adamantina SP'));
    check('OG completo (imagem 1200x630, card grande)', home.text.includes('og:image') && home.text.includes('1200') && home.text.includes('summary_large_image'));
    check('selo de segurança visível', home.text.includes('Site seguro e criptografado'));
    check('botão compartilhar em destaque', home.text.includes('Compartilhar com quem precisa de emprego'));
    check('seção de depoimentos na home (sem WhatsApp no formulário)', home.text.includes('id="depoimentos"') && home.text.includes('Deixe seu depoimento') && home.text.includes('Não pedimos WhatsApp'));
    check('cabeçalhos de segurança (CSP/nosniff)', (home.headers.get('content-security-policy') || '').includes("frame-ancestors 'none'") && home.headers.get('x-content-type-options') === 'nosniff');

    const og = await fetch(BASE + '/og.png');
    check('og.png servida (PNG)', og.status === 200 && (og.headers.get('content-type') || '').includes('image/png'));

    // mini currículo do criador (/sobre)
    check('rodapé linka "Quem é Pablo?"', home.text.includes('href="/sobre"') && home.text.includes('Quem é Pablo?'));
    const sobre = await req('GET', '/sobre');
    check('página /sobre 200 com mini currículo', sobre.status === 200 && sobre.text.includes('Pablo Roberto Santos da Silva') && sobre.text.includes('Professor de Matemática e Física') && sobre.text.includes('Criador do'));
    check('/sobre tem foto e Instagram, sem telefone/CPF', (sobre.text.includes('/pablo.jpg') || sobre.text.includes('/pablo.jpeg')) && sobre.text.includes('instagram.com/pablo_rto') && !sobre.text.includes('99162'));
    const foto = await fetch(BASE + '/pablo.jpg');
    check('pablo.jpg servida (JPEG)', foto.status === 200 && (foto.headers.get('content-type') || '').includes('image/jpeg'));

    // atendimento automático (painel de ajuda) na home e em /sobre
    check('home carrega painel de ajuda', home.text.includes('/help.js'));
    check('/sobre carrega painel de ajuda', sobre.text.includes('/help.js'));
    let r = await req('GET', '/help.js');
    check('help.js com FAQ completa e Instagram', r.status === 200
      && r.text.includes('Como cadastro meu currículo')
      && r.text.includes('É grátis mesmo')
      && r.text.includes('Esqueci meu código')
      && r.text.includes('denuncio vaga ou cadastro falso')
      && r.text.includes('instagram.com/pablo_rto'));
    check('help.js sem número pessoal no código', !/55\d{10,11}/.test(r.text));
    r = await req('GET', '/api/config');
    check('config expõe WhatsApp de suporte configurável', r.json.supportWhatsapp === '5518000000000');

    // cadastro trabalhador sem consentimento -> 400
    r = await req('POST', '/api/candidates', { name: 'Maria Teste', area: 'Comércio e Vendas', city: 'Adamantina', whatsapp: '(18) 99999-0001' });
    check('sem consentimento é recusado', r.status === 400);

    // cadastro trabalhador válido
    r = await req('POST', '/api/candidates', { name: 'Maria Teste', area: 'Comércio e Vendas', profession: 'Vendedora', experience: '3 anos em loja', city: 'Adamantina', whatsapp: '(18) 99999-0001', consent: true });
    check('cadastro trabalhador 201 + código', r.status === 201 && /^EA-/.test(r.json.managementCode));
    const candId = r.json.candidate.id, candCode = r.json.managementCode;
    check('código não vaza na listagem pública', !JSON.stringify(r.json.candidate).includes('codeHash'));

    // vaga válida
    r = await req('POST', '/api/jobs', { company: 'Loja Teste', title: 'Vendedor(a)', area: 'Comércio e Vendas', city: 'Lucélia', requirements: 'Experiência com vendas', salary: 'R$ 1.800', whatsapp: '18999990002', consent: true });
    check('publicação de vaga 201 + código', r.status === 201 && /^EA-/.test(r.json.managementCode));
    const jobId = r.json.job.id, jobCode = r.json.managementCode;

    // XSS sanitizado
    r = await req('POST', '/api/candidates', { name: '<script>alert(1)</script>João', area: 'Outra', city: 'Tupã', whatsapp: '18999990003', consent: true });
    check('XSS removido do nome', r.status === 201 && !r.json.candidate.name.includes('<script>'));

    // listagens + stats
    r = await req('GET', '/api/jobs'); check('lista de vagas', r.json.jobs.length === 1);
    r = await req('GET', '/api/candidates'); check('lista de candidatos', r.json.candidates.length === 2);
    r = await req('GET', '/api/stats'); check('contador social', r.json.total === 3);

    // card de compartilhamento da vaga
    r = await req('GET', `/vaga/${jobId}`);
    check('card OG específico da vaga', r.status === 200 && r.text.includes('Vaga: Vendedor(a)') && r.text.includes('og:image'));

    // origem estranha -> 403
    r = await req('POST', '/api/candidates', { name: 'X', area: 'Outra', city: 'Tupã', whatsapp: '18999990004', consent: true }, { Origin: 'https://site-malicioso.example' });
    check('origem estranha bloqueada (CSRF)', r.status === 403);

    // denúncias: vaga e candidato, repetida soma, inexistente 404, origem 403
    r = await req('POST', '/api/report', { type: 'job', id: jobId, reason: 'Parece golpe <b>teste</b>' });
    check('denúncia de vaga 201', r.status === 201);
    r = await req('POST', '/api/report', { type: 'job', id: jobId });
    check('denúncia repetida aceita (soma no contador)', r.status === 201);
    r = await req('POST', '/api/report', { type: 'candidate', id: candId, reason: 'Perfil falso' });
    check('denúncia de candidato 201', r.status === 201);
    r = await req('POST', '/api/report', { type: 'job', id: 'naoexiste123' });
    check('denúncia de anúncio inexistente 404', r.status === 404);
    r = await req('POST', '/api/report', { type: 'job', id: jobId }, { Origin: 'https://site-malicioso.example' });
    check('denúncia de origem estranha bloqueada (CSRF)', r.status === 403);

    // remoção com código errado e certo
    r = await req('POST', '/api/remove', { type: 'job', id: jobId, code: 'EA-XXXXXX' });
    check('remoção com código errado recusada', r.status === 404);
    r = await req('POST', '/api/remove', { type: 'job', id: jobId, code: jobCode });
    check('remoção com código certo', r.status === 200);

    // admin: senha errada e certa + exclusão
    r = await req('POST', '/api/admin', { password: 'errada' });
    check('admin senha errada 401', r.status === 401);
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123' });
    check('admin lista anúncios', r.status === 200 && r.json.candidates.length === 2);
    // relatório do dono: totais, por cidade/área, recentes, denúncias
    // (a vaga foi removida pelo código, então a denúncia dela já encerrou)
    const sum = r.json.summary;
    check('relatório: totais', sum && sum.totals.candidates === 2 && sum.totals.jobs === 0 && sum.totals.total === 2);
    check('relatório: por cidade e por área', sum.byCity.some((c) => c.name === 'Adamantina' && c.candidates === 1)
      && sum.byArea.some((a) => a.name === 'Comércio e Vendas' && a.total === 1));
    check('relatório: recentes sem código/hash', sum.recent.length === 2 && !JSON.stringify(r.json).includes('codeHash'));
    check('relatório: denúncia pendente do candidato', sum.totals.reportsPending === 1
      && sum.reports[0].itemId === candId && sum.reports[0].reason === 'Perfil falso');
    const reportId = sum.reports[0].id;
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123', action: 'resolve-report', reportId });
    check('admin marca denúncia como resolvida', r.status === 200);
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123' });
    check('relatório: sem denúncias pendentes após resolver', r.json.summary.totals.reportsPending === 0);
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123', action: 'delete', type: 'candidate', id: candId });
    check('admin exclui anúncio', r.status === 200);


    // depoimentos: vazio, sem consentimento, pendente não aparece, aprovação publica
    r = await req('GET', '/api/testimonials');
    check('depoimentos: lista pública começa vazia', r.status === 200 && r.json.testimonials.length === 0);
    r = await req('POST', '/api/testimonials', { name: 'Ana Teste', city: 'Adamantina', type: 'trabalhador', text: 'Consegui emprego pela plataforma, muito obrigada!' });
    check('depoimento sem consentimento é recusado', r.status === 400);
    r = await req('POST', '/api/testimonials', { name: 'Ana Teste', city: 'Adamantina', type: 'trabalhador', text: 'Consegui emprego pela plataforma <script>alert(1)</script> muito obrigada!', consent: true });
    check('depoimento criado pendente + código, XSS removido', r.status === 201 && r.json.status === 'pendente' && /^EA-/.test(r.json.managementCode) && !r.json.testimonial.text.includes('<script>') && !JSON.stringify(r.json.testimonial).includes('codeHash'));
    const testiId = r.json.testimonial.id, testiCode = r.json.managementCode;
    r = await req('GET', '/api/testimonials');
    check('depoimento pendente NÃO aparece publicamente', r.json.testimonials.length === 0);
    r = await req('POST', '/api/testimonials', { name: 'Loja Teste', city: 'Lucélia', type: 'empresa', text: 'Contratamos pelo site, processo rápido e direto.', consent: true }, { Origin: 'https://site-malicioso.example' });
    check('depoimento de origem estranha bloqueado (CSRF)', r.status === 403);
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123' });
    check('admin lista depoimento pendente', r.status === 200 && r.json.testimonials.length === 1 && r.json.summary.totals.testimonialsPending === 1);
    r = await req('POST', '/api/admin', { password: 'senha-de-teste-123', action: 'approve-testimonial', id: testiId });
    check('admin aprova depoimento', r.status === 200);
    r = await req('GET', '/api/testimonials');
    check('depoimento aprovado aparece publicamente', r.json.testimonials.length === 1 && r.json.testimonials[0].name === 'Ana Teste' && r.json.testimonials[0].status === 'publicado');
    r = await req('POST', '/api/report', { type: 'testimonial', id: testiId, reason: 'Teste de denúncia' });
    check('denúncia de depoimento 201', r.status === 201);
    r = await req('POST', '/api/remove', { type: 'testimonial', id: testiId, code: 'EA-XXXXXX' });
    check('remoção de depoimento com código errado recusada', r.status === 404);
    r = await req('POST', '/api/remove', { type: 'testimonial', id: testiId, code: testiCode });
    check('autor remove o próprio depoimento com código', r.status === 200);
    r = await req('GET', '/api/testimonials');
    check('depoimento removido some da lista pública', r.json.testimonials.length === 0);

    // sitemap/robots
    r = await req('GET', '/sitemap.xml'); check('sitemap.xml', r.status === 200 && r.text.includes('vagas-adamantina'));
    r = await req('GET', '/robots.txt'); check('robots.txt', r.status === 200 && r.text.includes('Sitemap:'));

    // código guardado só como hash no banco
    const dbRaw = fs.readFileSync(DB, 'utf8');
    check('código em texto puro NÃO está no banco', !dbRaw.includes(candCode) && !dbRaw.includes(jobCode) && !dbRaw.includes(testiCode));
  } finally {
    server.kill();
    if (fs.existsSync(DB)) fs.unlinkSync(DB);
    if (backup) fs.writeFileSync(DB, backup);
  }
  console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes passaram ✅');
  process.exit(failures ? 1 : 0);
})();
