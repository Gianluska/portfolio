// Gera a matriz de limiares do dither (ruído azul, void-and-cluster de Ulichney) usada em
// src/components/CanvasPalette.ts. Imprime o base64 que vai na constante THRESHOLDS.
// Uso: node scripts/build-dither.ts [tamanho]   (padrão 64)
const SIZE = Number(process.argv[2] ?? 64)
const N = SIZE * SIZE
const SIGMA = 1.5

// Semente fixa: a mesma matriz sai em toda execução.
let seed = 0x5eed
const random = (): number => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Peso gaussiano de cada deslocamento, com a matriz fechada sobre si mesma (sem emendas).
const weight = new Float64Array(N)
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const dx = Math.min(x, SIZE - x), dy = Math.min(y, SIZE - y)
    weight[y * SIZE + x] = Math.exp(-(dx * dx + dy * dy) / (2 * SIGMA * SIGMA))
  }
}

/** Soma, em cada célula, a influência dos pontos ligados. */
class Field {
  readonly on: Uint8Array
  readonly energy = new Float64Array(N)

  constructor(on: Uint8Array) {
    this.on = on.slice()
    for (let i = 0; i < N; i++) if (this.on[i]) this.spread(i, 1)
  }

  set(i: number, value: 0 | 1): void {
    if (this.on[i] === value) return
    this.on[i] = value
    this.spread(i, value ? 1 : -1)
  }

  private spread(i: number, sign: number): void {
    const px = i % SIZE, py = (i / SIZE) | 0
    for (let y = 0; y < SIZE; y++) {
      const row = ((y - py + SIZE) % SIZE) * SIZE
      for (let x = 0; x < SIZE; x++) this.energy[y * SIZE + x] += sign * weight[row + (x - px + SIZE) % SIZE]
    }
  }

  /** Ponto ligado no aglomerado mais denso. */
  tightest(): number {
    let best = -1, max = -Infinity
    for (let i = 0; i < N; i++) if (this.on[i] && this.energy[i] > max) { max = this.energy[i]; best = i }
    return best
  }

  /** Célula desligada no maior vazio. */
  loosest(): number {
    let best = -1, min = Infinity
    for (let i = 0; i < N; i++) if (!this.on[i] && this.energy[i] < min) { min = this.energy[i]; best = i }
    return best
  }
}

// Padrão inicial: 10% de pontos, redistribuídos até nenhum trocar de lugar.
const ones = Math.round(N * 0.1)
const initial = new Uint8Array(N)
for (let placed = 0; placed < ones;) {
  const i = Math.floor(random() * N)
  if (!initial[i]) { initial[i] = 1; placed++ }
}
const settle = new Field(initial)
for (;;) {
  const cluster = settle.tightest()
  settle.set(cluster, 0)
  const voidCell = settle.loosest()
  if (voidCell === cluster) { settle.set(cluster, 1); break }
  settle.set(voidCell, 1)
}

const rank = new Uint32Array(N)
// Fase 1: os pontos iniciais recebem as menores ordens, do mais aglomerado para trás.
const down = new Field(settle.on)
for (let r = ones - 1; r >= 0; r--) {
  const i = down.tightest()
  down.set(i, 0)
  rank[i] = r
}
// Fases 2 e 3: cada nova ordem preenche o maior vazio até a matriz ficar cheia.
const up = new Field(settle.on)
for (let r = ones; r < N; r++) {
  const i = up.loosest()
  up.set(i, 1)
  rank[i] = r
}

// Mesma escala de bytes que a matriz anterior: CanvasPalette divide por 1,25 ao decodificar.
// Começa em 1, porque limiar zero acenderia o ponto até no preto puro.
const bytes = Uint8Array.from(rank, (r) => 1 + Math.floor(r * 255 / N))
console.log(Buffer.from(bytes).toString('base64'))
