const db = require('./_db');

// Configuração pública exibida no rodapé/termos.
// Razão social e CNPJ são preenchidos na publicação via variáveis de
// ambiente (o dono autorizou o uso do CNPJ dele em 2026-12-24; o número
// NÃO fica no código). Se vazios, o rodapé mostra só o nome da plataforma.
module.exports = async (req, res) => {
  return db.send(res, 200, {
    legalName: process.env.LEGAL_NAME || '',
    cnpj: process.env.CNPJ || '',
    contactEmail: process.env.CONTACT_EMAIL || '',
    // WhatsApp de atendimento do dono, exibido no painel de ajuda.
    // PLACEHOLDER configurável: defina SUPPORT_WHATSAPP na publicação
    // (só dígitos com DDI+DDD, ex.: 55DDDNUMERO). Vazio = botão oculto,
    // o atendimento cai para o Instagram. Nenhum número fica no código.
    supportWhatsapp: /^55\d{10,11}$/.test(String(process.env.SUPPORT_WHATSAPP || '').replace(/\D/g, ''))
      ? String(process.env.SUPPORT_WHATSAPP).replace(/\D/g, '')
      : '',
  });
};
