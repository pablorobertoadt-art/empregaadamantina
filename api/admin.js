const db = require('./_db');
const crypto = require('crypto');

// Área do dono: lista e remove qualquer anúncio.
// A senha NUNCA fica no código nem em texto puro: só o hash scrypt na
// variável de ambiente ADMIN_PASSWORD_HASH, no formato
//   scrypt:<salt-hex>:<hash-hex>
// Gere com: node tools/hash-password.js "sua-senha-forte"
function passwordOk(given) {
  const stored = process.env.ADMIN_PASSWORD_HASH || '';
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !given) return false;
  try {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const actual = crypto.scryptSync(String(given), salt, expected.length, { N: 16384, r: 8, p: 1 });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}

// Relatório de cadastros para o dono: totais, por cidade/área, recentes
// e denúncias pendentes. Nunca expõe código de gerenciamento nem hash.
function buildSummary(data) {
  const byKey = (key) => {
    const map = new Map();
    const bump = (item, field) => {
      const name = item[key] || 'Não informado';
      if (!map.has(name)) map.set(name, { name, jobs: 0, candidates: 0, total: 0 });
      const row = map.get(name); row[field]++; row.total++;
    };
    data.jobs.forEach((j) => bump(j, 'jobs'));
    data.candidates.forEach((c) => bump(c, 'candidates'));
    return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
  };
  const recent = [
    ...data.jobs.map((j) => ({ type: 'job', id: j.id, label: `${j.title} — ${j.company}`, city: j.city, area: j.area, createdAt: j.createdAt })),
    ...data.candidates.map((c) => ({ type: 'candidate', id: c.id, label: `${c.name} — ${c.profession || c.area}`, city: c.city, area: c.area, createdAt: c.createdAt })),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 10);
  const labelOf = (r) => {
    const list = r.type === 'candidate' ? data.candidates : r.type === 'testimonial' ? (data.testimonials || []) : data.jobs;
    const item = list.find((i) => i.id === r.itemId);
    if (!item) return '(anúncio já removido)';
    if (r.type === 'testimonial') return `Depoimento de ${item.name} (${item.city})`;
    return r.type === 'candidate'
      ? `${item.name} — ${item.profession || item.area} (${item.city})`
      : `${item.title} — ${item.company} (${item.city})`;
  };
  const reports = (data.reports || [])
    .filter((r) => r.status === 'pendente')
    .map((r) => ({
      id: r.id, type: r.type, itemId: r.itemId, label: labelOf(r),
      reason: r.reason || '', count: r.count || 1,
      createdAt: r.createdAt, lastAt: r.lastAt || r.createdAt,
    }));
  return {
    totals: {
      jobs: data.jobs.length,
      candidates: data.candidates.length,
      total: data.jobs.length + data.candidates.length,
      reportsPending: reports.length,
      testimonialsPending: (data.testimonials || []).filter((t) => t.status === 'pendente').length,
      testimonialsPublished: (data.testimonials || []).filter((t) => t.status === 'publicado').length,
    },
    byCity: byKey('city'),
    byArea: byKey('area'),
    recent,
    reports,
  };
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return db.send(res, 405, { error: 'Método não permitido.' });
    if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
    if (!process.env.ADMIN_PASSWORD_HASH) return db.send(res, 503, { error: 'ADMIN_PASSWORD_HASH não configurada no servidor.' });
    if (!(await db.rateLimit(req, 'admin', 10, 60 * 60 * 1000))) return db.send(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
    const b = await db.readBody(req);
    if (!passwordOk(b.password)) return db.send(res, 401, { error: 'Senha incorreta.' });
    const data = await db.load();
    if (b.action === 'approve-testimonial') {
      const t = (data.testimonials || []).find((item) => item.id === b.id && item.status === 'pendente');
      if (!t) return db.send(res, 404, { error: 'Depoimento pendente não encontrado.' });
      t.status = 'publicado';
      t.approvedAt = new Date().toISOString();
      await db.save(data);
      return db.send(res, 200, { ok: true });
    }
    if (b.action === 'delete') {
      const type = b.type === 'candidate' ? 'candidates' : b.type === 'testimonial' ? 'testimonials' : 'jobs';
      data[type] = data[type] || [];
      const before = data[type].length;
      data[type] = data[type].filter((item) => item.id !== b.id);
      if (data[type].length === before) return db.send(res, 404, { error: 'Anúncio não encontrado.' });
      db.resolveReportsFor(data, b.type === 'candidate' ? 'candidate' : b.type === 'testimonial' ? 'testimonial' : 'job', b.id);
      await db.save(data);
      return db.send(res, 200, { ok: true });
    }
    if (b.action === 'resolve-report') {
      const report = (data.reports || []).find((r) => r.id === b.reportId && r.status === 'pendente');
      if (!report) return db.send(res, 404, { error: 'Denúncia não encontrada.' });
      report.status = 'resolvida';
      report.resolvedAt = new Date().toISOString();
      await db.save(data);
      return db.send(res, 200, { ok: true });
    }
    return db.send(res, 200, {
      jobs: data.jobs.map(db.publicJob),
      candidates: data.candidates.map(db.publicCandidate),
      testimonials: (data.testimonials || []).map(db.publicTestimonial),
      summary: buildSummary(data),
    });
  } catch (err) { return db.handleError(res, err); }
};
