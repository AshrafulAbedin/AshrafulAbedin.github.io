import evidence from './evidence.py?raw'
import payments from './payments.sql?raw'
import btree from './btree.cpp?raw'

const gh = 'https://github.com/AshrafulAbedin'

export const snippets = [
  {
    project: 'DocAudit', lang: 'python', path: 'backend/app/pipeline/extract/evidence.py', code: evidence,
    href: `${gh}/DocAudit/blob/HEAD/backend/app/pipeline/extract/evidence.py`,
    note: 'An LLM will happily quote text that was never on the page. This looks for each quote in the document, exact match first and fuzzy only for longer quotes. If it finds nothing, the value is thrown away.',
  },
  {
    project: 'Kollyan Fund', lang: 'sql', path: 'nhost/005_payment_range.sql', code: payments,
    href: `${gh}/Kollyan-Fund/blob/HEAD/nhost/005_payment_range.sql`,
    note: "A family can't pay for June while May is still due. The rule lives in a Postgres trigger, so a bug in the app can't get around it.",
  },
  {
    project: 'BTree-Simulator', lang: 'cpp', path: 'src/btree_sim.cpp', code: btree,
    href: `${gh}/BTree-Simulator/blob/HEAD/src/btree_sim.cpp`,
    note: 'Splitting a full B-tree node: the middle key moves up to the parent, and the split repeats up the tree until a node has room or the root itself splits.',
  },
]
