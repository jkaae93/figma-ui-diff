const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto')
const render=require('./render.js')
const [dir,op,...args]=process.argv.slice(2)
const file=k=>path.join(dir,k)
const read=k=>JSON.parse(fs.readFileSync(file(k),'utf8'))
const save=(k,v)=>{
 const tmp=file(k+'.'+process.pid)
 fs.writeFileSync(tmp,typeof v==='string'?v:JSON.stringify(v),{mode:0o600})
 fs.renameSync(tmp,file(k))
}
const canonical=v=>JSON.stringify(v,(_,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])):o)
const hash=v=>crypto.createHash('sha256').update(canonical(v)).digest('hex')
function flatten(root){
 const out=new Map()
 function visit(n,parent){
   if(!n.id||out.has(n.id))throw Error('Invalid node ID')
   const {children=[],absoluteBoundingBox:b,absoluteRenderBounds,relativeTransform,...props}=n
   const p=parent?.absoluteBoundingBox
   const round=x=>Math.round(x*1000)/1000
   if(b){
     props.size=[round(b.width),round(b.height)]
     if(p)props.offset=[round(b.x-p.x),round(b.y-p.y)]
   }
   if(relativeTransform)props.matrix=relativeTransform.map(r=>r.slice(0,2))
   props.parent=parent?.id
   props.order=children.map(c=>c.id)
   out.set(n.id,props)
   children.forEach(c=>visit(c,n))
 }
 visit(root)
 return out
}
function changes(a,b){
 const old=flatten(a), now=flatten(b), result=[]
 for(const [id,n] of now){
   const prev=old.get(id)
   if(!prev){result.push({id,add:n.type,name:n.name,parent:n.parent});continue}
   const fields={}
   for(const k of new Set([...Object.keys(prev),...Object.keys(n)])){
     if(canonical(prev[k])===canonical(n[k]))continue
     fields[k]=[prev[k],n[k]].map(v=>v===undefined?{missing:true}:canonical(v).length>160?{sha:hash(v).slice(0,12)}:v)
   }
   if(Object.keys(fields).length)result.push({id,name:n.name,fields})
 }
 for(const [id,n] of old)if(!now.has(id))result.push({id,remove:n.type,name:n.name,parent:n.parent})
 return result
}
async function source(src){
 if(!src.startsWith('https://')){
   const {roots,metadata={}}=JSON.parse(fs.readFileSync(src,'utf8'))
   return {source:'plugin',roots,metadata}
 }
 const u=new URL(src), key=u.pathname.split('/')[2]
 if(!/^(www\.)?figma\.com$/.test(u.hostname)||!/^\w+$/.test(key)||!process.env.FIGMA_TOKEN)throw Error('Figma URL + FIGMA_TOKEN required')
 const ids=args.slice(1)
 if(!ids.length&&u.searchParams.has('node-id'))ids.push(u.searchParams.get('node-id'))
 if(!ids.length)throw Error('Specify page or frame IDs')
 const q=new URLSearchParams({ids:ids.map(i=>i.replace(/(\d+)-(\d+)/g,'$1:$2')).join(','),geometry:'paths'})
 const r=await fetch('https://api.figma.com/v1/files/'+key+'/nodes?'+q,{headers:{'X-Figma-Token':process.env.FIGMA_TOKEN},redirect:'error'})
 if(!r.ok)throw Error('Figma HTTP '+r.status)
 const data=await r.json()
 const metadata={}
 return {source:key,metadata,roots:q.get('ids').split(',').map(id=>{
   const n=data.nodes[id]?.document
   if(!n||n.id!==id)throw Error('Unresolved '+id)
   const {components,componentSets}=data.nodes[id]
   metadata[id]={components,componentSets}
   return n
 })}
}
async function main(){
 if(!dir||!op)throw Error('ui.cjs DIR scan INPUT [IDs...] | accept SHA | show ROOT [NODE]')
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 if(op==='accept'){
   const v=read('pending.json')
   if(args[0]!==hash(v))throw Error('Snapshot mismatch')
   save('base.json',v)
   return
 }
 if(op==='show'){
   for(const k of ['base.json','pending.json']){
     if(!fs.existsSync(file(k)))continue
     const root=read(k).roots.find(n=>n.id===args[0])
     if(root)console.log(k,JSON.stringify(flatten(root).get(args[1]||args[0])))
   }
   return
 }
 if(op!=='scan')throw Error('Unknown operation')
 const v=await source(args[0])
 if(!v.roots?.length)throw Error('Empty selection')
 const base=fs.existsSync(file('base.json'))?read('base.json'):null
 const ids=x=>x.roots.map(n=>n.id).sort()
 if(base&&(base.source!==v.source||canonical(ids(base))!==canonical(ids(v))))throw Error('Different file or selection. Use same roots or separate directory.')
 const report=[]
 for(const root of v.roots){
   flatten(root)
   const prior=base?.roots.find(n=>n.id===root.id)
   function compare(n,old){
     const diff=old?changes(old,n):[{initial:true}]
     if(diff.length)report.push({id:n.id,name:n.name,diff})
   }
   if(['CANVAS','SECTION'].includes(root.type)&&prior){
     const before=new Map(prior.children.map(c=>[c.id,c]))
     for(const n of root.children){
       compare(n,before.get(n.id))
       before.delete(n.id)
     }
     for(const n of before.values())report.push({id:n.id,name:n.name,diff:[{removedRoot:true}]})
     const shell=n=>({...n,children:[]})
     compare(shell(root),shell(prior))
   }else compare(root,prior)
 }
 if(base)for(const root of v.roots){
   for(const table of ['components','componentSets']){
     const before=base.metadata?.[root.id]?.[table]||{}
     const after=v.metadata?.[root.id]?.[table]||{}
     for(const id of new Set([...Object.keys(before),...Object.keys(after)])){
       if(canonical(before[id])===canonical(after[id]))continue
       let entry=report.find(r=>r.id===root.id)
       if(!entry){entry={id:root.id,name:root.name,diff:[]};report.push(entry)}
       entry.diff.push({id,table,metadataChange:!before[id]?'available':!after[id]?'unavailable':'updated'})
     }
   }
 }
 save('components.json',render.componentIndex(v.roots,v.metadata))
 save('preview.html',render(v.roots,{},v.metadata))
 save('diff.jsonl',report.flatMap(r=>r.diff.map(change=>JSON.stringify({screen:r.id,change}))).join('\n')+'\n')
 save('pending.json',v)
 console.log(JSON.stringify({snapshot:hash(v),changed:report.length,screens:report.slice(0,20).map(r=>[r.id,r.name,r.diff.length])}))
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
