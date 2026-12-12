const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ui-diff-'))
const run=(...args)=>require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'ui.cjs'),dir,...args],{encoding:'utf8'})
const input=path.join(dir,'input.json')
const box=x=>({x,y:0,width:100,height:20})
const t={id:'1:2',type:'TEXT',characters:'<script>',absoluteBoundingBox:box(10)}
const a={id:'1:1',type:'FRAME',absoluteBoundingBox:box(0),children:[t]}
const page={id:'0:1',type:'CANVAS',children:[a,{id:'2:1',type:'FRAME'}]}
function scan(){
 fs.writeFileSync(input,JSON.stringify({roots:[page]}))
 return JSON.parse(run('scan',input))
}
const first=scan()
assert.equal(first.changed,1)
assert(fs.readFileSync(path.join(dir,'preview.html'),'utf8').includes('&lt;script>'))
run('accept',first.snapshot)
assert.equal(scan().changed,0)
a.absoluteBoundingBox.x+=20
t.absoluteBoundingBox.x+=20
assert.equal(scan().changed,0)
t.characters='완료'
assert.deepEqual(scan().screens,[['1:1',null,1]])
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'diff.jsonl'))).change.fields.characters,['<script>','완료'])
page.children.pop()
assert.equal(scan().changed,2)
fs.rmSync(dir,{recursive:true})
console.log('PASS')
