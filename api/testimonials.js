const db = require('./_db');

// Depoimentos de trabalhadores e empresas.
// Segurança/operação: depoimento novo entra como "pendente" e só aparece
// publicamente depois que o dono aprova na área do administrador.
// Nunca pedimos WhatsApp, CPF, RG, senha ou dados bancários aqui.
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const data = await db.load();
      const testimonials = (data.testimonials || [])
        .filter((t) => t.status === 'publicado')
        .map(db.publicTestimonial);
      return db.send(res, 200, { testimonials });
    }
    if (req.method === 'POST') {
      if (!db.checkOrigin(req)) return db.send(res, 403, { error: 'Origem não autorizada.' });
      if (!(await db.rateLimit(req, 'depoimento', 5, 60 * 60 * 1000))) {
        return db.send(res, 429, { error: 'Muitos depoimentos em pouco tempo. Aguarde um pouco e tente de novo.' });
      }
      const b = await db.readBody(req);
      if (db.tooFast(b)) return db.send(res, 400, { error: 'Envio rápido demais. Confira os dados e tente de novo.' });
      if (b.consent !== true && b.consent !== 'on') {
        return db.send(res, 400, { error: 'É preciso autorizar a exibição pública do depoimento.' });
      }
      if (b.website) return db.send(res, 200, { ok: true }); // honeypot anti-spam
      const name = db.clean(b.name, 80);
      const city = db.clean(b.city, 40);
      const type = b.type === 'empresa' ? 'empresa' : b.type === 'trabalhador' ? 'trabalhador' : '';
      const text = db.clean(b.text, 400);
      if (!name || !city || !type || text.length < 10) {
        return db.send(res, 400, { error: 'Preencha nome, cidade, tipo e um depoimento curto (pelo menos 10 letras).' });
      }
      const code = db.managementCode();
      const testimonial = {
        id: db.id(), name, city, type, text,
        status: 'pendente',
        createdAt: new Date().toISOString(),
        codeHash: db.hashCode(code),
      };
      const data = await db.load();
      data.testimonials = data.testimonials || [];
      data.testimonials.unshift(testimonial);
      await db.save(data);
      return db.send(res, 201, {
        ok: true,
        status: 'pendente',
        testimonial: db.publicTestimonial(testimonial),
        managementCode: code,
      });
    }
    return db.send(res, 405, { error: 'Método não permitido.' });
  } catch (err) { return db.handleError(res, err); }
};
