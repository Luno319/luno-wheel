const fs=require('fs'), cp=require('child_process');
const T=require('/tmp/node_modules/terser');
const src=process.argv[2], out=process.argv[3];
let html=fs.readFileSync(src,'utf8');
const re=/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
const blocks=[]; let m;
while((m=re.exec(html))!==null) blocks.push({attrs:m[1], code:m[2], index:m.index, full:m[0]});
(async()=>{
  const reps=[];
  for(const b of blocks){
    let code=b.code;
    const t=await T.minify(code,{compress:{passes:2},mangle:true,format:{comments:false}});
    if(t.error){ console.log('terser err', t.error.message); continue; }
    let mini=t.code;
    if(mini.length>20000){
      fs.writeFileSync('/tmp/_in.js',mini);
      cp.execFileSync('node',['/tmp/node_modules/javascript-obfuscator/bin/javascript-obfuscator','/tmp/_in.js','--output','/tmp/_out.js',
        '--compact','true','--identifier-names-generator','hexadecimal','--rename-globals','false',
        '--string-array','true','--string-array-threshold','0.35','--string-array-rotate','true','--string-array-shuffle','true',
        '--control-flow-flattening','false','--dead-code-injection','false','--self-defending','false','--simplify','true'],{stdio:'ignore'});
      mini=fs.readFileSync('/tmp/_out.js','utf8').trim();
    }
    if(mini.includes('</script')) mini=mini.replace(/<\/script/gi,'<\\/script');
    reps.push({...b, mini});
  }
  let res=html;
  for(let i=reps.length-1;i>=0;i--){
    const b=reps[i];
    res=res.slice(0,b.index)+'<script'+b.attrs+'>'+b.mini+'</script>'+res.slice(b.index+b.full.length);
  }
  fs.writeFileSync(out,res,'utf8');
  console.log('built', src, '->', out, html.length, '->', res.length);
})();
