const { VERSAO, REPO, eventosNovos, FEEDS, lerItens, achar, classificar, maisNova, juntar, estavel, lerEventos, limpar } = Core;
const SYNC_URL = 'https://ghmusic-sync.ghmusic.workers.dev/v1/'; // servidor seu, só guarda pacotes criptografados
const ABAS = ['inicio', 'eventos', 'conta', 'visual', 'ajustes'];
const VISUAL_PADRAO = { tema: 'escuro', cor: '#2f8f6b', escala: 1, fonte: 'padrao', compacto: false, animar: true, t: 0 };
const CORES = [['#2f8f6b', 'Verde'], ['#2d6cdf', 'Azul'], ['#8257d9', 'Roxo'], ['#c2455b', 'Vinho'], ['#b8621b', 'Âmbar']];
const INTERVALO = 3 * 3600e3; // atualiza as informações a cada 3 horas
const FONTES = { padrao: 'Manrope, system-ui, sans-serif', serifa: 'Fraunces, Georgia, serif', mono: 'ui-monospace, Consolas, "Roboto Mono", monospace' };
const PAGINAS_OFICIAIS = [
  ['Itamaraty: notas à imprensa', 'https://www.gov.br/mre/pt-br/canais_atendimento/imprensa/notas-a-imprensa'],
  ['Planalto: agenda internacional', 'https://www.gov.br/planalto/pt-br/agenda-internacional'],
  ['Palácio do Eliseu', 'https://www.elysee.fr/'],
  ['Embaixada da França', 'https://br.diplomatie.gouv.fr/fr/actualites-evenements'],
  ['Embaixada do Catar', 'https://brasilia.embassy.qa/'],
  ['Campus France: agenda', 'https://www.bresil.campusfrance.org/agenda/statut/a-venir'],
];

const $ = s => document.querySelector(s);
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
function guardar(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.error(e); avisar('Não deu para salvar: armazenamento cheio.'); }
}

let estado = ler('ad-estado', {});
estado = { perfil: { nome: '', cargo: '', cidade: '', bio: '', foto: '', t: 0, ...estado.perfil }, visual: { ...VISUAL_PADRAO, ...estado.visual }, favs: estado.favs || {} };
let eventos = EVENTOS;
try { const salvos = localStorage.getItem('ad-eventos'); if (salvos && localStorage.getItem('ad-eventos-v') === VERSAO) eventos = lerEventos(salvos); } catch (e) { console.error(e); }
let noticias = ler('ad-noticias', []);
let achados = ler('ad-achados', {}); // publicações sobre o que falta em cada evento
let novos = ler('ad-novos', {});     // eventos com informação ainda não vista
let aba = 'inicio', quando = 'porvir', filtro = 'todos', busca = '', procurando = false, ultimaTentativa = 0, ultimaBusca = ler('ad-ultima', 0);
let codigo = ler('ad-codigo', ''), statusSync = '';

// h('div', {class:'x', onclick}, filhos...) — texto de fora entra sempre como texto, nunca como HTML
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat().filter(f => f || f === 0));
  return el;
}
const botao = (texto, onclick, classe = '', extra = {}) => h('button', { type: 'button', class: 'b ' + classe, onclick, ...extra }, texto);
const link = (texto, url, classe = '') => h('a', { class: 'b ' + classe, href: url, target: '_blank', rel: 'noopener' }, texto);

const hoje = () => new Date().toLocaleDateString('sv');
const dataBR = iso => new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
const periodo = e => e.fim ? `${dataBR(e.inicio)} a ${dataBR(e.fim)}` : dataBR(e.inicio);
const futuro = e => (e.fim || e.inicio) >= hoje();
const favorito = id => !!estado.favs[id]?.on;
const GRUPOS = { franca: 'França', arabe: 'Países árabes', francofono: 'Francófonos', brasil: 'Brasil' };

/* ---------- animações e janelas ---------- */
const animar = () => estado.visual.animar;
// troca o conteúdo com a animação de saída e entrada
function transicao(mudar, dir = 1) {
  document.documentElement.style.setProperty('--dir', dir);
  if (!animar() || !document.startViewTransition || document.hidden) return mudar();
  document.startViewTransition(mudar).ready.catch(() => {}); // um clique novo pode pular a anterior
}
function avisar(texto) {
  const a = h('div', { class: 'aviso' }, texto);
  $('#avisos').append(a);
  setTimeout(() => { a.classList.add('saindo'); setTimeout(() => a.remove(), 300); }, 3200);
}
const janela = $('#janela');
let fechandoJanela = null;
function abrirJanela(...conteudo) {
  clearTimeout(fechandoJanela); fechandoJanela = null;
  janela.classList.remove('saindo');
  janela.replaceChildren(h('div', {}, conteudo));
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}
function fecharJanela() {
  if (!janela.open || fechandoJanela) return;
  janela.classList.add('saindo');
  fechandoJanela = setTimeout(() => { fechandoJanela = null; janela.classList.remove('saindo'); janela.close(); }, animar() ? 200 : 0);
}
janela.addEventListener('cancel', e => { e.preventDefault(); fecharJanela(); });
janela.addEventListener('click', e => { if (e.target === janela) fecharJanela(); });

/* ---------- estado ---------- */
function aplicarVisual() {
  const v = estado.visual, r = document.documentElement;
  r.dataset.tema = v.tema === 'sistema' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro') : v.tema;
  r.style.setProperty('--destaque', CORES.some(c => c[0] === v.cor) ? v.cor : VISUAL_PADRAO.cor);
  r.style.setProperty('--escala', Math.min(1.3, Math.max(.9, +v.escala || 1)));
  r.style.setProperty('--fonte', FONTES[v.fonte] || FONTES.padrao);
  r.classList.toggle('compacto', !!v.compacto);
  r.classList.toggle('sem-animacao', !v.animar);
}
function salvarEstado() { guardar('ad-estado', estado); sincronizarLogo(); }
function mudarVisual(parte) {
  transicao(() => { Object.assign(estado.visual, parte, { t: Date.now() }); aplicarVisual(); desenhar(); salvarEstado(); }, 0);
}
function favoritar(id) {
  estado.favs[id] = { on: !favorito(id), t: Date.now() };
  salvarEstado();
  avisar(favorito(id) ? 'Evento salvo nos favoritos.' : 'Removido dos favoritos.');
}

/* ---------- telas ---------- */
function avatar(grande) {
  const p = estado.perfil, classe = 'avatar' + (grande ? ' grande' : '');
  return p.foto.startsWith('data:image/') ? h('img', { class: classe, src: p.foto, alt: 'Foto de perfil' })
    : h('div', { class: classe, 'aria-hidden': 'true' }, (p.nome.trim()[0] || 'A').toUpperCase());
}

function detalhes(e) {
  const estrela = botao('', () => { favoritar(e.id); pintar(); if (aba === 'eventos') pintarLista(); });
  const pintar = () => { estrela.textContent = favorito(e.id) ? '★ Favorito' : '☆ Favoritar'; estrela.classList.toggle('ativo', favorito(e.id)); };
  pintar();
  const bloco = (titulo, ...corpo) => h('div', {}, h('h3', {}, titulo), ...corpo);
  if (novos[e.id]) { delete novos[e.id]; guardar('ad-novos', novos); atualizarTela(); }
  const pend = e.pendencias || [], pubs = achados[e.id] || [];
  abrirJanela(
    h('div', { class: 'linha' }, h('span', { class: 'etiqueta' + (futuro(e) ? ' proximo' : '') }, futuro(e) ? 'Próximo' : 'Realizado'), h('span', { class: 'etiqueta' }, GRUPOS[e.grupo] || e.grupo)),
    h('h2', { id: 'janela-titulo' }, e.titulo),
    bloco('Quando', h('p', {}, periodo(e))),
    bloco('Onde', h('p', {}, e.cidade), h('p', { class: 'fraco' }, e.local)),
    bloco('Países representados', h('p', {}, e.paises.join(' · '))),
    bloco('Quem participa', h('ul', {}, e.participantes.map(p => h('li', {}, p)))),
    bloco('Sobre', h('p', {}, e.resumo)),
    pend.length > 0 && bloco('Ainda não divulgado', h('ul', {}, pend.map(p => h('li', {}, p.oque))), h('p', { class: 'fraco' }, 'O app procura nas fontes oficiais a cada 3 horas e avisa quando sair algo.')),
    pubs.length > 0 && bloco('Publicações oficiais que podem trazer o que falta', pubs.map(a => h('a', { class: 'noticia', href: a.url, target: '_blank', rel: 'noopener' },
      h('span', {}, a.titulo), h('small', { class: 'fraco' }, `${a.fonte} · ${new Date(a.data).toLocaleDateString('pt-BR')}`)))),
    h('div', { class: 'linha' }, link('Abrir fonte: ' + e.fonte, e.url, 'forte'), estrela, botao('Fechar', fecharJanela)),
  );
}

const BANDEIRAS = { 'Brasil': 'br', 'França': 'fr', 'Emirados Árabes Unidos': 'ae', 'Egito': 'eg', 'Arábia Saudita': 'sa', 'Catar': 'qa', 'Haiti': 'ht', 'Benin': 'bj', 'República do Congo': 'cg', 'Comores': 'km' };
const paises = e => h('span', { class: 'linha paises' }, e.paises.map(p => h('span', { class: 'pais' }, h('i', { class: 'bandeira ' + (BANDEIRAS[p] || ''), 'aria-hidden': 'true' }), p)));
const diasAte = iso => Math.max(0, Math.round((new Date(iso + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5));
const emDias = n => n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Em ${n} dias`;

function cartaoEvento(e) {
  const d = new Date(e.inicio + 'T12:00');
  return h('button', { type: 'button', class: 'cartao evento g-' + e.grupo + (e.destaque ? ' destaque' : ''), onclick: () => detalhes(e) },
    h('span', { class: 'data', title: periodo(e) },
      h('b', {}, String(d.getDate()).padStart(2, '0')),
      h('span', {}, d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')),
      h('small', {}, String(d.getFullYear()))),
    h('span', { class: 'corpo' },
      h('span', { class: 'linha' }, h('span', { class: 'etiqueta grupo' }, GRUPOS[e.grupo] || e.grupo), e.tipo === 'embaixada' && h('span', { class: 'etiqueta' }, 'Embaixada'), futuro(e) && h('span', { class: 'etiqueta proximo' }, e.inicio >= hoje() ? emDias(diasAte(e.inicio)) : 'Em andamento'), favorito(e.id) && h('span', { class: 'estrela', 'aria-label': 'favorito' }, '★'), novos[e.id] && h('span', { class: 'etiqueta novo' }, 'Informação nova')),
      h('strong', {}, e.titulo),
      h('span', { class: 'fraco' }, e.cidade),
      paises(e)),
  );
}

function listaNoticias() {
  if (!noticias.length) return [h('p', { class: 'fraco' }, ultimaBusca ? 'Nada novo sobre o Brasil com a França ou países árabes nas últimas publicações dos canais oficiais.' : procurando ? 'Consultando os canais oficiais…' : 'Ainda não consegui consultar as fontes.')];
  return noticias.slice(0, 12).map(n => h('a', { class: 'noticia g-' + n.grupo, href: n.url, target: '_blank', rel: 'noopener' },
    h('span', {}, n.titulo),
    h('small', { class: 'fraco' }, `${n.fonte} · ${new Date(n.data).toLocaleDateString('pt-BR')} · ${GRUPOS[n.grupo] || ''}`)));
}

function verEventos(q, f) { quando = q; filtro = f; busca = ''; irPara('eventos'); }
const hhmm = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const telas = {
  inicio() {
    const nome = estado.perfil.nome.trim().split(/\s+/)[0];
    const hora = new Date().getHours();
    const porData = (a, b) => a.inicio.localeCompare(b.inicio);
    const prox = eventos.filter(e => futuro(e) && e.tipo !== 'embaixada').sort(porData)[0];
    const catar = eventos.filter(e => e.destaque).sort((a, b) => futuro(b) - futuro(a) || porData(b, a))[0];
    const embaixadas = eventos.filter(e => futuro(e) && e.tipo === 'embaixada' && !e.destaque).sort(porData).slice(0, 3);
    const passados = eventos.filter(e => !futuro(e) && e.tipo !== 'embaixada');
    const numero = (n, rotulo, f, g) => h('button', { type: 'button', class: 'cartao numero g-' + g, onclick: () => verEventos('passados', f) }, h('b', {}, String(n)), h('span', {}, rotulo));
    return [
      h('header', { class: 'capa' },
        h('div', { class: 'linha' }, avatar(), h('div', { class: 'cresce' },
          h('p', { class: 'sobrenome' }, new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })),
          h('h1', {}, `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}${nome ? ', ' + nome : ''}!`))),
        h('p', {}, 'Bem-vindo à Agenda Diplomática: os encontros presidenciais do Brasil com a França, os países árabes e os francófonos.')),
      eventos.some(e => novos[e.id]) && h('section', { class: 'secao' }, h('h2', {}, 'Saiu informação nova'), eventos.filter(e => novos[e.id]).map(cartaoEvento)),
      h('section', { class: 'secao' },
        h('div', { class: 'linha entre' }, h('h2', {}, 'Próximo na agenda'), botao('Ver todos', () => verEventos('porvir', 'todos'), 'leve')),
        prox ? cartaoEvento(prox) : h('p', { class: 'cartao fraco' }, 'Nenhum evento futuro confirmado em fonte oficial.')),
      catar && h('section', { class: 'secao' },
        h('div', { class: 'linha entre' }, h('h2', {}, 'Embaixada do Catar em Brasília'), botao('Ver embaixadas', () => verEventos('porvir', 'embaixada'), 'leve')),
        cartaoEvento(catar)),
      h('div', { class: 'numeros' },
        numero(passados.length, 'já realizados', 'todos', 'brasil'),
        numero(passados.filter(e => e.grupo === 'franca').length, 'com a França', 'franca', 'franca'),
        numero(passados.filter(e => e.grupo === 'arabe').length, 'com árabes', 'arabe', 'arabe'),
        numero(passados.filter(e => e.grupo === 'francofono').length, 'francófonos', 'francofono', 'francofono')),
      embaixadas.length > 0 && h('section', { class: 'secao' }, h('h2', {}, 'Nas embaixadas'), embaixadas.map(cartaoEvento)),
      h('section', { class: 'cartao' },
        h('div', { class: 'linha entre' }, h('h2', {}, 'Novidades oficiais'), botao(procurando ? 'Atualizando…' : 'Atualizar agora', () => procurar(true), procurando ? 'girando' : '', { disabled: procurando })),
        h('p', { class: 'fraco' }, (ultimaBusca ? `Atualizado às ${hhmm(ultimaBusca)}. ` : '') + 'Atualiza sozinho a cada 3 horas' + (ultimaTentativa ? ` (próxima às ${hhmm(ultimaTentativa + INTERVALO)}).` : '.')),
        listaNoticias()),
      h('section', { class: 'cartao' }, h('h2', {}, 'Conferir direto na fonte'), h('div', { class: 'linha' }, PAGINAS_OFICIAIS.map(([t, u]) => link(t, u)))),
    ];
  },

  eventos() {
    const nPorVir = eventos.filter(futuro).length;
    const filtros = [['todos', 'Todos'], ['franca', 'França'], ['arabe', 'Países árabes'], ['francofono', 'Francófonos'], ['embaixada', 'Embaixadas'], ['favoritos', '★ Favoritos']];
    const parte = (id, texto, n) => h('button', { type: 'button', 'aria-pressed': String(quando === id), onclick: () => trocarPeriodo(id) }, `${texto} (${n})`);
    return [
      h('h1', {}, 'Eventos'),
      h('div', { class: 'segmentos' + (quando === 'passados' ? ' direita' : ''), role: 'group', 'aria-label': 'Período' }, parte('porvir', 'Por vir', nPorVir), parte('passados', 'Já passaram', eventos.length - nPorVir)),
      h('input', { type: 'search', placeholder: 'Buscar país, cidade ou pessoa', 'aria-label': 'Buscar eventos', value: busca, oninput: e => { busca = e.target.value; pintarLista(); } }),
      h('div', { class: 'linha', role: 'group', 'aria-label': 'Filtro' }, filtros.map(([id, t]) => botao(t, () => transicao(() => { filtro = id; desenhar(); }, 0), 'ficha' + (filtro === id ? ' ativo' : ''), { 'aria-pressed': String(filtro === id) }))),
      h('div', { id: 'lista' }, cartoesFiltrados()),
    ];
  },

  conta() {
    const p = estado.perfil;
    const campo = (rotulo, chave, max, tag = 'input') => h('label', { class: 'campo' }, rotulo, h(tag, {
      type: tag === 'input' ? 'text' : null, maxlength: max, value: p[chave],
      oninput: e => { estado.perfil[chave] = e.target.value; estado.perfil.t = Date.now(); salvarEstado(); },
    }));
    const arquivo = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => trocarFoto(e.target.files[0]) });
    const favs = eventos.filter(e => favorito(e.id));
    return [
      h('h1', {}, 'Conta'),
      h('section', { class: 'cartao' },
        h('div', { class: 'linha' }, avatar(true), h('div', { class: 'linha cresce' }, botao('Escolher foto', () => arquivo.click(), 'forte'),
          p.foto && botao('Remover foto', () => transicao(() => { Object.assign(estado.perfil, { foto: '', t: Date.now() }); salvarEstado(); desenhar(); }, 0))), arquivo),
        campo('Nome', 'nome', 60), campo('Cargo ou ocupação', 'cargo', 60), campo('Cidade', 'cidade', 60), campo('Sobre você', 'bio', 280, 'textarea'),
        h('p', { class: 'fraco' }, 'Salvo automaticamente neste aparelho. Para ter o mesmo no outro, ligue a sincronização em Ajustes.')),
      h('section', { class: 'cartao' }, h('h2', {}, `Favoritos (${favs.length})`), favs.length ? favs.map(cartaoEvento) : h('p', { class: 'fraco' }, 'Abra um evento e toque em “Favoritar”.')),
    ];
  },

  visual() {
    const v = estado.visual;
    const opcoes = (titulo, chave, lista) => h('section', { class: 'cartao' }, h('h2', {}, titulo),
      h('div', { class: 'linha' }, lista.map(([valor, t]) => botao(t, () => mudarVisual({ [chave]: valor }), v[chave] === valor ? 'ativo' : '', { 'aria-pressed': String(v[chave] === valor) }))));
    const chave = (t, k) => h('label', { class: 'chave' }, h('span', {}, t), h('input', { type: 'checkbox', checked: v[k], onchange: e => { const marcado = e.target.checked; setTimeout(() => mudarVisual({ [k]: marcado }), 250); } }));
    return [
      h('h1', {}, 'Personalização'),
      opcoes('Tema', 'tema', [['escuro', 'Escuro'], ['claro', 'Claro'], ['sistema', 'Igual ao sistema']]),
      h('section', { class: 'cartao' }, h('h2', {}, 'Cor de destaque'), h('div', { class: 'linha' }, CORES.map(([c, t]) => h('button', { type: 'button', class: 'cor', style: '--c:' + c, 'aria-label': t, title: t, 'aria-pressed': String(v.cor === c), onclick: () => mudarVisual({ cor: c }) })))),
      opcoes('Tamanho do texto', 'escala', [[.9, 'Pequeno'], [1, 'Médio'], [1.15, 'Grande'], [1.3, 'Enorme']]),
      opcoes('Fonte', 'fonte', [['padrao', 'Padrão'], ['serifa', 'Com serifa'], ['mono', 'Monoespaçada']]),
      h('section', { class: 'cartao' }, chave('Layout compacto', 'compacto'), chave('Animações', 'animar')),
      botao('Restaurar padrão', () => mudarVisual(VISUAL_PADRAO)),
    ];
  },

  ajustes() {
    const entrada = h('input', { type: 'text', placeholder: 'Cole o código do outro aparelho', 'aria-label': 'Código de sincronização', autocomplete: 'off', spellcheck: 'false' });
    return [
      h('h1', {}, 'Ajustes'),
      h('section', { class: 'cartao' }, h('h2', {}, 'Sincronizar PC e celular'),
        codigo ? [
          h('p', {}, 'Digite ou cole este código no outro aparelho, em Ajustes:'),
          h('div', { class: 'codigo' }, codigo.match(/.{4}/g).join('-')),
          h('p', { class: 'fraco' }, 'Quem tiver o código vê o seu perfil. Não compartilhe.'),
          h('p', { class: 'fraco', id: 'status-sync' }, statusSync),
          h('div', { class: 'linha' },
            botao('Copiar código', () => navigator.clipboard.writeText(codigo).then(() => avisar('Código copiado.'), () => avisar('Selecione o código e copie.')), 'forte'),
            botao('Sincronizar agora', () => sincronizar().then(() => avisar(statusSync))),
            botao('Desconectar', () => transicao(() => { codigo = ''; statusSync = ''; guardar('ad-codigo', ''); desenhar(); }, 0))),
        ] : [
          h('p', {}, 'Leva perfil, foto, favoritos e personalização de um aparelho para o outro, com criptografia.'),
          botao('Criar código neste aparelho', () => conectar([...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('')), 'forte'),
          h('div', { class: 'linha' }, h('div', { class: 'cresce' }, entrada), botao('Conectar', () => {
            const c = entrada.value.toLowerCase().replace(/[^0-9a-f]/g, '');
            if (c.length !== 20) return avisar('O código tem 20 caracteres. Confira e tente de novo.');
            conectar(c);
          })),
        ]),
      h('section', { class: 'cartao' }, h('h2', {}, 'Notificações'),
        h('label', { class: 'chave' }, h('span', {}, 'Avisar quando surgir um evento novo'), h('input', { type: 'checkbox', checked: ler('ad-notificar', true), onchange: e => { guardar('ad-notificar', e.target.checked); avisosNativos()?.conferir({ ligado: e.target.checked }); } })),
        h('p', { class: 'fraco' }, window.Capacitor?.isNativePlatform?.() ? 'Com o app fechado, o Android confere a cada 3 horas, mais ou menos.' : 'No PC o aviso aparece enquanto o app estiver aberto, mesmo minimizado.'),
        botao('Testar notificação', testarNotificacao)),
      h('section', { class: 'cartao' }, h('h2', {}, 'Atualizações'),
        h('p', {}, 'Versão instalada: ' + VERSAO),
        h('label', { class: 'chave' }, h('span', {}, 'Avisar sozinho quando houver versão nova'), h('input', { type: 'checkbox', checked: ler('ad-auto', true), onchange: e => guardar('ad-auto', e.target.checked) })),
        botao('Procurar atualização', () => verificarVersao(true))),
      h('section', { class: 'cartao' }, h('h2', {}, 'De onde vêm as informações'),
        h('p', { class: 'fraco' }, 'A lista de eventos traz o link da página de cada item (Agência Brasil e Agência Gov, canais do governo federal, e os sites oficiais franceses para a agenda das embaixadas, que é atualizada junto com a lista). As novidades vêm desses canais e do Palácio do Eliseu. Os sites do Itamaraty e do Planalto bloqueiam leitura automática: abra pelos botões abaixo.'),
        h('div', { class: 'linha' }, PAGINAS_OFICIAIS.map(([t, u]) => link(t, u)))),
    ];
  },
};

function cartoesFiltrados() {
  const q = limpar(busca.trim()), porVir = quando === 'porvir';
  const lista = eventos.filter(e => futuro(e) === porVir
    && (filtro === 'todos' || (filtro === 'favoritos' ? favorito(e.id) : filtro === 'embaixada' ? e.tipo === 'embaixada' : e.grupo === filtro))
    && (!q || limpar([e.titulo, e.cidade, e.local, e.resumo, ...e.paises, ...e.participantes].join(' ')).includes(q)))
    .sort((a, b) => (filtro === 'embaixada' ? !!b.destaque - !!a.destaque : 0) || (porVir ? a.inicio.localeCompare(b.inicio) : b.inicio.localeCompare(a.inicio)));
  const anos = [...new Set(lista.map(e => e.inicio.slice(0, 4)))];
  const blocos = anos.map(ano => h('section', { class: 'secao' }, h('h2', { class: 'ano' }, ano), h('div', { class: 'grade' }, lista.filter(e => e.inicio.startsWith(ano)).map(cartaoEvento))));
  if (!lista.length) blocos.push(h('p', { class: 'cartao fraco' }, 'Nenhum evento encontrado com esse filtro.'));
  if (porVir && filtro === 'embaixada') blocos.push(h('p', { class: 'cartao fraco' }, 'Embaixadas árabes: até 08/12/2026 não achamos recepção ou evento futuro anunciado. O site da Embaixada do Catar não respondeu à nossa consulta.'));
  if (porVir) blocos.push(h('p', { class: 'fraco' }, 'Só entram aqui eventos publicados por fontes oficiais. Anúncios novos aparecem em “Novidades oficiais”, no Início.'));
  return blocos;
}
function pintarLista() { $('#lista')?.replaceChildren(...cartoesFiltrados()); }
function trocarPeriodo(novo) {
  if (quando === novo) return;
  transicao(() => {
    quando = novo;
    desenhar();
    $('.segmentos').classList.add(novo === 'passados' ? 'da-direita' : 'da-esquerda');
  }, novo === 'passados' ? 1 : -1);
}

function desenhar() {
  const pagina = h('div', { class: 'pagina' }, telas[aba]());
  [...pagina.children].forEach((c, i) => c.style.setProperty('--i', i));
  const tela = $('#tela'), y = tela.scrollTop;
  tela.replaceChildren(pagina);
  tela.scrollTop = y;
  document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aba === aba)));
  $('.abas').style.setProperty('--aba', ABAS.indexOf(aba));
}
let tirarEntrada;
function irPara(nova) {
  if (nova === aba || !ABAS.includes(nova)) return;
  const dir = ABAS.indexOf(nova) > ABAS.indexOf(aba) ? 1 : -1;
  transicao(() => {
    aba = nova;
    desenhar();
    $('#tela').scrollTop = 0;
    $('#tela').classList.add('entrando');
    clearTimeout(tirarEntrada);
    tirarEntrada = setTimeout(() => $('#tela').classList.remove('entrando'), 800);
  }, dir);
}
// redesenha sem tirar o cursor de quem está digitando
function atualizarTela() { if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) desenhar(); }

async function trocarFoto(file) {
  if (!file) return;
  try {
    const img = await createImageBitmap(file);
    const lado = Math.min(img.width, img.height), c = h('canvas', { width: 256, height: 256 });
    c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
    transicao(() => { Object.assign(estado.perfil, { foto: c.toDataURL('image/jpeg', .85), t: Date.now() }); salvarEstado(); desenhar(); }, 0);
  } catch (e) { console.error(e); avisar('Não consegui abrir essa imagem. Tente um JPG ou PNG.'); }
}

/* ---------- rede ---------- */
// no Android o pedido sai pelo lado nativo (os feeds não liberam CORS)
async function baixar(url) {
  const nativo = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins.CapacitorHttp;
  if (nativo) {
    const r = await nativo.get({ url, responseType: 'text', connectTimeout: 15000, readTimeout: 15000 });
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    return String(r.data);
  }
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

/* ---------- notificações ---------- */
// no Android quem avisa é o lado nativo, que também confere com o app fechado
const avisosNativos = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins.Avisos;
function notificar(titulo, texto, aoTocar) {
  const n = new Notification(titulo, { body: texto, icon: 'icon.png' });
  n.onclick = () => { window.focus(); aoTocar?.(); };
}
function avisarEventosNovos(lista) {
  const ligado = ler('ad-notificar', true);
  const nativo = avisosNativos();
  if (nativo) return nativo.conferir({ ligado, eventos: lista.map(({ id, titulo }) => ({ id, titulo })) }).catch(e => console.warn('avisos:', e.message));
  const vistos = ler('ad-vistos', null);
  const novidades = eventosNovos(vistos, lista);
  guardar('ad-vistos', [...new Set([...(vistos || []), ...lista.map(e => e.id)])]);
  if (!ligado || !novidades.length) return;
  if (novidades.length === 1) notificar('Novo evento na agenda', novidades[0].titulo, () => detalhes(novidades[0]));
  else notificar(`${novidades.length} eventos novos na agenda`, novidades.map(e => e.titulo).join(' • '), () => verEventos('porvir', 'todos'));
}
async function testarNotificacao() {
  const nativo = avisosNativos();
  if (!nativo) return notificar('Agenda Diplomática', 'As notificações estão funcionando.');
  const { ok } = await nativo.testar();
  if (!ok) avisar('As notificações estão bloqueadas. Libere nas configurações do Android, em Apps.');
}

// marca eventos que ganharam publicação ou tiveram dados completados na lista oficial
function guardarInformacoes(lista, publicacoes) {
  let quantos = 0;
  const marcar = id => { if (!novos[id]) quantos++; novos[id] = true; };
  for (const e of lista) {
    const antes = eventos.find(x => x.id === e.id);
    if (!antes || estavel({ ...antes, pendencias: 0 }) !== estavel({ ...e, pendencias: 0 })) marcar(e.id);
  }
  for (const [id, pubs] of Object.entries(publicacoes)) if (pubs.some(p => !(achados[id] || []).some(a => a.url === p.url))) marcar(id);
  eventos = lista; achados = publicacoes;
  guardar('ad-achados', achados); guardar('ad-novos', novos);
  return quantos;
}

async function procurar(manual) {
  if (procurando) return;
  procurando = true; ultimaTentativa = Date.now(); atualizarTela();
  const r = await Promise.allSettled(FEEDS.map(async ([fonte, url, idioma]) => lerItens(await baixar(url), fonte, idioma)));
  const certos = r.filter(x => x.status === 'fulfilled');
  r.forEach(x => x.status === 'rejected' && console.warn('feed:', x.reason?.message));
  const itens = certos.flatMap(x => x.value);
  let novas = 0;
  if (certos.length) {
    const porUrl = new Map(noticias.map(n => [n.url, n]));
    for (const { titulo, url, fonte, data, resumo, idioma } of itens) {
      const grupo = classificar(`${titulo} ${resumo}`, idioma);
      if (!grupo || data < Date.now() - 120 * 864e5) continue;
      if (!porUrl.has(url)) novas++;
      porUrl.set(url, { titulo, url, grupo, fonte, data });
    }
    noticias = [...porUrl.values()].filter(n => n.data > Date.now() - 120 * 864e5).sort((a, b) => b.data - a.data).slice(0, 40);
    ultimaBusca = Date.now();
    guardar('ad-noticias', noticias); guardar('ad-ultima', ultimaBusca);
  }
  // do GitHub do app: lista completada e o que o coletor achou enquanto o app estava fechado
  const doRepo = nome => baixar(`https://raw.githubusercontent.com/${REPO}/main/${nome}`);
  let lista = eventos, remotos = {};
  try {
    const texto = await doRepo('eventos.js');
    lista = lerEventos(texto);
    localStorage.setItem('ad-eventos', texto); localStorage.setItem('ad-eventos-v', VERSAO);
  } catch (e) { console.warn('lista online:', e.message); }
  try { remotos = JSON.parse(await doRepo('achados.json')); } catch (e) { console.warn('achados online:', e.message); }
  const antes = {};
  for (const e of lista) antes[e.id] = [...(achados[e.id] || []), ...(Array.isArray(remotos?.[e.id]) ? remotos[e.id] : [])];
  const completados = guardarInformacoes(lista, achar(lista, itens, antes));
  avisarEventosNovos(lista);
  procurando = false; atualizarTela();
  if (completados) avisar('Saiu informação nova sobre ' + (completados === 1 ? 'um evento.' : completados + ' eventos.'));
  else if (manual) avisar(!certos.length ? 'Sem conexão com as fontes. Tente de novo.' : novas ? `${novas} ${novas === 1 ? 'novidade' : 'novidades'}!` : 'Nenhuma novidade agora.');
  else if (novas) avisar('Há novidades oficiais na aba Início.');
}

async function verificarVersao(manual) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (r.status === 404) return manual && avisar('Ainda não há versão publicada no GitHub.');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rel = await r.json();
    if (!maisNova(rel.tag_name, VERSAO)) return manual && avisar('Você já está na versão mais recente.');
    if (!manual && (janela.open || ler('ad-pulada', '') === rel.tag_name)) return;
    ofertaDeVersao(rel);
  } catch (e) { console.warn('atualização:', e.message); if (manual) avisar('Não consegui falar com o GitHub. Tente mais tarde.'); }
}
function ofertaDeVersao(rel) {
  const ext = window.Capacitor?.isNativePlatform?.() ? '.apk' : '.exe';
  const arquivo = rel.assets?.find(a => a.name.endsWith(ext))?.browser_download_url || rel.html_url;
  const url = String(arquivo).startsWith(`https://github.com/${REPO}/`) ? arquivo : `https://github.com/${REPO}/releases/latest`;
  const baixarNova = link('Baixar versão nova', url, 'forte');
  baixarNova.addEventListener('click', () => setTimeout(fecharJanela, 100));
  abrirJanela(
    h('h2', { id: 'janela-titulo' }, `Versão ${String(rel.tag_name).replace(/^v/, '')} disponível`),
    h('p', {}, `Você está na ${VERSAO}. Quer baixar a mais recente?`),
    rel.body && h('p', { class: 'fraco', style: 'white-space:pre-line' }, String(rel.body).slice(0, 600)),
    h('div', { class: 'linha' }, baixarNova, botao('Agora não', () => { guardar('ad-pulada', rel.tag_name); fecharJanela(); })),
  );
}

/* ---------- sincronização (ponta a ponta) ---------- */
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
const de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function chaves() {
  const canal = [...await sha('agdip-canal:' + codigo)].map(b => b.toString(16).padStart(2, '0')).join('');
  const chave = await crypto.subtle.importKey('raw', await sha('agdip-chave:' + codigo), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { url: SYNC_URL + canal, chave };
}
async function cifrar(chave, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(obj))));
  const tudo = new Uint8Array(12 + corpo.length);
  tudo.set(iv); tudo.set(corpo, 12);
  return b64(tudo);
}
async function decifrar(chave, data) {
  const u = de64(data);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, chave, u.subarray(12))));
}

let sincronizando = null, repetir = false, esperaSync;
function sincronizarLogo() { if (codigo) { clearTimeout(esperaSync); esperaSync = setTimeout(sincronizar, 1200); } }
function sincronizar() {
  if (!codigo) return Promise.resolve();
  if (sincronizando) { repetir = true; return sincronizando; }
  sincronizando = rodarSync().finally(() => { sincronizando = null; if (repetir) { repetir = false; sincronizarLogo(); } });
  return sincronizando;
}
async function rodarSync() {
  const usado = codigo;
  try {
    const { url, chave } = await chaves();
    let r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status);
    let doc = r.ok ? await r.json() : { ver: 0 };
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const remoto = doc.data ? await decifrar(chave, doc.data) : null;
      if (usado !== codigo) return; // desconectou no meio do caminho
      const junto = juntar(estado, remoto);
      if (estavel(junto) !== estavel(estado)) {
        estado = { perfil: junto.perfil, visual: { ...VISUAL_PADRAO, ...junto.visual }, favs: junto.favs };
        guardar('ad-estado', estado); aplicarVisual(); transicao(atualizarTela, 0);
      }
      if (remoto && estavel(junto) === estavel(remoto)) break;
      r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: doc.ver, data: await cifrar(chave, junto) }), signal: AbortSignal.timeout(15000) });
      if (r.ok) break;
      if (r.status !== 409 || tentativa === 2) throw new Error('HTTP ' + r.status);
      doc = await r.json();
    }
    statusSync = 'Sincronizado às ' + new Date().toLocaleTimeString('pt-BR');
  } catch (e) {
    console.warn('sync:', e.message);
    statusSync = 'Não consegui sincronizar. Verifique a internet.';
  }
  const s = $('#status-sync');
  if (s) s.textContent = statusSync;
}
function conectar(c) {
  transicao(() => { codigo = c; statusSync = 'Sincronizando…'; guardar('ad-codigo', c); desenhar(); }, 0);
  setTimeout(sincronizar, 50);
}

/* ---------- início ---------- */
document.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => irPara(b.dataset.aba)));
// botão Voltar do Android: fecha a janela, depois volta ao Início
window.appVoltar = () => { if (janela.open) { fecharJanela(); return true; } if (aba !== 'inicio') { irPara('inicio'); return true; } return false; };
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => transicao(aplicarVisual, 0));
// relógio de 1 minuto em vez de um timer de 3 h: o celular pausa timers quando o app sai da frente
function atualizarSeVenceu() {
  const pausar = document.hidden && window.Capacitor?.isNativePlatform?.(); // no PC segue conferindo minimizado
  if (pausar || Date.now() - ultimaTentativa < INTERVALO) return;
  procurar(false);
  if (ler('ad-auto', true)) verificarVersao(false);
}
setInterval(atualizarSeVenceu, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sincronizar(); atualizarSeVenceu(); } });
setInterval(() => { if (!document.hidden) sincronizar(); }, 10000);

aplicarVisual();
$('#tela').classList.add('entrando');
desenhar();
tirarEntrada = setTimeout(() => $('#tela').classList.remove('entrando'), 800);
sincronizar();
procurar(false);
if (ler('ad-auto', true)) verificarVersao(false);
