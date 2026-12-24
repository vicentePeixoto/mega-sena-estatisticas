{
  const L = LOTERIAS[LOTERIA], M = Motor.criar(L), S = M.separar(SORTEIOS), MAX = L.max, MIN = L.sorteadas;
  const VIR = L.virada ? VIRADAS : [], V = new Set(VIR), DUPLA = L.porConcurso === 2;
  const $ = id => document.getElementById(id), dd = n => String(n).padStart(2, '0');
  const num = n => n.toLocaleString('pt-BR'), br = d => d.split('-').reverse().join('/');
  const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const vez = n => `${num(n)} ${n === 1 ? 'vez' : 'vezes'}`;
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const bolas = (l, p = '') => `<span class="bolas">${l.map(n => `<span class="b ${p}">${dd(n)}</span>`).join('')}</span>`;
  const hoje = new Date(), iso = d => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
  const anosAtras = a => iso(new Date(hoje.getFullYear() - a, hoje.getMonth(), hoje.getDate()));

  const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch { return p; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const dez = l => Array.isArray(l) ? [...new Set(l)].filter(n => Number.isInteger(n) && n >= 1 && n <= L.total).slice(0, MAX) : [];

  const g0 = ler(L.id + '.estado', {});
  const e = { periodo: 'tudo', virada: 'todos', sorteio: 0, de: '', ate: '', ordem: 'mais', ver: 'vezes', jejOrdem: 'atual', k: 2, jOrdem: 'mais', contendo: 0, regra: 'mais', entre: L.entre[0], qtd: MIN, n: 1, ...g0, sel: dez(g0.sel), fixas: dez(g0.fixas), excluidas: Array.isArray(g0.excluidas) ? g0.excluidas.filter(n => Number.isInteger(n) && n >= 1 && n <= L.total) : [] };
  if (!Number.isInteger(e.k) || e.k < 2 || e.k > MIN) e.k = 2;
  let jogos = ler(L.id + '.jogos', []); jogos = (Array.isArray(jogos) ? jogos : []).map(j => ({ ...j, d: dez(j?.d) })).filter(j => j.d.length);
  let modo = '', mostrar = 50, R = S, F = [], desfazer = null, relogio;
  const salvarEstado = () => gravar(L.id + '.estado', e);

  function avisar(texto, volta) {
    desfazer = volta || null;
    $('aviso').innerHTML = `<span>${esc(texto)}</span>${volta ? '<button data-a="desfazer">Desfazer</button>' : ''}`;
    $('aviso').classList.add('on'); clearTimeout(relogio);
    relogio = setTimeout(() => $('aviso').classList.remove('on'), volta ? 7000 : 3000);
  }

  // ---------- filtros ----------
  function recortar() {
    const p = e.periodo, de = p === 'datas' ? e.de : p === 'tudo' ? '' : anosAtras(+p);
    R = M.filtrar(S, { de, ate: p === 'datas' ? e.ate : '', virada: L.virada ? e.virada : 'todos', sorteio: DUPLA ? e.sorteio : 0 }, VIR);
    F = M.frequencias(R);
    document.querySelectorAll('.data').forEach(x => { x.hidden = p !== 'datas'; });
    $('recorte').textContent = !R.length ? 'Nenhum sorteio neste filtro.' :
      `${num(R.length)} ${R.length === 1 ? 'sorteio' : 'sorteios'}, de ${br(R[0][1])} a ${br(R.at(-1)[1])}`;
  }

  // ---------- volantes ----------
  const criar = (id, a) => { $(id).innerHTML = F.map(x => `<button data-a="${a}" data-n="${x.n}" aria-pressed="false">${dd(x.n)}</button>`).join(''); return [...$(id).children]; };
  let bt, bg;

  function montar() {
    const sel = e.sel, tem = sel.length > 0;
    const junto = M.comGrupo(R, sel), total = junto.onde.length;
    const usar = modo || (sel.length > 1 && total < 20 ? 'soma' : 'grupo');
    const lista = !tem ? F : usar === 'soma' ? M.somaDosPares(R, sel) : junto.parceiros;
    const v = new Map(lista.map(x => [x.n, x.vezes])), vs = [...v.values()], mi = Math.min(...vs), ma = Math.max(...vs);
    bt.forEach((b, i) => {
      const n = i + 1, on = sel.includes(n), q = v.get(n);
      b.setAttribute('aria-pressed', on); b.innerHTML = `${dd(n)}<small>${on ? '✓' : q}</small>`;
      b.setAttribute('aria-label', on ? `${n}, escolhida` : `${n}, ${vez(q)}`);
      b.style.setProperty('--q', on || ma === mi ? 0 : Math.round((q - mi) / (ma - mi) * 100));
    });
    $('m-dica').textContent = !tem ? 'O número pequeno mostra quantas vezes cada dezena saiu. Toque para escolher.' :
      usar === 'soma' ? 'O número pequeno agora soma as vezes que cada dezena saiu com cada uma das escolhidas.' : 'O número pequeno agora mostra quantas vezes cada dezena saiu com as escolhidas.';
    const o = [...sel].sort((a, b) => a - b), ap = M.apostas(sel.length);
    $('m-jogo').innerHTML = !tem ? '' : `<div class="painel">${bolas(o)}
      <p class="nota">${sel.length} de até ${MAX} dezenas. ${ap ? `Aposta de ${reais(ap * L.preco)}.${DUPLA ? ' Vale para os dois sorteios do concurso.' : ''}` : `${MIN - sel.length === 1 ? 'Falta 1' : `Faltam ${MIN - sel.length}`} para a aposta mínima.`}</p>
      <div class="acoes"><button class="forte" data-a="salvar" ${ap ? '' : 'disabled'}>Salvar jogo</button><button data-a="voltar">Tirar última</button><button data-a="limpar">Limpar</button></div></div>`;
    if (!tem) { $('m-analise').innerHTML = ''; return; }

    const ficha = x => `<button data-a="por" data-n="${x.n}" aria-label="Incluir ${x.n}, ${vez(x.vezes)}">${dd(x.n)} <span>${x.vezes}x</span></button>`;
    const dupla = (l, q) => `<div class="duas"><div><p class="nota">Mais saíram</p><div class="fichas">${M.ordenar(l, 'mais').slice(0, q).map(ficha).join('')}</div></div><div><p class="nota">Menos saíram</p><div class="fichas">${M.ordenar(l, 'menos').slice(0, q).map(ficha).join('')}</div></div></div>`;
    const pares = () => `<div class="fichas">${M.paresDoGrupo(R, sel).map(p => `<span class="par">${p.grupo.map(dd).join(' e ')} <span>${p.vezes}x</span></span>`).join('')}</div>`;
    let h = ap && R.length ? painelAcertos(o) : '';
    if (sel.length > 1) h += `<div class="painel"><p class="grande">${total ? `Estas ${sel.length} dezenas já saíram juntas ${vez(total)}.` : `Estas ${sel.length} dezenas nunca saíram juntas.`}</p>
      ${total ? `<details><summary>Ver ${total === 1 ? 'o sorteio' : total > 60 ? 'os 60 últimos sorteios' : 'os sorteios'}</summary>${recentes(junto.onde).slice(0, 60).map(s => linhaSorteio(s)).join('')}</details>` : ''}
      ${sel.length > 10 ? `<details><summary>Par a par</summary>${pares()}</details>` : `<h3 style="margin-top:12px">Par a par</h3>${pares()}`}</div>`;
    h += `<div class="painel"><h3>${sel.length > 1 ? 'Com as escolhidas' : `Com a ${dd(sel[0])}`}</h3>
      ${sel.length > 1 ? `<div class="opcoes" role="group" aria-label="Como contar"><button data-a="modo" data-v="grupo" aria-pressed="${usar === 'grupo'}">Todas juntas</button><button data-a="modo" data-v="soma" aria-pressed="${usar === 'soma'}">Soma dos pares</button></div>` : ''}
      ${dupla(lista, 10)}<p class="nota" style="margin:10px 0 0">Toque em uma dezena para incluir no jogo.</p></div>`;
    // Com muitas dezenas (Lotofácil), um painel para cada uma deixaria a tela longa demais.
    if (sel.length > 1 && sel.length <= 10) h += o.map(n => `<div class="painel"><h3>Só com a ${dd(n)}</h3>${dupla(M.comGrupo(R, [n]).parceiros.filter(x => !sel.includes(x.n)), 5)}</div>`).join('');
    $('m-analise').innerHTML = h;
  }

  // Quantas vezes o jogo completo teria sido premiado nos sorteios do filtro.
  function painelAcertos(jogo) {
    const a = M.acertos(R, jogo), pct = q => (q / R.length * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const todos = recentes(a.flatMap(f => f.sorteios)), j = new Set(jogo), LIM = 200;
    return `<div class="painel" id="m-acertos"><h3>Se você tivesse jogado sempre</h3>
      <p class="nota">Resultado deste jogo em ${R.length === 1 ? '1 sorteio' : `${num(R.length)} sorteios`} do período escolhido.</p>
      <ul class="acertos">${a.map(({ nome, acertos: q, sorteios: s }) => `<li><span><strong>${nome}</strong>${L.id === 'lotofacil' ? '' : `<small>${q} acertos</small>`}</span><b>${vez(s.length)}<small>${pct(s.length)}%</small></b></li>`).join('')}</ul>
      ${todos.length ? `<details><summary>Ver ${todos.length === 1 ? 'o sorteio premiado' : todos.length > LIM ? `os ${LIM} últimos sorteios premiados` : `os ${num(todos.length)} sorteios premiados`}</summary>${todos.slice(0, LIM).map(s => linhaSorteio(s, j)).join('')}</details>` : ''}</div>`;
  }

  // ---------- ranking ----------
  function ranking() {
    const jej = e.ver === 'jejum';
    for (const [id, some] of [['r-vezes', jej], ['r-jejum', !jej]]) $(id).hidden = some;
    if (jej) return listaJejuns();
    const o = e.ordem, l = o === 'numero' ? F : o === 'atraso' ? [...F].sort((a, b) => b.atraso - a.atraso || a.n - b.n) : M.ordenar(F, o);
    const c = o === 'atraso' ? 'atraso' : 'vezes', ma = Math.max(1, ...F.map(x => x[c]));
    $('r-nota').textContent = !R.length ? '' : `Em média, cada dezena saiu ${num(+(R.length * L.sorteadas / L.total).toFixed(1))} vezes neste período. ${L.virada && e.virada === 'so' ? 'Com tão poucos sorteios, há muitos empates.' : ''}`;
    $('r-lista').innerHTML = l.map(x => `<li><span class="b">${dd(x.n)}</span><div><div class="barra"><i style="width:${x[c] / ma * 100}%"></i></div><span class="det">${!x.ultimo ? 'Nunca saiu neste período' : x.atraso ? `Última em ${br(x.ultimo[1])}, há ${num(x.atraso)} ${x.atraso === 1 ? 'sorteio' : 'sorteios'}` : `Saiu no último sorteio, ${br(x.ultimo[1])}`}</span></div><b>${num(x.vezes)}<small>${R.length ? (x.vezes / R.length * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : 0}%</small></b></li>`).join('');
  }

  // ---------- jejuns (dentro do ranking) ----------
  const dec = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), sort = n => `${dec(n)} ${n < 2 ? 'sorteio' : 'sorteios'}`;
  const tempo = d => d < 1 ? '' : d < 730 ? `, cerca de ${num(Math.round(d))} ${Math.round(d) === 1 ? 'dia' : 'dias'}` : `, cerca de ${dec(d / 365.25)} anos`;
  let aberta = 0;
  function listaJejuns() {
    const J = M.jejuns(R), o = e.jejOrdem, c = { atual: 'atual', media: 'media', recorde: 'recorde' }[o];
    const l = c ? [...J].sort((a, b) => (b[c] ?? -1) - (a[c] ?? -1) || a.n - b.n) : J;
    const q = J.reduce((a, x) => a + x.lista.length, 0), soma = k => J.reduce((a, x) => a + (x[k] || 0) * x.lista.length, 0) / q;
    $('q-resumo').innerHTML = !q ? '<p>Poucos sorteios neste filtro para calcular jejuns.</p>' :
      `<p class="grande">Em média, uma dezena fica ${sort(soma('media'))} sem sair${tempo(soma('dias'))}.</p><p class="nota">Passar da média não deixa a dezena mais perto de sair: cada sorteio é independente.</p>`;
    const ma = Math.max(1, ...J.map(x => Math.max(x.atual, x.media || 0))), pos = v => v / ma * 100;
    $('q-lista').innerHTML = l.map(x => `<li><button class="jejum" data-a="jejum" data-n="${x.n}" aria-expanded="${aberta === x.n}"><span class="b">${dd(x.n)}</span>
      <span><span class="trilho"><i style="width:${pos(x.atual)}%"></i>${x.media === null ? '' : `<u style="left:${pos(x.media)}%"></u>`}</span><span class="det">${[o !== 'atual' && o !== 'numero' && `Agora ${num(x.atual)}`, o !== 'media' && (x.media === null ? 'Sem média neste filtro' : `Média ${dec(x.media)}`), o !== 'recorde' && `Recorde ${num(x.recorde)}${x.atual && x.atual === x.recorde ? ', agora' : ''}`].filter(Boolean).join('. ')}.</span></span>
      <b>${o === 'media' ? (x.media === null ? '–' : dec(x.media)) : num(o === 'recorde' ? x.recorde : x.atual)}<small>${{ media: 'média', recorde: 'recorde' }[o] || 'agora'}</small></b></button>${aberta === x.n ? detalheJejum(x) : ''}</li>`).join('');
  }
  function detalheJejum(x) {
    const q = x.lista.length; if (!q) return '<div class="painel"><p>Esta dezena saiu menos de duas vezes neste filtro.</p></div>';
    const f = M.faixasDeJejum(x.lista, x.recorde), ma = Math.max(...f.map(y => y.qtd)), maior = x.lista.filter(j => j >= x.atual).length;
    const nome = y => y.de === y.ate ? `${y.de}` : `${y.de} a ${y.ate}`, agora = y => x.atual >= y.de && x.atual <= y.ate;
    return `<div class="painel"><h3>Jejuns da ${dd(x.n)}</h3>
      <p>Média de ${sort(x.media)}${tempo(x.dias)}. ${x.mediana ? `Metade durou até ${sort(x.mediana)}.` : 'Em mais da metade das vezes, saiu de novo no sorteio seguinte.'}</p>
      <p>${x.atual ? `Está há ${sort(x.atual)} sem sair. Isso ${maior ? `já aconteceu, por esse tempo ou mais, em ${num(maior)} dos ${num(q)} jejuns (${dec(maior / q * 100)}%)` : 'nunca tinha acontecido neste período'}.` : 'Saiu no último sorteio.'}</p>
      <p class="nota eixo">Quantos jejuns de cada tamanho</p>
      <div class="colunas" role="list">${f.map(y => `<div role="listitem" class="${agora(y) ? 'agora' : ''}" title="${nome(y)} sorteios sem sair: ${vez(y.qtd)}" aria-label="${nome(y)} sorteios sem sair: ${vez(y.qtd)}${agora(y) ? ', faixa do jejum atual' : ''}"><small>${y.qtd ? num(y.qtd) : ''}</small><i style="height:${y.qtd ? Math.max(2, y.qtd / ma * 130) : 0}px"></i><span>${y.de}${y.de === y.ate ? '' : '+'}</span></div>`).join('')}</div>
      <p class="nota eixo">Sorteios sem sair${f[0].ate ? `, de ${f[0].ate + 1} em ${f[0].ate + 1}` : ''}. <span class="chave"><i></i> faixa do jejum atual</span></p></div>`;
  }

  // ---------- juntos ----------
  const NOMES = { 2: ['par', 'pares'], 3: ['trio', 'trios'], 4: ['quadra', 'quadras'], 5: ['quina', 'quinas'], 6: ['sena', 'senas'] };
  const nomeGrupo = (k, q) => L.id === 'lotofacil' ? (q === 1 ? 'grupo' : 'grupos') : NOMES[k][q === 1 ? 0 : 1];
  // Na Lotofácil, os tamanhos do meio têm milhões de grupos e podem demorar em celular: avisa antes de calcular.
  let espera;
  function juntos() {
    clearTimeout(espera);
    if (L.id !== 'lotofacil' || e.k < 6 || e.k > 12) return mostrarJuntos();
    $('j-lista').innerHTML = '<p class="nota" role="status">Calculando…</p>';
    espera = setTimeout(mostrarJuntos, 30);
  }
  function mostrarJuntos() {
    const k = e.k, ordem = M.temMenos(k) ? e.jOrdem : 'mais', fem = L.id !== 'lotofacil' && k > 3, nenhum = fem ? 'Nenhuma' : 'Nenhum';
    $('j-ordem').disabled = !M.temMenos(k); $('j-ordem').value = ordem;
    const n = M.combinacoes(R, k, { ordem, contendo: e.contendo }), alvo = L.id === 'lotofacil' ? `grupo de ${k} dezenas` : nomeGrupo(k, 1);
    $('j-nota').textContent = 'Toque para abrir no volante.' + (M.temMenos(k) ? '' : ` Sem a lista de menos vezes: a maioria ${fem ? 'das' : 'dos'} ${L.id === 'lotofacil' ? `grupos de ${k}` : nomeGrupo(k, 2)} saiu pouco ou nunca.`);
    const unico = ordem === 'mais' && n[0]?.vezes === 1 ? `<p class="painel">${nenhum} ${alvo} saiu mais de uma vez neste filtro.</p>` : '';
    $('j-lista').innerHTML = unico + n.map(({ vezes, qtd, grupos }) => `<div class="nivel"><h3>${vezes ? vez(vezes) : 'Nunca'} <span class="nota">${num(qtd)} ${nomeGrupo(k, qtd)}</span></h3><div class="fichas">${grupos.map(g => `<button class="grupo" data-a="abrir" data-d="${g}" aria-label="${g.map(dd).join(', ')}, abrir no volante">${g.map(n => `<span class="b c">${dd(n)}</span>`).join('')}</button>`).join('')}</div>${qtd > grupos.length ? `<p class="nota">e mais ${num(qtd - grupos.length)} com a mesma quantidade</p>` : ''}</div>`).join('') || '<p>Nenhum grupo neste filtro.</p>';
  }

  // ---------- gerar ----------
  const textoRegra = () => ({ mais: `${e.entre} mais sorteadas`, menos: `${e.entre} menos sorteadas`, mistura: `metade das ${e.entre} mais, metade das ${e.entre} menos`, juntas: `${e.entre} que mais saem com ${e.fixas.map(dd).join(', ')}`, atraso: `${e.entre} mais atrasadas`, todas: 'todas as dezenas' })[e.regra] +
    (!L.virada ? '' : e.virada === 'so' ? ', só Virada' : e.virada === 'sem' ? ', sem Virada' : '') + (DUPLA && e.sorteio ? `, só o ${e.sorteio}º sorteio` : '') + ({ tudo: '', datas: ', datas escolhidas', 10: ', últimos 10 anos', 5: ', últimos 5 anos', 1: ', último ano' })[e.periodo];
  function gerador() {
    $('g-entre-l').hidden = e.regra === 'todas';
    bg.forEach((b, i) => { const n = i + 1, f = e.fixas.includes(n), x = e.excluidas.includes(n); b.setAttribute('aria-pressed', f); b.classList.toggle('fora', x); b.setAttribute('aria-label', `${n}${f ? ', fixa' : x ? ', excluída' : ''}`); });
    $('g-marcas').textContent = [e.fixas.length && `${e.fixas.length} fixa${e.fixas.length > 1 ? 's' : ''}`, e.excluidas.length && `${e.excluidas.length} excluída${e.excluidas.length > 1 ? 's' : ''}`].filter(Boolean).map(t => `(${t})`).join(' ');
    let t = '';
    try {
      const c = M.candidatas(R, e), f = l => [...l].sort((a, b) => a - b).map(dd).join(' ');
      if (e.regra !== 'todas') t = (c.length === 2 ? `Mais: ${f(c[0])}. Menos: ${f(c[1])}.` : `Entram no sorteio: ${f(c[0])}.`) + (c.some(l => l.length > e.entre) ? ' Inclui as empatadas com a última.' : '');
    } catch (x) { t = x.message; }
    $('g-pool').textContent = t;
  }
  function gerarAgora() {
    try {
      const feitos = [], ja = new Set();
      for (let t = 0; feitos.length < e.n && t < 400; t++) { const j = M.gerar(R, e), c = j.join(); if (!ja.has(c)) { ja.add(c); feitos.push(j); } }
      const o = `Gerado: ${textoRegra()}`; [...feitos].reverse().forEach(j => guardar(j, o));
      $('g-saida').innerHTML = feitos.map(j => `<div class="item">${bolas(j)}<div class="acoes"><button data-a="abrir" data-d="${j}">Ver no volante</button><button data-a="copiar" data-d="${j}">Copiar</button></div></div>`).join('') +
        `<p class="nota">${feitos.length < e.n ? `Só foi possível formar ${feitos.length} jogo(s) diferente(s). ` : ''}Total: ${reais(feitos.length * M.apostas(e.qtd) * L.preco)}. Já estão em Jogos.</p>`;
    } catch (x) { $('g-saida').innerHTML = `<p class="painel">${esc(x.message)}</p>`; }
  }

  // ---------- jogos guardados ----------
  function guardar(d, origem) {
    jogos.unshift({ d: [...d].sort((a, b) => a - b), quando: Date.now(), origem }); jogos = jogos.slice(0, 50);
    if (!gravar(L.id + '.jogos', jogos)) avisar('Este navegador não deixou guardar o jogo.');
  }
  function listaJogos() {
    $('h-lista').innerHTML = !jogos.length ? '<div class="painel"><p>Nenhum jogo ainda. Monte um no volante ou use o gerador.</p><div class="acoes"><button data-a="ir" data-v="montar">Montar</button><button data-a="ir" data-v="gerar">Gerar</button></div></div>' :
      jogos.map((j, i) => `<div class="item">${bolas(j.d)}<p class="nota">${esc(new Date(j.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))}. ${esc(j.origem || '')}</p><div class="acoes" style="margin:0"><button data-a="abrir" data-d="${j.d}">Ver no volante</button><button data-a="copiar" data-d="${j.d}">Copiar</button><button data-a="apagar" data-i="${i}">Apagar</button></div></div>`).join('') + '<div class="acoes"><button data-a="copiar-todos">Copiar todos</button><button data-a="apagar-todos">Apagar todos</button></div>';
  }

  // ---------- sorteios ----------
  const recentes = l => [...l].sort((a, b) => b[0] - a[0] || a[3] - b[3]); // no mesmo concurso, 1º sorteio antes do 2º
  const linhaSorteio = ([c, d, ds, qual], certas) => `<div class="sorteio"><span><strong>${c}</strong> <span class="det" style="display:inline">${br(d)}</span> ${V.has(c) ? '<span class="selo">Virada</span>' : ''}${qual ? `<span class="selo">${qual}º</span>` : ''}</span>${certas instanceof Set ? `<span class="bolas">${ds.map(n => `<span class="b p${certas.has(n) ? '' : ' errou'}">${dd(n)}</span>`).join('')}</span>` : bolas(ds, 'p')}</div>`;
  function sorteios() {
    const q = $('c-busca').value.replace(/\D/g, ''), l = recentes(R).filter(s => !q || String(s[0]).startsWith(q)).sort((a, b) => q ? (b[0] == q) - (a[0] == q) : 0);
    $('c-lista').innerHTML = (l.slice(0, mostrar).map(s => linhaSorteio(s)).join('') || '<p>Nenhum sorteio encontrado neste filtro.</p>') + (l.length > mostrar ? `<div class="acoes"><button data-a="mais">Mostrar mais (${num(l.length - mostrar)})</button></div>` : '');
  }

  // ---------- navegação ----------
  const TELAS = { montar, ranking, juntos, gerar: gerador, jogos: listaJogos, sorteios };
  const atual = () => { const h = location.hash.slice(1); return TELAS[h] ? h : 'montar'; };
  function desenhar() {
    const t = atual();
    for (const k in TELAS) $('s-' + k).hidden = k !== t;
    document.querySelectorAll('nav a').forEach(a => a.hash === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.querySelectorAll('#r-ordem button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === e.ordem));
    document.querySelectorAll('#r-ver button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === e.ver));
    document.querySelectorAll('#q-ordem button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === e.jejOrdem));
    document.querySelectorAll('#j-k button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === e.k));
    TELAS[t]();
  }
  const ir = t => { if (atual() === t) desenhar(); else location.hash = t; };
  function topo() { const n = document.querySelector('nav'), y = n.previousElementSibling.offsetHeight; if (scrollY > y) scrollTo(0, y); }
  addEventListener('hashchange', () => { desenhar(); topo(); });

  function trocar(d) { const antes = e.sel; e.sel = d; modo = ''; salvarEstado(); return antes; }
  async function copiar(t) { try { await navigator.clipboard.writeText(t); avisar('Copiado.'); } catch { avisar(t); } }
  const txt = d => d.map(dd).join(' ');

  const A = {
    por(b) { const n = +b.dataset.n; if (e.sel.includes(n)) e.sel = e.sel.filter(x => x !== n); else if (e.sel.length >= MAX) return avisar(`O jogo vai até ${MAX} dezenas.`); else e.sel = [...e.sel, n]; modo = ''; salvarEstado(); montar(); },
    voltar() { e.sel = e.sel.slice(0, -1); salvarEstado(); montar(); },
    limpar() { const a = trocar([]); montar(); avisar('Jogo limpo.', () => { trocar(a); ir('montar'); }); },
    salvar() { guardar(e.sel, 'Montado no volante'); avisar('Jogo salvo em Jogos.'); },
    modo(b) { modo = b.dataset.v; montar(); },
    abrir(b) { const a = trocar(b.dataset.d.split(',').map(Number)); ir('montar'); if (a.length && a.join() !== e.sel.join()) avisar('Volante trocado.', () => { trocar(a); ir('montar'); }); },
    copiar: b => copiar(txt(b.dataset.d.split(','))),
    'copiar-todos': () => copiar(jogos.map(j => txt(j.d)).join('\n')),
    apagar(b) { const a = jogos; jogos = jogos.filter((_, i) => i !== +b.dataset.i); gravar(L.id + '.jogos', jogos); listaJogos(); avisar('Jogo apagado.', () => { jogos = a; gravar(L.id + '.jogos', jogos); desenhar(); }); },
    'apagar-todos'() { const a = jogos; jogos = []; gravar(L.id + '.jogos', jogos); listaJogos(); avisar('Jogos apagados.', () => { jogos = a; gravar(L.id + '.jogos', jogos); desenhar(); }); },
    marca(b) { const n = +b.dataset.n; if (e.fixas.includes(n)) { e.fixas = e.fixas.filter(x => x !== n); e.excluidas = [...e.excluidas, n]; } else if (e.excluidas.includes(n)) e.excluidas = e.excluidas.filter(x => x !== n); else if (e.fixas.length < MAX) e.fixas = [...e.fixas, n]; else e.excluidas = [...e.excluidas, n]; salvarEstado(); gerador(); },
    jejum(b) { const n = +b.dataset.n; aberta = aberta === n ? 0 : n; listaJejuns(); $('q-lista').querySelector(`[data-n="${n}"]`).focus({ preventScroll: true }); },
    novidades() { $('nov').showModal(); gravar('novidades.vistas', NOVIDADES.length); $('b-nov').lastChild.hidden = true; },
    ir: b => ir(b.dataset.v),
    mais() { mostrar += 100; sorteios(); },
    desfazer() { const f = desfazer; $('aviso').classList.remove('on'); f?.(); }
  };
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b); });

  // ---------- novidades ----------
  // A bolinha no botão aparece enquanto houver novidade não vista neste navegador.
  $('nov-lista').innerHTML = NOVIDADES.map(([d, t]) => `<li><time datetime="${d}">${br(d)}</time> ${esc(t)}</li>`).join('');
  $('b-nov').lastChild.hidden = ler('novidades.vistas', 0) >= NOVIDADES.length;
  $('nov').addEventListener('click', ev => { if (ev.target === $('nov')) $('nov').close(); }); // toque fora fecha

  // ---------- controles ----------
  const opcoes = (l, p = '') => l.map(v => `<option value="${v}">${p}${v}</option>`).join('');
  document.title = $('titulo').textContent = `${L.nome} em números`;
  document.querySelectorAll('.loterias a').forEach(a => { if (a.dataset.l === L.id) a.setAttribute('aria-current', 'page'); a.addEventListener('click', () => { a.hash = location.hash; }); });
  // Tamanho do grupo em Juntos: de 2 até o sorteio inteiro. Botões ou, quando são muitos (Lotofácil), lista.
  const tamanhos = Array.from({ length: MIN - 1 }, (_, i) => i + 2), emLista = L.id === 'lotofacil';
  $('j-k').hidden = emLista; $('l-tam').hidden = !emLista;
  $('j-k').innerHTML = emLista ? '' : tamanhos.map(k => `<button data-v="${k}">${NOMES[k][1][0].toUpperCase() + NOMES[k][1].slice(1)}</button>`).join('');
  $('j-tam').innerHTML = tamanhos.map(k => `<option value="${k}">${k} dezenas</option>`).join('');
  $('l-virada').hidden = !L.virada; $('l-sorteio').hidden = !DUPLA;
  $('f-periodo').options[0].textContent = `Desde ${S[0][1].slice(0, 4)}`; $('f-de').min = $('f-ate').min = S[0][1];
  $('g-entre').innerHTML = opcoes(L.entre); $('g-qtd').innerHTML = opcoes(Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i));
  if (L.semMistura) $('g-regra').querySelector('[value=mistura]').remove();
  $('volante').setAttribute('aria-label', `Volante de 1 a ${L.total}`); $('volante').style.setProperty('--col', L.colunas); $('g-volante').style.setProperty('--col', L.colunas);
  $('c-busca').placeholder = `Ex.: ${S.at(-1)[0]}`; $('fonte').href = `https://valorfinal.com.br/dados/loteria-${L.fonte}`;
  $('j-contendo').innerHTML = '<option value="0">Qualquer</option>' + Array.from({ length: L.total }, (_, i) => `<option value="${i + 1}">${dd(i + 1)}</option>`).join('');
  const liga = (id, campo, n, filtro) => { const x = $(id); x.value = e[campo]; if (x.tagName === 'SELECT' && x.selectedIndex < 0) { x.selectedIndex = 0; e[campo] = n ? +x.value : x.value; } x.addEventListener('change', () => { e[campo] = n ? +x.value : x.value; salvarEstado(); if (filtro) { mostrar = 50; recortar(); } desenhar(); }); };
  for (const [id, c] of [['f-periodo', 'periodo'], ['f-virada', 'virada'], ['f-de', 'de'], ['f-ate', 'ate']]) liga(id, c, false, true);
  liga('f-sorteio', 'sorteio', true, true);
  liga('j-tam', 'k', true); liga('j-ordem', 'jOrdem'); liga('j-contendo', 'contendo', true); liga('g-regra', 'regra'); liga('g-entre', 'entre', true); liga('g-qtd', 'qtd', true); liga('g-n', 'n', true);
  $('r-ordem').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { e.ordem = b.dataset.v; salvarEstado(); desenhar(); } });
  for (const [id, c] of [['r-ver', 'ver'], ['q-ordem', 'jejOrdem']]) $(id).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { e[c] = b.dataset.v; salvarEstado(); desenhar(); } });
  $('j-k').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { e.k = +b.dataset.v; salvarEstado(); desenhar(); } });
  $('g-ir').addEventListener('click', gerarAgora);
  $('c-busca').addEventListener('input', () => { mostrar = 50; sorteios(); });

  const [uc, ud] = S.at(-1), dias = Math.floor((new Date(iso(hoje)) - new Date(ud)) / 864e5);
  $('base').textContent = `Atualizado até o concurso ${uc}, de ${br(ud)}${dias > 20 ? `. Sem sorteio novo há ${dias} dias, confira a atualização.` : ''}`;
  $('base').classList.toggle('velho', dias > 20);
  recortar(); bt = criar('volante', 'por'); bg = criar('g-volante', 'marca'); desenhar();
}
