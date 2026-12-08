// Regras sem tela (usadas pelo app e pelo teste.js).
(function (g) {
  const VERSAO = '1.2.1';
  const REPO = 'Gustav4k/AgendaDiplomatica';

  const limpar = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const ARABES = /\b(arabes?|argelia|bahrein|barein|comores|djibuti|egito|egipcio|iraque|jordania|kuwait|libano|libanes|libia|mauritania|marrocos|oma|palestina|palestino|catar|arabia saudita|saudita|somalia|sudao|siria|sirio|tunisia|emirados|abu dhabi|iemen|al[- ]sisi|bin salman|bin zayed)\b/;
  // Haiti e países onde se fala francês (os árabes que também falam entram como árabes)
  const FRANCOFONOS = /\b(haiti|haitiano|benin|senegal|costa do marfim|camaroes|congo|gabao|burkina|burundi|ruanda|chade|togo|mali|niger|guine[- ]conacri|madagascar|seicheles|centro[- ]africana|belgica|suica|canada|luxemburgo|monaco)\b/;
  const FRANCA = /\b(franca|frances|francesa|macron|paris)\b/;

  // Diz se uma notícia é de um encontro/assunto presidencial do Brasil com a França ou com árabes.
  // Retorna 'franca', 'arabe' ou null. idioma 'fr' = feed do Palácio do Eliseu.
  function classificar(texto, idioma) {
    const t = limpar(texto).replace(/sirio[- ]libanes/g, ''); // nome de hospital, não é assunto árabe
    if (idioma === 'fr') return /\b(bresil|bresilien|bresilienne|lula)\b/.test(t) ? 'franca' : null;
    if (/\bmacron\b/.test(t) && /\b(lula|brasil)\b/.test(t)) return 'franca';
    if (!/\blula\b/.test(t)) return null;
    if (ARABES.test(t)) return 'arabe';
    if (/\bmacron\b/.test(t)) return 'franca';
    if (FRANCOFONOS.test(t)) return 'francofono';
    return FRANCA.test(t) ? 'franca' : null;
  }

  const FEEDS = [
    ['Agência Gov', 'https://agenciagov.ebc.com.br/noticias/RSS', 'pt'],
    ['Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml', 'pt'],
    ['Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/politica/feed.xml', 'pt'],
    ['Palácio do Eliseu', 'https://www.elysee.fr/feed', 'fr'],
  ];

  const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decodificar = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e) => {
    if (e[0] !== '#') return ENTIDADES[e.toLowerCase()] ?? tudo;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : tudo;
  });
  const cru = s => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  // texto puro: o resumo costuma vir como HTML escapado
  const puro = s => decodificar(decodificar(cru(s)).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

  // Lê RSS, RDF e Atom sem depender do navegador.
  function lerItens(xml, fonte, idioma) {
    return [...String(xml).matchAll(/<(item|entry)(\s[^>]*)?>([\s\S]*?)<\/\1>/g)].flatMap(([, , attrs = '', corpo]) => {
      const tag = n => (corpo.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`)) || [])[1] || '';
      const titulo = puro(tag('title'));
      const url = puro(tag('link')) || decodificar((corpo.match(/<link[^>]*href="([^"]+)"/) || attrs.match(/rdf:about="([^"]+)"/) || [])[1] || '');
      const data = Date.parse(puro(tag('pubDate') || tag('published') || tag('updated') || tag('dc:date')));
      if (!titulo || !/^https:\/\//.test(url)) return [];
      return [{ titulo, url, fonte, idioma, data: data || Date.now(), resumo: puro(tag('description') || tag('summary')).slice(0, 600) }];
    });
  }

  // Maior versão do releases.atom. A API do GitHub não serve: só 60 consultas por hora para a rede toda.
  function versaoDoFeed(xml) {
    let melhor = null;
    for (const [, corpo] of String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
      const tag = corpo.match(/\/releases\/tag\/(v?\d+\.\d+\.\d+)"/)?.[1];
      if (!tag || (melhor && !maisNova(tag, melhor.tag))) continue;
      const html = decodificar(corpo.match(/<content[^>]*>([\s\S]*?)<\/content>/)?.[1] || '');
      melhor = { tag, notas: decodificar(html.replace(/<li>/g, '• ').replace(/<[^>]*>/g, '')).replace(/\n{2,}/g, '\n').trim() };
    }
    return melhor;
  }

  // termos = grupos de palavras: a notícia precisa ter ao menos uma palavra de CADA grupo
  const combina = (texto, termos) => {
    const t = limpar(texto);
    return !!termos?.length && termos.every(g => g.some(p => new RegExp('\\b' + limpar(p)).test(t)));
  };

  // Junta as publicações que podem trazer o que falta em cada evento: { idDoEvento: [publicação] }.
  function achar(eventos, itens, antes) {
    const achados = {};
    for (const e of eventos) {
      const porUrl = new Map((antes?.[e.id] || []).filter(a => a && /^https:\/\//.test(a.url) && typeof a.titulo === 'string').map(a => [a.url, a]));
      for (const i of itens) {
        // só vale publicação posterior ao evento (ou, se ele é futuro, recente)
        if (i.data < Math.min(Date.parse(e.inicio), Date.now()) - 60 * 864e5) continue;
        if ((e.pendencias || []).some(p => combina(`${i.titulo} ${i.resumo}`, p.termos))) porUrl.set(i.url, { titulo: i.titulo, url: i.url, fonte: i.fonte, data: i.data });
      }
      if (porUrl.size && e.pendencias?.length) achados[e.id] = [...porUrl.values()].sort((a, b) => b.data - a.data).slice(0, 15);
    }
    return achados;
  }

  // eventos que ainda não tinham aparecido; vistos = null na primeira vez (não avisa tudo de uma vez)
  const eventosNovos = (vistos, lista) => Array.isArray(vistos) ? lista.filter(e => !vistos.includes(e.id)) : [];

  const maisNova = (a, b) => {
    const p = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
    const x = p(a), y = p(b);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };

  // Junta o estado de dois aparelhos: em cada parte vale a alteração mais recente.
  function juntar(a, b) {
    a = a || {}; b = b || {};
    const novo = (x, y) => ((y && y.t) || 0) > ((x && x.t) || 0) ? y : (x || y);
    const favs = { ...(a.favs || {}) };
    for (const [id, f] of Object.entries(b.favs || {})) favs[id] = novo(favs[id], f);
    return { perfil: novo(a.perfil, b.perfil), visual: novo(a.visual, b.visual), favs };
  }

  // JSON com chaves em ordem, para saber se dois estados são iguais.
  const estavel = v => Array.isArray(v) ? '[' + v.map(estavel).join(',') + ']'
    : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + estavel(v[k])).join(',') + '}'
    : JSON.stringify(v);

  // Aceita a lista baixada do GitHub só se todos os itens tiverem o formato esperado.
  function lerEventos(texto) {
    const marca = Math.max(0, texto.indexOf('const EVENTOS')); // o comentário do topo também tem colchetes
    const lista = JSON.parse(texto.slice(texto.indexOf('[', marca), texto.lastIndexOf(']') + 1));
    const texto_ = v => typeof v === 'string' && v.length > 0;
    const ok = Array.isArray(lista) && lista.length && lista.every(e => e
      && ['id', 'titulo', 'grupo', 'cidade', 'local', 'resumo', 'fonte', 'url'].every(k => texto_(e[k]))
      && /^\d{4}-\d{2}-\d{2}$/.test(e.inicio) && (!e.fim || /^\d{4}-\d{2}-\d{2}$/.test(e.fim))
      && /^https:\/\//.test(e.url) && Array.isArray(e.paises) && Array.isArray(e.participantes)
      && (e.pendencias === undefined || (Array.isArray(e.pendencias) && e.pendencias.every(p => p && texto_(p.oque)
        && (p.termos === undefined || (Array.isArray(p.termos) && p.termos.every(g => Array.isArray(g) && g.every(texto_))))))));
    if (!ok) throw new Error('lista de eventos inválida');
    return lista;
  }

  const api = { VERSAO, REPO, versaoDoFeed, eventosNovos, FEEDS, lerItens, combina, achar, limpar, classificar, maisNova, juntar, estavel, lerEventos };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(globalThis);
