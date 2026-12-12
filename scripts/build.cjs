const fs=require('node:fs')
process.chdir(__dirname)
const read=p=>fs.readFileSync(p,'utf8')
fs.writeFileSync('../plugin/ui.html',read('template.html').replace('<script src="render.js"></script>',()=>'<script>'+read('render.js')+'</script>'))
