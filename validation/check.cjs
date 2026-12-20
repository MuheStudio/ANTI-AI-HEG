'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),hash=require('node:crypto')
const get=f=>fs.readFileSync(path.join(__dirname,'..',f))
const page=get('index.html').toString()
const DATA=JSON.parse(page.split('\nconst DATA=')[1].split('\n')[0])
const assess=Function('DATA',page.slice(page.indexOf('function assess('),page.indexOf('\nconst $=id'))+';return assess')(DATA)
const sha=f=>hash.createHash('sha256').update(get(f)).digest('hex')
const cases=JSON.parse(get('validation/scenarios.json'))
let count=0,checks=0
for(const t of cases){
 const r=assess(t.edition,t.input)
 const at=JSON.stringify([t,r])
 assert.equal(r.status,t.status,at)
 for(const k of t.include)assert(r.reasons.includes(k),at)
 for(const k of t.exclude)assert(!r.reasons.includes(k),at)
}
for(const [ed,law] of Object.entries(DATA.laws)){
 const file=f=>ed+'/'+f
 const id='LicenseRef-ANTI-AI-HEG-'+ed+'-1.1-draft'
 const parts=['zh-CN','en'].map(lang=>get(file('LICENSE.'+lang+'.md')).toString())
 assert.equal(get(file('LICENSE')).toString(),parts.join('\n'))
 const ids=new Set()
 for(const [head,rows] of law)for(const [n,z,e] of rows){
  assert(!ids.has(n));ids.add(n)
  for(const [i,line] of [z,e].entries())assert(parts[i].includes(n+'　'+line+'\n'),n)
 }
 for(const [k,[n,z,e]] of Object.entries(DATA.messages))if(!((ed==='Core'&&k==='warning')||(ed==='Strict'&&k==='accident')))assert(ids.has(n)&&z&&e,k)
 for(const s of [...parts,get(file('NOTICE')).toString()])assert(s.includes(id)&&s.includes('This project involves LLM research.'))
 for(const f of ['MANIFEST','RECORD'])assert.equal(JSON.parse(get(file('templates/'+f+'.json'))).terms_sha256,sha(file('LICENSE')))
 for(const [, ,v] of DATA.presets)assess(ed,v)
 assert.throws(()=>assess(ed,{purpose:'unknown'}))
 for(const [p] of DATA.options[1][1])for(const [r] of DATA.options[2][1])for(let x=0;x<4096;x++){
  const a={role:'publish',purpose:p,route:r,consent:x&1?'yes':'no',ready:x&2?'yes':'no',binary:!!(x&4),model:!!(x&8),weights:!!(x&16),adapter:!!(x&32),bundle:!!(x&64),internal:!!(x&128),paper:!!(x&256),source:!!(x&512),generator:!!(x&1024),api:!!(x&2048)}
  const b=assess(ed,a),has=k=>b.reasons.includes(k)
  assert.equal(has('gate'),a.model||a.weights||a.adapter||a.bundle||a.internal||(ed==='Strict'&&a.generator))
  assert.equal(has('missing'),has('gate')&&a.consent==='no')
  assert.equal(has('src'),a.source||a.binary||a.generator)
  assert.equal(has('model'),a.model||a.weights)
  assert.equal(b.status===4,['mixed','target'].includes(p)||r==='store'||ed==='Strict'&&r==='limited')
  assert(b.reasons.every(k=>Object.hasOwn(DATA.messages,k)))
  count++
 }
}
for(const [f,b] of Object.entries(DATA.copies))assert(get(f).equals(Buffer.from(b,'base64')),f)
for(const l of get('validation/SHA256SUMS').toString().trim().split('\n')){
 const [d,f]=l.split('  ');assert.equal(d,sha(f),f);checks++
}
console.log({scenarios:cases.length,combinations:count,downloads:Object.keys(DATA.copies).length,checksums:checks})
