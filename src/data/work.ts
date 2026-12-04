/** Work experience, newest first, from the résumé. */
export interface WorkItem {
  /** Company name, shown on the limb and as the rising title. */
  name: string
  period: string
  role: string
  summary: (string | { highlight: string })[]
  stack: string[]
  link: { label: string, href: string }
  /** Horizontal position of each annotation star, 0–1 across the sky, from the top row down. */
  chart: [number, number, number, number, number]
}

export const work: WorkItem[] = [
  {
    name: 'GLS.AI',
    period: '2024 — now',
    role: 'Senior product engineer',
    summary: ['Works on the ', { highlight: 'Foundation team' },
      ' and helped build the core of a platform that modernizes loan servicing.'],
    stack: ['Ruby on Rails', 'Tailwind', 'Stimulus'],
    link: { label: 'gls.ai', href: 'https://gls.ai/' },
    chart: [0.22, 0.68, 0.18, 0.80, 0.30],
  },
  {
    name: 'Grupo Boticário',
    period: '2023 — 2024',
    role: 'Senior frontend engineer',
    summary: ['Built Alquimia, a developer platform that cut app setup for ', { highlight: '2,000+ engineers' },
      ' from ', { highlight: '7 days' }, ' to ', { highlight: 'under 20 minutes' }, '.'],
    stack: ['React', 'Material UI', 'Backstage'],
    link: { label: 'grupoboticario.com.br', href: 'https://www.grupoboticario.com.br/' },
    chart: [0.74, 0.26, 0.82, 0.20, 0.70],
  },
  {
    name: 'Hyperlocal',
    period: '2022 — 2023',
    role: 'Senior frontend engineer',
    summary: ['Built the design system behind Avec, used by ', { highlight: '40,000+ businesses' },
      ', then architected WOW Banking on micro frontends.'],
    stack: ['React', 'Storybook', 'Single-SPA'],
    link: { label: 'hyperlocal.com.br', href: 'https://hyperlocal.com.br/' },
    chart: [0.16, 0.36, 0.76, 0.24, 0.84],
  },
  {
    name: 'Grupo Madero',
    period: '2021 — 2022',
    role: 'Frontend tech lead',
    summary: ['Led the team behind Delivery Control, which routes orders for ', { highlight: '350+ restaurants' },
      ' and saved ', { highlight: 'over $1 million' }, ' in a year.'],
    stack: ['Angular', 'RxJS', 'TypeScript'],
    link: { label: 'restaurantemadero.com.br', href: 'https://www.restaurantemadero.com.br/' },
    chart: [0.80, 0.62, 0.20, 0.72, 0.28],
  },
  {
    name: 'BNE',
    period: '2019 — 2020',
    role: 'Frontend developer',
    summary: ['Built Advanced Search, the recruiter hub ', { highlight: '163,000+ companies' },
      ' use to filter résumés and review candidates.'],
    stack: ['Angular', 'TypeScript', 'SCSS'],
    link: { label: 'bne.com.br', href: 'https://www.bne.com.br/' },
    chart: [0.70, 0.20, 0.30, 0.84, 0.62],
  },
]
