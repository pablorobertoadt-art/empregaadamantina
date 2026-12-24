const db = require('./_db');

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const data = await db.load();
      return db.send(res, 200, { jobs: data.jobs.map(db.publicJob) });
    }
    if (req.method === 'POST') {
      if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
      if (!(await db.rateLimit(req, 'cadastro', 8, 60 * 60 * 1000))) return db.send(res, 429, { error: 'Muitos cadastros em pouco tempo. Aguarde um pouco e tente de novo.' });
      const b = await db.readBody(req);
      if (db.tooFast(b)) return db.send(res, 400, { error: 'Envio rápido demais. Confira os dados e tente de novo.' });
      if (b.consent !== true && b.consent !== 'on') return db.send(res, 400, { error: 'É preciso autorizar a exibição pública do anúncio e do WhatsApp para contato.' });
      if (b.website) return db.send(res, 200, { ok: true }); // honeypot anti-spam
      const company = db.clean(b.company, 80);
      const title = db.clean(b.title, 80);
      const area = db.clean(b.area, 40);
      const city = db.clean(b.city, 40);
      const requirements = db.clean(b.requirements, 600);
      const salary = db.clean(b.salary, 60);
      const wa = db.whatsapp(b.whatsapp);
      if (!company || !title || !area || !city) return db.send(res, 400, { error: 'Preencha empresa, cargo, área e cidade.' });
      if (!db.validWhatsapp(wa)) return db.send(res, 400, { error: 'WhatsApp inválido. Use DDD + número, ex.: (18) 99999-9999.' });
      const code = db.managementCode();
      const job = { id: db.id(), company, title, area, city, requirements, salary, whatsapp: wa, createdAt: new Date().toISOString(), codeHash: db.hashCode(code) };
      const data = await db.load();
      data.jobs.unshift(job);
      await db.save(data);
      return db.send(res, 201, { ok: true, job: db.publicJob(job), managementCode: code });
    }
    return db.send(res, 405, { error: 'Método não permitido.' });
  } catch (err) { return db.handleError(res, err); }
};
