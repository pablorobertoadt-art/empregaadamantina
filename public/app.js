'use strict';
const AREAS = ['Comércio e Vendas','Administrativo','Indústria e Produção','Transporte e Entregas','Saúde','Educação','Serviços Gerais','Construção','Agronegócio','Alimentação','Tecnologia','Beleza e Estética','Outra'];
const CITIES = ['Adamantina','Lucélia','Osvaldo Cruz','Dracena','Tupã','Flórida Paulista','Inúbia Paulista','Mariápolis','Pacaembu','Parapuã','Rinópolis','Outra'];
const SITE_URL = location.origin + '/';
let tab = 'jobs';
let jobs = [], candidates = [];
let adminPassword = '';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- Compartilhamento ----------
const SHARE_TEXTS = {
  geral: () => `🚀 Empregos em Adamantina e região, 100% GRÁTIS!\n\nProcurando emprego? Cadastra seu currículo grátis e as empresas te chamam no WhatsApp.\nEmpresa contratando? Publica a vaga grátis.\n\n👉 ${SITE_URL}\n\nManda pra quem precisa! 💪`,
  trabalhador: () => `Cadastrei meu currículo grátis no EmpregaAdamantina! 🚀\n\nÉ a plataforma de empregos de Adamantina e região: você cadastra sem pagar nada e as empresas te chamam no WhatsApp.\n\nCadastra você também: ${SITE_URL}`,
  empresa: (company) => `Publiquei a vaga da ${company || 'minha empresa'} grátis no EmpregaAdamantina! 🏢\n\nEmpresas de Adamantina e região publicam vagas sem custo e recebem candidatos direto no WhatsApp.\n\nPublica a sua também: ${SITE_URL}`,
  vaga: (j) => `💼 Vaga em ${j.city}: ${j.title} na ${j.company}\n\nVi no EmpregaAdamantina, plataforma gratuita de empregos da nossa região. Candidata-se pelo WhatsApp no link:\n👉 ${SITE_URL}vaga/${j.id}`,
  candidato: (c) => `🧑‍💼 ${c.name} está procurando trabalho em ${c.city} (${c.profession || c.area}).\n\nPerfil no EmpregaAdamantina, empregos grátis de Adamantina e região:\n👉 ${SITE_URL}candidato/${c.id}`,
};

async function share(text, title, url) {
  const data = { title: title || 'EmpregaAdamantina — empregos grátis em Adamantina e região', text, url: url || SITE_URL };
  if (navigator.share) {
    try { await navigator.share(data); return 'native'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  // Fallback: WhatsApp com texto pronto
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  return 'whatsapp';
}
async function copyLink(btn) {
  try { await navigator.clipboard.writeText(SITE_URL); if (btn) { const t = btn.textContent; btn.textContent = '✅ Link copiado!'; setTimeout(() => btn.textContent = t, 2000); } }
  catch { prompt('Copie o link:', SITE_URL); }
}

// ---------- Listagem / busca / filtros ----------
function fillSelect(sel, items, placeholder) {
  sel.innerHTML = (placeholder ? `<option value="">${placeholder}</option>` : '') + items.map((i) => `<option>${esc(i)}</option>`).join('');
}
function waLink(number, text) { return `https://wa.me/${number}?text=${encodeURIComponent(text)}`; }
function dateFmt(iso) {
  try {
    const d = new Date(iso); const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (days <= 0) return 'hoje';
    if (days === 1) return 'ontem';
    if (days < 30) return `há ${days} dias`;
    return d.toLocaleDateString('pt-BR');
  } catch { return ''; }
}
const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function jobCard(j) {
  const msg = `Olá! Vi a vaga de ${j.title} na ${j.company} no EmpregaAdamantina e tenho interesse.`;
  return `<article class="card">
    <h3>${esc(j.title)}</h3>
    <p class="meta">🏢 ${esc(j.company)} · 📍 ${esc(j.city)} · ${esc(j.area)} · ${dateFmt(j.createdAt)}</p>
    ${j.salary ? `<p class="meta">💰 ${esc(j.salary)}</p>` : ''}
    ${j.requirements ? `<p class="desc">${esc(j.requirements)}</p>` : ''}
    <div class="card-actions">
      <a class="btn btn-wa btn-small" target="_blank" rel="noopener" href="${waLink(j.whatsapp, msg)}">💬 WhatsApp</a>
      <button class="btn btn-outline-dark btn-small" data-share-job="${j.id}" type="button">📲 Compartilhar vaga</button>
      <button class="btn btn-danger btn-small" data-remove="job:${j.id}" type="button">Remover</button>
      <button class="btn btn-report btn-small" data-report="job:${j.id}" type="button" aria-label="Denunciar esta vaga">🚩 Denunciar</button>
    </div></article>`;
}
function candidateCard(c) {
  const msg = `Olá, ${c.name}! Vi seu perfil no EmpregaAdamantina e gostaria de conversar sobre uma oportunidade.`;
  return `<article class="card">
    <h3>${esc(c.name)}</h3>
    <p class="meta">🧑‍💼 ${esc(c.profession || c.area)} · 📍 ${esc(c.city)} · ${esc(c.area)} · ${dateFmt(c.createdAt)}</p>
    ${c.experience ? `<p class="desc">${esc(c.experience)}</p>` : ''}
    <div class="card-actions">
      <a class="btn btn-wa btn-small" target="_blank" rel="noopener" href="${waLink(c.whatsapp, msg)}">💬 WhatsApp</a>
      <button class="btn btn-outline-dark btn-small" data-share-candidate="${c.id}" type="button">📲 Compartilhar</button>
      <button class="btn btn-danger btn-small" data-remove="candidate:${c.id}" type="button">Remover</button>
      <button class="btn btn-report btn-small" data-report="candidate:${c.id}" type="button" aria-label="Denunciar este cadastro">🚩 Denunciar</button>
    </div></article>`;
}

function render() {
  const q = norm($('#search').value.trim());
  const area = $('#filter-area').value;
  const city = $('#filter-city').value;
  const filtering = !!(q || area || city);
  const match = (item, fields) =>
    (!area || item.area === area) && (!city || item.city === city) &&
    (!q || norm(fields.join(' ')).includes(q));
  const list = $('#list');
  const count = $('#results-count');
  if (tab === 'jobs') {
    const items = jobs.filter((j) => match(j, [j.title, j.company, j.area, j.city, j.requirements]));
    count.textContent = items.length
      ? `${items.length} ${items.length === 1 ? 'vaga encontrada' : 'vagas encontradas'}`
      : '';
    list.innerHTML = items.length ? items.map(jobCard).join('')
      : filtering
        ? `<div class="empty-box"><p>🔍 Nenhuma vaga com essa busca/filtro.</p><p>Tente outra palavra ou limpe os filtros.</p><button class="btn btn-outline-dark btn-small" data-clear-filters type="button">Limpar busca e filtros</button></div>`
        : `<div class="empty-box"><p>🌱 <strong>Ainda não há vagas por aqui — seja o primeiro!</strong></p><p>Empresa: publique a primeira vaga grátis. Trabalhador: cadastre seu currículo e compartilhe o link com as empresas da cidade pra vaga aparecer.</p><a class="btn btn-green btn-small" href="#empresa">🏢 Publicar a primeira vaga</a><a class="btn btn-yellow btn-small" href="#cadastro">📝 Cadastrar meu currículo</a><button class="btn btn-wa btn-small" data-share-site type="button">📲 Compartilhar</button></div>`;
    injectJobSchema(items);
  } else {
    const items = candidates.filter((c) => match(c, [c.name, c.profession, c.area, c.city, c.experience]));
    count.textContent = items.length
      ? `${items.length} ${items.length === 1 ? 'candidato encontrado' : 'candidatos encontrados'}`
      : '';
    list.innerHTML = items.length ? items.map(candidateCard).join('')
      : filtering
        ? `<div class="empty-box"><p>🔍 Nenhum candidato com essa busca/filtro.</p><p>Tente outra palavra ou limpe os filtros.</p><button class="btn btn-outline-dark btn-small" data-clear-filters type="button">Limpar busca e filtros</button></div>`
        : `<div class="empty-box"><p>🌱 <strong>Ainda não há candidatos por aqui — seja o primeiro!</strong></p><p>Cadastre grátis em menos de 1 minuto e compartilhe com os amigos: quanto mais gente cadastrar, mais empresa entra.</p><a class="btn btn-green btn-small" href="#cadastro">📝 Cadastrar meu currículo grátis</a><button class="btn btn-wa btn-small" data-share-site type="button">📲 Compartilhar</button></div>`;
  }
}

// Dados estruturados JobPosting das vagas exibidas (SEO / Google for Jobs)
function injectJobSchema(items) {
  document.getElementById('job-schema')?.remove();
  if (!items.length) return;
  const graph = items.slice(0, 20).map((j) => ({
    '@type': 'JobPosting',
    title: j.title,
    description: j.requirements || `Vaga de ${j.title} em ${j.city}.`,
    datePosted: (j.createdAt || '').slice(0, 10),
    hiringOrganization: { '@type': 'Organization', name: j.company },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.city, addressRegion: 'SP', addressCountry: 'BR' } },
    url: SITE_URL,
  }));
  const s = document.createElement('script');
  s.type = 'application/ld+json'; s.id = 'job-schema';
  s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  document.head.appendChild(s);
}

// ---------- Depoimentos ----------
function testimonialCard(t) {
  const who = t.type === 'empresa' ? '🏢 Empresa' : '🧑‍💼 Trabalhador(a)';
  return `<article class="card testimonial-card">
    <p class="quote">“${esc(t.text)}”</p>
    <p class="who">${esc(t.name)}</p>
    <p class="meta">${who} · 📍 ${esc(t.city)} · ${dateFmt(t.approvedAt || t.createdAt)}</p>
    <div class="card-actions">
      <button class="btn btn-danger btn-small" data-remove="testimonial:${t.id}" type="button">Remover</button>
      <button class="btn btn-report btn-small" data-report="testimonial:${t.id}" type="button" aria-label="Denunciar este depoimento">🚩 Denunciar</button>
    </div></article>`;
}
async function loadTestimonials() {
  const box = $('#testimonials-list');
  if (!box) return;
  try {
    const res = await fetch('/api/testimonials');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar');
    const items = data.testimonials || [];
    box.innerHTML = items.length ? items.map(testimonialCard).join('')
      : `<div class="empty-box"><p>🌱 <strong>Seja o primeiro a contar!</strong></p><p>Conseguiu emprego ou contratou pelo EmpregaAdamantina? Deixe seu depoimento aqui embaixo e ajude mais gente da região a confiar e cadastrar.</p></div>`;
  } catch (e) {
    box.innerHTML = `<div class="empty-box"><p>⚠️ Não consegui carregar os depoimentos agora.</p><button class="btn btn-green btn-small" data-retry-testimonials type="button">🔄 Tentar de novo</button></div>`;
  }
}

async function loadAll() {
  try {
    const [rj, rc, rs] = await Promise.all([fetch('/api/jobs'), fetch('/api/candidates'), fetch('/api/stats')]);
    if (!rj.ok) throw new Error((await rj.json()).error || 'Erro ao carregar');
    jobs = (await rj.json()).jobs || [];
    candidates = (await rc.json()).candidates || [];
    const stats = await rs.json().catch(() => null);
    if (stats && stats.total > 0) {
      const el = $('#stats');
      el.hidden = false;
      el.textContent = `✅ Já são ${stats.candidates} currículos e ${stats.jobs} vagas cadastrados na região!`;
    }
  } catch (e) {
    $('#results-count').textContent = '';
    $('#list').innerHTML = `<div class="empty-box"><p>⚠️ Não consegui carregar agora: ${esc(e.message)}</p><p>Confira sua internet e tente de novo.</p><button class="btn btn-green btn-small retry-btn" data-retry type="button">🔄 Tentar de novo</button></div>`;
    return;
  }
  render();
}

// ---------- Cadastro / sucesso / compartilhar pós-cadastro ----------
let successShareText = '';
function showSuccess(kind, code, shareText) {
  successShareText = shareText;
  $('#success-title').textContent = kind === 'job' ? '✅ Vaga publicada!' : '✅ Currículo cadastrado!';
  $('#success-text').textContent = kind === 'job'
    ? 'Sua vaga já está no ar. Agora o pulo do gato: compartilhe pra ela chegar em quem procura emprego.'
    : 'Seu currículo já está no ar pras empresas da região. Agora compartilhe: quanto mais gente cadastrar, mais empresa entra e mais vaga aparece.';
  $('#success-hint').textContent = kind === 'job'
    ? 'Conhece outra empresa contratando? Manda pra ela também.'
    : 'Conhece alguém procurando emprego? Manda pra ele. 💪';
  $('#success-steps').innerHTML = (kind === 'job'
    ? ['Guarde seu código abaixo — é com ele que você encerra a vaga quando contratar.',
       'Compartilhe a vaga: quanto mais gente ver, mais candidato aparece.',
       'Os candidatos vão te chamar direto no WhatsApp da empresa.']
    : ['Guarde seu código abaixo — é com ele que você apaga o cadastro quando conseguir emprego.',
       'Compartilhe com quem procura emprego: quanto mais gente cadastrar, mais empresa entra.',
       'As empresas vão te chamar direto no seu WhatsApp. Fique de olho!'])
    .map((step) => `<li>${esc(step)}</li>`).join('');
  $('#success-code').textContent = code;
  $('#success-modal').hidden = false;
  $('#success-share').focus();
}

async function submitForm(form, url, msgEl, onOk) {
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; msgEl.className = 'form-msg'; msgEl.textContent = 'Enviando...';
  try {
    const body = Object.fromEntries(new FormData(form).entries());
    body._startedAt = window.__formStartedAt || 0;
    body.consent = body.consent === 'on';
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao enviar.');
    form.reset(); msgEl.textContent = '';
    onOk(data, body);
    await loadAll();
  } catch (e) {
    msgEl.className = 'form-msg err';
    msgEl.textContent = '⚠️ ' + (e instanceof TypeError
      ? 'Sem conexão no momento. Confira sua internet e tente de novo — seus dados continuam preenchidos.'
      : e.message);
  } finally { btn.disabled = false; }
}

// ---------- Remover com código / admin ----------
async function removeWithCode(type, id) {
  const code = prompt('Digite seu código de gerenciamento (ex.: EA-ABC123) para remover este anúncio:');
  if (!code) return;
  const res = await fetch('/api/remove', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, id, code }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { alert('⚠️ ' + (data.error || 'Não foi possível remover.')); return; }
  alert('✅ Removido. Obrigado por usar o EmpregaAdamantina!'); loadTestimonials();
  loadAll();
}

async function reportItem(type, id) {
  const reason = prompt('Denunciar este anúncio como falso/abusivo?\n\nSe quiser, escreva o motivo (opcional). Você não precisa se identificar.\n\nToque em Cancelar para desistir.');
  if (reason === null) return;
  try {
    const res = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, id, reason: reason || '' }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Não foi possível denunciar.');
    alert('🚩 Denúncia enviada. Obrigado por ajudar a manter o EmpregaAdamantina seguro!');
  } catch (e) { alert('⚠️ ' + e.message); }
}

async function adminLoad() {
  const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: adminPassword }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro');
  const sum = data.summary || { totals: { jobs: data.jobs.length, candidates: data.candidates.length, total: data.jobs.length + data.candidates.length, reportsPending: 0, testimonialsPending: 0, testimonialsPublished: 0 }, byCity: [], byArea: [], recent: [], reports: [] };
  const testimonials = data.testimonials || [];
  const pendingTestimonials = testimonials.filter((t) => t.status === 'pendente');
  const publishedTestimonials = testimonials.filter((t) => t.status === 'publicado');
  const testimonialAdmin = (t, pending) => `<div class="admin-testimonial"><p>“${esc(t.text)}”</p><p class="meta"><strong>${esc(t.name)}</strong> · ${t.type === 'empresa' ? '🏢 Empresa' : '🧑‍💼 Trabalhador(a)'} · 📍 ${esc(t.city)} · ${dateFmt(t.createdAt)}</p><div class="card-actions">${pending ? `<button class="btn btn-green btn-small" data-admin-approve-testimonial="${t.id}" type="button">✅ Aprovar e publicar</button>` : ''}<button class="btn btn-danger btn-small" data-admin-delete="testimonial:${t.id}" type="button">Excluir depoimento</button></div></div>`;
  const row = (type, label, id) => `<p>${esc(label)} <button class="btn btn-danger btn-small" data-admin-delete="${type}:${id}" type="button">Excluir</button></p>`;
  const table = (title, rows) => `<h3>${title}</h3>` + (rows.length
    ? `<table class="admin-table"><thead><tr><th>Nome</th><th class="num">Vagas</th><th class="num">Currículos</th><th class="num">Total</th></tr></thead><tbody>${
        rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.jobs}</td><td class="num">${r.candidates}</td><td class="num"><strong>${r.total}</strong></td></tr>`).join('')
      }</tbody></table>`
    : '<p>Ainda sem cadastros.</p>');
  $('#admin-list').innerHTML =
    `<h3>📊 Relatório de cadastros</h3>
     <div class="admin-stats">
       <div class="admin-stat"><strong>${sum.totals.candidates}</strong><span>currículos</span></div>
       <div class="admin-stat"><strong>${sum.totals.jobs}</strong><span>vagas</span></div>
       <div class="admin-stat"><strong>${sum.totals.total}</strong><span>total de cadastros</span></div>
       <div class="admin-stat${sum.totals.reportsPending ? ' alert' : ''}"><strong>${sum.totals.reportsPending}</strong><span>denúncias pendentes</span></div>
     </div>` +
    table('🏙️ Por cidade', sum.byCity) +
    table('🧰 Por área', sum.byArea) +
    '<h3>🆕 Cadastros recentes</h3>' + (sum.recent.length
      ? `<ul class="admin-recent">${sum.recent.map((r) => `<li>${r.type === 'job' ? '💼' : '🧑‍💼'} ${esc(r.label)} · 📍 ${esc(r.city)} · ${esc(r.area)} · ${dateFmt(r.createdAt)}</li>`).join('')}</ul>`
      : '<p>Ainda sem cadastros.</p>') +
    '<h3>🚩 Denúncias pendentes</h3>' + (sum.reports.length
      ? sum.reports.map((r) => `<div class="admin-report"><p><strong>${r.type === 'job' ? '💼 Vaga' : r.type === 'testimonial' ? '💬 Depoimento' : '🧑‍💼 Candidato'}:</strong> ${esc(r.label)}</p>
          <p class="meta">${r.count} ${r.count === 1 ? 'denúncia' : 'denúncias'} · última ${dateFmt(r.lastAt)}${r.reason ? ` · motivo: “${esc(r.reason)}”` : ''}</p>
          <div class="card-actions">
            <button class="btn btn-danger btn-small" data-admin-delete="${r.type}:${r.itemId}" type="button">Excluir anúncio</button>
            <button class="btn btn-outline-dark btn-small" data-admin-resolve="${r.id}" type="button">Marcar resolvida</button>
          </div></div>`).join('')
      : '<p>✅ Nenhuma denúncia pendente.</p>') +
    '<h3>💬 Depoimentos aguardando aprovação</h3>' + (pendingTestimonials.length
      ? pendingTestimonials.map((t) => testimonialAdmin(t, true)).join('')
      : '<p>✅ Nenhum depoimento aguardando aprovação.</p>') +
    '<h3>💬 Depoimentos publicados</h3>' + (publishedTestimonials.length
      ? publishedTestimonials.map((t) => testimonialAdmin(t, false)).join('')
      : '<p>Nenhum depoimento publicado ainda.</p>') +
    '<h3>Vagas</h3>' + (data.jobs.map((j) => row('job', `${j.title} — ${j.company} (${j.city})`, j.id)).join('') || '<p>Nenhuma.</p>') +
    '<h3>Candidatos</h3>' + (data.candidates.map((c) => row('candidate', `${c.name} — ${c.profession || c.area} (${c.city})`, c.id)).join('') || '<p>Nenhum.</p>');
}

// ---------- Inicialização ----------
document.addEventListener('DOMContentLoaded', () => {
  fillSelect($('#filter-area'), AREAS, 'Todas as áreas');
  fillSelect($('#filter-city'), CITIES, 'Todas as cidades');
  document.querySelectorAll('.area-select').forEach((s) => fillSelect(s, AREAS, 'Selecione a área'));
  document.querySelectorAll('.city-select').forEach((s) => fillSelect(s, CITIES, 'Selecione a cidade'));

  // URLs limpas por cidade/aba: /vagas-adamantina etc. chegam como ?cidade= / ?aba=
  const params = new URLSearchParams(location.search);
  if (params.get('cidade') && CITIES.includes(params.get('cidade'))) $('#filter-city').value = params.get('cidade');
  if (params.get('aba') === 'candidatos') setTab('candidates');

  $('#share-top').addEventListener('click', () => share(SHARE_TEXTS.geral()));
  $('#share-bottom').addEventListener('click', () => share(SHARE_TEXTS.geral()));
  $('#share-wa').href = 'https://wa.me/?text=' + encodeURIComponent(SHARE_TEXTS.geral());
  $('#share-copy').addEventListener('click', (e) => copyLink(e.currentTarget));
  $('#success-share').addEventListener('click', () => share(successShareText));
  $('#success-close').addEventListener('click', () => { $('#success-modal').hidden = true; });
  $('#success-copy-code').addEventListener('click', async (e) => {
    const code = $('#success-code').textContent;
    try { await navigator.clipboard.writeText(code); e.currentTarget.textContent = '✅ Código copiado!'; }
    catch { prompt('Copie seu código:', code); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#success-modal').hidden) $('#success-modal').hidden = true;
  });

  $('#search').addEventListener('input', render);
  $('#filter-area').addEventListener('change', render);
  $('#filter-city').addEventListener('change', render);
  $('#tab-jobs').addEventListener('click', () => setTab('jobs'));
  $('#tab-candidates').addEventListener('click', () => setTab('candidates'));

  document.addEventListener('click', async (e) => {
    const sj = e.target.closest('[data-share-job]');
    if (sj) { const j = jobs.find((x) => x.id === sj.dataset.shareJob); if (j) share(SHARE_TEXTS.vaga(j), `Vaga: ${j.title} em ${j.city}`, `${SITE_URL}vaga/${j.id}`); return; }
    const sc = e.target.closest('[data-share-candidate]');
    if (sc) { const c = candidates.find((x) => x.id === sc.dataset.shareCandidate); if (c) share(SHARE_TEXTS.candidato(c), undefined, `${SITE_URL}candidato/${c.id}`); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) { const [type, id] = rm.dataset.remove.split(':'); removeWithCode(type, id); return; }
    const rp = e.target.closest('[data-report]');
    if (rp) { const [type, id] = rp.dataset.report.split(':'); reportItem(type, id); return; }
    if (e.target.closest('[data-clear-filters]')) {
      $('#search').value = ''; $('#filter-area').value = ''; $('#filter-city').value = ''; render(); return;
    }
    if (e.target.closest('[data-share-site]')) { share(SHARE_TEXTS.geral()); return; }
    if (e.target.closest('[data-retry]')) { loadAll(); return; }
    if (e.target.closest('[data-retry-testimonials]')) { loadTestimonials(); return; }
    const at = e.target.closest('[data-admin-approve-testimonial]');
    if (at) {
      await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: adminPassword, action: 'approve-testimonial', id: at.dataset.adminApproveTestimonial }) });
      adminLoad(); loadTestimonials(); return;
    }
    const ar = e.target.closest('[data-admin-resolve]');
    if (ar) {
      await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: adminPassword, action: 'resolve-report', reportId: ar.dataset.adminResolve }) });
      adminLoad(); return;
    }
    const ad = e.target.closest('[data-admin-delete]');
    if (ad) {
      const [type, id] = ad.dataset.adminDelete.split(':');
      if (!confirm('Excluir este anúncio definitivamente?')) return;
      await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: adminPassword, action: 'delete', type, id }) });
      adminLoad(); loadAll(); loadTestimonials();
    }
  });

  window.__formStartedAt = Date.now();
  $('#form-candidate').addEventListener('submit', (e) => {
    e.preventDefault();
    submitForm(e.target, '/api/candidates', $('#msg-candidate'), (data) =>
      showSuccess('candidate', data.managementCode, SHARE_TEXTS.trabalhador()));
  });
  $('#form-job').addEventListener('submit', (e) => {
    e.preventDefault();
    submitForm(e.target, '/api/jobs', $('#msg-job'), (data, body) =>
      showSuccess('job', data.managementCode, SHARE_TEXTS.empresa(body.company)));
  });
  $('#form-testimonial').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type=submit]');
    const msg = $('#msg-testimonial');
    btn.disabled = true; msg.className = 'form-msg'; msg.textContent = 'Enviando...';
    try {
      const body = Object.fromEntries(new FormData(form).entries());
      body._startedAt = window.__formStartedAt || 0;
      body.consent = body.consent === 'on';
      const res = await fetch('/api/testimonials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao enviar.');
      form.reset();
      msg.textContent = `✅ Obrigado! Seu depoimento foi recebido e aparece no site depois da aprovação do responsável. Guarde seu código para remover quando quiser: ${data.managementCode}`;
      loadTestimonials();
    } catch (err) {
      msg.className = 'form-msg err';
      msg.textContent = '⚠️ ' + (err instanceof TypeError ? 'Sem conexão no momento. Confira sua internet e tente de novo.' : err.message);
    } finally { btn.disabled = false; }
  });
  $('#form-admin').addEventListener('submit', async (e) => {
    e.preventDefault();
    adminPassword = new FormData(e.target).get('password');
    try { await adminLoad(); $('#msg-admin').textContent = '✅ Acesso liberado.'; }
    catch (err) { $('#msg-admin').className = 'form-msg err'; $('#msg-admin').textContent = '⚠️ ' + err.message; }
  });

  // Rodapé: razão social/CNPJ configuráveis (variáveis de ambiente na publicação)
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    if (cfg.legalName || cfg.cnpj) {
      const legal = ' · ' + [cfg.legalName, cfg.cnpj ? `CNPJ ${cfg.cnpj}` : ''].filter(Boolean).join(' · ');
      $('#legal').textContent = legal;
      const lt = $('#legal-terms'); if (lt) lt.textContent = legal;
    }
    if (cfg.contactEmail) $('#contact').textContent = `pelo e-mail ${cfg.contactEmail}`;
  }).catch(() => {});

  loadAll();
  loadTestimonials();
});

function setTab(t) {
  tab = t;
  $('#tab-jobs').classList.toggle('active', t === 'jobs');
  $('#tab-candidates').classList.toggle('active', t === 'candidates');
  $('#tab-jobs').setAttribute('aria-selected', String(t === 'jobs'));
  $('#tab-candidates').setAttribute('aria-selected', String(t === 'candidates'));
  render();
}
