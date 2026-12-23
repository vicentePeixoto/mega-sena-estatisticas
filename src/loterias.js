// Regras de cada loteria: usadas pelo site, pelos testes e pela atualização diária.
// A aposta mínima tem sempre a mesma quantidade de dezenas do sorteio.
// preco = aposta mínima, em R$. faixas = [acertos, nome]. entre = opções do gerador.
globalThis.LOTERIAS = {
  mega: {
    id: 'mega', nome: 'Mega-Sena', arquivo: 'sorteios', fonte: 'megasena', total: 60, sorteadas: 6, max: 10, preco: 6,
    colunas: 10, faixas: [[6, 'Sena'], [5, 'Quina'], [4, 'Quadra']], entre: [10, 15, 20, 30], virada: true
  },
  lotofacil: {
    id: 'lotofacil', nome: 'Lotofácil', arquivo: 'lotofacil', fonte: 'lotofacil', total: 25, sorteadas: 15, max: 20, preco: 3.5,
    colunas: 5, faixas: [[15, '15 pontos'], [14, '14 pontos'], [13, '13 pontos'], [12, '12 pontos'], [11, '11 pontos']],
    entre: [18, 20, 22], semMistura: true, mesmoDia: true
  },
  quina: {
    id: 'quina', nome: 'Quina', arquivo: 'quina', fonte: 'quina', total: 80, sorteadas: 5, max: 15, preco: 3,
    colunas: 10, faixas: [[5, 'Quina'], [4, 'Quadra'], [3, 'Terno'], [2, 'Duque']], entre: [10, 15, 20, 30], mesmoDia: true,
    datas: { 380: '1998-03-12' } // a Caixa informa 1997, mas o 379 é de 08/03/1998
  },
  duplasena: {
    id: 'duplasena', nome: 'Dupla Sena', arquivo: 'duplasena', fonte: 'duplasena', total: 50, sorteadas: 6, max: 15, preco: 3,
    colunas: 10, faixas: [[6, 'Sena'], [5, 'Quina'], [4, 'Quadra'], [3, 'Terno']], entre: [10, 15, 20, 30], porConcurso: 2, mesmoDia: true,
    datas: { 828: '2010-01-12' } // a Caixa informa 2009, mas o 827 é de 09/01/2010
  }
};
