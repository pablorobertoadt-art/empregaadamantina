const db = require('./_db');

// Remove o próprio anúncio usando o código de gerenciamento recebido no cadastro.
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return db.send(res, 405, { error: 'Método não permitido.' });
    if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
    if (!(await db.rateLimit(req, 'remover', 15, 60 * 60 * 1000))) return db.send(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
    const b = await db.readBody(req);
    const type = b.type === 'candidate' ? 'candidates' : b.type === 'testimonial' ? 'testimonials' : 'jobs';
    const code = db.clean(b.code, 20);
    const data = await db.load();
    data[type] = data[type] || [];
    const before = data[type].length;
    data[type] = (data[type] || []).filter((item) => !(item.id === b.id && db.codeMatches(code, item.codeHash)));
    if (data[type].length === before) return db.send(res, 404, { error: 'Código não confere para este anúncio.' });
    db.resolveReportsFor(data, b.type === 'candidate' ? 'candidate' : b.type === 'testimonial' ? 'testimonial' : 'job', b.id);
    await db.save(data);
    return db.send(res, 200, { ok: true });
  } catch (err) { return db.handleError(res, err); }
};
