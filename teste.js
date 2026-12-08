const assert = require('assert'), fs = require('fs');
const C = require('./core.js'), EVENTOS = require('./eventos.js');

assert.equal(C.VERSAO, require('./package.json').version, 'VERSAO do core.js diferente do package.json');
assert.equal(C.lerEventos(fs.readFileSync(__dirname + '/eventos.js', 'utf8')).length, EVENTOS.length);
assert.equal(new Set(EVENTOS.map(e => e.id)).size, EVENTOS.length, 'id repetido');
assert.throws(() => C.lerEventos('[{"id":"x"}]'));
assert.throws(() => C.lerEventos(JSON.stringify([{ ...EVENTOS[0], url: 'javascript:alert(1)' }])));

assert.equal(C.classificar('Lula recebe presidente do Líbano em Brasília'), 'arabe');
assert.equal(C.classificar('Lula conversa com Emmanuel Macron por telefone'), 'franca');
assert.equal(C.classificar('Macron visitará o Brasil'), 'franca');
assert.equal(C.classificar('Lula recebe presidente do Senegal'), 'francofono');
assert.equal(C.classificar('Lula fala sobre o Haiti'), 'francofono');
assert.equal(C.classificar('Lula visita a Nigéria'), null);
assert.equal(C.classificar('Lula sanciona lei do orçamento'), null);
assert.equal(C.classificar('Lula toma posse'), null);
assert.equal(C.classificar('Egito vence amistoso'), null);
assert.equal(C.classificar('Lula passa por cirurgia no Hospital Sírio-Libanês'), null);
assert.equal(C.classificar('Le Président reçoit son homologue du Brésil', 'fr'), 'franca');
assert.equal(C.classificar('Inauguration des vitraux de Notre-Dame', 'fr'), null);

assert(C.maisNova('v1.0.1', '1.0.0') && C.maisNova('1.10.0', '1.9.9'));
assert(!C.maisNova('v1.0.0', '1.0.0') && !C.maisNova('0.9.0', '1.0.0'));

const a = { perfil: { nome: 'A', t: 5 }, visual: { cor: 'x', t: 1 }, favs: { p: { on: true, t: 1 } } };
const b = { perfil: { nome: 'B', t: 2 }, visual: { cor: 'y', t: 9 }, favs: { p: { on: false, t: 3 }, q: { on: true, t: 1 } } };
const j = C.juntar(a, b);
assert.deepEqual([j.perfil.nome, j.visual.cor, j.favs.p.on, j.favs.q.on], ['A', 'y', false, true]);
assert.equal(C.estavel(C.juntar(a, b)), C.estavel(C.juntar(b, a)));
assert.equal(C.estavel(C.juntar(a, null)), C.estavel(a));
const rss = '<rss><item><title>Posse de Lula: Macron &#xE9; convidado</title><link>https://x.br/a</link><pubDate>Mon, 07 Dec 2026 11:00:00 +0000</pubDate><description><![CDATA[<p>chefes de Estado</p>]]></description></item></rss>';
const rdf = '<item rdf:about="https://x.br/b"><title>T&amp;1</title><link>https://x.br/b</link><dc:date>2026-12-01T10:00:00Z</dc:date></item>';
const atom = '<entry><title>A</title><link href="https://x.br/c"/><updated>2026-12-01T10:00:00Z</updated></entry>';
const [i1] = C.lerItens(rss, 'F', 'pt');
assert.deepEqual([i1.titulo, i1.url, i1.resumo], ['Posse de Lula: Macron é convidado', 'https://x.br/a', 'chefes de Estado']);
assert.equal(C.lerItens(rdf)[0].titulo, 'T&1');
assert.equal(C.lerItens(atom)[0].url, 'https://x.br/c');
assert.equal(C.lerItens('<item><title>x</title><link>javascript:1</link></item>').length, 0);
const achou = C.achar(EVENTOS, [i1], {});
assert.deepEqual(Object.keys(achou), ['posse-2027']);
assert.deepEqual(Object.keys(C.achar(EVENTOS, [], achou)), ['posse-2027'], 'achado antigo não pode sumir');
assert.deepEqual(C.achar(EVENTOS, [{ ...i1, titulo: 'Posse de ministros', resumo: '' }], {}), {});
assert.equal(C.lerEventos(fs.readFileSync(__dirname + '/eventos.js', 'utf8'))[0].pendencias.length, 2);
assert.deepEqual(C.eventosNovos(null, EVENTOS), []);
assert.deepEqual(C.eventosNovos(EVENTOS.slice(1).map(e => e.id), EVENTOS).map(e => e.id), [EVENTOS[0].id]);
console.log('teste.js: tudo certo');
