/* ---------------- Reader: PDF, exact text, highlights, paper map ---------------- */
let R=null,Rloading=null,assets=null,pendingJump=null;
let readMode=(()=>{try{return localStorage.getItem("paperlab.readmode")||"text"}catch(e){return "text"}})();
const setReadMode=m=>{readMode=m;try{localStorage.setItem("paperlab.readmode",m)}catch(e){}};
const PDFJS="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
let pdfLibP=null;
function getPdfLib(){return pdfLibP=pdfLibP||(async()=>{
  // The worker loads as a plain script so pdf.js runs on the main thread (pages may not start cross-origin workers)
  await loadScript(PDFJS+"pdf.worker.min.js");await loadScript(PDFJS+"pdf.min.js");
  const lib=window.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=PDFJS+"pdf.worker.min.js";return lib})().catch(e=>{pdfLibP=null;throw e})}
const pdfLinkOf=p=>p.arxiv?"https://arxiv.org/pdf/"+p.arxiv:safeUrl(p.url);
const bundled=p=>typeof BUNDLE!=="undefined"&&BUNDLE[p.id]?BUNDLE[p.id]:null;
const srcFor=p=>st(p.id).pdf?{url:"/_blob/"+st(p.id).pdf}:bundled(p)?{url:bundled(p)}:null;
const NORM=s=>String(s).replace(/\u00ad/g,"").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[‐‑‒–—]/g,"-").replace(/ﬁ/g,"fi").replace(/ﬂ/g,"fl").replace(/ﬀ/g,"ff").replace(/ﬃ/g,"ffi").replace(/ﬄ/g,"ffl").replace(/-\s+(?=[a-z])/g,"").replace(/\s+/g," ").trim().toLowerCase();

/* -------- open a PDF -------- */
let openErr="";
async function openDoc(p,src){
  if(R&&R.pid===p.id&&R.doc)return true;
  if(Rloading&&Rloading.pid===p.id)return Rloading.prom;
  const prom=(async()=>{
    const lib=await getPdfLib();
    let opts=src;
    if(src.url){
      // download the whole file first, with a visible byte count, so the network can't stall the reading later
      const ctl=new AbortController();let idle=setTimeout(()=>ctl.abort(),30000);
      const show=t=>{const pr=$("#rprog");if(pr)pr.textContent=t};
      show("Downloading the PDF…");
      let res;try{res=await fetch(src.url,{signal:ctl.signal})}catch(e){clearTimeout(idle);throw new Error("Couldn't download the PDF ("+(e.name==="AbortError"?"no response for 30 seconds":e.message)+")")}
      if(!res.ok){clearTimeout(idle);throw new Error("Couldn't download the PDF (server said "+res.status+")")}
      const total=+res.headers.get("content-length")||0,mb=x=>(x/1048576).toFixed(1);let buf;
      if(res.body&&res.body.getReader){const rd=res.body.getReader(),chunks=[];let got=0;
        try{for(;;){const {done,value}=await rd.read();if(done)break;chunks.push(value);got+=value.length;clearTimeout(idle);idle=setTimeout(()=>ctl.abort(),30000);
          const pb=$("#rprogb");if(pb&&total)pb.style.width=(got/total*100)+"%";show(`Downloading the PDF… ${mb(got)}${total?" of "+mb(total):""} MB`)}}
        catch(e){clearTimeout(idle);throw new Error("The PDF download stopped partway ("+(e.name==="AbortError"?"no data for 30 seconds":e.message)+")")}
        buf=new Uint8Array(got);let o=0;for(const c of chunks){buf.set(c,o);o+=c.length}}
      else buf=new Uint8Array(await res.arrayBuffer());
      clearTimeout(idle);show("Opening the PDF…");
      opts={data:buf};
    }
    const task=lib.getDocument(opts);
    const doc=await Promise.race([task.promise,new Promise((_,rej)=>setTimeout(()=>{rej(new Error("timeout"));try{task.destroy()}catch(e){}},45000))]);
    if(R&&R.doc&&R.doc!==doc)R.doc.destroy();
    R={pid:p.id,doc,zoom:1,cur:Math.min(st(p.id).page||1,doc.numPages),text:{},blocks:null};
    return true;
  })();
  // every caller gets true/false, never an unhandled error
  const safe=prom.then(()=>true,e=>{console.warn(e);openErr=String(e&&e.message||e);return false}).finally(()=>{if(Rloading&&Rloading.prom===safe)Rloading=null});
  Rloading={pid:p.id,prom:safe};
  return safe;
}
async function ensureDoc(p){const s=srcFor(p);if(!s)return false;return openDoc(p,s)}

/* -------- figures and tables: find each caption, then the part of the page the figure takes up -------- */
const CAPRE=/^(Figure|Fig\.|FIGURE|Table|TABLE)\s*([A-Z]?\d+[a-z]?)\s*[.:|\u2014\u2013-]/;
function findFigs(items,W,H,view,pg){
  if(!items.length)return {figs:[],drop:new Set()};
  const hist={};items.forEach(t=>{const k=Math.round(t.z*2)/2;hist[k]=(hist[k]||0)+t.s.length});
  const body=+Object.entries(hist).sort((a,b)=>b[1]-a[1])[0][0]||10;
  // rows across the whole page, split into segments wherever there is a wide gap (column gutter, table cells)
  const its=items.slice().sort((a,b)=>b.y-a.y||a.x-b.x),rows=[];
  for(const t of its){const r=rows[rows.length-1];if(r&&Math.abs(r.y-t.y)<Math.max(r.z,t.z)*0.5){r.it.push(t);r.z=Math.max(r.z,t.z)}else rows.push({y:t.y,z:t.z,it:[t]})}
  const segs=[];
  for(const r of rows){r.it.sort((a,b)=>a.x-b.x);let g=null;
    for(const t of r.it){if(g&&t.x-g.x1<Math.max(g.z,t.z)*1.2){const gap=t.x-g.x1;if(gap>Math.max(g.z,t.z)*0.6)g.gappy=true;g.s+=(gap>t.z*0.12&&!/\s$/.test(g.s)&&!/^\s/.test(t.s)?" ":"")+t.s;g.it.push(t);g.x1=Math.max(g.x1,t.x+t.w);g.z=Math.max(g.z,t.z)}
      else{g={x0:t.x,x1:t.x+t.w,y:r.y,z:t.z,s:t.s,it:[t]};segs.push(g)}}}
  segs.forEach(g=>{g.s=g.s.replace(/\s+/g," ").trim();g.w=g.s.split(" ").length});
  const isBody=g=>Math.abs(g.z-body)<=body*0.12;
  const bodySegs=segs.filter(g=>isBody(g)&&g.w>=4&&g.y<H*0.93&&g.y>H*0.07);
  if(!bodySegs.length)return {figs:[],drop:new Set()};
  const L=Math.min(...bodySegs.map(g=>g.x0)),Rt=Math.max(...bodySegs.map(g=>g.x1)),TW=Rt-L,mid=(L+Rt)/2;
  // two columns when most running-text lines sit in one half or the other
  const nl=bodySegs.filter(g=>g.x1<mid+TW*0.03).length,nr=bodySegs.filter(g=>g.x0>mid-TW*0.03).length,nw=bodySegs.length-nl-nr;
  const two=nl>=4&&nr>=4&&nw<(nl+nr)*0.35,colW=two?TW*0.47:TW;
  const fullLine=g=>isBody(g)&&g.x1-g.x0>=colW*0.8&&g.w>=5&&(g.s.match(/\d/g)||[]).length<g.s.length*0.25;
  const texty=g=>fullLine(g)||(isBody(g)&&g.w>=2&&segs.some(h=>h!==g&&fullLine(h)&&h.y>g.y&&h.y-g.y<Math.max(h.z,g.z)*1.8&&Math.abs(h.x0-g.x0)<body*2));
  const heading=g=>g.w<=14&&/[A-Za-z]{3,}/.test(g.s)&&(/^(\d+(\.\d+){0,2}|[A-H](\.\d+){0,2})\.?\s+[A-Z]/.test(g.s)||g.z>=body*1.15);
  const edgeBand=g=>g.y>H*0.93||g.y<H*0.06;
  const caps=[];
  segs.forEach(g=>{const m=g.s.match(CAPRE);if(!m||g.used)return;
    // a real caption has space above it; "Fig. 4." mid-paragraph is just a reference
    if(segs.some(h=>h!==g&&isBody(h)&&h.y>g.y&&h.y-g.y<Math.max(h.z,g.z)*1.35&&h.x1>g.x0&&h.x0<g.x1&&h.w>=5&&!CAPRE.test(h.s)))return;
    const cs=[g];g.used=true;let last=g;
    for(const h of segs){if(h.used||h.y>=last.y)continue;if(last.y-h.y>Math.max(last.z,h.z)*1.7)continue;
      if(h.x0>=g.x0-body*1.5&&h.x0<=Math.max(g.x1,g.x0+body*3)&&Math.abs(h.z-g.z)<=g.z*0.2&&!CAPRE.test(h.s)){
        // a row split into cells is the table starting, not more caption
        if(segs.some(k=>k!==h&&Math.abs(k.y-h.y)<h.z*0.5&&k.x1>g.x0-body&&k.x0<g.x1+body))break;
        cs.push(h);h.used=true;last=h}}
    caps.push({cs,x0:Math.min(...cs.map(c=>c.x0)),x1:Math.max(...cs.map(c=>c.x1)),top:g.y+g.z,bot:last.y-last.z*0.35,type:/^t/i.test(m[1])?"Table":"Figure",num:m[2],y:g.y,z:g.z})});
  const capSegs=new Set(caps.flatMap(c=>c.cs));
  const taken=[],out=[];
  const overlap=(a,b)=>{const ix=Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)),iy=Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));return ix*iy/Math.max(1,Math.min((a.x1-a.x0)*(a.y1-a.y0),(b.x1-b.x0)*(b.y1-b.y0)))};
  // figures first (their picture is almost always above the caption), then tables
  for(const c of caps.slice().sort((a,b)=>(a.type==="Table")-(b.type==="Table"))){
    const full=!two||(c.x0<mid-TW*0.05&&c.x1>mid+TW*0.05);
    const sL=full?L:(c.x0+c.x1)/2<mid?L:mid,sR=full?Rt:(c.x0+c.x1)/2<mid?mid:Rt;
    const inSpan=g=>g.x1>sL+2&&g.x0<sR-2;
    const crossesGutter=g=>two&&!full&&g.x0<mid-body*0.5&&g.x1>mid+body*0.5;
    // a row split into cells ("Llama:   Efficient Algorithms for…") is a table row, even if it reads like a sentence
    const cellRow=g=>c.type==="Table"&&(!two||!full)&&(g.gappy||segs.some(h=>h!==g&&inSpan(h)&&Math.abs(h.y-g.y)<g.z*0.5));
    const barrier=g=>inSpan(g)&&!(cellRow(g)&&!heading(g))&&(texty(g)||heading(g)||edgeBand(g)||crossesGutter(g)||(capSegs.has(g)&&!c.cs.includes(g)));
    const above=()=>{const bs=segs.filter(g=>g.y>c.top+1&&barrier(g));return {y0:c.top+1,y1:bs.length?Math.min(...bs.map(g=>g.y-g.z*0.35))-2:H*0.93}};
    const below=()=>{const bs=segs.filter(g=>g.y+g.z<c.bot-1&&barrier(g));return {y0:bs.length?Math.max(...bs.map(g=>g.y+g.z))+2:H*0.06,y1:c.bot-1}};
    const content=r=>segs.filter(g=>!capSegs.has(g)&&g.y>r.y0&&g.y<r.y1&&inSpan(g)&&(!texty(g)||cellRow(g)));
    const ok=r=>r.y1-r.y0>=28&&r.y1-r.y0<=H*0.9&&!taken.some(t=>overlap({x0:sL,x1:sR,...r},t)>0.3);
    const cands=c.type==="Table"?[below(),above()]:[above(),below()];
    let r=null;
    if(c.type==="Table"){const sc=x=>ok(x)?content(x).filter(g=>/\d/.test(g.s)).length+content(x).length*0.2:-1;r=sc(cands[0])>=sc(cands[1])?cands[0]:cands[1];if(!ok(r))r=null}
    else r=cands.find(ok)||null;
    if(!r)continue;
    const inside=content(r);
    let x0=sL,x1=sR;inside.forEach(g=>{x0=Math.min(x0,g.x0);x1=Math.max(x1,g.x1)});
    if(two&&!full){x0=Math.max(x0,sL-body*1.5);x1=Math.min(x1,sR+body*1.5)}
    x0=Math.max(view[0],x0-6);x1=Math.min(view[2],x1+6);
    taken.push({x0,x1,y0:r.y0,y1:r.y1});
    out.push({c,inside,full,fig:{pg,type:c.type,label:c.type+" "+c.num,cap:c.cs.map(g=>g.s).join(" ").replace(/\s+/g," ").trim(),x0,x1,y0:Math.max(view[1],r.y0-3),y1:Math.min(view[3],r.y1+3),capY:c.y,capZ:c.z,capX:c.x0,full:full&&two}});
  }
  // anything printed inside a figure (axis labels, table cells) belongs to the picture, not the text
  const drop=new Set();out.forEach(o=>{o.inside.forEach(g=>g.it.forEach(t=>drop.add(t)));o.c.cs.forEach(g=>g.it.forEach(t=>drop.add(t)))});
  return {figs:out.map(o=>o.fig).sort((a,b)=>b.capY-a.capY),drop};
}

/* -------- exact text: rebuild paragraphs and headings from the PDF's text layer -------- */
// one extraction per document: a second caller (two views opening at once) waits for the same run
async function extract(onProg){
  if(R.blocks)return R.blocks;
  const myR=R;myR.progs=myR.progs||[];if(onProg)myR.progs.push(onProg);
  if(!myR.extracting){const gen=myR.gen=(myR.gen||0)+1;
    myR.extracting=extractRun((i,n)=>myR.progs.forEach(f=>{try{f(i,n)}catch(e){}}),()=>myR.gen!==gen).finally(()=>{if(myR.gen===gen){myR.extracting=null;myR.progs=[]}})}
  return myR.extracting;
}
function resetExtract(){if(!R)return;R.gen=(R.gen||0)+1;R.extracting=null;R.progs=[];R.blocks=null;R.segs=null}
const withTimeout=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r(null),ms))]);
async function extractRun(onProg,stale){
  const n=R.doc.numPages,pages=[],figs=[];R.figs=figs;R.skipped=[];onProg&&onProg(0,n);
  for(let i=1;i<=n;i++){
    if(stale())throw new Error("stale");
    // a page that won't load is skipped after a while, so one bad page can't freeze the reader
    // ...and so is one that errors (some fonts and images trip up phone browsers)
    let got=null;try{got=await withTimeout((async()=>{const pg=await R.doc.getPage(i);return {pg,tc:await pg.getTextContent()}})(),12000)}catch(e){console.warn("page",i,e);got=null}
    if(stale())throw new Error("stale");
    if(!got||!got.tc||!got.tc.items){R.skipped.push(i);pages.push({W:612,H:792,items:[],raw:[],figs:[]});onProg&&onProg(i,n);continue}
    try{
    const pg=got.pg,vp=pg.getViewport({scale:1}),tc=got.tc;
    if(!R.text[i])R.text[i]=tc.items.map(t=>t.str+(t.hasEOL?"\n":" ")).join("");
    const items=tc.items.filter(t=>t.str&&t.str.trim()&&Math.abs(t.transform[1])<0.01&&Math.abs(t.transform[2])<0.01)
      .map(t=>({s:t.str,x:t.transform[4],y:t.transform[5],w:t.width,z:Math.abs(t.transform[3])||t.height||10}));
    let found={figs:[],drop:new Set()};try{found=findFigs(items,vp.width,vp.height,pg.view,i)}catch(e){console.warn(e)}
    const base=figs.length;found.figs.forEach((f,k)=>{f.i=base+k;figs.push(f)});
    pages.push({W:vp.width,H:vp.height,items:items.filter(t=>!found.drop.has(t)),raw:items,figs:found.figs});
    }catch(e){console.warn("page",i,e);R.skipped.push(i);pages.push({W:612,H:792,items:[],raw:[],figs:[]})}
    onProg&&onProg(i,n);
  }
  // build paragraphs; if anything about the figures trips it up, build plain text instead
  try{return buildBlocks(pages)}
  catch(e){console.warn("figures off",e);R.figs=[];return buildBlocks(pages.map(p=>({...p,items:p.raw||p.items,figs:[]})))}
}
function buildBlocks(pages){
  const all=[];
  pages.forEach((pg,pi)=>{
    const {W,H,items}=pg,N=items.length||1;
    const lc=items.filter(t=>t.x+t.w<W*0.52).length,rc=items.filter(t=>t.x>W*0.48).length,cross=items.filter(t=>t.x<W*0.45&&t.x+t.w>W*0.55).length;
    const two=lc>N*0.25&&rc>N*0.25&&cross<N*0.12;
    // header/footer bands first and last; on two-column pages the full-width block at the top (title, authors) reads before the columns
    const crosses=t=>t.x<W*0.45&&t.x+t.w>W*0.55;
    let topY=Infinity;
    if(two){const xs=items.filter(t=>crosses(t)&&t.y<H*0.93).sort((a,b)=>b.y-a.y);
      if(xs.length&&xs[0].y>H*0.55){topY=xs[0].y;for(let k=1;k<xs.length&&topY-xs[k].y<xs[k].z*4;k++)topY=xs[k].y;topY-=2}}
    items.forEach(t=>t.c=t.y>H*0.93?-2:t.y<H*0.065?2:t.y>=topY?-1:two&&t.x+t.w/2>=W/2?1:0);
    items.sort((a,b)=>a.c-b.c||b.y-a.y||a.x-b.x);
    const lines=[];let L=null;
    for(const t of items){
      if(L&&L.c===t.c&&Math.abs(L.y-t.y)<Math.max(L.z,t.z)*0.55){L.it.push(t);L.z=Math.max(L.z,t.z)}
      else{L={it:[t],y:t.y,z:t.z,c:t.c,pg:pi+1,W,H};lines.push(L)}
    }
    for(const f of pg.figs||[]){lines.push({fig:f.i,s:"[figure]",y:f.capY,z:f.capZ,c:f.full?(f.capY>=topY?-1:0):(two&&f.capX>=W/2?1:0),pg:pi+1,W,H,x0:f.x0,x1:f.x1})}
    lines.sort((a,b)=>a.c-b.c||b.y-a.y);
    for(const l of lines){
      if(l.fig!=null){all.push(l);continue}
      l.it.sort((a,b)=>a.x-b.x);let s="",x1=-1e9;
      for(const t of l.it){const gap=t.x-x1;s+=(s&&gap>t.z*0.18&&!/\s$/.test(s)&&!/^\s/.test(t.s)?" ":"")+t.s;x1=Math.max(x1,t.x+t.w)}
      l.s=s.replace(/\s+/g," ").trim();l.x0=l.it[0].x;l.x1=x1;delete l.it;
      if(l.s)all.push(l);
    }
  });
  if(!all.length){R.blocks=[];return R.blocks}
  const hist={};all.forEach(l=>{const k=Math.round(l.z*2)/2;hist[k]=(hist[k]||0)+l.s.length});
  const body=+Object.entries(hist).sort((a,b)=>b[1]-a[1])[0][0]||10;
  const edge=l=>(l.y>l.H*0.93||l.y<l.H*0.065)?l.s.replace(/\d+/g,"#").toLowerCase():null;
  const cnt={};all.forEach(l=>{const k=edge(l);if(k)cnt[k]=(cnt[k]||0)+1});
  const lines=all.filter(l=>{if(/^arXiv:\d{4}\.\d{4,5}/.test(l.s))return false;const k=edge(l);if(!k)return true;if(/^[#\s\-–]*$|^page #/.test(k))return false;return pages.length<2||cnt[k]<Math.max(2,Math.ceil(pages.length*0.4))});
  const bounds={};lines.forEach(l=>{if(l.fig!=null||Math.abs(l.z-body)>body*0.2)return;const k=l.pg+"_"+l.c,b=bounds[k]||(bounds[k]={L:1e9,R:-1e9});b.L=Math.min(b.L,l.x0);b.R=Math.max(b.R,l.x1)});
  const HEAD=/^(abstract|introduction|related work|background|preliminaries|methods?|approach|experiments?|experimental setup|results|evaluation|analysis|discussion|conclusions?|limitations|future work|references|bibliography|acknowledge?ments?|appendix|appendices)$/i;
  const NUMHEAD=/^(\d+(\.\d+){0,2}\.?|[A-H](\.\d+){0,2}\.?)\s+[A-Z].{1,90}$/;
  const ENDS=/[.!?:)"”]$/;
  const blocks=[];let cur=null,prev=null,inRefs=false,titleDone=false,seenHead=false;
  // a heading has real words: mostly letters, with at least one word of 3+ letters
  const wordy=x=>/[A-Za-z]{3,}/.test(x)&&(x.match(/[A-Za-z]/g)||[]).length>=x.replace(/\s/g,"").length*0.6;
  for(const l of lines){
    if(l.fig!=null){const f=R.figs[l.fig];if(cur&&cur.k==="title")titleDone=true;cur={k:"fig",t:f.cap,pg:l.pg,fig:l.fig};blocks.push(cur);prev=null;continue}
    const t=l.s,big=l.z>=body*1.15,bd=bounds[l.pg+"_"+l.c]||{L:l.x0,R:l.x1},short=l.x1<bd.R-body*3;
    if(!titleDone&&l.pg===1&&l.z>=body*1.4&&t.length<200){
      if(cur&&cur.k==="title"){cur.t+=" "+t;prev=l;continue}
      if(!blocks.some(b=>b.k!=="p")){cur={k:"title",t,pg:1};blocks.push(cur);prev=l;continue}
    }
    if(cur&&cur.k==="title")titleDone=true;
    const bare=t.replace(/[.:]$/,"").replace(/^(\d+(\.\d+)*|[A-H])\.?\s+/,"");
    let head=false,lvl=2;
    if(HEAD.test(bare)&&t.length<44&&/^[A-Z0-9]/.test(t)){head=true;lvl=/^\d+\.\d/.test(t)?3:2}
    else if(t.length<100&&NUMHEAD.test(t)&&!/^0/.test(t)&&wordy(bare)&&!/[.,;:]$/.test(t)&&t.split(" ").length<=12&&(big||short)&&!/^\d+\.\d+\s*[A-Za-z]?$/.test(t)){head=true;lvl=/^(\d+|[A-H])\.\d/.test(t)?3:2}
    else if(big&&titleDone&&seenHead&&t.length<120&&/^[A-Z]/.test(t)&&t.length>=8&&t.split(" ").length<=9&&!/=/.test(t)&&wordy(t)&&!/…|\.\.\.|[^\u0000-\u024f\u2018-\u201d\u2013\u2014]/.test(t)&&!/[.,;]$/.test(t)&&l.z<body*1.9){head=true}
    if(head){seenHead=true;
      if(cur&&cur.k==="h"&&prev&&prev.pg===l.pg&&prev.y-l.y<l.z*1.8&&cur.t.length<70&&!/^(\d|[A-H]\.)/.test(t))cur.t+=" "+t;
      else{cur={k:"h",t,pg:l.pg,lvl};blocks.push(cur)}
      inRefs=/^((\d+|[A-H])\.?\s*)?(references|bibliography)$/i.test(t);cur.refsHead=inRefs;prev=l;continue;
    }
    let np=!cur||cur.k!=="p"||!!cur.refs!==inRefs;
    if(!np&&prev){
      if(prev.pg===l.pg&&prev.c===l.c){
        const gap=prev.y-l.y;
        if(gap>Math.max(prev.z,l.z)*1.75||gap<0)np=true;
        else if(prev.x1<bd.R-body*2.5&&ENDS.test(prev.s))np=true;
        else if(l.x0>bd.L+body*0.9&&ENDS.test(prev.s))np=true;
      }else if(ENDS.test(prev.s)&&!/^[a-z]/.test(t))np=true;
      if(inRefs&&/^(\[\d+\]|\d+\.\s)/.test(t))np=true;
    }
    if(np){cur={k:"p",t,pg:l.pg,refs:inRefs};blocks.push(cur)}
    else cur.t=/[a-z][-\u00ad\u2010]$/.test(cur.t)&&/^[a-z]/.test(t)?cur.t.slice(0,-1)+t:cur.t+" "+t;
    prev=l;
  }
  for(let i=blocks.length-1;i>=0;i--){const b=blocks[i];if(b.k==="p"&&b.t.length<40&&!/[A-Za-z]{4,}/.test(b.t))blocks.splice(i,1)}
  blocks.forEach(b=>b.n=NORM(b.t));
  // abstract: the paragraph after an "Abstract" heading, or one that starts with "Abstract"
  let ai=blocks.findIndex(b=>b.k==="h"&&/^abstract$/i.test(b.t.replace(/[.:]/g,"").trim()));
  if(ai>=0&&blocks[ai+1]&&blocks[ai+1].k==="p")ai=ai+1;
  else{ai=blocks.findIndex(b=>b.k==="p"&&/^abstract\b/i.test(b.t));if(ai>=0)blocks[ai].t=blocks[ai].t.replace(/^abstract[\s.:—–-]*/i,"")}
  if(ai<0)ai=blocks.findIndex(b=>b.k==="p"&&b.t.length>400);
  R.absIdx=ai;R.blocks=blocks;
  if(ai>=0&&ready){const a=blocks[ai].t.slice(0,3000),s=st(R.pid);if(s.abs!==a)save(R.pid,{abs:a,absPg:blocks[ai].pg},0)}
  return blocks;
}
function findQuote(q){
  if(!R||!R.blocks)return null;
  const parts=String(q).split(/\s*(?:\.\.\.|…)\s*/).map(x=>NORM(x).replace(/^["']+|["']+$/g,"")).filter(x=>x.length>=8);
  if(!parts.length)return null;
  for(let i=0;i<R.blocks.length;i++)if(parts.every(x=>R.blocks[i].n.includes(x)))return {b:i,pg:R.blocks[i].pg};
  return null;
}

/* -------- html -------- */
function getPdfPanel(p,msg){
  const l=pdfLinkOf(p);
  return `<div class="panel drop" id="drop"><h2 style="margin-bottom:10px">Read it here</h2>
<p class="sub" style="margin:0 auto 18px">${p.custom?"":["sd3","osworld","uitars"].includes(p.id)?"This paper's PDF is over 32 MB, too large to bundle with the app. ":p.arxiv?"":"This paper isn't on arXiv, so it can't be bundled with the app. "}${l?`Get the PDF from <a href="${esc(l)}" target="_blank" rel="noopener">arXiv ↗</a>, then choose it below. On a phone: open it, tap Share, then Save to Files.`:"Choose the paper's PDF below."} ${assets?"It's saved to your library, so it opens here on all your devices.":"Outside Claude it isn't saved, so you'd choose it again next time."}</p>
<label class="btn pri">Choose PDF<input type="file" accept="application/pdf,.pdf" id="pdffile" hidden></label><p class="meta" style="margin-top:10px">or drop it here</p>
<p class="meta" id="pdfmsg">${esc(msg||"")}</p></div>`;
}
function readerHtml(p){
  const s=st(p.id),c=chats[p.id]||[],hasSrc=!!srcFor(p)||(R&&R.pid===p.id);
  return `<div class="rbar" id="rbar" ${hasSrc?"":"hidden"}>
<div class="seg" role="group" aria-label="View"><button data-rmode="text" aria-pressed="${readMode==="text"}">Text</button><button data-rmode="pages" aria-pressed="${readMode==="pages"}">Pages</button></div>
<select id="tocsel" style="width:auto;max-width:220px;min-height:40px;padding:6px 10px" aria-label="Jump to section" ${readMode==="text"?"":"hidden"}><option value="">Contents</option></select>
<span id="pagectl" class="controls" ${readMode==="pages"?"":"hidden"}><button class="btn sm" id="pgprev" aria-label="Previous page">‹</button><input id="pgin" type="number" min="1" inputmode="numeric" style="width:4.4em;min-height:36px;padding:4px 8px" aria-label="Page number"><span class="meta">of <span id="pgn">?</span></span><button class="btn sm" id="pgnext" aria-label="Next page">›</button>
<button class="btn sm" id="zout" aria-label="Zoom out">−</button><span class="readout" id="zv">100%</span><button class="btn sm" id="zin" aria-label="Zoom in">+</button></span>
<button class="btn sm" id="tapsel" aria-pressed="${tapSel()}" ${readMode==="text"?"":"hidden"} title="Tap sentences to select them, instead of long-pressing">Tap to select</button>
<button class="btn sm pri" id="askpage">${readMode==="text"?"Explain this section":"Explain this page"}</button>
${s.pdf?`<label class="btn sm">Replace PDF<input type="file" accept="application/pdf,.pdf" id="pdffile2" hidden></label><button class="btn sm" id="pdfdel">Remove PDF</button>`:""}</div>
<div class="reader ${readMode}" id="reader"><nav class="toc" id="toc" aria-label="Contents"></nav>
<div id="rview">${hasSrc?`<div style="text-align:center;padding:50px 0"><p class="meta" id="rprog">Opening the PDF…</p><div class="prog1"><b id="rprogb"></b></div></div>`:getPdfPanel(p)}</div>
<aside class="rside" id="rside" aria-label="Tutor, highlights and notes">
<div class="controls" style="justify-content:space-between"><div class="seg" role="group" aria-label="Side panel"><button data-side="tutor" aria-pressed="true">Tutor</button><button data-side="hl" aria-pressed="false">Highlights</button><button data-side="notes" aria-pressed="false">Notes</button></div><button class="btn sm rclose" id="rclose">Close</button></div>
<div id="side-tutor" style="display:grid;gap:12px"><p class="meta" style="margin:0">Select any text and tap Explain for a simple explanation<span class="needsearch" ${canSearch?"":"hidden"}>, or Look it up to have Claude search the web first</span>. You can also get an analogy, highlight it or quote it in your notes.</p>
<label class="chk needsearch" ${canSearch?"":"hidden"}><input type="checkbox" id="explainweb" ${drafts.explainWeb!==false?"checked":""}> Let Explain search the web when it helps</label>
<div class="chat" id="chat">${c.map((m,i)=>msgHtml(m,i)).join("")}</div>
<form id="askform" class="controls"><input id="askq" type="text" placeholder="Ask about this paper" value="${esc(drafts["askq_"+p.id]||"")}" style="flex:1 1 160px" aria-label="Question"><button class="btn pri" id="asksend">Ask</button><label class="chk needsearch" ${canSearch?"":"hidden"}><input type="checkbox" id="askweb" ${drafts.askweb?"checked":""}> Search the web</label></form></div>
<div id="side-hl" hidden></div>
<div id="side-notes" hidden><textarea id="notes-ta" class="note-ta" style="min-height:260px" placeholder="${ready?"Your notes on this paper":"Loading your notes…"}" ${ready?"":"disabled"} aria-label="Notes">${esc(s.notes||"")}</textarea><p class="meta" id="notestat"></p></div>
</aside></div>
<button class="btn pri fab" id="rfab">Tutor &amp; notes</button>
<nav class="rail" id="rail" hidden aria-label="Parts of the paper"></nav><div class="railtip" id="railtip" hidden></div>
<div class="selbar" id="selbar" hidden><button data-sel="explain">Explain</button><button data-sel="web" class="needsearch" ${canSearch?"":"hidden"}>Look<span class="nw"> it</span> up</button><button data-sel="analogy">Analogy</button><button data-sel="hl">Highlight</button><button data-sel="unhl" hidden>Unhighlight</button><button data-sel="note">Quote<span class="nw"> in notes</span></button><button data-sel="clear" hidden aria-label="Clear selection">✕</button></div>`;
}
/* -------- text with highlights; in tap-to-select mode each sentence is a tap target -------- */
function sentences(t){
  const out=[],re=/[.!?]["'”’)\]]*\s+(?=["'“‘(\[]?[A-Z0-9])/g;let a=0,m;
  while((m=re.exec(t))){const before=t.slice(Math.max(a,m.index-7),m.index+1);
    if(/(?:\b(?:al|e\.g|i\.e|Fig|Figs|Eq|Eqs|vs|cf|Sec|Tab|resp|approx|No|Ref|Refs|Dr|Mr|Ms)|\b[A-Z])\.$/.test(before))continue;
    const e=m.index+m[0].length;out.push([a,e]);a=e}
  if(a<t.length)out.push([a,t.length]);return out;
}
function hlRanges(t,hls,i){
  const rs=[];
  for(const h of hls){const x=String(h.t).replace(/\s+/g," ");if(x.length<3)continue;let k=-1;
    if(h.b!=null&&i!=null){if(h.b!==i)continue;k=h.a!=null&&t.substr(h.a,x.length)===x?h.a:t.indexOf(x)}else k=t.indexOf(x);
    if(k>=0)rs.push([k,k+x.length,"hl",h])}
  return rs;
}
function markup(t,hls,flash,o){
  o=o||{};const rs=hlRanges(t,hls,o.i);
  if(flash){const i=t.indexOf(flash);if(i>=0)rs.push([i,i+flash.length,"flash"])}
  if(o.pick&&o.pick[1]>o.pick[0])rs.push([o.pick[0],o.pick[1],"pick"]);
  const sents=o.sent?sentences(t):[[0,t.length]],cuts=new Set([0,t.length]);
  rs.forEach(r=>{cuts.add(r[0]);cuts.add(r[1])});if(o.sent)sents.forEach(x=>cuts.add(x[0]));
  const cs=[...cuts].filter(x=>x>=0&&x<=t.length).sort((a,b)=>a-b);
  const piece=(x,y)=>{const cl=[...new Set(rs.filter(r=>r[0]<=x&&r[1]>=y).map(r=>r[2]))];const h=esc(t.slice(x,y));return cl.length?`<mark class="${cl.join(" ")}">${h}</mark>`:h};
  let out="";
  for(const [sa,se] of sents){let inner="";for(let j=0;j<cs.length-1;j++){const x=cs[j],y=cs[j+1];if(x>=sa&&y<=se&&y>x)inner+=piece(x,y)}
    out+=o.sent?`<span class="sn" data-s="${sa}" data-e="${se}">${inner}</span>`:inner}
  return out;
}
/* tap-to-select: optional, off unless you turn it on; long-press selection is the default */
function tapSel(){return localStorage.getItem("pl_tapsel2")==="1"}
let pick=null; // {pid,b0,a0,b1,e1}: a selection made by tapping sentences
const selBlock=i=>{const b=R&&R.blocks[i];return b&&(b.k==="p"||b.k==="fig")};
function pickFor(i){if(!pick||!R||pick.pid!==R.pid||i<pick.b0||i>pick.b1||!selBlock(i))return null;const t=R.blocks[i].t;return [i===pick.b0?pick.a0:0,i===pick.b1?pick.e1:t.length]}
function blockEl(i){const el=document.querySelector(`#article [data-b="${i}"]`);return el&&(el.tagName==="FIGURE"?el.querySelector("figcaption"):el)}
function redrawBlocks(p,lo,hi){const hls=st(p.id).hl||[];for(let i=lo;i<=hi;i++){if(!selBlock(i))continue;const el=blockEl(i);if(el)el.innerHTML=markup(R.blocks[i].t,hls,null,{i,sent:tapSel(),pick:pickFor(i)})}}
function pickParts(){if(!pick)return [];const ps=[];for(let i=pick.b0;i<=pick.b1;i++){const r=pickFor(i);if(!r)continue;const t=R.blocks[i].t.slice(r[0],r[1]);const lead=t.length-t.trimStart().length;const tt=t.trim();if(tt.length>1)ps.push({b:i,a:r[0]+lead,t:tt,pg:R.blocks[i].pg})}return ps}
function clearPick(p){if(!pick)return;const o=pick;pick=null;if(R&&R.pid===o.pid)redrawBlocks(p,o.b0,o.b1)}
function tapSentence(p,sn){
  const blk=sn.closest("[data-b]");if(!blk)return;const i=+blk.dataset.b,a=+sn.dataset.s,e=+sn.dataset.e;
  const old=pick&&pick.pid===R.pid?pick:null;
  const inside=old&&(i>old.b0||(i===old.b0&&a>=old.a0))&&(i<old.b1||(i===old.b1&&e<=old.e1));
  if(inside){clearPick(p);setSel(p,null);return}
  let nb;if(!old)nb={pid:R.pid,b0:i,a0:a,b1:i,e1:e};
  else{nb={...old};if(i<old.b0||(i===old.b0&&a<old.a0)){nb.b0=i;nb.a0=a}if(i>old.b1||(i===old.b1&&e>old.e1)){nb.b1=i;nb.e1=e}}
  pick=nb;redrawBlocks(p,Math.min(nb.b0,old?old.b0:nb.b0),Math.max(nb.b1,old?old.b1:nb.b1));
  const ps=pickParts();setSel(p,ps.length?{parts:ps}:null);
}
/* a native selection, turned into exact positions in each paragraph and snapped to whole words */
function nativeParts(rng){
  const ps=[];
  document.querySelectorAll("#article p[data-b], #article figure[data-b] figcaption").forEach(el=>{
    if(!rng.intersectsNode(el))return;const blk=el.closest("[data-b]"),i=+blk.dataset.b,b=R.blocks[i];if(!b||!selBlock(i))return;
    const t=b.t,r=document.createRange();r.selectNodeContents(el);
    if(rng.compareBoundaryPoints(Range.START_TO_START,r)>0)r.setStart(rng.startContainer,rng.startOffset);
    if(rng.compareBoundaryPoints(Range.END_TO_END,r)<0)r.setEnd(rng.endContainer,rng.endOffset);
    const pre=document.createRange();pre.selectNodeContents(el);pre.setEnd(r.startContainer,r.startOffset);
    let a=pre.toString().length,e=a+r.toString().length;if(el.textContent!==t)return;
    const W=/[\p{L}\p{N}]/u;while(a>0&&a<t.length&&W.test(t[a-1])&&W.test(t[a]))a--;while(e<t.length&&e>0&&W.test(t[e-1])&&W.test(t[e]))e++;
    while(a<e&&/\s/.test(t[a]))a++;while(e>a&&/\s/.test(t[e-1]))e--;
    if(e-a>1)ps.push({b:i,a,t:t.slice(a,e),pg:b.pg})});
  return ps;
}
function selBusy(){if(pick)return true;const s=getSelection();return !!(s&&!s.isCollapsed&&s.anchorNode&&$("#article")&&$("#article").contains(s.anchorNode))}
let selState=null;
function setSel(p,v){
  selState=v;const bar=$("#selbar");if(!bar)return;bar.hidden=!v;if(!v)return;
  const hls=st(p.id).hl||[],ov=(v.parts||[]).some(x=>hlRanges(R.blocks[x.b].t,hls,x.b).some(r=>r[0]<x.a+x.t.length&&r[1]>x.a));
  bar.querySelector('[data-sel="unhl"]').hidden=!ov;bar.querySelector('[data-sel="clear"]').hidden=!pick;
}
function removeHighlights(p,parts){
  const hl=st(p.id).hl||[],kill=new Set();
  for(const x of parts)for(const r of hlRanges(R.blocks[x.b].t,hl,x.b))if(r[0]<x.a+x.t.length&&r[1]>x.a)kill.add(r[3]);
  if(save(p.id,{hl:hl.filter(h=>!kill.has(h))},0)){toast(kill.size>1?`${kill.size} highlights removed`:"Highlight removed");renderHl(p);rerenderArticleKeep(p)}
}
/* -------- drawing figures from the PDF page -------- */
// figures are drawn straight onto a canvas on the page: no image links, which some hosts block
async function figCanvas(fi,tw){
  const f=R.figs[fi],myR=R;if(!f)return null;
  const page=await R.doc.getPage(f.pg),v=page.view,w=f.x1-f.x0,h=f.y1-f.y0,s=Math.min(5,Math.max(0.5,tw/w));
  const vp=page.getViewport({scale:s,offsetX:-(f.x0-v[0])*s,offsetY:-(v[3]-f.y1)*s});
  const cv=document.createElement("canvas");cv.width=Math.ceil(w*s);cv.height=Math.ceil(h*s);
  const ctx=cv.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,cv.width,cv.height);
  await page.render({canvasContext:ctx,viewport:vp,background:"#fff"}).promise;
  return myR===R?cv:null;
}
async function drawFig(el){
  if(el.dataset.done)return;el.dataset.done=1;
  try{const w=(el.clientWidth||600)*Math.min(devicePixelRatio||1,2);const cv=await figCanvas(+el.dataset.fig,Math.min(1600,Math.max(600,w)));if(!cv||!el.isConnected)return;
    cv.className="figcv";const box=el.querySelector(".figimg"),old=box.querySelector("img,canvas");if(old)old.replaceWith(cv);else box.prepend(cv);el.classList.add("ok")}
  catch(e){console.warn(e);delete el.dataset.done;const l=el.querySelector(".figload");if(l)l.textContent="Couldn't draw this figure. See the Pages view."}
}
async function openFig(fi){
  const f=R.figs[fi];if(!f)return;
  const ov=document.createElement("div");ov.className="figov";ov.setAttribute("role","dialog");ov.setAttribute("aria-label",f.label);
  ov.innerHTML=`<div class="figovbar"><span>${esc(f.label)} · page ${f.pg}</span><span class="controls" style="gap:6px"><button class="btn sm" data-z>Zoom in</button><button class="btn sm pri" data-x>Close</button></span></div><div class="figovsc"><p class="meta" style="color:#555">Drawing…</p></div><p class="figovcap">${esc(f.cap)}</p>`;
  document.body.appendChild(ov);document.body.style.overflow="hidden";
  const close=()=>{ov.remove();document.body.style.overflow="";removeEventListener("keydown",key)},key=e=>{if(e.key==="Escape")close()};
  addEventListener("keydown",key);ov.querySelector("[data-x]").onclick=close;ov.onclick=e=>{if(e.target===ov)close()};
  const z=ov.querySelector("[data-z]"),sc=ov.querySelector(".figovsc");z.onclick=()=>{const on=sc.classList.toggle("big");z.textContent=on?"Fit":"Zoom in"};
  ov.querySelector("[data-x]").focus();
  try{const cv=await figCanvas(fi,Math.min(2400,Math.max(1000,innerWidth*Math.min(devicePixelRatio||1,2)*1.5)));if(cv&&ov.isConnected){sc.innerHTML="";sc.appendChild(cv)}}
  catch(e){sc.innerHTML=`<p class="meta" style="color:#555">Couldn't draw this figure.</p>`}
}
async function explainFig(p,fi){
  const f=R.figs[fi];if(!f||!sample)return;openSide("tutor");
  let img=null;try{const lim=sample.limits?await sample.limits():null;if(lim&&lim.images){const cv=await figCanvas(fi,1400);if(cv)img=await new Promise(r=>cv.toBlob(r,"image/png"))}}catch(e){}
  const k=f.type.toLowerCase();
  ask(p,`${img?`The attached image is ${f.label} from page ${f.pg} of the paper, cropped from the PDF.`:`(The image itself can't be shown to you, only its caption.)`} Its caption, exact text from the PDF:\n"""${f.cap.slice(0,1500)}"""\n\nExplain simply what this ${k} shows: what each axis, panel, row or column means, the one or two things a reader should notice, and what it tells us about the paper's argument.${img?"":" Work from the caption and say that you can't see the image."}`,`Explain ${f.label}`,img?{images:[img]}:undefined);
}

/* -------- parts: foldable segments with recaps -------- */
function segsOf(){
  if(R.segs)return R.segs;
  const body=R.blocks.map((b,i)=>[b,i]).filter(([b])=>!b.refs&&!b.refsHead);
  const hs=body.filter(([b])=>b.k==="h");const top=hs.length?Math.min(...hs.map(([b])=>b.lvl)):2;
  // a numbered top-level heading must continue the paper's numbering (after 7 comes 8, after A comes B);
  // anything else, like "1. Architecture: ..." in a list inside section 7, is a sub-heading
  let lastN=null,lastL=null;
  for(const [b] of hs){if(b.lvl!==top)continue;const m=b.t.match(/^(\d+|[A-H])\.?\s/);if(!m)continue;
    if(/^\d+$/.test(m[1])){const n=+m[1];if(lastN==null||(n>lastN&&n<=lastN+2))lastN=n;else b.lvl=top+1}
    else{const L=m[1].charCodeAt(0);if((lastL==null&&m[1]==="A")||(lastL!=null&&L>lastL&&L<=lastL+2))lastL=L;else if(lastN!=null||lastL!=null)b.lvl=top+1}}
  let segs=[],cs=null;
  for(const [b,i] of body){
    if((b.k==="h"&&b.lvl===top)||!cs){cs={title:b.k==="h"&&b.lvl===top?b.t:"Opening",head:b.k==="h"&&b.lvl===top?i:-1,idx:[],chars:0,pg:b.pg};segs.push(cs)}
    cs.idx.push(i);if(b.k!=="h")cs.chars+=b.t.length;
  }
  // a short opening (title, authors) joins the next part
  if(segs.length>1&&segs[0].head<0&&segs[0].chars<600){const o=segs.shift();segs[0].pre=o.idx;segs[0].chars+=o.chars}
  // no usable headings: one part per page
  if(segs.length<2){segs=[];let last=0;for(const [b,i] of body){if(b.pg!==last||!segs.length){segs.push({title:"Page "+b.pg,head:-1,idx:[],chars:0,pg:b.pg,bypage:1});last=b.pg}const c=segs[segs.length-1];c.idx.push(i);if(b.k!=="h")c.chars+=b.t.length}}
  segs.forEach((x,k)=>{x.k=k;x.key=k+":"+String(x.title).toLowerCase().replace(/[^a-z0-9]+/g," ").trim().slice(0,50)});
  return R.segs=segs;
}
function segOfBlock(bi){const segs=segsOf();return segs.find(x=>(x.pre||[]).includes(bi)||x.idx.includes(bi))}
function segText(x){return (x.pre||[]).concat(x.idx).map(i=>R.blocks[i]).map(b=>b.k==="h"?"\n## "+b.t:b.k==="fig"?"[Caption] "+b.t:b.t).join("\n")}
function shutMap(p){return drafts["shut_"+p.id]=drafts["shut_"+p.id]||{}}
function isShut(p,x){const m=shutMap(p);return m[x.k]!==undefined?m[x.k]:false}
function recapHtml(p,x){
  const rc=(st(p.id).recap||{})[x.key];
  if(rc)return `<div class="recap" data-rk="${x.k}"><div class="rlab"><span>Recap · part ${x.k+1}</span><button class="lnk" data-sumup="${x.k}" ${sample?"":"hidden"}>Redo</button></div><div class="mdbody">${md(rc)}</div>${foldBtn(x)}</div>`;
  return `<div class="recap none" data-rk="${x.k}"><div class="rlab"><span>End of part ${x.k+1}: ${esc(x.title.length>48?x.title.slice(0,48)+"…":x.title)}</span></div>${sample?`<button class="btn sm" data-sumup="${x.k}">Recap this part</button>`:`<p class="meta" style="margin:0">Open Paper Lab in Claude to get a recap of each part.</p>`}${foldBtn(x)}</div>`;
}
function swapRecap(p,box,x){
  if(!box||!box.isConnected)return;if(partIO)partIO.unobserve(box);
  const t=document.createElement("div");t.innerHTML=recapHtml(p,x);const nb=t.firstElementChild;box.replaceWith(nb);if(partIO)partIO.observe(nb);
}
function foldBtn(x){return `<button class="btn sm foldb" data-fold="${x.k}">Fold this part</button>`}
function autoFold(){try{return localStorage.getItem("pl_autofold")!=="0"}catch(e){return true}}
// Auto-fold waits until the page is still and no finger is down: on phones, moving the page
// mid-swipe makes it land somewhere else. Then it keeps the line you're reading where it was.
let foldQ=new Set(),foldT=null,touching=false,foldP=null;
function foldKeep(p,k){foldP=p;foldQ.add(k);armFold()}
function armFold(){clearTimeout(foldT);if(foldQ.size)foldT=setTimeout(runFolds,700)}
function runFolds(){
  const p=foldP;if(!foldQ.size||!p||!$("#article"))return;
  if(touching||selBusy()){armFold();return}
  const y=Math.min(innerHeight-10,170);let a=document.elementFromPoint(innerWidth/2,y);
  a=a&&a.closest("#article [data-b], #article .parth, #article .recap, #article .parttools");
  const ks=[...foldQ].filter(k=>{const sec=$("#part"+k);return sec&&!(a&&sec.contains(a))&&sec.getBoundingClientRect().bottom<y});
  foldQ=new Set([...foldQ].filter(k=>!ks.includes(k)&&$("#part"+k)&&!isShut(p,segsOf()[k])));
  if(!ks.length){armFold();return}
  const before=a?a.getBoundingClientRect().top:null;
  ks.forEach(k=>setShut(p,k,true));
  if(a&&a.isConnected){const d=a.getBoundingClientRect().top-before;if(d)scrollBy({top:d,left:0,behavior:"instant"})}
  armFold();
}
function articleHtml(p,flash){
  const s=st(p.id),hls=s.hl||[],refs=[],seen=new Set(s.seen||[]),segs=segsOf(),ts=tapSel();
  const blk=(i)=>{const b=R.blocks[i],fl=flash&&flash.b===i?flash.t:null;
    if(b.k==="title")return `<div class="ptitle" data-b="${i}">${esc(b.t)}</div>`;
    if(b.k==="fig"){const f=R.figs[b.fig],w=Math.round(f.x1-f.x0),h=Math.round(f.y1-f.y0);
      return `<figure class="pfig" data-b="${i}" data-pg="${b.pg}" data-fig="${b.fig}"><button class="figimg" data-figopen="${b.fig}" style="aspect-ratio:${w}/${h}" aria-label="Enlarge ${esc(f.label)} from page ${f.pg}"><span class="figload">Drawing ${esc(f.label.toLowerCase())}…</span></button><figcaption>${markup(b.t,hls,fl,{i,sent:ts,pick:pickFor(i)})}</figcaption><div class="figacts"><span class="meta">Page ${f.pg}</span><button class="btn sm" data-figask="${b.fig}" ${sample?"":"hidden"}>Explain this ${f.type.toLowerCase()}</button></div></figure>`}
    if(b.k==="h")return `<h${b.lvl} id="sec${i}" data-b="${i}" data-pg="${b.pg}">${esc(b.t)}</h${b.lvl}>`;
    return `<p data-b="${i}" data-pg="${b.pg}"${i===R.absIdx?' class="abs"':""}>${markup(b.t,hls,fl,{i,sent:ts,pick:pickFor(i)})}</p>`};
  R.blocks.forEach((b,i)=>{if(b.refs&&b.k==="p")refs.push(`<p data-b="${i}" data-pg="${b.pg}">${markup(b.t,hls,flash&&flash.b===i?flash.t:null,{i,sent:ts,pick:pickFor(i)})}</p>`)});
  const out=segs.map(x=>{
    const shut=isShut(p,x),read=seen.has(x.key),mins=Math.max(1,Math.round(x.chars/5/230));
    let lastPg=0;const inner=(x.pre||[]).concat(x.idx).filter(i=>i!==x.head).map(i=>{const b=R.blocks[i];let m="";if(b.k==="p"&&!x.bypage){if(lastPg&&b.pg!==lastPg)m=`<span class="pgmark">Page ${b.pg}</span>`;lastPg=b.pg}return m+blk(i)}).join("");
    const hb=x.head>=0?R.blocks[x.head]:null;
    return `<section class="part${shut?" shut":""}${read?" read":""}" id="part${x.k}" data-part="${x.k}">
<h2 class="parth" ${hb?`id="sec${x.head}" data-b="${x.head}" data-pg="${hb.pg}"`:""}><button data-fold="${x.k}" aria-expanded="${!shut}"><span class="pn">${x.k+1}</span><span class="pt">${esc(x.title)}</span><span class="pm">${read?"Read · ":""}${mins} min</span><span class="chev" aria-hidden="true"></span></button></h2>
<div class="partb">${inner}</div>${recapHtml(p,x)}</section>`}).join("");
  const det=refs.length?`<details><summary>References (${refs.length})</summary>${refs.join("")}</details>`:"";
  const tools=segs.length>1?`<div class="parttools"><span class="meta">${segs.length} parts · <span id="readcount">${segs.filter(x=>seen.has(x.key)).length}</span> read</span><button class="btn sm" data-foldall="read">Fold what I've read</button><button class="btn sm" data-foldall="all">Fold all</button><button class="btn sm" data-foldall="none">Open all</button>${sample?`<button class="btn sm" id="recapall">Recap every part</button>`:""}<label class="chk"><input type="checkbox" id="autofold" ${autoFold()?"checked":""}> Fold parts as I finish them</label></div>`:"";
  return `<article class="article${ts?" tapsel":""}" id="article">${R.blocks.length?tools+out+det:`<p class="empty">This PDF has no selectable text (it may be scanned). Switch to Pages to read it.</p>`}</article>`;
}
function setShut(p,k,v){
  shutMap(p)[k]=v;const sec=$("#part"+k);if(!sec)return;
  sec.classList.toggle("shut",v);const b=sec.querySelector("[data-fold]");if(b)b.setAttribute("aria-expanded",!v);
  renderRail(p);
}
function openPartOf(p,bi){const x=segOfBlock(bi);if(x&&isShut(p,x)){shutMap(p)[x.k]=false;return true}return false}
function markSeen(p,k){
  const x=segsOf()[k];if(!x)return;const seen=st(p.id).seen||[];if(seen.includes(x.key))return;
  if(!ready)return;save(p.id,{seen:seen.concat(x.key).slice(-400)},1500);
  const sec=$("#part"+k);if(sec){sec.classList.add("read");const pm=sec.querySelector(".pm");if(pm&&!/^Read/.test(pm.textContent))pm.textContent="Read · "+pm.textContent}
  const rc=$("#readcount");if(rc)rc.textContent=segsOf().filter(y=>(st(p.id).seen||[]).includes(y.key)).length;
  renderRail(p);
}
function goPart(p,k){
  jumpAt=Date.now();const x=segsOf()[k];if(!x)return;if(isShut(p,x))setShut(p,k,false);
  // long jumps land at once; gliding through 20,000px makes a tap feel ignored
  const el=$("#part"+k);if(el){const far=Math.abs(el.getBoundingClientRect().top)>innerHeight*2.5;el.scrollIntoView({block:"start",behavior:reduce||far?"auto":"smooth"})}
}
async function recapPart(p,k,btn){
  const x=segsOf()[k];if(!x||!sample)return;
  const box=document.querySelector(`[data-rk="${k}"]`);if(btn)btn.disabled=true;
  const live=box&&(box.querySelector(".mdbody")||box.appendChild(Object.assign(document.createElement("div"),{className:"mdbody"})));
  if(live)live.textContent="Summing up…";
  try{
    const r=await sample(`Here is part ${k+1} ("${x.title}") of the research paper "${p.t}", exact text extracted from the PDF (equations may be garbled):
"""${segText(x).slice(0,9000)}"""

The reader has just finished reading this part. Write a short recap so they remember what it said: 2 to 4 bullet points starting with "- ", each one plain-language line, the most important point first, keeping any key numbers. No heading or intro line.`,{modelTier:"default",onText:({text})=>{if(text&&live&&live.isConnected)live.innerHTML=md(text)}});
    const t=String(r.text||"").trim().slice(0,1500);if(!t)throw 0;
    save(p.id,{recap:Object.assign({},st(p.id).recap||{},{[x.key]:t})},0);
  }catch(e){if(live)live.textContent=e&&e.code==="rate_limited"?"Claude is busy. Try again in a minute.":"Couldn't make a recap. Try again.";if(btn)btn.disabled=false;return}
  swapRecap(p,box,x);
}
async function recapAll(p,btn){
  if(!sample)return;const segs=segsOf(),have=st(p.id).recap||{};
  const todo=segs.filter(x=>!have[x.key]);if(!todo.length){toast("Every part already has a recap");return}
  btn.disabled=true;const was=btn.textContent;btn.textContent="Summing up…";
  const per=Math.max(1500,Math.floor(60000/todo.length));
  try{
    const v=await sample.json(`Below are parts of the research paper "${p.t}", exact text extracted from the PDF (equations may be garbled). For each part, write a short recap for a reader who has just read it, so they remember what it said: 2 to 4 bullet points, each starting with "- " and one plain-language line, most important point first, keeping key numbers.
Return JSON only: {"recaps":[{"part": <part number>, "recap": "- ...\n- ..."}]}

${todo.map(x=>`=== PART ${x.k+1}: ${x.title} ===\n${segText(x).slice(0,per)}`).join("\n\n")}`,{modelTier:"default"});
    const add={};for(const r of (v&&Array.isArray(v.recaps)?v.recaps:[])){const x=segs[(+r.part|0)-1];if(x&&r.recap&&todo.includes(x))add[x.key]=String(r.recap).trim().slice(0,1500)}
    if(!Object.keys(add).length)throw 0;
    save(p.id,{recap:Object.assign({},st(p.id).recap||{},add)},0);
    for(const x of segs){const b=document.querySelector(`[data-rk="${x.k}"]`);if(b&&add[x.key])swapRecap(p,b,x)}
    toast(`Recaps ready for ${Object.keys(add).length} parts`);
  }catch(e){toast(e&&e.code==="rate_limited"?"Claude is busy. Try again in a minute.":"Couldn't make the recaps. Try again.")}
  btn.disabled=false;btn.textContent=was;
}

/* -------- the rail: a map of the parts along the edge of the screen -------- */
let figIO=null,railScroll=null,partIO=null,jumpAt=0;const wasIn=new Set();
function curPart(){const secs=[...document.querySelectorAll("#article .part")];let k=0;for(const s of secs){if(s.getBoundingClientRect().top<160)k=+s.dataset.part;else break}return k}
function renderRail(p){
  const rail=$("#rail");if(!rail)return;
  if(readMode!=="text"||!R||!R.blocks||segsOf().length<2){rail.hidden=true;return}
  const segs=segsOf(),seen=new Set(st(p.id).seen||[]),c=curPart();
  rail.hidden=false;
  rail.innerHTML=segs.map(x=>`<button data-rail="${x.k}" style="flex-grow:${Math.max(1,Math.round(Math.sqrt(x.chars)))}" class="${seen.has(x.key)?"r ":""}${x.k===c?"c ":""}${isShut(p,x)?"s":""}" aria-label="Part ${x.k+1}: ${esc(x.title)}${seen.has(x.key)?", read":""}"><i></i></button>`).join("");
}
function wireRail(p){
  const rail=$("#rail"),tip=$("#railtip");if(!rail)return;
  // nearest segment, so thin ones and the gaps between them still respond
  const pick=y=>{let best=null,bd=1e9;rail.querySelectorAll("[data-rail]").forEach(b=>{const r=b.getBoundingClientRect(),d=y<r.top?r.top-y:y>r.bottom?y-r.bottom:0;if(d<bd){bd=d;best=+b.dataset.rail}});return bd<40?best:null};
  const show=(k,y)=>{const x=segsOf()[k];if(!x){tip.hidden=true;return}tip.hidden=false;tip.textContent=`${k+1} · ${x.title}`;tip.style.top=Math.max(70,Math.min(innerHeight-60,y-18))+"px";rail.querySelectorAll("[data-rail]").forEach(b=>b.classList.toggle("h",+b.dataset.rail===k))};
  let drag=null;
  rail.onpointerdown=e=>{e.preventDefault();drag=pick(e.clientY);rail.setPointerCapture(e.pointerId);if(drag!=null)show(drag,e.clientY)};
  rail.onpointermove=e=>{if(drag==null&&e.pointerType!=="mouse")return;const k=pick(e.clientY);if(k!=null){if(drag!=null)drag=k;show(k,e.clientY)}};
  rail.onpointerup=e=>{const k=drag;drag=null;tip.hidden=true;if(k!=null)goPart(p,k)};
  rail.onpointerleave=()=>{if(drag==null)tip.hidden=true};
  rail.onpointercancel=()=>{drag=null;tip.hidden=true};
  rail.onkeydown=e=>{const b=e.target.closest("[data-rail]");if(b&&(e.key==="Enter"||e.key===" ")){e.preventDefault();goPart(p,+b.dataset.rail)}};
}
function wireParts(p){
  const box=$("#rview");if(!box)return;
  box.onclick=e=>{
    const f=e.target.closest("[data-fold]");if(f){const k=+f.dataset.fold,shut=!isShut(p,segsOf()[k]);setShut(p,k,shut);if(shut){markSeen(p,k);const el=$("#part"+k);if(el&&el.getBoundingClientRect().top<120)el.scrollIntoView({block:"start"})}return}
    const fa=e.target.closest("[data-foldall]");if(fa){const how=fa.dataset.foldall,seen=new Set(st(p.id).seen||[]);segsOf().forEach(x=>setShut(p,x.k,how==="all"?true:how==="none"?false:seen.has(x.key)));if(how==="read"&&!seen.size)toast("Nothing marked read yet. Parts count as read when you reach their end.");return}
    const su=e.target.closest("[data-sumup]");if(su){recapPart(p,+su.dataset.sumup,su);return}
    if(e.target.closest("#recapall")){recapAll(p,e.target.closest("#recapall"));return}
    if(tapSel()){let sn=e.target.closest("#article .sn");
      // a tap between lines lands on the paragraph: take the sentence nearest the finger
      if(!sn){const pb=e.target.closest("#article p[data-b], #article figcaption");if(pb){let bd=1e9;pb.querySelectorAll(".sn").forEach(x=>{for(const r of x.getClientRects()){const dx=Math.max(r.left-e.clientX,0,e.clientX-r.right),dy=Math.max(r.top-e.clientY,0,e.clientY-r.bottom),d=dx*dx+dy*dy*4;if(d<bd){bd=d;sn=x}}})}}
      if(sn){tapSentence(p,sn);return}}
    const fo=e.target.closest("[data-figopen]");if(fo){openFig(+fo.dataset.figopen);return}
    const fq=e.target.closest("[data-figask]");if(fq){explainFig(p,+fq.dataset.figask);return}
  };
  if(!wireParts.touchOn){wireParts.touchOn=1;
    addEventListener("touchstart",()=>{touching=true;clearTimeout(foldT)},{passive:true});
    addEventListener("touchend",()=>{touching=false;armFold()},{passive:true});
    addEventListener("touchcancel",()=>{touching=false;armFold()},{passive:true});
    addEventListener("scroll",()=>{if(foldQ.size)armFold()},{passive:true})}
  if(figIO)figIO.disconnect();
  figIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){figIO.unobserve(e.target);drawFig(e.target)}}),{rootMargin:"600px 0px"});
  box.querySelectorAll(".pfig").forEach(el=>figIO.observe(el));
  const af=$("#autofold");if(af)af.onchange=()=>{try{localStorage.setItem("pl_autofold",af.checked?"1":"0")}catch(e){}toast(af.checked?"Parts fold when you scroll past their end":"Parts stay open")};
  if(partIO)partIO.disconnect();wasIn.clear();
  partIO=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.target.isConnected||!e.boundingClientRect.height)return; // a recap box being replaced isn't you scrolling past it
    const k=+e.target.dataset.rk,sec=$("#part"+k);if(!sec||sec.classList.contains("shut"))return;
    if(Date.now()-jumpAt<1500){wasIn.delete(k);return} // jumping past parts doesn't count as reading them
    if(e.isIntersecting){wasIn.add(k);markSeen(p,k);return}
    if(!wasIn.has(k))return;
    if(selBusy())return; // never move the text while you're selecting it
    wasIn.delete(k);
    // the end of the part has just scrolled off the top: you've moved past it
    if(e.rootBounds&&e.boundingClientRect.bottom<=e.rootBounds.top+1&&autoFold()){markSeen(p,k);foldKeep(p,k)}
  }),{rootMargin:"-120px 0px -15% 0px"});
  box.querySelectorAll(".recap").forEach(el=>partIO.observe(el));
  if(railScroll)removeEventListener("scroll",railScroll);
  let tick=0,last=-1;railScroll=()=>{if(tick)return;tick=requestAnimationFrame(()=>{tick=0;const c=curPart();if(c!==last){last=c;$("#rail")?.querySelectorAll("[data-rail]").forEach(b=>b.classList.toggle("c",+b.dataset.rail===c))}})};
  addEventListener("scroll",railScroll,{passive:true});
  renderRail(p);wireRail(p);
}

/* -------- page view -------- */
async function layoutPages(){
  const box=$("#rview");if(!box||!R)return;
  const myR=R;$("#pgn").textContent=R.doc.numPages;
  const v1=(await R.doc.getPage(1)).getViewport({scale:1});if(myR!==R||!box.isConnected||readMode!=="pages")return;
  R.scale=Math.max(260,box.clientWidth-8)/v1.width*R.zoom;$("#zv").textContent=Math.round(R.zoom*100)+"%";
  box.innerHTML=`<div id="rpages">${Array.from({length:R.doc.numPages},(_,i)=>`<div class="pg" data-n="${i+1}" data-pg="${i+1}" style="width:${v1.width*R.scale}px;height:${v1.height*R.scale}px" aria-label="Page ${i+1}"></div>`).join("")}</div>`;
  if(R.io)R.io.disconnect();if(R.vis)R.vis.disconnect();
  R.io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)renderPage(e.target)}),{rootMargin:"1200px 0px"});
  R.vis=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const n=+e.target.dataset.n;R.cur=n;const pi=$("#pgin");if(pi&&document.activeElement!==pi)pi.value=n;if(ready&&st(R.pid).page!==n)save(R.pid,{page:n},4000)}},{rootMargin:"-45% 0px -45% 0px"});
  box.querySelectorAll(".pg").forEach(d=>{R.io.observe(d);R.vis.observe(d)});
  $("#pgin").value=R.cur;if(R.cur>1)goPage(R.cur,"auto");
}
async function renderPage(div){
  if(div.dataset.done)return;div.dataset.done=1;const myR=R,n=+div.dataset.n;
  try{
    const page=await R.doc.getPage(n);if(myR!==R||!div.isConnected)return;
    const vp=page.getViewport({scale:R.scale});div.style.setProperty("--scale-factor",vp.scale);
    const cv=document.createElement("canvas"),d=Math.min(devicePixelRatio||1,2);
    cv.width=Math.floor(vp.width*d);cv.height=Math.floor(vp.height*d);cv.style.width=vp.width+"px";cv.style.height=vp.height+"px";div.appendChild(cv);
    await page.render({canvasContext:cv.getContext("2d"),viewport:vp,transform:d!==1?[d,0,0,d,0,0]:undefined}).promise;
    const tc=await page.getTextContent();if(myR!==R)return;
    const tl=document.createElement("div");tl.className="textLayer";div.appendChild(tl);
    window.pdfjsLib.renderTextLayer({textContentSource:tc,container:tl,viewport:vp,textDivs:[]});
  }catch(e){console.warn(e);delete div.dataset.done}
}
function goPage(n,behavior){if(!R)return;n=Math.max(1,Math.min(R.doc.numPages,n|0));R.cur=n;const d=document.querySelector(`.pg[data-n="${n}"]`);if(d)d.scrollIntoView({block:"start",behavior:behavior||(reduce?"auto":"smooth")})}
async function pageText(n){if(!R)return "";if(R.text[n])return R.text[n];const tc=await (await R.doc.getPage(n)).getTextContent();return R.text[n]=tc.items.map(i=>i.str+(i.hasEOL?"\n":" ")).join("")}

/* -------- text view -------- */
let tocIO=null;
async function showText(p,flash){
  const box=$("#rview");if(!box||!R)return;
  if(!R.blocks){
    const pr0=$("#rprog");if(pr0)pr0.textContent="Pulling the exact text out of the PDF…";
    let lastAt=Date.now();const myR=R;
    const dog=setInterval(()=>{if(!box.isConnected||R!==myR||R.blocks){clearInterval(dog);return}
      if(Date.now()-lastAt>20000&&!$("#xretry")){const w=document.createElement("p");w.className="meta";w.style.marginTop="12px";w.innerHTML=`This is taking longer than it should. <button class="btn sm" id="xretry">Try again</button> <button class="btn sm" id="xpages">Read the PDF pages instead</button>`;(box.querySelector("div")||box).appendChild(w);
        $("#xretry").onclick=()=>{resetExtract();box.innerHTML=`<div style="text-align:center;padding:50px 0"><p class="meta" id="rprog">Opening the PDF…</p><div class="prog1"><b id="rprogb"></b></div></div>`;showText(p,flash)};
        $("#xpages").onclick=()=>{const b=document.querySelector('[data-rmode="pages"]');if(b)b.click()}}},2000);
    try{await extract((i,n)=>{lastAt=Date.now();const pb=$("#rprogb"),pr=$("#rprog");if(pb)pb.style.width=(i/n*100)+"%";if(pr)pr.textContent=i?`Pulling the exact text out of the PDF… page ${i} of ${n}`:`Pulling the exact text out of the PDF… (${n} pages)`})}
    catch(e){clearInterval(dog);if(String(e&&e.message)==="stale")return;console.warn(e);
      if(box.isConnected){box.innerHTML=`<div style="text-align:center;padding:40px 0"><p>Couldn't pull the text out of this PDF.</p><p class="meta">${esc(String(e&&e.message||e).slice(0,140))}</p><p><button class="btn sm pri" id="xretry">Try again</button> <button class="btn sm" id="xpages">Read the PDF pages instead</button></p></div>`;
        $("#xretry").onclick=()=>{resetExtract();showText(p,flash)};$("#xpages").onclick=()=>{const b=document.querySelector('[data-rmode="pages"]');if(b)b.click()}}
      return}
    clearInterval(dog);
    if(R.skipped&&R.skipped.length)toast(`Page${R.skipped.length>1?"s":""} ${R.skipped.join(", ")} wouldn't load, so ${R.skipped.length>1?"they're":"it's"} missing from the text. They're in Pages view.`);
  }
  if(!box.isConnected||readMode!=="text"||!R||R.pid!==p.id)return;
  if(flash)openPartOf(p,flash.b);
  box.innerHTML=articleHtml(p,flash);wireParts(p);
  const hs=R.blocks.map((b,i)=>[b,i]).filter(([b])=>b.k==="h"&&!b.refsHead&&!b.refs);
  $("#toc").innerHTML=hs.slice(0,80).map(([b,i])=>`<a href="#${esc(p.id)}-read" data-sec="${i}" class="${b.lvl===3?"sub2":""}">${esc(b.t.length>60?b.t.slice(0,60)+"…":b.t)}</a>`).join("");
  const sel=$("#tocsel");sel.innerHTML=`<option value="">Contents</option>`+hs.slice(0,80).map(([b,i])=>`<option value="${i}">${esc((b.lvl===3?"  ":"")+(b.t.length>50?b.t.slice(0,50)+"…":b.t))}</option>`).join("");
  const go=i=>{jumpAt=Date.now();if(openPartOf(p,+i)){const x=segOfBlock(+i);setShut(p,x.k,false)}const el=document.getElementById("sec"+i);if(el)el.scrollIntoView({behavior:reduce?"auto":"smooth"})};
  document.querySelectorAll("[data-sec]").forEach(a=>a.onclick=e=>{e.preventDefault();go(a.dataset.sec)});
  sel.onchange=()=>{if(sel.value)go(sel.value);sel.value=""};
  if(tocIO)tocIO.disconnect();
  tocIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const i=e.target.id.slice(3);document.querySelectorAll("#toc a").forEach(a=>a.classList.toggle("on",a.dataset.sec===i))}}),{rootMargin:"-130px 0px -70% 0px"});
  hs.forEach(([b,i])=>{const el=document.getElementById("sec"+i);if(el)tocIO.observe(el)});
  if(flash){const m=box.querySelector("mark.flash")||box.querySelector(`[data-b="${flash.b}"]`);if(m)setTimeout(()=>m.scrollIntoView({block:"center",behavior:reduce?"auto":"smooth"}),60)}
  else if(scrollY<200){const pg=st(p.id).page;if(pg>1){const el=box.querySelector(`p[data-pg="${pg}"]`);if(el)(el.offsetParent?el:el.closest(".part")||el).scrollIntoView({block:"start"})}}
  R.pgIO&&R.pgIO.disconnect();
  R.pgIO=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const n=+e.target.dataset.pg;if(n&&ready&&st(p.id).page!==n){R.cur=n;save(p.id,{page:n},4000)}}},{rootMargin:"-45% 0px -50% 0px"});
  box.querySelectorAll("p[data-pg]").forEach(el=>R.pgIO.observe(el));
  renderHl(p);
}
function currentSection(){
  if(!R||!R.blocks)return null;const ps=[...document.querySelectorAll("#article [data-b]")];
  let top=ps.find(el=>el.getBoundingClientRect().bottom>140);if(!top)return null;
  let i=+top.dataset.b,s=i;while(s>0&&R.blocks[s].k!=="h")s--;
  let e=s+1;while(e<R.blocks.length&&R.blocks[e].k!=="h")e++;
  return {title:R.blocks[s].k==="h"?R.blocks[s].t:"Opening",text:R.blocks.slice(s,e).map(b=>b.t).join("\n\n"),pg:R.blocks[s].pg};
}
function jumpTo(p,q){
  const f=findQuote(q);if(!f){toast("Couldn't find that passage word for word");return}
  const raw=R.blocks[f.b].t,first=String(q).split(/\s*(?:\.\.\.|…)\s*/)[0].replace(/^["“]+|["”]+$/g,"").replace(/\s+/g," ").trim();
  showText(p,{b:f.b,t:raw.includes(first)?first:null});
}

/* -------- highlights -------- */
function renderHl(p){
  const el=$("#side-hl");if(!el)return;const hl=st(p.id).hl||[];
  el.innerHTML=hl.length?`<ul class="hlist">${hl.map((h,i)=>`<li>${esc(h.t)}<div class="meta" style="font-family:var(--sans)">Page ${esc(h.pg||"?")}</div><div class="acts"><button class="btn sm" data-hgo="${i}">Show</button><button class="btn sm" data-hask="${i}">Explain</button><button class="btn sm" data-hdel="${i}">Remove</button></div></li>`).join("")}</ul>`:`<p class="empty">Select text and choose Highlight. Highlights sync with your notes.</p>`;
  el.querySelectorAll("[data-hgo]").forEach(b=>b.onclick=()=>{const h=hl[+b.dataset.hgo];if(readMode!=="text"){setReadMode("text");pendingJump={pid:p.id,q:h.t};rerenderKeep()}else jumpTo(p,h.t);$("#rside").classList.remove("open")});
  el.querySelectorAll("[data-hask]").forEach(b=>b.onclick=()=>{const h=hl[+b.dataset.hask];openSide("tutor");askPassage(p,h.t,h.pg,"explain")});
  el.querySelectorAll("[data-hdel]").forEach(b=>b.onclick=()=>{const n=hl.slice();n.splice(+b.dataset.hdel,1);if(save(p.id,{hl:n},0)){renderHl(p);if(readMode==="text"&&R&&R.blocks)rerenderArticleKeep(p)}});
}
function rerenderArticleKeep(p){const y=scrollY;const box=$("#rview");if(box&&R&&R.blocks){box.querySelector("#article").outerHTML=articleHtml(p);wireParts(p);scrollTo(0,y)}}
function addHighlights(p,text,pg,exact){
  const now=Date.now(),parts=exact&&exact.length?exact.filter(x=>x.t.length>2).map(x=>({t:x.t.slice(0,1500),pg:x.pg,b:x.b,a:x.a,ts:now}))
    :String(text).split(/\n+/).map(s=>s.replace(/\s+/g," ").trim()).filter(s=>s.length>2).map(t=>({t:t.slice(0,1500),pg,ts:now}));
  if(!parts.length)return;
  const hl=(st(p.id).hl||[]).concat(parts).slice(-300);
  if(save(p.id,{hl},0)){toast(parts.length>1?`${parts.length} highlights saved`:"Highlighted");renderHl(p);if(readMode==="text")rerenderArticleKeep(p)}
}

/* -------- shared actions -------- */
function openSide(which){
  const side=$("#rside");if(!side)return;side.classList.add("open");
  document.querySelectorAll("[data-side]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.side===which));
  $("#side-tutor").hidden=which!=="tutor";$("#side-hl").hidden=which!=="hl";$("#side-notes").hidden=which!=="notes";
}
function askPassage(p,t,n,kind){
  const short=t.length>70?t.slice(0,70)+"…":t;
  const tasks={
    explain:"Explain this passage simply, as if to a smart friend outside the field. Start with one plain sentence saying what it means. Then define each term, symbol or acronym in it in a few words, give a quick analogy or tiny example, and end with one line on why it matters for the paper. Keep it short.",
    analogy:"Give an everyday analogy for what this passage describes, then say where the analogy breaks down.",
    web:"Search the web to explain this passage. Find what its key terms, methods, datasets or cited earlier work actually are, and anything important later work found about this claim. Then explain the passage simply in light of what you found, saying what each fact comes from. Keep it short."};
  const lab={explain:"Explain: ",analogy:"Analogy for: ",web:"Look up: "}[kind];
  ask(p,`Passage from page ${n} of the paper (exact text from the PDF):\n"""${t}"""\n\n${tasks[kind]}`,lab+"“"+short+"”",{search:kind==="web"||(kind==="explain"&&explainWeb())});
}
function explainWeb(){return canSearch&&drafts.explainWeb!==false}
function appendNote(p,add){const prev=(st(p.id).notes||"").trimEnd(),v=(prev?prev+"\n\n":"")+add;if(!save(p.id,{notes:v},0))return false;const ta=$("#notes-ta");if(ta)ta.value=v;return true}
function wireNotes(p){const ta=$("#notes-ta"),stat=$("#notestat");if(!ta)return;ta.oninput=()=>{save(p.id,{notes:ta.value},800);stat.textContent="Saving…";clearTimeout(ta._t);ta._t=setTimeout(()=>stat.textContent=mode==="db"?"Saved and synced.":"Saved on this device.",1300)}}

/* -------- choosing a file -------- */
function wireGet(p){
  const f=$("#pdffile");if(f)f.onchange=()=>f.files[0]&&handleFile(p,f.files[0]);
  const d=$("#drop");if(!d)return;
  d.ondragover=e=>{e.preventDefault();d.classList.add("over")};d.ondragleave=()=>d.classList.remove("over");
  d.ondrop=e=>{e.preventDefault();d.classList.remove("over");const file=e.dataTransfer.files[0];if(file)handleFile(p,file)};
}
async function handleFile(p,file){
  if(!(file.type==="application/pdf"||/\.pdf$/i.test(file.name))){toast("That isn't a PDF");return}
  if(file.size>32*1024*1024){toast("That PDF is over 32 MB, too big to save");return}
  if(R&&R.pid===p.id){R.doc.destroy();R=null}
  $("#rbar").hidden=false;$("#rview").innerHTML=`<div style="text-align:center;padding:50px 0"><p class="meta" id="rprog">Opening the PDF…</p><div class="prog1"><b id="rprogb"></b></div></div>`;
  const ok=await openDoc(p,{data:new Uint8Array(await file.arrayBuffer())});
  if(!ok){$("#rview").innerHTML=getPdfPanel(p,"Couldn't open that file as a PDF.");wireGet(p);return}
  showView(p);
  if(!assets){toast("Opened. Outside Claude it isn't saved, so choose it again next time.");return}
  if(!ready){toast("Opened, but your library hasn't loaded, so it isn't saved yet.");return}
  try{
    setSync("Saving PDF…");
    const r=await assets.upload(file.type==="application/pdf"?file:new Blob([await file.arrayBuffer()],{type:"application/pdf"}));
    const old=st(p.id).pdf;save(p.id,{pdf:r.id,pdfName:file.name.slice(0,200),page:1},0);
    if(old&&old!==r.id)assets.delete(old).catch(()=>{});
    toast("PDF saved. It opens here on your other devices too.");
  }catch(e){toast(e&&e.message?String(e.message).slice(0,120):"Couldn't save the PDF; it's open for now.")}
  setSync(mode==="db"?"Synced across your devices":"Saved on this device only");
}
function showView(p){
  if(!R||R.pid!==p.id)return;
  if(pendingJump&&pendingJump.pid===p.id&&readMode==="text"){const q=pendingJump.q;pendingJump=null;showText(p).then(()=>jumpTo(p,q));return}
  if(readMode==="text")showText(p);else layoutPages();
}

/* -------- wiring -------- */
function wireReader(p){
  wireGet(p);wireAsk(p);wireNotes(p);renderHl(p);
  const ew=$("#explainweb");if(ew)ew.onchange=()=>drafts.explainWeb=ew.checked;
  document.querySelectorAll("[data-side]").forEach(b=>b.onclick=()=>openSide(b.dataset.side));
  $("#rfab").onclick=()=>openSide("tutor");$("#rclose").onclick=()=>$("#rside").classList.remove("open");
  document.querySelectorAll("[data-rmode]").forEach(b=>b.onclick=()=>{if(readMode===b.dataset.rmode)return;setReadMode(b.dataset.rmode);rerenderKeep()});
  $("#pgprev").onclick=()=>goPage(R.cur-1);$("#pgnext").onclick=()=>goPage(R.cur+1);$("#pgin").onchange=e=>goPage(+e.target.value);
  const zoom=f=>{if(!R)return;R.zoom=Math.max(0.5,Math.min(3,Math.round((R.zoom+f)*100)/100));layoutPages()};
  $("#zout").onclick=()=>zoom(-0.25);$("#zin").onclick=()=>zoom(0.25);
  const f2=$("#pdffile2");if(f2)f2.onchange=()=>f2.files[0]&&handleFile(p,f2.files[0]);
  const del=$("#pdfdel");if(del)del.onclick=()=>{
    if(!del.dataset.sure){del.dataset.sure=1;del.textContent="Tap again to remove";return}
    const old=st(p.id).pdf;if(old&&assets)assets.delete(old).catch(()=>{});
    save(p.id,{pdf:null,pdfName:null,page:1},0);if(R&&R.pid===p.id){R.doc.destroy();R=null}rerenderKeep();
  };
  $("#askpage").onclick=async()=>{
    if(!R)return;openSide("tutor");
    if(readMode==="text"){const s=currentSection();if(!s)return;
      ask(p,`Here is the section "${s.title}" of the paper, exact text extracted from the PDF (equations may be garbled):\n"""${s.text.slice(0,8000)}"""\n\nExplain what this section says, step by step, for a reader with a CS degree who is new to ML research. Point out the one or two most important ideas or equations and what each symbol means.`,`Explain the section “${s.title.slice(0,60)}”`)}
    else{const n=R.cur,t=(await pageText(n)).trim();if(!t){toast("This page has no selectable text");return}
      ask(p,`Here is the text of page ${n} of the paper, extracted from the PDF so the layout may be messy:\n"""${t.slice(0,7000)}"""\n\nExplain what this page says, step by step, for a reader with a CS degree who is new to ML research. Point out the one or two most important ideas or equations and what each symbol means.`,`Explain page ${n}`)}
  };
  // selection toolbar
  const bar=$("#selbar");let hideT;
  const onSel=()=>{
    if(pick)return; // a tapped selection owns the bar
    const s=getSelection(),t=s?String(s).trim():"",box=$("#rview");
    if(t.length>1&&box&&s.anchorNode&&box.contains(s.anchorNode)){
      clearTimeout(hideT);let parts=[];
      if(readMode==="text"&&R&&R.blocks&&s.rangeCount)try{parts=nativeParts(s.getRangeAt(0))}catch(e){parts=[]}
      const el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,pg=el&&el.closest("[data-pg]");
      setSel(p,{parts,text:t.slice(0,3000),pg:pg?+pg.dataset.pg:(R?R.cur:0)});
    }else{clearTimeout(hideT);hideT=setTimeout(()=>{if(!pick)setSel(p,null)},250)}
  };
  bar.addEventListener("pointerdown",e=>e.preventDefault());
  bar.querySelectorAll("[data-sel]").forEach(b=>b.onclick=()=>{
    const v=selState,k=b.dataset.sel;if(!v){bar.hidden=true;return}
    const parts=v.parts||[],t=(parts.length?parts.map(x=>x.t).join("\n"):v.text||"").slice(0,3000),n=parts.length?parts[0].pg:v.pg;
    if(k==="clear"){}
    else if(!t){}
    else if(k==="note"){if(appendNote(p,`> ${t.replace(/\s*\n\s*/g," ")}\n(p. ${n})`)){toast("Quoted in your notes");openSide("notes")}}
    else if(k==="hl")addHighlights(p,t,n,parts);
    else if(k==="unhl")removeHighlights(p,parts);
    else{openSide("tutor");askPassage(p,t,n,k)}
    getSelection().removeAllRanges();clearPick(p);setSel(p,null);
  });
  document.addEventListener("selectionchange",onSel);
  let lastW=$("#rview").clientWidth;
  const ro=new ResizeObserver(()=>{const w=$("#rview")?.clientWidth||0;if(R&&R.pid===p.id&&readMode==="pages"&&Math.abs(w-lastW)>40){lastW=w;layoutPages()}});ro.observe($("#rview"));
  const tb=$("#tapsel");if(tb)tb.onclick=()=>{const on=!tapSel();localStorage.setItem("pl_tapsel2",on?"1":"0");tb.setAttribute("aria-pressed",on);pick=null;setSel(p,null);if(R&&R.blocks&&readMode==="text")rerenderArticleKeep(p);toast(on?"Tap a sentence to select it; tap another to stretch the selection.":"Long-press and drag to select text.")};
  cleanup=()=>{pick=null;selState=null;foldQ.clear();clearTimeout(foldT);document.removeEventListener("selectionchange",onSel);if(railScroll){removeEventListener("scroll",railScroll);railScroll=null}if(partIO)partIO.disconnect();if(figIO)figIO.disconnect();ro.disconnect();if(tocIO)tocIO.disconnect();if(R){R.io&&R.io.disconnect();R.vis&&R.vis.disconnect();R.pgIO&&R.pgIO.disconnect()}};
  if(R&&R.pid===p.id)showView(p);
  else if(srcFor(p))ensureDoc(p).then(ok=>{if(cur.view!=="paper"||cur.id!==p.id||cur.tab!=="read")return;if(ok)showView(p);else{$("#rview").innerHTML=getPdfPanel(p,"Couldn't open the saved PDF"+(openErr?": "+openErr:"")+". Reload to try again, or choose the file.");wireGet(p)}});
}

/* -------- paper map, built by Claude from the exact text -------- */
async function buildMap(p,btn){
  const msg=$("#mapmsg");btn.disabled=true;
  const say=t=>{if(msg)msg.textContent=t};
  say("Opening the PDF…");
  if(!(await ensureDoc(p))){btn.disabled=false;say("");toast("Load the PDF in the Read tab first");location.hash=p.id+"-read";return}
  say("Reading the text…");await extract((i,n)=>say(`Reading the text… page ${i} of ${n}`));
  const body=R.blocks.filter(b=>!b.refs&&!b.refsHead).map(b=>b.k==="h"?"\n## "+b.t:b.k==="title"?"# "+b.t:b.t).join("\n");
  if(body.length<500){btn.disabled=false;say("");toast("This PDF has too little selectable text to map");return}
  say("Claude is reading the paper…");
  try{
    const v=await sample.json(`Below is the full text of a research paper, extracted from its PDF (equations and tables may be garbled). Build a structured map of it for a reader with a computer science degree who is new to ML research.
Every "quote" field must be copied exactly, word for word, from the text below: one sentence or clause of 8 to 40 words, with no ellipses and no changes. Summaries are your own plain words.
Return JSON only, in this shape:
{"oneLine": "one plain sentence on what the paper does",
 "problem": {"summary": "...", "quote": "..."},
 "idea": {"summary": "the key insight", "quote": "..."},
 "method": [{"step": "short step", "quote": "..."}],  (3 to 5 steps)
 "results": [{"claim": "...", "number": "the headline figure, such as 28.4 BLEU, or empty", "quote": "..."}],  (2 to 4)
 "limits": [{"summary": "...", "quote": "..."}],  (1 to 3, including ones the authors admit)
 "equations": [{"latex": "clean KaTeX-compatible LaTeX for a key equation", "meaning": "one sentence"}]}  (0 to 3)

PAPER TEXT:
"""${body.slice(0,60000)}"""`,{modelTier:"default"});
    const S=(x,n)=>String(x??"").slice(0,n);
    const qv=q=>{q=S(q,600).trim();if(!q)return null;const f=findQuote(q);return {q,ok:!!f,pg:f?f.pg:null}};
    const one=x=>x&&typeof x==="object"?{summary:S(x.summary,500),quote:qv(x.quote)}:null;
    const arr=(a,n)=>Array.isArray(a)?a.slice(0,n).filter(x=>x&&typeof x==="object"):[];
    const map={oneLine:S(v&&v.oneLine,400),problem:one(v&&v.problem),idea:one(v&&v.idea),
      method:arr(v&&v.method,6).map(x=>({step:S(x.step,300),quote:qv(x.quote)})),
      results:arr(v&&v.results,5).map(x=>({claim:S(x.claim,300),number:S(x.number,30),quote:qv(x.quote)})),
      limits:arr(v&&v.limits,4).map(one),
      equations:arr(v&&v.equations,3).map(x=>({latex:S(x.latex,600),meaning:S(x.meaning,300)})).filter(x=>x.latex),ts:Date.now()};
    if(!map.problem&&!map.method.length)throw {code:"empty"};
    save(p.id,{map},0);
    const ok=[map.problem,map.idea,...map.method,...map.results,...map.limits].map(x=>x&&x.quote).filter(Boolean);
    toast(`Paper map built: ${ok.filter(x=>x.ok).length} of ${ok.length} quotes found word for word`);
    if(cur.id===p.id&&cur.tab==="overview")rerenderKeep();
  }catch(e){btn.disabled=false;say(e&&e.code==="rate_limited"?"Claude is busy; try again in a minute.":"Couldn't build the map. Try again.")}
}
