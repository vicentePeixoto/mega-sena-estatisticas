// Cálculos puros, sem tela: usados pelo site e pelos testes.
// Motor.criar(loteria) devolve as funções com as regras dela (ver loterias.js).
// Sorteio = [concurso, 'AAAA-MM-DD', [dezenas em ordem crescente]] e, na Dupla Sena, mais 1 ou 2 (1º ou 2º sorteio).
(function (raiz) {
 const conta = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return n < k ? 0 : Math.round(r); };
 raiz.Motor = { criar({ total, sorteadas, faixas }) {
  const TODAS = Array.from({ length: total }, (_, i) => i + 1);

  // Um concurso da Dupla Sena vira dois sorteios.
  const separar = concursos => concursos.flatMap(([c, d, ...g]) => g.length > 1 ? g.map((ds, i) => [c, d, ds, i + 1]) : [[c, d, g[0]]]);

  function filtrar(sorteios, { de = '', ate = '', virada = 'todos', sorteio = 0 } = {}, viradas = []) {
    const v = new Set(viradas);
    return sorteios.filter(([c, d, , qual]) =>
      (!de || d >= de) && (!ate || d <= ate) && (!sorteio || qual === sorteio) &&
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

  // Chama usar(código) para cada grupo de k dezenas da lista. O código guarda o grupo em base total + 1.
  const B = total + 1;
  function combinar(lista, k, usar, ini = 0, cod = 0) {
    if (!k) return usar(cod);
    for (let i = ini; i <= lista.length - k; i++) combinar(lista, k - 1, usar, i + 1, cod * B + lista[i]);
  }
  const abrir = (cod, k) => { const g = Array(k); for (let i = k - 1; i >= 0; i--) { g[i] = cod % B; cod = Math.floor(cod / B); } return g; };

  // A lista de "menos vezes" inclui os grupos que nunca saíram, então só existe quando há poucos grupos possíveis.
  const temMenos = k => conta(total, k) <= 15000;

  // Grupos de k dezenas separados por quantidade de vezes: [{vezes, grupos}]. Empates ficam no mesmo nível.
  function combinacoes(sorteios, k, { ordem = 'mais', contendo = 0, niveis = 6 } = {}) {
    const vezesDe = new Map(), porVezes = new Map();
    if (B ** k <= 2e6) {
      const v = new Uint32Array(B ** k);
      for (const s of sorteios) combinar(s[2], k, c => { v[c]++; });
      if (ordem === 'menos' && temMenos(k)) combinar(TODAS, k, c => vezesDe.set(c, v[c]));
      else v.forEach((q, c) => { if (q) vezesDe.set(c, q); });
    } else for (const s of sorteios) combinar(s[2], k, c => vezesDe.set(c, (vezesDe.get(c) || 0) + 1));
    for (const [c, vezes] of [...vezesDe].sort((a, b) => a[0] - b[0])) {
      const g = abrir(c, k);
      if (contendo && !g.includes(contendo)) continue;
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

  // Sorteios em que o jogo seria premiado, por faixa: [{acertos, nome, sorteios}]. Cada sorteio conta uma vez, pelo maior acerto.
  function acertos(sorteios, jogo) {
    const j = new Set(jogo), r = faixas.map(([q, nome]) => ({ acertos: q, nome, sorteios: [] }));
    for (const s of sorteios) { const q = s[2].filter(n => j.has(n)).length; r.find(f => f.acertos === q)?.sorteios.push(s); }
    return r;
  }

  // Soma dos pares de cada dezena com as do grupo. Útil quando o grupo inteiro quase nunca saiu.
  function somaDosPares(sorteios, grupo) {
    const soma = Array(total + 1).fill(0);
    for (const [, , ds] of sorteios) {
      const q = ds.filter(n => grupo.includes(n)).length;
      if (q) ds.forEach(n => { soma[n] += q; });
    }
    return TODAS.filter(n => !grupo.includes(n)).map(n => ({ n, vezes: soma[n] }));
  }

  function paresDoGrupo(sorteios, grupo) {
    const g = new Set(grupo), v = new Map();
    combinar([...g].sort((a, b) => a - b), 2, c => v.set(c, 0));
    for (const s of sorteios) combinar(s[2].filter(n => g.has(n)), 2, c => v.set(c, v.get(c) + 1));
    return [...v].map(([c, vezes]) => ({ grupo: abrir(c, 2), vezes })).sort((a, b) => b.vezes - a.vezes);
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

  // Quantas apostas mínimas cabem em um jogo de q dezenas.
  const apostas = q => conta(q, sorteadas);

  return { separar, filtrar, frequencias, temMenos, combinacoes, comGrupo, acertos, somaDosPares, paresDoGrupo, ordenar, primeiras, candidatas, gerar, apostas };
 } };
})(globalThis);
