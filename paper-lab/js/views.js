/* ---------------- Views ---------------- */
const statusLabel={todo:"To read",reading:"Reading",read:"Read"};
function pillFor(id){const s=st(id).status;return s&&s!=="todo"?`<span class="pill ${s==="read"?"read":""}">${statusLabel[s]}</span>`:""}
function pinBtn(id){const on=!!st(id).pinned;return `<button class="pin" data-pin="${esc(id)}" aria-pressed="${on}" aria-label="${on?"Unpin":"Pin"}" title="${on?"Unpin":"Pin"}">${on?"★":"☆"}</button>`}
const trackVars=p=>{const t=trackOf(p);return `--tc:${TC[t]};--ti:${TI[t]}`};
const firstSentence=s=>String(s||"").split(/(?<=\.)\s/)[0];

/* KaTeX, loaded on first use */
const KX="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/";
let kxP=null;
function katexReady(){
  if(!kxP){const l=document.createElement("link");l.rel="stylesheet";l.href=KX+"katex.min.css";document.head.appendChild(l);
    kxP=loadScript(KX+"katex.min.js").then(()=>window.katex).catch(e=>{kxP=null;throw e})}
  return kxP;
}
function renderMath(root){
  const els=[...root.querySelectorAll("[data-tex]:not(.done)")];if(!els.length)return;
  katexReady().then(k=>els.forEach(el=>{try{k.render(el.dataset.tex,el,{throwOnError:false,displayMode:true,trust:false});el.classList.add("done")}catch(e){el.textContent=el.dataset.tex}})).catch(()=>{});
}

/* Map of papers: lanes by track, columns by year */
function mapSvg(){
  const years=[...new Set(P.map(p=>p.y))].sort((a,b)=>a-b);
  const colW=112,left=190,top=44,nodeW=100,nodeH=32,gap=9;
  const cells={};P.forEach(p=>{const k=p.tr+"_"+p.y;(cells[k]=cells[k]||[]).push(p)});
  const rowH=TRACKS.map((_,t)=>Math.max(1,...years.map(y=>(cells[t+"_"+y]||[]).length))*(nodeH+gap)+26);
  const rowY=[];let acc=top;rowH.forEach((h,i)=>{rowY[i]=acc;acc+=h});
  const W=left+years.length*colW+16,H=acc+8,pos={};
  for(const [k,list] of Object.entries(cells)){const [t,y]=k.split("_").map(Number);list.forEach((p,i)=>pos[p.id]={x:left+years.indexOf(y)*colW,y:rowY[t]+13+i*(nodeH+gap)})}
  const line=cssv("--line"),card=rgb(cssv("--card")),ink=cssv("--ink"),hot=cssv("--hot"),soft=cssv("--soft");
  let s=`<svg class="map" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of papers by year and research area; lines show which paper builds on which">`;
  rowY.forEach((y,i)=>{s+=`<rect x="0" y="${y}" width="${W}" height="${rowH[i]}" fill="${i%2?soft:"transparent"}"/><rect x="20" y="${y+15}" width="12" height="12" rx="3" fill="${TC[i]}"/><text class="tr" x="40" y="${y+27}">${esc(TRACKS[i])}</text>`});
  years.forEach((y,i)=>{s+=`<text class="yr" x="${left+i*colW+nodeW/2}" y="28" text-anchor="middle">${y}</text>`});
  P.forEach(p=>p.b.forEach(b=>{const A=pos[b],B=pos[p.id];if(!A||!B)return;const x1=A.x+nodeW,y1=A.y+nodeH/2,x2=B.x,y2=B.y+nodeH/2,mx=(x1+x2)/2;
    s+=`<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2-3} ${y2}" fill="none" stroke="${line}" stroke-width="1.6"/>`}));
  P.forEach(p=>{const {x,y}=pos[p.id],sv=st(p.id),status=sv.status||"todo",c=TC[p.tr];
    const fill=status==="read"?c:status==="reading"?`rgb(${mix(rgb(c),card,.78)})`:`rgb(${card})`,tc=status==="read"?TI[p.tr]:ink;
    s+=`<a href="#${p.id}" aria-label="${esc(p.t)} (${p.y}), ${statusLabel[status]}"><rect x="${x}" y="${y}" width="${nodeW}" height="${nodeH}" rx="16" fill="${fill}" stroke="${c}" stroke-width="${status==="todo"?1.6:2.2}"/><text x="${x+nodeW/2}" y="${y+20.5}" text-anchor="middle" style="fill:${tc}"${p.s.length*6.4>nodeW-14?` textLength="${nodeW-14}" lengthAdjust="spacingAndGlyphs"`:""}>${esc(p.s)}</text>${sv.pinned?`<circle cx="${x+nodeW-6}" cy="${y+4}" r="5" fill="${hot}" stroke="rgb(${card})" stroke-width="2"/>`:""}</a>`});
  return s+"</svg>";
}

/* Phone map: years run down the page, each research area is a narrow column, papers are dots */
const TRS=["Basics","LMs","Scale","Vision","Reason","Safety","Agents","Evals","Trust","Craft","Recs"];
const isNarrow=()=>matchMedia("(max-width:760px)").matches;
// condensed (vertical) or wide timeline: your pick is remembered; otherwise narrow screens get condensed
const mapCondensed=()=>{const v=localStorage.getItem("pl_mapmode");return v?v==="v":isNarrow()};
const mapSel={id:null,lane:null};
function mapV(){
  const years=[...new Set(P.map(p=>p.y))].sort((a,b)=>b-a);   // newest first
  const W=360,left=40,laneW=(W-left-6)/TRACKS.length,step=24,pad=14;
  const cells={};P.forEach(p=>{const k=p.tr+"_"+p.y;(cells[k]=cells[k]||[]).push(p)});
  const rowH=years.map(y=>Math.max(1,...TRACKS.map((_,t)=>(cells[t+"_"+y]||[]).length))*step+pad);
  const rowY=[];let acc=8;rowH.forEach((h,i)=>{rowY[i]=acc;acc+=h});
  const H=acc+8,pos={};
  years.forEach((y,yi)=>TRACKS.forEach((_,t)=>(cells[t+"_"+y]||[]).forEach((p,i)=>pos[p.id]={x:left+laneW*(t+.5),y:rowY[yi]+pad/2+step*(i+.5)})));
  const line=cssv("--line"),card=rgb(cssv("--card")),soft=cssv("--soft"),hot=cssv("--hot"),mute=cssv("--mute");
  let s=`<svg class="mapv" id="mapv" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of papers: years run down, each column is a research area. Tap a dot to see what it builds on.">`;
  rowY.forEach((y,i)=>{s+=`<rect x="0" y="${y}" width="${W}" height="${rowH[i]}" fill="${i%2?soft:"transparent"}"/><text class="yr" x="4" y="${y+17}">${years[i]}</text>`});
  TRACKS.forEach((_,t)=>{s+=`<line x1="${left+laneW*(t+.5)}" y1="0" x2="${left+laneW*(t+.5)}" y2="${H}" stroke="${TC[t]}" stroke-opacity=".14" stroke-width="${Math.max(2,laneW*.5)}" data-lane="${t}"/>`});
  P.forEach(p=>p.b.forEach(b=>{const A=pos[b],B=pos[p.id];if(!A||!B)return;const my=(A.y+B.y)/2;
    s+=`<path class="e" data-a="${b}" data-b="${p.id}" d="M${A.x} ${A.y}C${A.x} ${my} ${B.x} ${my} ${B.x} ${B.y}" fill="none" stroke="${line}" stroke-width="1.3"/>`}));
  P.forEach(p=>{const {x,y}=pos[p.id],sv=st(p.id),status=sv.status||"todo",c=TC[p.tr];
    const fill=status==="read"?c:status==="reading"?`rgb(${mix(rgb(c),card,.6)})`:`rgb(${card})`;
    const right=p.tr>=TRACKS.length/2;
    s+=`<g class="n" data-id="${p.id}" data-tr="${p.tr}" tabindex="0" role="button" aria-label="${esc(p.t)} (${p.y}), ${statusLabel[status]}"><circle cx="${x}" cy="${y}" r="14" fill="transparent"/><circle class="dot" cx="${x}" cy="${y}" r="7.5" fill="${fill}" stroke="${c}" stroke-width="2.2"/>${sv.pinned?`<circle cx="${x+6}" cy="${y-6}" r="3.6" fill="${hot}" stroke="rgb(${card})" stroke-width="1.5"/>`:""}<text class="lbl" x="${right?x-12:x+12}" y="${y+4}" text-anchor="${right?"end":"start"}">${esc(p.s)}</text></g>`});
  s+="</svg>";
  const heads=TRACKS.map((t,i)=>`<button data-lanebtn="${i}" style="--c:${TC[i]}" aria-label="Focus ${esc(t)}" aria-pressed="false"><i></i><span>${TRS[i]||t}</span></button>`).join("");
  return `<div class="mapvw" style="--left:${(left/W*100).toFixed(3)}%;--right:${(6/W*100).toFixed(3)}%"><div class="lanehead" id="lanehead"><span class="lhy">Year</span>${heads}</div>${s}</div>
<div class="msheet" id="msheet" hidden></div>`;
}
function wireMapV(){
  const svg=$("#mapv");if(!svg)return;
  const kids={},par={};P.forEach(p=>{par[p.id]=p.b.slice();p.b.forEach(b=>(kids[b]=kids[b]||[]).push(p.id))});
  const sheet=$("#msheet");
  const apply=()=>{
    const id=mapSel.id,lane=mapSel.lane,on=new Set();
    if(id){on.add(id);(par[id]||[]).forEach(x=>on.add(x));(kids[id]||[]).forEach(x=>on.add(x))}
    svg.classList.toggle("focus",!!id||lane!=null);
    svg.querySelectorAll(".n").forEach(g=>{const lit=id?on.has(g.dataset.id):lane!=null&&+g.dataset.tr===lane;g.classList.toggle("lit",lit);g.classList.toggle("sel",g.dataset.id===id);g.classList.toggle("lab",id?on.has(g.dataset.id):lit)});
    svg.querySelectorAll(".e").forEach(e=>{const lit=id?(e.dataset.a===id||e.dataset.b===id):lane!=null&&(getP(e.dataset.a)?.tr===lane&&getP(e.dataset.b)?.tr===lane);e.classList.toggle("lit",lit);if(lit)e.style.stroke=TC[getP(id||e.dataset.b).tr];else e.style.stroke=""});
    document.querySelectorAll("[data-lanebtn]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.lanebtn===lane));
    if(!id){sheet.hidden=true;return}
    const p=getP(id),sv=st(id),chip=x=>{const q=getP(x);return q?`<button class="mchip" data-msel="${q.id}" style="--c:${TC[q.tr]}"><i></i>${esc(q.s)} <span>${q.y}</span></button>`:""};
    sheet.hidden=false;
    sheet.innerHTML=`<div class="mstop"><span class="meta"><i class="mdot" style="background:${TC[p.tr]}"></i>${esc(TRACKS[p.tr])} · ${p.y} · ${statusLabel[sv.status||"todo"]}</span><button class="btn sm" id="mclose" aria-label="Close">✕</button></div>
<a class="mtitle" href="#${esc(p.id)}">${esc(p.t)}</a><p class="meta" style="margin:4px 0 10px">${esc(firstSentence(p.tldr||""))}</p>
${par[id].length?`<div class="mrel"><b>Builds on</b>${par[id].map(chip).join("")}</div>`:""}${(kids[id]||[]).length?`<div class="mrel"><b>Led to</b>${kids[id].map(chip).join("")}</div>`:""}
<div class="controls" style="gap:8px;margin-top:10px"><a class="btn sm pri" href="#${esc(p.id)}">Open</a><a class="btn sm" href="#${esc(p.id)}-read">Read</a><a class="btn sm" href="#${esc(p.id)}-related">Later work</a></div>`;
    sheet.querySelector("#mclose").onclick=()=>{mapSel.id=null;apply()};
    sheet.querySelectorAll("[data-msel]").forEach(b=>b.onclick=()=>select(b.dataset.msel,true));
  };
  const select=(id,scroll)=>{mapSel.id=mapSel.id===id&&!scroll?null:id;mapSel.lane=null;apply();
    if(mapSel.id){const g=svg.querySelector(`.n[data-id="${id}"]`);if(g){const r=g.getBoundingClientRect(),hd=$("#lanehead").getBoundingClientRect().bottom;if(r.top<hd+10||r.bottom>innerHeight-sheet.offsetHeight-10)scrollBy({top:r.top-(hd+innerHeight-sheet.offsetHeight)/2,behavior:reduce?"auto":"smooth"})}}};
  svg.onclick=e=>{const g=e.target.closest(".n");if(g)select(g.dataset.id);else if(mapSel.id||mapSel.lane!=null){mapSel.id=null;mapSel.lane=null;apply()}};
  svg.onkeydown=e=>{const g=e.target.closest(".n");if(g&&(e.key==="Enter"||e.key===" ")){e.preventDefault();select(g.dataset.id)}};
  document.querySelectorAll("[data-lanebtn]").forEach(b=>b.onclick=()=>{const t=+b.dataset.lanebtn;mapSel.id=null;mapSel.lane=mapSel.lane===t?null:t;apply();if(mapSel.lane!=null)toast(TRACKS[t])});
  const hd=document.querySelector(".top");if(hd)$("#lanehead").style.top=Math.round(hd.getBoundingClientRect().height)+"px";
  apply();
}
let mapMQ=null;
function nextUp(){
  const order=[...P].sort((a,b)=>a.y-b.y||a.lv-b.lv);
  const reading=order.filter(p=>st(p.id).status==="reading");
  const ok=order.filter(p=>(st(p.id).status||"todo")==="todo"&&p.b.every(b=>st(b).status==="read"));
  const rest=order.filter(p=>(st(p.id).status||"todo")==="todo"&&!ok.includes(p));
  return {reading,next:ok.concat(rest).slice(0,3)};
}
function rowHtml(p,extra=""){
  return `<li class="row"><a class="thumb" href="#${esc(p.id)}" tabindex="-1" aria-hidden="true">${cover(p,{mini:true})}</a><div class="main"><a class="t" href="#${esc(p.id)}">${esc(p.t)}</a> ${pillFor(p.id)}<div class="meta">${esc(p.a||"")}${p.y?" · "+esc(p.y):""}${p.custom?" · added by you":""}</div>${extra}</div>${pinBtn(p.id)}</li>`;
}
function bookHtml(p){
  const s=st(p.id);
  return `<div class="book"><a href="#${esc(p.id)}" style="text-decoration:none;display:block"><div class="art">${cover(p)}</div><div class="bt">${esc(p.t)}</div><div class="bm">${esc(p.y||"")}${p.a?" · "+esc(String(p.a).split(",")[0]):""}</div></a>${s.status&&s.status!=="todo"?`<span class="badge">${pillFor(p.id)}</span>`:""}${pinBtn(p.id)}</div>`;
}

function friendsHtml(){
  if(typeof FRIENDS==="undefined"||!FRIENDS.length)return "";
  const all=FRIENDS.flatMap(g=>g.items),done=all.filter(([id])=>st(id).status==="read").length;
  return `<section class="sec roles" id="friends"><h2>Suggestions from friends</h2><p class="sub">Papers friends sent you, so you can get to them sooner. Papers you mark Read are ticked off.</p>
<div class="rhead"><span></span><span class="readout">${done} of ${all.length} read</span></div>
${FRIENDS.map(g=>`<p class="meta" style="margin:14px 0 6px;font-size:15px"><b>From ${esc(g.from)}</b>${g.when?" · "+esc(g.when):""}${g.note?" · "+esc(g.note):""}</p>
<ol class="rlist">${g.items.map(([id,why],i)=>{const p=getP(id);if(!p)return "";const s=st(id).status||"todo";return `<li><a class="ritem${s==="read"?" done":""}" href="#${esc(id)}" style="${trackVars(p)}"><span class="rn">${s==="read"?"✓":i+1}</span><span class="thumb" aria-hidden="true">${cover(p,{mini:true})}</span><span class="rt"><b>${esc(p.t)}</b><span class="meta">${esc(why)}</span><span class="meta rsub">${esc(TRACKS[p.tr])} · ${esc(p.y)}</span></span></a></li>`}).join("")}</ol>`).join("")}</section>`;
}
function rolesHtml(){
  if(typeof ROLES==="undefined")return "";
  const r=ROLES.find(x=>x.id===drafts.role)||ROLES[0],done=r.items.filter(([id])=>st(id).status==="read").length;
  return `<section class="sec roles" id="roles"><h2>Reading lists for your next role</h2><p class="sub">An order to read in, with a note on why each paper matters for the job. Papers you mark Read are ticked off.</p>
<div class="seg" role="group" aria-label="Role" style="margin:4px 0 14px;flex-wrap:wrap">${ROLES.map(x=>`<button data-role="${x.id}" aria-pressed="${x===r}">${esc(x.t)}</button>`).join("")}</div>
<div class="rhead"><p class="meta" style="margin:0;font-size:15px">${esc(r.d)}</p><span class="readout">${done} of ${r.items.length} read</span></div>
<ol class="rlist">${r.items.map(([id,why],i)=>{const p=getP(id);if(!p)return "";const s=st(id).status||"todo";return `<li><a class="ritem${s==="read"?" done":""}" href="#${esc(id)}" style="${trackVars(p)}"><span class="rn">${s==="read"?"✓":i+1}</span><span class="thumb" aria-hidden="true">${cover(p,{mini:true})}</span><span class="rt"><b>${esc(p.t)}</b><span class="meta">${esc(why)}</span><span class="meta rsub">${esc(TRACKS[p.tr])} · ${esc(p.y)}</span></span></a></li>`}).join("")}</ol></section>`;
}
function viewPath(){
  const {reading,next}=nextUp(),f=(reading[0]||next[0]||P[0]);
  const read=P.filter(p=>st(p.id).status==="read").length;
  const pinned=allPapers().filter(p=>st(p.id).pinned);
  const prog=TRACKS.map((t,i)=>{const ps=P.filter(p=>p.tr===i),r=ps.filter(p=>st(p.id).status==="read").length;return `<div><span>${esc(t)}</span><i><b style="width:${Math.round(r/ps.length*100)}%;background:${TC[i]}"></b></i><span class="readout">${r}/${ps.length}</span></div>`}).join("");
  const sug=(reading.length?reading:next).slice(0,3),upNext=reading.length?next.slice(0,2):[];
  const withWhy=p=>rowHtml(p,`<div class="meta" style="margin-top:4px">${esc(firstSentence(p.tldr||""))}</div><div class="controls" style="margin-top:8px;gap:6px"><a class="btn sm" href="#${esc(p.id)}-read">Read</a><a class="btn sm" href="#${esc(p.id)}-simulate">Simulate</a><a class="btn sm" href="#${esc(p.id)}-related">Later work</a></div>`);
  return `<div class="in"><section class="hero" style="padding-bottom:8px">
<div><h1>Read your way into <em>AI research</em></h1>
<p class="lead">${P.length} landmark papers, from backpropagation in 1986 to the safety, evaluation, integrity and computer-use research of 2026, laid out on a timeline of what builds on what. Read each one here with a tutor beside it, pull out its exact text, play with simulations and run the code.</p>
<div class="controls" style="margin-top:22px"><a class="btn pri" href="#${esc(f.id)}-read">${reading.length?"Continue reading":"Start reading"}</a><a class="btn" href="#library">Browse the library</a></div></div>
<a class="feature hidesm" href="#${esc(f.id)}" style="${trackVars(f)}"><div class="art">${cover(f)}</div><div><span class="meta">${reading.length?"You're reading":"Start here"} · ${esc(TRACKS[f.tr])}</span><h3>${esc(f.t)}</h3><p class="meta" style="font-size:15px;margin:0">${esc(firstSentence(f.tldr))}</p></div></a>
</section>
${friendsHtml()}
<section class="sec" style="padding-top:16px"><h2>The timeline</h2>${mapCondensed()?`<p class="sub">Newest at the top; each column is a research area. Tap a dot to see what it builds on and what came after, or tap a column name to focus it.</p>`:`<p class="sub">Years run left to right and each lane is a research area. Lines show which paper builds on which, so start on the left. Tap any paper to open it.</p>`}<div class="seg" role="group" aria-label="Timeline layout" style="margin:0 0 12px"><button data-mapwide="0" aria-pressed="${mapCondensed()}">Condensed</button><button data-mapwide="1" aria-pressed="${!mapCondensed()}">Wide</button></div>
<div class="mapwrap">${mapCondensed()?mapV():`<div class="scroll">${mapSvg()}</div>`}
<div class="legend"><span><span class="sw"></span>To read</span><span><span class="sw" style="background:color-mix(in srgb,var(--ink) 18%,transparent)"></span>Reading</span><span><span class="sw" style="background:var(--ink)"></span>Read</span><span><span class="sw" style="background:var(--hot);border-color:var(--hot);border-radius:50%"></span>Pinned</span><span id="maphint" hidden style="margin-left:auto;color:var(--ink);font-weight:600">Scroll sideways for 2023–2026 →</span></div></div></section>
${casesStrip()}
${rolesHtml()}
<section class="sec grid">
<div><h2 style="margin-bottom:14px">${reading.length?"Continue reading":"Start here"}</h2><ul class="list">${sug.map(withWhy).join("")}</ul>
${upNext.length?`<h3 style="margin:22px 0 10px">Up next</h3><ul class="list">${upNext.map(p=>rowHtml(p)).join("")}</ul>`:""}</div>
<div><h2 style="margin-bottom:14px">${read} of ${P.length} read</h2><div class="prog">${prog}</div>
<h3 style="margin:26px 0 10px">Pinned</h3>${pinned.length?`<ul class="list">${pinned.slice(0,6).map(p=>rowHtml(p)).join("")}</ul>`:`<p class="empty">Pin papers with ☆ to keep them here.</p>`}</div>
<div class="panel" style="background:var(--soft);border:0"><h2 style="font-size:30px;margin-bottom:10px">Read a paper in three passes</h2>
<p class="meta" style="font-size:15px">From S. Keshav's short guide “How to Read a Paper”.</p>
<ul class="ideas" style="--tc:var(--ink)"><li><b>Pass 1, ten minutes.</b> Title, abstract, introduction, headings, conclusion, a glance at the figures. Can you say what problem it solves?</li><li><b>Pass 2, an hour.</b> Read it all but skip proofs. Study each figure. Highlight what you don't follow and ask the tutor.</li><li><b>Pass 3, as long as it takes.</b> Re-derive the key equation, or rebuild the idea in the Code tab.</li></ul></div>
</section>
${latestHtml()}
<p class="foot">Summaries, analogies and starter code are written for learning and simplify the papers. Quotes marked as exact come word for word from the paper's PDF.</p></div>`;
}

let libFilter="all";
function viewLibrary(){
  const q=(drafts.libq||"").toLowerCase();
  const all=allPapers().filter(p=>{const s=st(p.id);
    if(libFilter==="pinned"&&!s.pinned)return false;
    if(libFilter!=="all"&&libFilter!=="pinned"&&(s.status||"todo")!==libFilter)return false;
    return !q||(p.t+" "+(p.a||"")+" "+(p.tldr||"")+" "+(p.s||"")).toLowerCase().includes(q)});
  const groups=TRACKS.map((t,i)=>[t,TC[i],all.filter(p=>!p.custom&&p.tr===i).sort((a,b)=>a.y-b.y)]).concat([["Added by you","var(--ink)",all.filter(p=>p.custom)]]).filter(g=>g[2].length);
  const f=[["all","All"],["pinned","Pinned"],["todo","To read"],["reading","Reading"],["read","Read"]];
  return `<div class="in"><section class="hero" style="grid-template-columns:1fr;padding-bottom:10px"><div><h1>Library</h1>
<p class="lead" style="color:var(--mute);margin-top:12px">The path plus anything you add. Paste an arXiv link, an arXiv ID or a title and Claude fills in the rest.</p>
<form id="addform" class="controls" style="margin-top:20px;max-width:760px"><input id="addq" type="text" placeholder="2305.18290 or “Direct Preference Optimization”" value="${esc(drafts.addq||"")}" style="flex:1 1 260px" aria-label="Paper to add"><button class="btn pri" id="addbtn">Add paper</button></form>
<p id="addmsg" class="meta" style="margin-top:8px"></p></div></section>
<div class="controls" style="margin:6px 0 0"><input id="libq" type="search" placeholder="Search" value="${esc(drafts.libq||"")}" style="flex:1 1 220px;max-width:360px" aria-label="Search library">
<div class="seg" role="group" aria-label="Filter">${f.map(([k,l])=>`<button data-filter="${k}" aria-pressed="${libFilter===k}">${l}</button>`).join("")}</div></div>
${groups.length?groups.map(([t,c,ps])=>`<div class="trackhead"><i style="background:${c}"></i><h2>${esc(t)}</h2><span class="meta">${ps.length}</span></div><div class="shelf">${ps.map(bookHtml).join("")}</div>`).join(""):`<p class="empty" style="margin-top:30px">Nothing matches.</p>`}
<p class="foot"></p></div>`;
}
function viewNotes(){
  const q=(drafts.noteq||"").toLowerCase();
  const items=allPapers().filter(p=>(st(p.id).notes||"").trim()||(st(p.id).hl||[]).length).filter(p=>!q||(p.t+" "+(st(p.id).notes||"")+" "+(st(p.id).hl||[]).map(h=>h.t).join(" ")).toLowerCase().includes(q)).sort((a,b)=>(st(b.id).ts||0)-(st(a.id).ts||0));
  return `<div class="in"><section class="hero" style="grid-template-columns:1fr;padding-bottom:10px"><div><h1>Notes</h1><p class="lead" style="color:var(--mute);margin-top:12px">Your notes and highlights, newest first${mode==="db"?", synced to every device you use":""}.</p>
<input id="noteq" type="search" placeholder="Search notes and highlights" value="${esc(drafts.noteq||"")}" style="max-width:420px;margin-top:18px" aria-label="Search notes"></div></section>
${items.length?`<ul class="list" style="margin-top:10px">${items.map(p=>{const s=st(p.id),hl=s.hl||[];return `<li class="row" style="${trackVars(p)}"><a class="thumb" href="#${esc(p.id)}-notes" tabindex="-1" aria-hidden="true">${cover(p,{mini:true})}</a><div class="main"><a class="t" href="#${esc(p.id)}-notes">${esc(p.t)}</a><div class="meta">${s.ts?"Edited "+esc(new Date(s.ts).toLocaleString()):""}${hl.length?` · ${hl.length} highlight${hl.length>1?"s":""}`:""}</div>${s.notes?`<div style="white-space:pre-wrap;margin-top:8px;max-height:9.5em;overflow:hidden;font-family:var(--read);font-size:16px">${esc(s.notes)}</div>`:""}${hl.slice(-2).map(h=>`<p class="quote" style="font-size:16px;margin-top:10px">${esc(h.t)}</p>`).join("")}</div></li>`}).join("")}</ul>`:`<p class="empty">${q?"Nothing matches.":"No notes yet. Highlight passages in the Read tab, or write in a paper's Notes tab."}</p>`}<p class="foot"></p></div>`;
}

const TABS=[["overview","Overview"],["read","Read"],["simulate","Simulate"],["code","Code"],["ask","Ask Claude"],["notes","Notes"],["related","Later work"]];
function viewPaper(id,tab){
  const p=getP(id),s=st(id),status=s.status||"todo",L=links(p);
  return `<div style="${trackVars(p)}"><header class="band${tab==="overview"?"":" slim"}"><div class="in">
<div><p class="meta">${p.custom?"Added by you":esc(TRACKS[p.tr])}${p.y?" · "+esc(p.y):""}${p.lv?" · "+["","gentle","medium","dense"][p.lv]+" read":""}</p>
<h1>${esc(p.t)}</h1><p class="authors">${esc(p.a||"")}</p>
<div class="controls"><div class="seg" role="group" aria-label="Reading status">${["todo","reading","read"].map(k=>`<button data-status="${k}" aria-pressed="${status===k}">${statusLabel[k]}</button>`).join("")}</div>${pinBtn(id)}
${L.slice(0,2).map(([l,u])=>`<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join("")}
${p.custom?`<button class="btn sm" id="delpaper">Remove</button>`:""}</div></div>
<div class="art">${cover(p)}</div></div></header>
<nav class="tabs" aria-label="Paper sections"><div class="in">${TABS.map(([k,l])=>`<a href="#${esc(id)}${k==="overview"?"":"-"+k}" ${k===tab?'aria-current="page"':""}>${l}</a>`).join("")}</div></nav>
<div class="in body" id="tabbody">${tabHtml(p,tab)}</div><p class="foot in"></p></div>`;
}
function absOf(p){const s=st(p.id);return (typeof ABS!=="undefined"&&ABS[p.id])?{t:ABS[p.id],pg:1,src:"the authors' abstract, as listed on arXiv"}:s.abs?{t:s.abs,pg:s.absPg||1,src:"the abstract, from the PDF"}:null}
function overviewHtml(p){
  const eq=EQ[p.id],abs=absOf(p);
  return `<div class="ov"><div>
<p class="lead">${esc(p.tldr||"No summary yet. Open the Read tab and build a paper map, or ask Claude.")}</p>
${p.why?`<h3>Why it matters</h3><p>${esc(p.why)}</p>`:""}
${p.ideas&&p.ideas.length?`<h3>Key ideas</h3><ul class="ideas">${p.ideas.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`:""}
<h3>From the paper</h3>${abs?`<blockquote class="quote">${esc(abs.t)}</blockquote><p class="src"><span class="ok">✓ Exact text</span> · ${esc(abs.src)}${abs.src.includes("PDF")?" · page "+esc(abs.pg):""}</p>`:`<p class="meta" style="font-size:15px">Open the <a href="#${esc(p.id)}-read">Read tab</a> and the abstract appears here word for word, taken from the PDF.</p>`}
</div><div>
${eq?`<div class="eqcard"><h3 style="margin:0 0 4px">Key equation</h3><div class="eq" data-tex="${esc(eq[0])}">${esc(eq[0])}</div><p class="meta" style="margin:6px 0 0">${esc(eq[1])}</p></div>`:""}
${p.an?`<div class="analogy"><h3 style="margin:0 0 8px">The analogy</h3><p>${esc(p.an)}</p></div>`:""}
${p.terms&&p.terms.length?`<h3>Terms you'll meet</h3><dl class="terms">${p.terms.map(([t,d])=>`<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join("")}</dl>`:""}
<div class="controls" style="margin-top:26px"><a class="btn pri" href="#${esc(p.id)}-read">Read it</a><a class="btn" href="#${esc(p.id)}-simulate">Play with it</a></div>
</div></div>${paperMapHtml(p)}`;
}
let mapQuotes=[];
function paperMapHtml(p){
  const m=st(p.id).map;
  if(!m)return `<section class="pmap"><h2>Paper map</h2><p class="sub">Claude reads the paper's own text and lays out the problem, the key idea, the method, the results and the limits. Every quote is checked against the PDF and marked exact if it appears word for word; tap one to jump to it in the paper.</p>
${sample?`<button class="btn pri" id="buildmap">Build the paper map</button> <span class="meta" id="mapmsg"></span>`:`<p class="empty">Open Paper Lab in Claude to build a paper map.</p>`}</section>`;
  mapQuotes=[];
  const Q=x=>{if(!x||!x.q)return "";const i=mapQuotes.push(x)-1;return `<button class="q" data-quote="${i}">“${esc(x.q)}”<small class="${x.ok?"ok":""}">${x.ok?`✓ Exact · page ${esc(x.pg)}`:"≈ Not found word for word"}</small></button>`};
  const node=(t,body)=>`<div class="fnode"><h3><i></i>${t}</h3>${body}</div>`;
  const one=x=>x?`<p>${esc(x.summary)}</p>${Q(x.quote)}`:"";
  const nums=(m.results||[]).filter(r=>r.number);
  return `<section class="pmap"><h2>Paper map</h2>${m.oneLine?`<p class="lead" style="margin-top:10px">${esc(m.oneLine)}</p>`:""}
<div class="flow">${node("Problem",one(m.problem))}${node("Key idea",one(m.idea))}
${node("Method",`<ol>${(m.method||[]).map(s=>`<li>${esc(s.step)}${Q(s.quote)}</li>`).join("")}</ol>`)}
${node("Results",(m.results||[]).map(r=>`<p>${esc(r.claim)}</p>${Q(r.quote)}`).join(""))}
${node("Limits",(m.limits||[]).map(one).join(""))}</div>
${nums.length?`<div class="nums">${nums.map(r=>`<div class="num"><b>${esc(r.number)}</b><span>${esc(r.claim)}</span></div>`).join("")}</div>`:""}
${(m.equations||[]).length?`<div class="grid" style="margin-top:16px">${m.equations.map(e=>`<div class="eqcard"><div class="eq" data-tex="${esc(e.latex)}">${esc(e.latex)}</div><p class="meta" style="margin:6px 0 0">${esc(e.meaning)}</p></div>`).join("")}</div>`:""}
<p class="meta" style="margin-top:16px">Built by Claude from the text of the PDF on ${esc(new Date(m.ts).toLocaleDateString())}. Summaries are Claude's; quotes marked exact are the paper's own words.${sample?` <button class="btn sm" id="buildmap">Rebuild</button> <span id="mapmsg"></span>`:""}</p></section>`;
}
function tabHtml(p,tab){
  if(tab==="overview")return overviewHtml(p);
  if(tab==="simulate"){const k=simChoice[p.id]||p.sim||"mlp";return `<div class="controls" style="margin-bottom:18px"><label for="simsel">Simulation</label><select id="simsel" style="width:auto">${Object.entries(SIMS).map(([v,l])=>`<option value="${v}" ${v===k?"selected":""}>${l}</option>`).join("")}</select></div><div id="sim"></div>`}
  if(tab==="code"){const code=st(p.id).code??CODE[p.code||"blank"];return `<div class="simgrid"><div><textarea id="code-ta" class="editor" spellcheck="false" aria-label="Python code">${esc(code)}</textarea>
<div class="controls" style="margin-top:12px"><button class="btn pri" id="run">Run Python</button><button class="btn" id="resetcode">Reset to starter</button><span class="meta" id="pystat">Runs in your browser. The first run downloads about 10 MB.</span></div></div>
<div><h3 style="margin-bottom:10px">Output</h3><pre class="out" id="pyout">Press Run.</pre><canvas id="pyplot" height="220" style="margin-top:12px" aria-label="Plot output"></canvas><p class="meta">Call <code>plot(a, b, labels=[...])</code> to draw lines here. Your edits are saved with this paper.</p></div></div>`}
  if(tab==="read")return readerHtml(p);
  if(tab==="ask")return askHtml(p);
  if(tab==="notes"){const hl=st(p.id).hl||[];return `<div class="ov"><div><h3 style="margin-top:0">Your notes</h3><textarea id="notes-ta" class="note-ta" placeholder="${ready?"Questions, summaries in your own words, equations to re-derive…":"Loading your notes…"}" ${ready?"":"disabled"} aria-label="Notes">${esc(st(p.id).notes||"")}</textarea><p class="meta" id="notestat">${mode==="db"?"Saves as you type and syncs to your other devices.":"Saves as you type on this device."}</p></div>
<div><h3 style="margin-top:0">Highlights</h3>${hl.length?`<ul class="hlist">${hl.map((h,i)=>`<li>${esc(h.t)}<div class="meta" style="font-family:var(--sans)">Page ${esc(h.pg||"?")}</div><div class="acts"><a class="btn sm" href="#${esc(p.id)}-read" data-jump="${i}">Show in paper</a></div></li>`).join("")}</ul>`:`<p class="empty">Select text in the Read tab and choose Highlight.</p>`}</div></div>`}
  if(tab==="related")return relatedHtml(p);
  return "";
}
const MODES=[["Explain it with an everyday analogy, then say where the analogy breaks down.","New analogy"],["Explain the core idea step by step for someone with a CS degree but no ML background. Define every term you use.","Explain simply"],["Walk through the key equation or algorithm in this paper, symbol by symbol, with a tiny numeric example.","Key equation"],["Ask me 4 short questions to check I understood this paper. Put the answers at the end under 'Answers'.","Quiz me"],["What are the main limitations or criticisms of this paper, and what later work addressed them?","Limitations"],["What should I read before and after this paper, and why? Give real paper titles with years.","What next"]];
function askHtml(p){
  if(!sample)return `<p class="empty">The Claude tutor works when Paper Lab is open in Claude, on the web or in the mobile app. Everything else here works without it.</p>`;
  const c=chats[p.id]||[];
  return `<div style="max-width:860px"><div class="chips" style="margin-bottom:16px">${MODES.map(([q,l],i)=>`<button class="btn sm" data-mode="${i}">${l}</button>`).join("")}</div>
<div class="chat" id="chat">${c.map((m,i)=>msgHtml(m,i)).join("")||`<p class="empty">Ask anything about this paper, or paste a confusing passage below. Faster still: select text in the Read tab.</p>`}</div>
<form id="askform" style="display:grid;gap:8px;margin-top:16px">
<textarea id="passage" rows="3" placeholder="Optional: paste a passage, equation or figure caption">${esc(drafts["passage_"+p.id]||"")}</textarea>
<div class="controls"><input id="askq" type="text" placeholder="Your question" value="${esc(drafts["askq_"+p.id]||"")}" style="flex:1 1 240px" aria-label="Your question"><button class="btn pri" id="asksend">Ask</button>${c.length?`<button class="btn" type="button" id="askclear">New conversation</button>`:""}</div></form></div>`;
}
function msgHtml(m,i){
  if(m.role==="user")return `<div class="msg me">${esc(m.show||m.content)}</div>`;
  const src=(m.src||[]).filter(x=>/^https?:\/\//i.test(x.url));
  return `<div class="msg" data-i="${i}"><div class="mdbody">${md(m.content)}</div>${src.length?`<div class="srcs"><span class="meta">Sources from the web</span>${src.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}<span>${esc((x.url.match(/^https?:\/\/([^/]+)/i)||[])[1]||"")}</span></a>`).join("")}</div>`:""}<div class="acts"><button class="btn sm" data-savemsg="${i}">Save to notes</button></div></div>`;
}

/* ---------------- Wiring after render ---------------- */
const simChoice={};
function after(){
  const app=$("#app");
  app.querySelectorAll("[data-pin]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();const id=b.dataset.pin;if(save(id,{pinned:!st(id).pinned},0)){toast(st(id).pinned?"Pinned":"Unpinned");softRender(true)}});
  if(cur.view==="library"){
    app.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{libFilter=b.dataset.filter;render()});
    const q=$("#libq");q.oninput=()=>{drafts.libq=q.value;const pos=q.selectionStart;render();const n=$("#libq");n.focus();n.setSelectionRange(pos,pos)};
    $("#addq").oninput=e=>drafts.addq=e.target.value;
    $("#addform").onsubmit=e=>{e.preventDefault();addPaper()};
  }
  if(cur.view==="path"){wireLatest();wireMapV();document.querySelectorAll("[data-mapwide]").forEach(b=>b.onclick=()=>{localStorage.setItem("pl_mapmode",b.dataset.mapwide==="1"?"w":"v");mapSel.id=null;mapSel.lane=null;const y=scrollY;render();scrollTo(0,y)});
    if(!mapMQ){mapMQ=matchMedia("(max-width:760px)");mapMQ.addEventListener("change",()=>{if(cur.view==="path"){const y=scrollY;render();scrollTo(0,y)}})}document.querySelectorAll("[data-role]").forEach(b=>b.onclick=()=>{drafts.role=b.dataset.role;const y=scrollY;render();scrollTo(0,y)});const sc=document.querySelector(".mapwrap .scroll"),mh=$("#maphint");if(sc&&mh){const f=()=>{mh.hidden=sc.scrollWidth<=sc.clientWidth+4||sc.scrollLeft+sc.clientWidth>=sc.scrollWidth-20};f();sc.onscroll=f}}
  if(cur.view==="notes"){const q=$("#noteq");q.oninput=()=>{drafts.noteq=q.value;const pos=q.selectionStart;render();const n=$("#noteq");n.focus();n.setSelectionRange(pos,pos)}}
  if(cur.view==="cases"||cur.view==="case"){wireCases();return}
  if(cur.view!=="paper")return;
  const p=getP(cur.id);
  app.querySelectorAll("[data-status]").forEach(b=>b.onclick=()=>{if(save(p.id,{status:b.dataset.status},0)){app.querySelectorAll("[data-status]").forEach(x=>x.setAttribute("aria-pressed",x===b));toast("Marked "+statusLabel[b.dataset.status].toLowerCase())}});
  const del=$("#delpaper");if(del)del.onclick=()=>{if(del.dataset.sure){remove(p.id);location.hash="library"}else{del.dataset.sure=1;del.textContent="Tap again to remove"}};
  if(cur.tab==="overview"){const b=$("#buildmap");if(b)b.onclick=()=>buildMap(p,b);wireQuotes(p)}
  if(cur.tab==="simulate"){const sel=$("#simsel");const mount=()=>{if(cleanup)cleanup();cleanup=SIM[sel.value]($("#sim"))};sel.onchange=()=>{simChoice[p.id]=sel.value;mount()};mount()}
  if(cur.tab==="code")wireCode(p);
  if(cur.tab==="notes"){wireNotes(p);app.querySelectorAll("[data-jump]").forEach(a=>a.onclick=()=>{const h=(st(p.id).hl||[])[+a.dataset.jump];if(h){pendingJump={pid:p.id,q:h.t};setReadMode("text")}})}
  if(cur.tab==="ask"&&sample)wireAsk(p);
  if(cur.tab==="read")wireReader(p);
  if(cur.tab==="related")wireRelated(p);
  renderMath(app);
}
function wireQuotes(p){
  document.querySelectorAll("[data-quote]").forEach(b=>b.onclick=()=>{const x=mapQuotes[+b.dataset.quote];if(!x)return;pendingJump={pid:p.id,q:x.q};setReadMode("text");location.hash=p.id+"-read"});
}
