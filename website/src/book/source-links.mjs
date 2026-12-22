import {readFileSync} from 'node:fs'

// Only the assembled book opts in. Match parsed links, never code samples.
const chapters = JSON.parse(readFileSync(new URL('../../.tmp/data/chapters.json',import.meta.url),'utf8'))
export default {
  name: 'book-source-links',
  element: {
    filter: ['a'],
    visit(node) {
      const href=node.properties?.href
      if (typeof href!=='string' || !href.startsWith('/zh/')) return
      const target = new URL(href,'https://local.invalid')
      const [view,key,example,step,lane,line,...extra] = target.hash.slice(1).split('/')
      if (view!=='source' || !Object.hasOwn(chapters,key) || target.pathname!=='/zh/'+key+'/') return
      const def=chapters[key]
      if (extra.length || !Object.hasOwn(def.steps,example) || !(step>=1 && step<=def.steps[example]) ||
          !(lane>=0 && lane<=3) || !(line>=1 && line<=def.lines)) throw Error('Invalid chapter link '+href)
      return {...node, properties:{...node.properties,href:target.pathname+'#source','data-book-line':href}}
    }
  }
}
