const db = require('./_db');

// Denúncia de anúncio (vaga ou candidato falso/abusivo).
// Não coleta dados de quem denuncia: só o anúncio, um motivo opcional
// (texto curto, sanitizado) e a data. O dono vê na área do administrador.
// Denúncias repetidas do mesmo anúncio apenas somam no contador.
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return db.send(res, 405, { error: 'Método não permitido.' });
    if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
    if (!(await db.rateLimit(req, 'denuncia', 10, 60 * 60 * 1000))) {
      return db.send(res, 429, { error: 'Muitas denúncias em pouco tempo. Aguarde um pouco.' });
    }
    const b = await db.readBody(req);
    if (b.website) return db.send(res, 200, { ok: true }); // honeypot anti-spam
    const type = ['candidate', 'job', 'testimonial'].includes(b.type) ? b.type : '';
    const itemId = db.clean(b.id, 40);
    const reason = db.clean(b.reason, 200);
    if (!type || !itemId) return db.send(res, 400, { error: 'Denúncia inválida.' });

    const data = await db.load();
    data.reports = data.reports || [];
    const list = type === 'candidate' ? data.candidates : type === 'testimonial' ? (data.testimonials || []).filter((t) => t.status === 'publicado') : data.jobs;
    if (!list.some((item) => item.id === itemId)) {
      return db.send(res, 404, { error: 'Este anúncio não existe mais.' });
    }
    const now = new Date().toISOString();
    const existing = data.reports.find(
      (r) => r.type === type && r.itemId === itemId && r.status === 'pendente'
    );
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.lastAt = now;
      if (reason && !existing.reason) existing.reason = reason;
    } else {
      data.reports.unshift({
        id: db.id(), type, itemId, reason, count: 1,
        status: 'pendente', createdAt: now, lastAt: now,
      });
    }
    await db.save(data);
    return db.send(res, 201, { ok: true });
  } catch (err) { return db.handleError(res, err); }
};
