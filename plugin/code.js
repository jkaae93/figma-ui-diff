function pureShape(n) {
  if (!["VECTOR","STAR","BOOLEAN_OPERATION","POLYGON","LINE","RECTANGLE","ELLIPSE"].includes(n.type)) return false
  for (const paints of [n.fills,n.strokes]) {
    if (paints === figma.mixed && typeof paints !== "undefined") return false
    if (Array.isArray(paints) && paints.some(p => ["IMAGE","VIDEO","PATTERN"].includes(p.type))) return false
  }
  return !("children" in n) || n.children.every(pureShape)
}
async function run() {
  const nodes = figma.currentPage.selection
  if (!nodes.length) throw Error("프레임을 먼저 선택하세요.")
  const roots = [], metadata = {}
  for (const n of nodes) {
    const data = await n.exportAsync({format:"JSON_REST_V1"})
    const root = data.document || (data.nodes && data.nodes[n.id] && data.nodes[n.id].document) || data
    if (root.id !== n.id) throw Error("노드 확인 실패 " + n.id)
    const envelope = (data.nodes && data.nodes[n.id]) || data
    metadata[n.id] = {}
    for (const k of ["components","componentSets"]) {
      const table = envelope[k] || data[k]
      if (table) metadata[n.id][k] = table
    }
    roots.push(root)
  }
  figma.showUI(__html__, {width:420,height:210})
  figma.ui.onmessage = async message => {
    if (message.type !== "editable") return
    const assets = {}, missing = []
    async function collect(n) {
      if (n.visible === false || n.type === "TEXT") return
      if (pureShape(n)) {
        try {
          assets[n.id] = await n.exportAsync({format:"SVG_STRING",useAbsoluteBounds:true,svgOutlineText:false,svgSimplifyStroke:false})
        } catch(e) { missing.push(n.id) }
        return
      }
      if ("children" in n) for (const child of n.children) await collect(child)
    }
    try {
      for (const n of nodes) await collect(n)
      figma.ui.postMessage({assets:assets,missing:missing})
    } catch(e) { figma.ui.postMessage({error:String(e)}) }
  }
  figma.ui.postMessage({roots:roots,metadata:metadata})
}
run().catch(e => figma.closePlugin(String(e)))
