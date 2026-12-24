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

  // Jejum = sorteios seguidos sem a dezena sair, entre uma vez e a seguinte (0 = saiu em dois sorteios seguidos).
  // O jejum atual ainda não terminou: fica fora da média, mas pode ser o recorde.
  function jejuns(sorteios) {
    const r = TODAS.map(n => ({ n, lista: [], dias: 0, ult: -1 }));
    sorteios.forEach(([, d, ds], i) => ds.forEach(n => {
      const x = r[n - 1];
      if (x.ult >= 0) { x.lista.push(i - x.ult - 1); x.dias += (Date.parse(d) - Date.parse(sorteios[x.ult][1])) / 864e5; }
      x.ult = i;
    }));
    return r.map(({ n, lista, dias, ult }) => {
      const q = lista.length, o = [...lista].sort((a, b) => a - b), atual = sorteios.length - 1 - ult;
      return { n, lista, atual, saiu: ult >= 0, media: q ? lista.reduce((a, b) => a + b, 0) / q : null, dias: q ? dias / q : null,
        mediana: q ? (o[(q - 1) >> 1] + o[q >> 1]) / 2 : null, recorde: Math.max(atual, o.at(-1) ?? 0) };
    });
  }

  // Quantidade de jejuns por tamanho, em faixas iguais (no máximo 12): [{de, ate, qtd}].
  function faixasDeJejum(lista, ate) {
    const passo = [1, 2, 5, 10, 20, 25, 50, 100, 250, 500, 1000].find(p => (ate + 1) / p <= 12) || Math.ceil((ate + 1) / 12);
    const f = Array.from({ length: Math.floor(ate / passo) + 1 }, (_, i) => ({ de: i * passo, ate: (i + 1) * passo - 1, qtd: 0 }));
    lista.forEach(j => { f[Math.floor(j / passo)].qtd++; });
    return f;
  }

  // Cada grupo de k dezenas tem um código único, de 0 a conta(total, k) - 1. Código maior = grupo que vem antes na ordem crescente.
  // Assim as contagens cabem em uma lista simples, mesmo com os milhões de grupos da Lotofácil.
  const BIN = Array.from({ length: total + 1 }, (_, n) => Array.from({ length: sorteadas + 1 }, (_, k) => conta(n, k)));
  function combinar(lista, k, usar, ini = 0, cod = 0) { // chama usar(código) para cada grupo de k dezenas da lista (em ordem crescente)
    if (!k) return usar(cod);
    if (k === 1) { for (let i = ini; i < lista.length; i++) usar(cod + total - lista[i]); return; } // atalho: BIN[x][1] = x
    for (let i = ini; i <= lista.length - k; i++) combinar(lista, k - 1, usar, i + 1, cod + BIN[total - lista[i]][k]);
  }
  function abrir(cod, k) {
    const g = [];
    for (let x = total - 1; k; k--) { while (BIN[x][k] > cod) x--; cod -= BIN[x][k]; g.push(total - x); }
    return g;
  }

  // "Menos vezes" inclui os grupos que nunca saíram: só vale quando eles não são a regra.
  const temMenos = k => conta(sorteadas, k) / conta(total, k) >= 0.003;

  // Grupos de k dezenas separados por quantidade de vezes: [{vezes, qtd, grupos}]. Empates ficam no mesmo nível.
  // qtd = grupos no nível; grupos = só os primeiros, até o limite.
  function combinacoes(sorteios, k, { ordem = 'mais', contendo = 0, niveis = 6, limite = 40 } = {}) {
    // Com uma dezena obrigatória, conta os grupos das outras nos sorteios em que ela saiu.
    const t = contendo ? k - 1 : k, menos = ordem === 'menos' && temMenos(k), sem = l => contendo ? l.filter(n => n !== contendo) : l;
    const usados = contendo ? sorteios.filter(s => s[2].includes(contendo)) : sorteios;
    const possiveis = conta(total, t), emLista = menos || (possiveis <= 6e6 && usados.length * conta(sorteadas, t) > 5e4);
    const v = emLista ? new Uint16Array(possiveis) : new Map();
    const somar = emLista ? c => { v[c]++; } : c => { v.set(c, (v.get(c) || 0) + 1); };
    for (const s of usados) combinar(sem(s[2]), t, somar);
    const cada = f => { // do primeiro grupo ao último, em ordem crescente de dezenas
      if (menos) combinar(sem(TODAS), t, c => f(c, v[c]));
      else if (emLista) { for (let c = possiveis - 1; c >= 0; c--) if (v[c]) f(c, v[c]); }
      else for (const [c, q] of [...v].sort((a, b) => b[0] - a[0])) f(c, q);
    };
    const qtd = new Map(); cada((c, q) => qtd.set(q, (qtd.get(q) || 0) + 1));
    const r = [...qtd].sort((a, b) => ordem === 'mais' ? b[0] - a[0] : a[0] - b[0]).slice(0, niveis).map(([vezes, n]) => ({ vezes, qtd: n, grupos: [] }));
    const nivel = new Map(r.map(x => [x.vezes, x.grupos]));
    cada((c, q) => { const g = nivel.get(q); if (g && g.length < limite) g.push(contendo ? [...abrir(c, t), contendo].sort((a, b) => a - b) : abrir(c, t)); });
    return r;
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

  return { separar, filtrar, frequencias, jejuns, faixasDeJejum, temMenos, combinacoes, comGrupo, acertos, somaDosPares, paresDoGrupo, ordenar, primeiras, candidatas, gerar, apostas };
 } };
})(globalThis);
