const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8')
const root={id:'1:1',type:'FRAME',children:[{id:'1:2',type:'INSTANCE',componentId:'3:1',
 componentProperties:{State:{type:'VARIANT',value:'배송 </script> 완료'}},overrides:[{id:'1:3',overriddenFields:['characters']}],
 children:[{id:'1:3',type:'INSTANCE',visible:false,componentId:'3:2'}]}]}
const data={document:root,components:{'3:1':{key:'key1',componentSetId:'4:1',remote:true}},componentSets:{'4:1':{key:'set'}}}
async function test(){
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'components-'))
 try{
 let input
 const figma={currentPage:{selection:[{id:root.id,exportAsync:async()=>data}]},showUI(){},ui:{postMessage:m=>input=JSON.parse(JSON.stringify(m))}}
 await vm.runInNewContext(read('../plugin/code.js'),{figma,__html__:''})
 assert.deepEqual(input.metadata[root.id].components,data.components)
 const file=path.join(dir,'ui.json')
 const run=(...args)=>require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'ui.cjs'),dir,...args],{encoding:'utf8'})
 function scan(){
   fs.writeFileSync(file,JSON.stringify(input))
   return JSON.parse(run('scan',file))
 }
 const first=scan()
 const html=fs.readFileSync(path.join(dir,'preview.html'),'utf8')
 const index=JSON.parse(html.split('id="figma-components">')[1].split('</script>')[0])
 assert.deepEqual(index,JSON.parse(fs.readFileSync(path.join(dir,'components.json'))))
 assert.deepEqual(index.metadata[root.id].componentSets,data.componentSets)
 assert.deepEqual(index.nodes[0].componentProperties,root.children[0].componentProperties)
 assert.deepEqual(index.nodes[0].overrides,root.children[0].overrides)
 assert.equal(index.nodes[1].ownerId,'1:2')
 assert(html.includes('data-component-id="3:1"'))
 run('accept',first.snapshot)
 assert.equal(scan().changed,0)
 input.metadata[root.id].components['3:1'].key='key2'
 assert.equal(scan().changed,1)
 for(const script of read('../plugin/ui.html').matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1])
 console.log('components PASS')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
test()
