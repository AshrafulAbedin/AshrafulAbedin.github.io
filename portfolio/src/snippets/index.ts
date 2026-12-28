import evidence from './evidence.py?raw'
import payments from './payments.sql?raw'
import btree from './btree.cpp?raw'

const gh = 'https://github.com/AshrafulAbedin'

export const snippets = [
  {
    project: 'DocAudit', lang: 'python', path: 'backend/app/pipeline/extract/evidence.py', code: evidence,
    href: `${gh}/DocAudit/blob/HEAD/backend/app/pipeline/extract/evidence.py`,
  },
  {
    project: 'Kollyan Fund', lang: 'sql', path: 'nhost/005_payment_range.sql', code: payments,
    href: `${gh}/Kollyan-Fund/blob/HEAD/nhost/005_payment_range.sql`,
  },
  {
    project: 'BTree-Simulator', lang: 'cpp', path: 'src/btree_sim.cpp', code: btree,
    href: `${gh}/BTree-Simulator/blob/HEAD/src/btree_sim.cpp`,
  },
]
