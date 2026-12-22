// Cálculos puros, sem tela: usados pelo site e pelos testes.
// Sorteio = [concurso, 'AAAA-MM-DD', [6 dezenas em ordem crescente]]
(function (raiz) {
  const TODAS = Array.from({ length: 60 }, (_, i) => i + 1);

  function filtrar(sorteios, { de = '', ate = '', virada = 'todos' } = {}, viradas = []) {
    const v = new Set(viradas);
    return sorteios.filter(([c, d]) =>
      (!de || d >= de) && (!ate || d <= ate) &&
      (virada === 'todos' || (virada === 'so') === v.has(c)));
  }

  // Vezes, último concurso e atraso (sorteios do recorte desde a última vez) de cada dezena.
  function frequencias(sorteios) {
    const r = TODAS.map(n => ({ n, vezes: 0, atraso: sorteios.length, ultimo: null }));
    sorteios.forEach(([c, d, ds], i) => ds.forEach(n => {
      const x = r[n - 1];
      x.vezes++; x.atraso = sorteios.length - 1 - i; x.ultimo = [c, d];
    }));
    return r;
  }

  function combinar(lista, k, usar, ini = 0, atual = []) {
    if (atual.length === k) return usar(atual);
    for (let i = ini; i <= lista.length - (k - atual.length); i++) combinar(lista, k, usar, i + 1, [...atual, lista[i]]);
  }

  // Grupos de k dezenas separados por quantidade de vezes: [{vezes, grupos}]. Empates ficam no mesmo nível.
  // "menos" só existe para pares, e inclui os que nunca saíram.
  function combinacoes(sorteios, k, { ordem = 'mais', contendo = 0, niveis = 6 } = {}) {
    const conta = new Map();
    if (k === 2) combinar(TODAS, 2, g => conta.set(g.join('-'), 0));
    for (const s of sorteios) combinar(s[2], k, g => { const c = g.join('-'); conta.set(c, (conta.get(c) || 0) + 1); });
    const porVezes = new Map();
    for (const [c, vezes] of conta) {
      const g = c.split('-').map(Number);
      if (contendo && !g.includes(contendo)) continue;
      if (!vezes && ordem === 'mais') continue;
      if (!porVezes.has(vezes)) porVezes.set(vezes, []);
      porVezes.get(vezes).push(g);
    }
    return [...porVezes].sort((a, b) => ordem === 'mais' ? b[0] - a[0] : a[0] - b[0])
      .slice(0, niveis).map(([vezes, grupos]) => ({ vezes, grupos }));
  }

  // Sorteios em que o grupo inteiro saiu, e quantas vezes cada outra dezena veio junto.
  function comGrupo(sorteios, grupo) {
    const onde = sorteios.filter(s => grupo.every(n => s[2].includes(n)));
    return { onde, parceiros: frequencias(onde).filter(x => !grupo.includes(x.n)).map(({ n, vezes }) => ({ n, vezes })) };
  }

  // Sorteios em que o jogo faria sena, quina ou quadra. Cada sorteio conta uma vez, pelo maior acerto.
  function acertos(sorteios, jogo) {
    const j = new Set(jogo), r = { sena: [], quina: [], quadra: [] }, nome = { 6: 'sena', 5: 'quina', 4: 'quadra' };
    for (const s of sorteios) r[nome[s[2].filter(n => j.has(n)).length]]?.push(s);
    return r;
  }

  // Soma dos pares de cada dezena com as do grupo. Útil quando o grupo inteiro quase nunca saiu.
  function somaDosPares(sorteios, grupo) {
    const soma = Array(61).fill(0);
    for (const [, , ds] of sorteios) {
      const q = ds.filter(n => grupo.includes(n)).length;
      if (q) ds.forEach(n => { soma[n] += q; });
    }
    return TODAS.filter(n => !grupo.includes(n)).map(n => ({ n, vezes: soma[n] }));
  }

  function paresDoGrupo(sorteios, grupo) {
    const r = [];
    combinar([...grupo].sort((a, b) => a - b), 2, g => r.push({ grupo: g, vezes: comGrupo(sorteios, g).onde.length }));
    return r.sort((a, b) => b.vezes - a.vezes);
  }

  const ordenar = (lista, ordem) => [...lista].sort((a, b) => (ordem === 'mais' ? b.vezes - a.vezes : a.vezes - b.vezes) || a.n - b.n);

  // As X primeiras, mais as que empatam com a última.
  function primeiras(lista, x, ordem, campo = 'vezes') {
    const o = [...lista].sort((a, b) => ordem === 'mais' ? b[campo] - a[campo] : a[campo] - b[campo]);
    if (o.length <= x) return o.map(i => i.n);
    const corte = o[x - 1][campo];
    return o.filter(i => ordem === 'mais' ? i[campo] >= corte : i[campo] <= corte).map(i => i.n);
  }

  function inteiro(max) { // sorteio uniforme de 0 a max-1
    const lim = Math.floor(2 ** 32 / max) * max, b = new Uint32Array(1);
    do raiz.crypto.getRandomValues(b); while (b[0] >= lim);
    return b[0] % max;
  }
  function sortear(lista, q, rnd = inteiro) {
    const l = [...lista], r = [];
    while (r.length < q) r.push(l.splice(rnd(l.length), 1)[0]);
    return r;
  }

  // Dezenas candidatas de cada regra, já sem as fixas e as excluídas.
  function candidatas(sorteios, { regra, entre, fixas = [], excluidas = [] }) {
    const fora = new Set([...fixas, ...excluidas]);
    const f = frequencias(sorteios).filter(x => !fora.has(x.n));
    switch (regra) {
      case 'mais': return [primeiras(f, entre, 'mais')];
      case 'menos': return [primeiras(f, entre, 'menos')];
      case 'mistura': return [primeiras(f, entre, 'mais'), primeiras(f, entre, 'menos')];
      case 'atraso': return [primeiras(f, entre, 'mais', 'atraso')];
      case 'juntas':
        if (!fixas.length) throw new Error('Para esta regra, marque pelo menos uma dezena fixa.');
        return [primeiras(somaDosPares(sorteios, fixas).filter(x => !fora.has(x.n)), entre, 'mais')];
      default: return [f.map(x => x.n)];
    }
  }

  function gerar(sorteios, op, rnd = inteiro) {
    const { qtd, fixas = [] } = op, falta = qtd - fixas.length;
    if (falta < 0) throw new Error(`Há ${fixas.length} dezenas fixas para um jogo de ${qtd}.`);
    const g = candidatas(sorteios, op), jogo = [...fixas];
    const partes = g.length === 2 ? [Math.ceil(falta / 2), Math.floor(falta / 2)] : [falta];
    partes.forEach((q, i) => {
      const livres = g[i].filter(n => !jogo.includes(n));
      if (livres.length < q) throw new Error(`Só há ${livres.length} dezenas possíveis para completar o jogo. Aumente a quantidade ou exclua menos.`);
      jogo.push(...sortear(livres, q, rnd));
    });
    return jogo.sort((a, b) => a - b);
  }

  function apostas(q) { let r = 1; for (let i = 0; i < 6; i++) r = r * (q - i) / (i + 1); return q < 6 ? 0 : Math.round(r); }

  raiz.Motor = { filtrar, frequencias, combinacoes, comGrupo, acertos, somaDosPares, paresDoGrupo, ordenar, primeiras, candidatas, gerar, apostas };
})(globalThis);
