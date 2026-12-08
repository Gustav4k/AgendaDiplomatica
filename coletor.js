// Roda no GitHub a cada 3 horas: guarda em achados.json as publicações oficiais sobre o que ainda falta
// nos eventos, para o app receber mesmo que tenha ficado fechado quando a notícia saiu.
const fs = require('fs');
const { FEEDS, lerItens, achar, estavel } = require('./core.js');
const EVENTOS = require('./eventos.js');

(async () => {
  const r = await Promise.allSettled(FEEDS.map(async ([fonte, url, idioma]) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const itens = lerItens(await res.text(), fonte, idioma);
    console.log(fonte, itens.length, 'itens');
    return itens;
  }));
  r.forEach(x => x.status === 'rejected' && console.error(x.reason.message));
  if (r.every(x => x.status === 'rejected')) process.exit(1);
  const antes = JSON.parse(fs.readFileSync('achados.json', 'utf8'));
  const depois = achar(EVENTOS, r.flatMap(x => x.value || []), antes);
  if (estavel(depois) !== estavel(antes)) fs.writeFileSync('achados.json', JSON.stringify(depois, null, 2) + '\n');
})();
