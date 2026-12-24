'use strict';
/* Atendimento/auxílio automático do EmpregaAdamantina.
   Painel de ajuda rápida 100% local (frontend): respostas prontas para as
   dúvidas mais comuns, com atalho direto para a ação. Não coleta nenhum
   dado pessoal, não usa serviço externo e não custa nada.
   Se não resolver, a pessoa fala com o Pablo: WhatsApp de atendimento
   configurável pela variável de ambiente SUPPORT_WHATSAPP (api/config.js;
   nenhum número fica neste código) ou Instagram @pablo_rto. */
(function () {
  var onHome = !/^\/sobre/.test(location.pathname);
  var base = onHome ? '' : '/'; // âncoras da home a partir de /sobre
  var SITE_URL = location.origin + '/';
  var supportWhatsapp = ''; // preenchido via /api/config, se configurado

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Cada dúvida: pergunta (botão), resposta curta e ação direta opcional.
  var FAQ = [
    {
      q: '📝 Como cadastro meu currículo?',
      keys: 'cadastrar curriculo trabalho emprego procurar vaga',
      a: 'É rapidinho e sem senha: toque no botão abaixo, preencha nome, área, cidade e seu WhatsApp, autorize a exibição e clique em "Cadastrar grátis". Você recebe um código (ex.: EA-ABC123) — guarde, é com ele que você apaga o cadastro depois.',
      action: { label: '📝 Cadastrar meu currículo', href: base + '#cadastro' },
    },
    {
      q: '🏢 Como publico uma vaga da minha empresa?',
      keys: 'publicar vaga empresa contratar anuncio',
      a: 'Toque no botão abaixo, preencha empresa, cargo, área, cidade e o WhatsApp da empresa, autorize a exibição e clique em "Publicar vaga grátis". A vaga entra no ar na hora e os candidatos falam direto com você. Guarde o código recebido para encerrar a vaga quando contratar.',
      action: { label: '🏢 Publicar vaga grátis', href: base + '#empresa' },
    },
    {
      q: '💸 É grátis mesmo?',
      keys: 'gratis gratuito paga preco custo taxa',
      a: 'É grátis de verdade, para trabalhador e para empresa. Não pedimos cartão, Pix nem pagamento de nenhum tipo. Se alguém cobrar para você conseguir emprego usando o nome da plataforma, é golpe — denuncie o anúncio e avise o Pablo.',
      action: { label: '💼 Ver vagas abertas', href: base + '#vagas' },
    },
    {
      q: '🔒 Meus dados estão seguros?',
      keys: 'seguro seguranca dados privacidade cpf vazamento criptografado',
      a: 'Sim. O site é criptografado (HTTPS, o cadeado do navegador) e só pedimos o necessário para o contato: nome, área, cidade e WhatsApp. Nunca pedimos CPF, RG, senha ou dados bancários. Atenção: seu WhatsApp fica visível no anúncio para as empresas te chamarem — por isso pedimos sua autorização no cadastro, e você pode apagar tudo quando quiser com seu código.',
      action: { label: '🔒 Ler privacidade e termos', href: base + '#privacidade' },
    },
    {
      q: '🗑️ Como apago meu cadastro ou minha vaga?',
      keys: 'apagar remover excluir cadastro vaga codigo',
      a: 'Encontre seu anúncio na lista (aba Vagas ou Candidatos), toque em "Remover" no card dele e digite o código de gerenciamento que você recebeu no cadastro (ex.: EA-ABC123). Pronto: o anúncio e seus dados saem da plataforma na hora.',
      action: { label: '💼 Ir para a lista de anúncios', href: base + '#vagas' },
    },
    {
      q: '🤔 Esqueci meu código. E agora?',
      keys: 'esqueci perdi codigo gerenciamento remover',
      a: 'Sem problema. Fale com o Pablo (botões aqui embaixo) informando o nome e o WhatsApp que estão no anúncio. Ele confere se o anúncio é seu e remove para você. Por segurança, nunca passe código de verificação de SMS/WhatsApp para ninguém.',
      contact: true,
    },
    {
      q: '📞 Como a empresa me chama?',
      keys: 'empresa chama contato whatsapp entrevista resposta',
      a: 'Direto no seu WhatsApp: a empresa vê seu perfil na lista de candidatos e toca no botão de WhatsApp do seu card. Dica: deixe seu número certo, responda rápido e compartilhe o site — quanto mais empresas entrarem, mais chance de te chamarem.',
      action: { label: '📲 Compartilhar o site', share: true },
    },
    {
      q: '📲 Como compartilho com quem precisa?',
      keys: 'compartilhar divulgar mandar link amigo',
      a: 'Toque no botão abaixo e escolha WhatsApp, Facebook ou onde quiser — a mensagem já vai pronta, com a foto do site. Você também pode compartilhar uma vaga específica pelo botão "Compartilhar vaga" no card dela.',
      action: { label: '📲 Compartilhar agora', share: true },
    },
    {
      q: '📍 Sou de outra cidade. Posso cadastrar?',
      keys: 'outra cidade regiao lucelia dracena tupa osvaldo cruz vizinha',
      a: 'Pode! O EmpregaAdamantina é de Adamantina e região: Lucélia, Osvaldo Cruz, Dracena, Tupã, Flórida Paulista, Pacaembu, Parapuã e vizinhas. No cadastro, escolha sua cidade na lista (ou "Outra").',
      action: { label: '📝 Cadastrar meu currículo', href: base + '#cadastro' },
    },
    {
      q: '🚩 Como denuncio vaga ou cadastro falso?',
      keys: 'denunciar falso golpe fraude anuncio suspeito',
      a: 'No card da vaga ou do candidato, toque em "🚩 Denunciar". Você pode escrever o motivo (opcional) e não precisa se identificar. O Pablo recebe a denúncia e remove anúncios falsos ou abusivos. Nunca pague para conseguir emprego e desconfie de quem pede dinheiro ou código de verificação.',
      action: { label: '💼 Ir para a lista de anúncios', href: base + '#vagas' },
    },
    {
      q: '✏️ Quero corrigir meu anúncio. Como faço?',
      keys: 'corrigir editar alterar mudar anuncio erro',
      a: 'Por segurança, anúncio não se edita: remova o atual com seu código (botão "Remover" no card) e cadastre de novo com os dados certos. Leva menos de 1 minuto e você recebe um código novo — guarde ele.',
      action: { label: '💼 Ir para a lista de anúncios', href: base + '#vagas' },
    },
    {
      q: '👋 Quem criou esse site?',
      keys: 'quem criou dono responsavel pablo sobre',
      a: 'O EmpregaAdamantina foi criado pelo Pablo Roberto Santos da Silva, professor de Matemática e Física de Adamantina/SP, para conectar de graça quem procura emprego e quem contrata na nossa região.',
      action: { label: '👋 Conhecer o criador', href: '/sobre' },
    },
  ];

  function shareSite() {
    var text = '🚀 Empregos em Adamantina e região, 100% GRÁTIS!\n\nProcurando emprego? Cadastra seu currículo grátis e as empresas te chamam no WhatsApp.\nEmpresa contratando? Publica a vaga grátis.\n\n👉 ' + SITE_URL + '\n\nManda pra quem precisa! 💪';
    if (navigator.share) {
      navigator.share({ title: 'EmpregaAdamantina — empregos grátis em Adamantina e região', text: text, url: SITE_URL })
        .catch(function () { /* pessoa cancelou */ });
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  }

  function contactHtml() {
    var wa = supportWhatsapp
      ? '<a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="https://wa.me/' + supportWhatsapp +
        '?text=' + encodeURIComponent('Olá, Pablo! Preciso de ajuda no EmpregaAdamantina.') + '">💬 Falar com o Pablo no WhatsApp</a>'
      : '';
    return '<div class="help-contact">' +
      '<p><strong>Não resolveu?</strong> Fala direto com o Pablo:</p>' + wa +
      '<a class="btn btn-outline-dark btn-block" target="_blank" rel="noopener" href="https://instagram.com/pablo_rto">📷 Instagram @pablo_rto</a>' +
      '<p class="help-note">Este painel de ajuda não coleta nenhum dado seu.</p></div>';
  }

  function build() {
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'help-fab';
    fab.id = 'help-fab';
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'help-panel');
    fab.textContent = '💬 Ajuda';

    var panel = document.createElement('div');
    panel.className = 'help-panel';
    panel.id = 'help-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Ajuda rápida do EmpregaAdamantina');
    panel.innerHTML =
      '<div class="help-head"><strong>💬 Ajuda rápida</strong>' +
      '<button type="button" class="help-close" id="help-close" aria-label="Fechar ajuda">✕</button></div>' +
      '<p class="help-intro">Oi! 👋 Toque na sua dúvida que eu respondo na hora:</p>' +
      '<label class="sr-only" for="help-search">Buscar na ajuda</label>' +
      '<input id="help-search" type="search" placeholder="Buscar: código, grátis, apagar..." autocomplete="off">' +
      '<div id="help-answer" aria-live="polite"></div>' +
      '<div id="help-questions" class="help-questions"></div>' +
      '<div id="help-contact"></div>';

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    var questionsEl = panel.querySelector('#help-questions');
    var answerEl = panel.querySelector('#help-answer');
    var contactEl = panel.querySelector('#help-contact');
    var searchEl = panel.querySelector('#help-search');

    function renderContact() { contactEl.innerHTML = contactHtml(); }
    renderContact();

    function renderQuestions(filter) {
      var f = norm(filter);
      var items = FAQ.filter(function (item) {
        return !f || norm(item.q + ' ' + item.keys).indexOf(f) !== -1;
      });
      questionsEl.innerHTML = items.length
        ? items.map(function (item) {
            return '<button type="button" class="help-q" data-help-q="' + FAQ.indexOf(item) + '">' + esc(item.q) + '</button>';
          }).join('')
        : '<p class="help-empty">Não achei essa dúvida. Tente outra palavra ou fale com o Pablo aqui embaixo. 👇</p>';
    }
    renderQuestions('');

    function showAnswer(item) {
      var action = '';
      if (item.action && item.action.href) {
        action = '<a class="btn btn-green btn-block" href="' + esc(item.action.href) + '" data-help-go>' + esc(item.action.label) + '</a>';
      } else if (item.action && item.action.share) {
        action = '<button type="button" class="btn btn-share-big" data-help-share>' + esc(item.action.label) + '</button>';
      }
      answerEl.innerHTML =
        '<div class="help-answer-box"><p class="help-answer-q">' + esc(item.q) + '</p>' +
        '<p>' + esc(item.a) + '</p>' + action +
        '<button type="button" class="help-back" data-help-back>← Outras perguntas</button></div>';
      questionsEl.hidden = true;
      searchEl.hidden = true;
      answerEl.scrollIntoView({ block: 'nearest' });
      var back = answerEl.querySelector('[data-help-back]');
      if (back) back.focus();
    }
    function showQuestions() {
      answerEl.innerHTML = '';
      questionsEl.hidden = false;
      searchEl.hidden = false;
      renderQuestions(searchEl.value);
    }

    function openPanel() {
      panel.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      searchEl.focus();
    }
    function closePanel() {
      panel.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      fab.focus();
    }

    fab.addEventListener('click', function () { panel.hidden ? openPanel() : closePanel(); });
    panel.querySelector('#help-close').addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) closePanel();
    });
    searchEl.addEventListener('input', function () { showQuestions(); });
    panel.addEventListener('click', function (e) {
      var q = e.target.closest('[data-help-q]');
      if (q) { showAnswer(FAQ[Number(q.dataset.helpQ)]); return; }
      if (e.target.closest('[data-help-back]')) { showQuestions(); return; }
      if (e.target.closest('[data-help-share]')) { shareSite(); return; }
      if (e.target.closest('[data-help-go]')) { closePanel(); }
    });

    // WhatsApp de atendimento (se configurado na publicação)
    fetch('/api/config').then(function (r) { return r.json(); }).then(function (cfg) {
      if (cfg && cfg.supportWhatsapp) { supportWhatsapp = cfg.supportWhatsapp; renderContact(); }
    }).catch(function () { /* sem config, fica só o Instagram */ });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
