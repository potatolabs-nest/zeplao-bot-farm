import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'

test('QFarm web port ships no Flash runtime and fits the Zeplao widget limits',()=>{
 const root='widget'
 const files=readdirSync(root,{recursive:true}).filter(f=>!f.startsWith('.')&&statSync(join(root,f)).isFile())
 assert.equal(files.filter(f=>/\.swf$/i.test(f)).length,0)
 assert.equal(files.filter(f=>/\.wasm$/i.test(f)).length,0)
 const text=files.filter(f=>/\.(?:js|css|html)$/.test(f)).map(f=>readFileSync(join(root,f),'utf8')).join('\n')
 assert.doesNotMatch(text,/shockwave-flash|swfobject|\.swf\b/i)
 assert.ok(files.length<=200,'too many widget files')
 const sizes=files.map(f=>statSync(join(root,f)).size)
 assert.ok(sizes.reduce((a,b)=>a+b,0)<=5*1024*1024,'widget exceeds 5 MiB bundle budget')
 assert.ok(Math.max(...sizes)<=2*1024*1024,'a widget file exceeds the 2 MiB limit')
})

test('all three atlas sheets are present for the full catalog',()=>{
 const root='widget/assets'
 for(const file of ['crops-atlas.webp','animals-atlas.webp','fish-atlas.webp']){
  assert.equal(statSync(join(root,file)).size>0,true)
  assert.ok(statSync(join(root,file)).size<2*1024*1024,file)
 }
})
