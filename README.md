# EmpregaAdamantina — site no ar

Atualizado em 2026-12-24.

# EmpregaAdamantina — versão pública

Plataforma gratuita de empregos de Adamantina e região (Lucélia, Osvaldo Cruz,
Dracena, Tupã e vizinhas). Trabalhador cadastra o currículo sem senha; empresa
publica vaga sem senha; contato direto pelo WhatsApp. Custo zero no plano
gratuito da Vercel + Upstash Redis gratuito.

## Como publicar na Vercel (grátis)

1. Crie uma conta gratuita em vercel.com (pode entrar com Google/GitHub).
2. Suba esta pasta para um repositório no GitHub (ou use o Vercel CLI:
   `npx vercel` dentro desta pasta e siga as perguntas).
3. Na Vercel: **Add New > Project**, importe o repositório. Não precisa
   configurar build (é site estático em `public/` + funções em `api/`).
4. **Banco de dados gratuito (obrigatório para salvar cadastros):**
   no projeto, aba **Storage > Create Database > Upstash Redis** (plano
   gratuito) e conecte ao projeto. A Vercel cria sozinha as variáveis
   `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
   Sem isso, o site abre mas os cadastros respondem erro 503 explicando —
   ele nunca finge que salvou.
5. **Variáveis de ambiente** (Settings > Environment Variables):
   - `ADMIN_PASSWORD_HASH` — hash da senha do dono (ver abaixo).
   - `LEGAL_NAME` e `CNPJ` — razão social e CNPJ exibidos no rodapé/termos.
     O dono autorizou o uso do CNPJ dele em 2026-12-24; o número **não**
     fica no código, só na variável de ambiente preenchida na publicação.
   - `CONTACT_EMAIL` — e-mail do responsável exibido nos termos (LGPD).
   - `SUPPORT_WHATSAPP` — WhatsApp de atendimento do dono, exibido no painel
     de ajuda (só dígitos com DDI+DDD, ex.: `55DDDNUMERO`). Se ficar vazio,
     o botão some e o atendimento cai para o Instagram @pablo_rto. Nenhum
     número pessoal fica no código.
6. **Deploy**. O endereço fica algo como `empregaadamantina.vercel.app`.
   Se o domínio final for diferente, troque `empregaadamantina.vercel.app`
   em `public/index.html` e `public/sobre.html` (canonical/OG),
   `public/sitemap.xml` e `public/robots.txt`, e faça novo deploy.

## Senha do dono (remover qualquer anúncio)

A senha nunca fica no código nem em texto puro — só o hash scrypt:

```bash
node tools/hash-password.js "uma-senha-forte-e-unica"
```

Cole o resultado (`ADMIN_PASSWORD_HASH=scrypt:...`) nas variáveis de ambiente
da Vercel. Para remover anúncios: abra o site, role até
**Área do administrador**, digite a senha e exclua o que precisar.

Cada trabalhador/empresa também recebe um **código de gerenciamento**
(ex.: `EA-ABC123`) no cadastro e remove o próprio anúncio pelo botão
"Remover" do card. No banco guarda-se apenas o hash do código.

## Rodar e testar localmente

```bash
npm run dev        # http://localhost:3000 (usa data/db.json local)
npm test           # testes de fumaça dos fluxos principais
```

Localmente, sem variáveis do Redis, os dados vão para `data/db.json`
(ignorado pelo Git). Para testar a área do dono local:
`ADMIN_PASSWORD_HASH=$(node tools/hash-password.js "senha-de-teste-123" | cut -d= -f2) npm run dev`

## Compartilhamento (Facebook/WhatsApp)

- Botão grande de compartilhar na página inicial, após cada cadastro e em
  cada vaga/candidato (Web Share API do celular; fallback WhatsApp/copiar).
- Ao colar o link no Facebook/WhatsApp aparece o **card grande com foto**
  (`public/og.png`, 1200×630), título e descrição — Open Graph completo.
- Vaga/candidato individual tem link próprio (`/vaga/<id>`,
  `/candidato/<id>`) com título/descrição específicos no card.
- **Validar a prévia após publicar:** abra o Facebook Sharing Debugger
  (developers.facebook.com/tools/debug), cole o link do site, clique em
  "Depurar" e depois em "Extrair novamente" (Scrape Again) se a imagem não
  aparecer de primeira. Faça o mesmo com um link de vaga. O WhatsApp usa o
  mesmo Open Graph; se a prévia antiga ficar em cache, o debugger ajuda a
  atualizar.

## Mini currículo do criador (/sobre)

Página pequena e rápida (`public/sobre.html`, acessível pelo link
"👋 Quem é Pablo? Conheça o criador" no rodapé): foto redonda do dono
(`public/pablo.jpg`, 480×480, ~27 KB, recorte quadrado da foto 3x4 do
currículo), nome, Adamantina/SP, professor de Matemática e Física,
empresário/gestor comercial (2024–2026), tecnólogo em Logística, criador
do EmpregaAdamantina e Instagram [@pablo_rto](https://instagram.com/pablo_rto).
Sem CPF, CNPJ (número), data de nascimento, endereço ou telefone pessoal.
SEO/OG próprios e entrada no `sitemap.xml`.

## Atendimento/auxílio automático (💬 Ajuda)

Botão flutuante **💬 Ajuda** em todas as páginas (home e `/sobre`), abrindo um
painel de ajuda rápida 100% local no frontend (`public/help.js`), sem custo,
sem serviço externo e **sem coletar nenhum dado** de quem pergunta:

- Respostas automáticas em português simples para as dúvidas mais comuns:
  como cadastrar currículo, como publicar vaga, é grátis mesmo?, dados
  seguros?, como apagar o cadastro (código), esqueci o código, como a
  empresa chama, como compartilhar, sou de outra cidade?, denunciar
  anúncio falso, corrigir anúncio e quem criou o site.
- Fluxo guiado: botão de pergunta → resposta curta → atalho direto para a
  ação (cadastrar, publicar vaga, ver vagas, compartilhar, privacidade).
  Tem busca dentro da ajuda (sem acento) e botão "← Outras perguntas".
- Não resolveu? Botões para falar com o Pablo: WhatsApp de atendimento
  (variável `SUPPORT_WHATSAPP`, ver acima) e Instagram
  [@pablo_rto](https://instagram.com/pablo_rto).

Limite honesto: é um painel de respostas prontas, não um robô de conversa
livre nem atendimento humano 24h. Dúvida fora da lista cai no WhatsApp/
Instagram do dono.

## Depoimentos

Seção **💬 Depoimentos** na página inicial: quem conseguiu emprego ou
contratou pelo EmpregaAdamantina conta como foi (nome, cidade, tipo
trabalhador/empresa, texto curto de até 400 letras e data). O formulário
**não pede WhatsApp**, CPF, RG nem senha — só nome, cidade, tipo, texto e
consentimento explícito de exibição pública. Nenhum depoimento é inventado:
sem depoimentos publicados, a seção mostra o convite "Seja o primeiro a
contar!".

**Aprovação (caminho escolhido por segurança):** depoimento novo entra como
**pendente** e **não aparece** no site até o dono aprovar. Para aprovar ou
excluir: abra o site → role até **Área do administrador** → digite a senha
do dono → em **"Depoimentos aguardando aprovação"**, toque em
**✅ Aprovar e publicar** ou **Excluir depoimento**. Depoimentos já
publicados ficam em **"Depoimentos publicados"**, também com botão de
excluir. Quem escreveu recebe um código de gerenciamento (guardado só como
hash) e pode remover o próprio depoimento pelo botão "Remover" do card;
qualquer pessoa pode **🚩 Denunciar** um depoimento publicado, e a denúncia
aparece na área do administrador. Anti-spam igual aos outros formulários:
rate limit (5/h por IP hasheado), honeypot, tempo mínimo de preenchimento,
checagem de origem, validação/sanitização no servidor e escape de HTML.

Backend: `api/testimonials.js` (`GET` lista só os publicados; `POST` cria
pendente), registrado no adaptador Netlify (`netlify/functions/emprega-api.js`);
o redirect `/api/*` do `netlify.toml` já cobre a rota nova.

## Denúncias de anúncio falso

Cada vaga/candidato tem botão **🚩 Denunciar**. A denúncia (`api/report.js`)
não coleta dados de quem denuncia — só o anúncio, um motivo opcional
(texto curto sanitizado) e a data; tem rate limit (10/h por IP hasheado),
checagem de origem e honeypot. Denúncias repetidas do mesmo anúncio somam
num contador. O dono vê as pendentes na área do administrador e pode
**excluir o anúncio** ou **marcar a denúncia como resolvida**. Remover/
excluir um anúncio encerra automaticamente as denúncias dele.

## Relatório de cadastros (para o dono acompanhar)

Como consultar: abra o site → role até **Área do administrador** → digite a
senha do dono. O relatório mostra na hora:

- **Totais**: currículos, vagas, total de cadastros e denúncias pendentes.
- **Por cidade** e **por área** (vagas × currículos × total, ordenado).
- **Cadastros recentes** (últimos 10, sem código de gerenciamento/hash).
- **Denúncias pendentes**, com motivo, contador e ações de excluir/resolver.
- Lista completa de vagas e candidatos, com exclusão.

O relatório é calculado na hora a partir do banco (sem custo extra e sem
expor código/hash). Atenção: a área do dono tem rate limit de 10 acessos/h
por IP — se consultar muitas vezes seguidas, aguarde um pouco.

## Aparecer no Google (SEO local)

Já incluído: título/descrição para "empregos Adamantina" e "vagas de emprego
Adamantina SP", Open Graph/Twitter, dados estruturados schema.org
(WebSite/Organization e JobPosting nas vagas), `sitemap.xml`, `robots.txt`,
URLs limpas por cidade (`/vagas-adamantina`, `/vagas-lucelia`,
`/vagas-osvaldo-cruz`, `/vagas-dracena`, `/vagas-tupa`) e página leve
mobile-first. Ranking não é garantido nem imediato; os passos abaixo, feitos
pelo dono com a conta Google dele, aceleram muito:

### Google Search Console (grátis)
1. Acesse search.google.com/search-console e entre com sua conta Google.
2. **Adicionar propriedade** > tipo **Prefixo do URL** > cole o endereço do
   site publicado.
3. Verifique a propriedade (o método por arquivo HTML ou meta tag é o mais
   simples; siga a instrução exibida).
4. Em **Sitemaps**, envie `sitemap.xml`.
5. Em **Inspeção de URL**, cole o endereço da página inicial e clique em
   **Solicitar indexação**. Repita para `/vagas-adamantina`.

### Perfil da Empresa no Google (grátis, para aparecer e receber avaliações)
1. Acesse google.com/business e entre com sua conta Google.
2. **Adicionar empresa**: nome "EmpregaAdamantina", categoria principal
   relacionada a empregos/recrutamento (ex.: "Agência de empregos").
3. Como é um serviço online da região, escolha atender a área de
   Adamantina e cidades vizinhas (sem exibir endereço residencial).
4. Adicione o link do site publicado, telefone/WhatsApp de contato e
   descrição curta ("Vagas de emprego e currículos gratuitos em Adamantina
   e região").
5. Conclua a verificação que o Google pedir (geralmente por telefone,
   e-mail ou vídeo). Depois de aprovado, o perfil aparece nas buscas e no
   Maps, e as pessoas podem **avaliar** — peça avaliação a quem conseguir
   emprego/contratar pela plataforma e responda todas.

## Segurança (resumo)

- HTTPS automático na Vercel + cabeçalhos CSP, HSTS, X-Content-Type-Options,
  Referrer-Policy, frame-ancestors/X-Frame-Options, Permissions-Policy.
- Coleta mínima: nunca CPF/RG/senha de trabalhador ou empresa/dados
  bancários. WhatsApp fica público **com consentimento explícito** no
  formulário e aviso nos termos (LGPD), removível pelo código.
- Códigos de gerenciamento com aleatoriedade criptográfica, guardados só
  como hash SHA-256, comparação em tempo constante.
- Senha do dono só como hash scrypt em variável de ambiente.
- Rate limiting por IP (hash) em cadastros/remoção/admin/denúncias, honeypot + tempo
  mínimo anti-spam, validação/sanitização e limites de tamanho no servidor,
  checagem de origem (CSRF), escape de HTML na exibição (XSS).
- Banco acessado só pelo servidor; credenciais só em variáveis de ambiente;
  nenhuma chave no frontend. Upstash/Vercel oferecem criptografia em
  trânsito (TLS) e em repouso no provedor.
- Logs da aplicação não registram dados pessoais.

Riscos restantes honestos: anúncio público expõe o WhatsApp de quem cadastra
(por desenho, com consentimento); rate limit simples não barra ataque
distribuído; o banco em chave única JSON é adequado ao volume inicial, não a
milhares de cadastros simultâneos; segurança da conta Vercel/Upstash/Google
do dono (ative verificação em duas etapas) é parte do sistema.
