function esc(s){
 return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')
}
const head='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; style-src &apos;unsafe-inline&apos;"><style>body{margin:0}img{display:block}div{box-sizing:border-box}</style><body>'
function attrs(n){
 const fields={'figma-id':n.id,'figma-type':n.type,'component-id':n.componentId}
 return Object.entries(fields).filter(([,v])=>v!=null).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join('')+' title="'+esc(n.name)+'"'
}
function componentIndex(roots,metadata={}){
 const nodes=[]
 function visit(n,rootId,parentId,ownerId){
   const related=['COMPONENT','COMPONENT_SET','INSTANCE'].includes(n.type)
   const props=Object.fromEntries(Object.entries(n).filter(([key])=>
     /^component/i.test(key)||['overrides','variantProperties','exposedInstances','isExposedInstance','detachedInfo','key'].includes(key)))
   if(related||Object.keys(props).length){
     nodes.push({rootId,parentId,ownerId,id:n.id,type:n.type,name:n.name,visible:n.visible,...props})
   }
   for(const child of n.children||[])visit(child,rootId,n.id,related?n.id:ownerId)
 }
 for(const root of roots)visit(root,root.id,null,null)
 return {metadata,nodes}
}
function style(css){
 return ' style="'+esc(Object.entries(css).filter(([,v])=>v!=null).map(([k,v])=>k+':'+v).join(';'))+'"'
}
const px=n=>Number.isFinite(n)?n+'px':null
function rgba(c,a=1){
 return 'rgba('+[c.r,c.g,c.b].map(v=>v*255).join(',')+','+a*(c.a??1)+')'
}
const visible=ps=>(ps||[]).filter(p=>p.visible!==false)
function font(t){
 return {'font-family':t.fontFamily?'"'+t.fontFamily.replace(/["\\;\n\r]/g,'')+'"':null,
 'font-size':px(t.fontSize),'font-weight':Number(t.fontWeight)||null,
 'font-style':t.italic?'italic':null,'line-height':px(t.lineHeightPx),
 'letter-spacing':px(t.letterSpacing),'text-decoration':({UNDERLINE:'underline',STRIKETHROUGH:'line-through'})[t.textDecoration],
 'text-transform':({UPPER:'uppercase',LOWER:'lower',TITLE:'capitalize'})[t.textCase]}
}
function textRuns(n){
 const str=n.characters||'', ids=n.characterStyleOverrides||[]
 let out=''
 for(let i=0,j;i<str.length;i=j){
   j=i+1
   while(j<str.length&&ids[j]===ids[i])j++
   const t=n.styleOverrideTable?.[ids[i]], content=esc(str.slice(i,j))
   if(!t){out+=content;continue}
   const props=font(t),fill=visible(t.fills)[0]
   if(fill?.type==='SOLID')props.color=rgba(fill.color,fill.opacity)
   out+='<span'+style(props)+'>'+content+'</span>'
 }
 return out
}
function pureShape(n){
 return ['VECTOR','STAR','BOOLEAN_OPERATION','REGULAR_POLYGON','POLYGON','LINE','RECTANGLE','ELLIPSE'].includes(n.type)
   && ![...(n.fills||[]),...(n.strokes||[])].some(p=>['IMAGE','VIDEO','PATTERN'].includes(p.type))
   && (n.children||[]).every(pureShape)
}
function render(roots,assets={},metadata={}){
 function node(n,parent){
   if(n.visible===false)return ''
   const b=n.absoluteBoundingBox||{},p=parent?.absoluteBoundingBox||{},t=n.style||{}
   const css={position:parent?'absolute':'relative',width:px(b.width),height:px(b.height),
     left:px(b.x-p.x),top:px(b.y-p.y),opacity:n.opacity,overflow:n.clipsContent?'hidden':null,
     'border-radius':n.type==='ELLIPSE'?'50%':n.rectangleCornerRadii?.map(px).join(' ')||px(n.cornerRadius)}
   if(pureShape(n)&&Object.hasOwn(assets,n.id)&&typeof assets[n.id]==='string'&&/<svg[\s>]/.test(assets[n.id])){
     return '<img'+attrs(n)+style({position:css.position,width:css.width,height:css.height,left:css.left,top:css.top})+' alt="'+esc(n.name)+'" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(assets[n.id])+'">'
   }
   const issues=new Set(), shadows=[], backgrounds=[]
   if(n.rotation||n.isMask||n.blendMode&&!['NORMAL','PASS_THROUGH'].includes(n.blendMode))issues.add('transform-mask-blend')
   const paths=n.fillGeometry||[]
   const vector=pureShape(n)&&['VECTOR','STAR','REGULAR_POLYGON','BOOLEAN_OPERATION','LINE'].includes(n.type)
   const fills=visible(n.fills), strokes=visible(n.strokes)
   if(vector&&!paths.length)issues.add('geometry')
   for(const f of fills){
     if(f.type!=='SOLID'){issues.add(f.type);continue}
     const c=rgba(f.color,f.opacity)
     if(n.type==='TEXT'||n.type==='TEXT_PATH'){css.color=c;break}
     if(!vector)backgrounds.unshift('linear-gradient('+c+','+c+')')
   }
   if(backgrounds.length)css.background=backgrounds.join(',')
   for(const s of strokes){
     if(s.type!=='SOLID'||vector){issues.add('stroke');continue}
     const w=n.strokeWeight??1, c=rgba(s.color,s.opacity)
     if(n.strokeAlign!=='OUTSIDE')shadows.push('inset 0 0 0 '+px(n.strokeAlign==='CENTER'?w/2:w)+' '+c)
     if(n.strokeAlign!=='INSIDE')shadows.push('0 0 0 '+px(n.strokeAlign==='CENTER'?w/2:w)+' '+c)
   }
   for(const e of visible(n.effects)){
     if(['INNER_SHADOW','DROP_SHADOW'].includes(e.type)){
       shadows.push((e.type==='INNER_SHADOW'?'inset ':'')+[e.offset.x,e.offset.y,e.radius,e.spread||0].map(px).join(' ')+' '+rgba(e.color))
     }else if(e.type==='LAYER_BLUR')css.filter='blur('+px(e.radius)+')'
     else issues.add(e.type)
   }
   if(shadows.length)css['box-shadow']=shadows.join(',')
   let content=''
   if(n.type==='TEXT'||n.type==='TEXT_PATH'){
     Object.assign(css,font(t),{'white-space':'pre-wrap','text-align':t.textAlignHorizontal?.toLowerCase(),
       display:'flex','flex-direction':'column','justify-content':({CENTER:'center',BOTTOM:'flex-end'})[t.textAlignVertical]})
     content='<div>'+textRuns(n)+'</div>'
     issues.add('font-metrics')
   }else if(vector&&paths.length){
     content='<svg width="100%" height="100%" style="display:block">'+fills.filter(f=>f.type==='SOLID').map(f=>paths.map(g=>'<path d="'+esc(g.path)+'" fill="'+esc(rgba(f.color,f.opacity))+'" fill-rule="'+(g.windingRule==='EVENODD'?'evenodd':'nonzero')+'"/>').join('')).join('')+'</svg>'
   }
   const children=(n.children||[]).slice()
   if(n.itemReverseZIndex)children.reverse()
   if(!vector)content+=children.map(c=>node(c,n)).join('')
   return '<div'+attrs(n)+(issues.size?' data-review="'+esc([...issues].join(' '))+'"':'')+style(css)+'>'+content+'</div>'
 }
 const index=JSON.stringify(componentIndex(roots,metadata)).replace(/</g,'\\u003c')
 const screens=roots.flatMap(n=>n.type==='CANVAS'?n.children:[n])
 return head+screens.map(n=>node(n,null)).join('')+'<script type="application/json" id="figma-components">'+index+'<\/script></body>'
}
render.componentIndex=componentIndex
if(typeof module!=='undefined')module.exports=render
