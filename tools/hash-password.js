// Gera o hash scrypt da senha do dono para a variável ADMIN_PASSWORD_HASH.
// Uso: node tools/hash-password.js "sua-senha-forte-e-unica"
// Cole o resultado na Vercel (Settings > Environment Variables). Nunca
// compartilhe a senha; o hash pode ficar na variável de ambiente.
const crypto = require('crypto');
const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Uso: node tools/hash-password.js "senha-com-pelo-menos-10-caracteres"');
  process.exit(1);
}
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
console.log(`ADMIN_PASSWORD_HASH=scrypt:${salt.toString('hex')}:${hash.toString('hex')}`);
