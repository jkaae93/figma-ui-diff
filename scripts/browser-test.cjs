const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const render=require('./render.js')
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'figma-html-'))
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="321" height="123"><path fill="red" d="M0 0H10V10Z"/></svg>'
const vector=render([{id:'2:3',type:'VECTOR'}],{'2:3':svg})
assert.equal(decodeURIComponent(vector.split('utf-8,')[1].split('"')[0]),svg)
const mixed=render([{id:'a',type:'BOOLEAN_OPERATION',children:[{id:'b',type:'TEXT',characters:'배송 완료'},{id:'c',type:'VECTOR'}]},{id:'d',type:'RECTANGLE',fills:[{type:'IMAGE'}]}],{a:svg,b:svg,c:svg,d:svg})
assert(mixed.includes('배송 완료'))
assert.equal(mixed.match(/<img/g).length,1)
assert(mixed.includes('<img data-figma-id="c"'))
const dom=render([{id:'1:1',type:'FRAME',layoutMode:'HORIZONTAL',absoluteBoundingBox:{x:50,y:80,width:320,height:180},
 children:[{type:'TEXT',id:'1:2',absoluteBoundingBox:{x:60.5,y:100,width:150,height:30},characters:'가<나',characterStyleOverrides:[0,1,1],styleOverrideTable:{1:{fontWeight:700}},style:{fontSize:14}}]}])
for(const [name,html,query] of [['vector',vector,'[document.images[0].naturalWidth,document.images[0].naturalHeight]'],['dom',dom,'[r.x,r.y,r.width,r.height,getComputedStyle(document.querySelector("span")).fontWeight,document.querySelector("[data-figma-id]").textContent]']]){
 const target=path.join(tmp,name+'.html')
 fs.writeFileSync(target,html.replace("default-src","script-src &apos;unsafe-inline&apos;; default-src")+'<script>onload=()=>{const r=document.querySelector(\'[data-figma-id="1:2"]\')?.getBoundingClientRect();document.title=encodeURIComponent(JSON.stringify('+query+'))}</script>')
 const out=require('node:child_process').execFileSync(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.join(tmp,'profile'),'--dump-dom',require('node:url').pathToFileURL(target).href],{encoding:'utf8',timeout:20000})
 const values=JSON.parse(decodeURIComponent(out.match(/<title>(.*?)<\/title>/)[1]))
 assert.deepEqual(values,name==='vector'?[321,123]:[10.5,20,150,30,'700','가<나'])
 console.log(name,values)
}
fs.rmSync(tmp,{recursive:true,force:true})
