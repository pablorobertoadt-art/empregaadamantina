const db = require('./_db');

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const data = await db.load();
      return db.send(res, 200, { candidates: data.candidates.map(db.publicCandidate) });
    }
    if (req.method === 'POST') {
      if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
      if (!(await db.rateLimit(req, 'cadastro', 8, 60 * 60 * 1000))) return db.send(res, 429, { error: 'Muitos cadastros em pouco tempo. Aguarde um pouco e tente de novo.' });
      const b = await db.readBody(req);
      if (db.tooFast(b)) return db.send(res, 400, { error: 'Envio rápido demais. Confira os dados e tente de novo.' });
      if (b.consent !== true && b.consent !== 'on') return db.send(res, 400, { error: 'É preciso autorizar a exibição pública do anúncio e do WhatsApp para contato.' });
      if (b.website) return db.send(res, 200, { ok: true }); // honeypot anti-spam
      const name = db.clean(b.name, 80);
      const area = db.clean(b.area, 40);
      const profession = db.clean(b.profession, 80);
      const experience = db.clean(b.experience, 600);
      const city = db.clean(b.city, 40);
      const wa = db.whatsapp(b.whatsapp);
      if (!name || !area || !city) return db.send(res, 400, { error: 'Preencha nome, área e cidade.' });
      if (!db.validWhatsapp(wa)) return db.send(res, 400, { error: 'WhatsApp inválido. Use DDD + número, ex.: (18) 99999-9999.' });
      const code = db.managementCode();
      const candidate = { id: db.id(), name, area, profession, experience, city, whatsapp: wa, createdAt: new Date().toISOString(), codeHash: db.hashCode(code) };
      const data = await db.load();
      data.candidates.unshift(candidate);
      await db.save(data);
      return db.send(res, 201, { ok: true, candidate: db.publicCandidate(candidate), managementCode: code });
    }
    return db.send(res, 405, { error: 'Método não permitido.' });
  } catch (err) { return db.handleError(res, err); }
};
