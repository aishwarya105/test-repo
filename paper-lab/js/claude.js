/* ---------------- Claude: tutor ---------------- */
function context(p,search){
  const notes=search?"":(st(p.id).notes||"").slice(0,2000);
  return `You are a patient, precise tutor helping a reader who has a computer science degree and is new to AI research read papers. Be concrete, use small examples, explain simply before adding detail, keep answers under about 350 words unless asked for more, and use short headings or bullet lists where they help. Use plain text with **bold** and \`code\` only; write equations in plain text. If you are not sure about a detail of the paper, say so.

Paper: "${p.t}"${p.a?` by ${p.a}`:""}${p.y?` (${p.y})`:""}${p.arxiv?`, arXiv ${p.arxiv}`:""}.
Summary: ${p.tldr||"(none yet)"}
${notes?`The reader's notes so far:\n${notes}\n`:""}${search?"You can search the web. Search when it helps: to explain a term, method, dataset or earlier paper the passage relies on, or to say what later work found. Say briefly what you found and from where. Don't search for things you already know well.\n":""}`;
}
let askAbort=null;
function wireAsk(p){
  const form=$("#askform"),q=$("#askq"),pa=$("#passage");
  q.oninput=()=>drafts["askq_"+p.id]=q.value;const sw=$("#askweb");if(sw)sw.onchange=()=>drafts.askweb=sw.checked;if(pa)pa.oninput=()=>drafts["passage_"+p.id]=pa.value;
  form.onsubmit=e=>{e.preventDefault();const text=q.value.trim(),pass=pa?pa.value.trim():"";if(!text&&!pass)return;
    const full=(pass?`Passage from the paper:\n"""${pass}"""\n\n`:"")+(text||"What does this passage mean? Explain it simply, then with an analogy.");
    const sw=$("#askweb");ask(p,full,(pass?"[passage] ":"")+(text||"What does this passage mean?"),{search:!!(sw&&sw.checked)});q.value="";if(pa)pa.value="";drafts["askq_"+p.id]="";drafts["passage_"+p.id]=""};
  document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{const [q_,l]=MODES[+b.dataset.mode];ask(p,q_,l)});
  const c=$("#askclear");if(c)c.onclick=()=>{chats[p.id]=[];render()};
  wireSaveMsg(p);
}
function wireSaveMsg(p){
  document.querySelectorAll("[data-savemsg]").forEach(b=>b.onclick=()=>{
    const m=(chats[p.id]||[])[+b.dataset.savemsg];if(!m)return;
    const add=`--- From the tutor, ${new Date().toLocaleDateString()} ---\n${m.content.trim()}\n${(m.src||[]).length?"Sources:\n"+m.src.map(x=>`- ${x.title}: ${x.url}`).join("\n")+"\n":""}`;
    if(appendNote(p,add)){b.textContent="Saved";b.disabled=true;toast("Added to this paper's notes")}
  });
}
async function ask(p,question,show,o){
  const search=!!(o&&o.search&&canSearch);
  if(!sample){toast("The tutor works when Paper Lab is open in Claude");return}
  if(askAbort)askAbort.abort();
  const c=chats[p.id]=chats[p.id]||[];
  c.push({role:"user",content:question,show});
  const msgs=c.map((m,i)=>({role:m.role,content:i===0?context(p,search)+"\nQuestion: "+m.content:m.content}));
  const chat=$("#chat");if(!chat)return;if(c.length===1)chat.innerHTML="";
  chat.insertAdjacentHTML("beforeend",`<div class="msg me">${esc(show)}</div><div class="msg" id="pending"><div class="mdbody">${search?"Thinking, and searching the web if it helps…":"Thinking…"}</div></div>`);
  const pend=$("#pending .mdbody");pend.scrollIntoView({block:"nearest",behavior:"smooth"});
  const send=$("#asksend");if(send)send.disabled=true;
  askAbort=new AbortController();
  try{
    const r=await sample(msgs,{cache:false,modelTier:"default",webSearch:search||undefined,...(o&&o.images&&!search?{images:o.images}:{}),signal:askAbort.signal,onText:({text})=>{if(text&&pend.isConnected)pend.innerHTML=md(text)}});
    const src=(r.sources||[]).filter(x=>x&&/^https?:\/\//i.test(String(x.url))).map(x=>({url:String(x.url).slice(0,500),title:String(x.title||x.url).slice(0,200)}));
    const seen=new Set();c.push({role:"assistant",content:r.text||"",src:src.filter(x=>!seen.has(x.url)&&seen.add(x.url)).slice(0,8)});
  }catch(e){
    c.pop();
    const msg=e&&e.code==="rate_limited"?"Claude is busy right now. Wait a minute and try again.":e&&e.code==="not_granted"?"Claude access wasn't allowed for this page.":e&&e.name==="AbortError"?"Stopped.":"Something went wrong asking Claude. Try again.";
    if(pend.isConnected){pend.textContent=msg;pend.parentElement.removeAttribute("id")}
    if(send)send.disabled=false;return;
  }
  if(cur.view==="paper"&&cur.id===p.id&&cur.tab==="ask"){rerenderKeep();return}
  const pd=$("#pending");if(pd){pd.outerHTML=msgHtml(c[c.length-1],c.length-1);wireSaveMsg(p)}
  if(send)send.disabled=false;
}

/* ---------------- Claude: add paper ---------------- */
function arxivOf(u){const m=String(u||"").match(/(\d{4}\.\d{4,5})/);return m?m[1]:""}
function newId(){return "c"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
async function addPaper(){
  const inp=$("#addq"),msg=$("#addmsg"),btn=$("#addbtn"),q=inp.value.trim();if(!q)return;
  if(!ready){toast("Still loading your library");return}
  const ax=arxivOf(q);
  if(!sample){
    if(!ax){msg.textContent="Without Claude, paste an arXiv link or ID (like 1706.03762).";return}
    const id=newId();save(id,{pinned:true,status:"todo",custom:{t:"arXiv "+ax,arxiv:ax,url:"https://arxiv.org/abs/"+ax,y:"",a:"",tldr:""}},0);drafts.addq="";location.hash=id;return;
  }
  btn.disabled=true;msg.textContent=canSearch?"Claude is looking it up…":"Claude is filling in details from memory…";
  try{
    const v=await sample.json(`Identify this research paper: ${JSON.stringify(q)}. ${ax?`It is arXiv ${ax}.`:""}
Return JSON only with keys: "title", "authors" (short, e.g. "Rafailov et al."), "year" (number), "arxiv" (ID like 2305.18290, or ""), "url" (https link to the paper), "tldr" (3 plain sentences for a CS graduate new to ML), "why" (2 sentences on why it matters), "analogy" (an everyday analogy for the core idea, 2-3 sentences), "ideas" (array of 3 short key ideas), "terms" (array of 3 [term, one-line definition] pairs). If you cannot identify a real paper, return {"error":"not found"}.`,{webSearch:canSearch,modelTier:"default"});
    if(!v||v.error||!v.title)throw {code:"nf"};
    const S=(x,n)=>String(x??"").slice(0,n);
    const arx=arxivOf(v.arxiv)||ax;
    const custom={t:S(v.title,300),a:S(v.authors,200),y:Number(v.year)||"",arxiv:arx,url:safeUrl(S(v.url,500))||(arx?"https://arxiv.org/abs/"+arx:""),tldr:S(v.tldr,1200),why:S(v.why,800),an:S(v.analogy,900),
      ideas:Array.isArray(v.ideas)?v.ideas.slice(0,5).map(x=>S(x,300)):[],terms:Array.isArray(v.terms)?v.terms.slice(0,5).filter(Array.isArray).map(x=>[S(x[0],80),S(x[1],300)]):[],b:[]};
    const id=newId();save(id,{pinned:true,status:"todo",custom},0);drafts.addq="";location.hash=id;
  }catch(e){msg.textContent=e&&e.code==="nf"?"Couldn't identify that paper. Try the exact title or an arXiv link.":e&&e.code==="rate_limited"?"Claude is busy, try again in a minute.":"Something went wrong. Try again."}
  btn.disabled=false;
}

function folItems(p){
  return (FOL[p.id]||[]).map(f=>{
    if(f[1]&&f[1][0]==="@"){const q=BY[f[1].slice(1)];return q?{rel:f[0],title:q.t,year:q.y,internal:q.id,why:q.tldr.split(/(?<=\.)\s/)[0]}:null}
    const ref=f[3]||"";return {rel:f[0],title:f[1],year:f[2],arxiv:/^\d{4}\.\d{4,5}$/.test(ref)?ref:"",url:/^https:\/\//.test(ref)?ref:"",why:f[4]||""};
  }).filter(Boolean);
}
const itemLink=f=>f.internal?"#"+f.internal:f.arxiv?"https://arxiv.org/abs/"+f.arxiv:safeUrl(f.url)||"https://scholar.google.com/scholar?q="+encodeURIComponent(f.title);
const findCustom=title=>{const t=String(title).toLowerCase().trim();const e=Object.entries(U).find(([k,v])=>v&&v.custom&&String(v.custom.t).toLowerCase().trim()===t);return e?e[0]:null};
function pinPaper(f,from){
  const have=findCustom(f.title);if(have){if(!st(have).pinned)save(have,{pinned:true},0);return have}
  const id=newId(),ax=f.arxiv||arxivOf(f.url);
  if(!save(id,{pinned:true,status:"todo",custom:{t:String(f.title).slice(0,300),y:f.year||"",url:f.url||(ax?"https://arxiv.org/abs/"+ax:""),arxiv:ax,tldr:String(f.why||"").slice(0,600),a:"",b:from&&getP(from)?[from]:[]}},0))return null;
  return id;
}
function itemRow(f,attr){
  const internal=f.internal,have=!internal&&findCustom(f.title),href=itemLink(f),ext=!internal;
  const act=internal?`<a class="btn sm" href="#${esc(internal)}">In your path</a>`:have?`<a class="btn sm" href="#${esc(have)}">Open</a>`:`<button class="btn sm" ${attr}>Pin</button>`;
  return `<li class="row"><div class="main">${f.rel&&REL[f.rel]?`<span class="pill ${f.rel==="challenges"?"hot":""}">${esc(REL[f.rel])}</span> `:f.area?`<span class="pill">${esc(f.area)}</span> `:""}<a class="t" href="${esc(href)}" ${ext?'target="_blank" rel="noopener"':""}>${esc(f.title)}</a>
<div class="meta">${esc(f.date||f.year||"")}${f.arxiv?" · arXiv "+esc(f.arxiv):""}${!internal&&!f.arxiv&&!safeUrl(f.url)?" · opens a search":""}</div>${f.why?`<div style="margin-top:4px;font-size:15px">${esc(f.why)}</div>`:""}${f.bg&&BY[f.bg]?`<div class="meta" style="margin-top:4px">Background: <a href="#${esc(f.bg)}">${esc(BY[f.bg].s)}</a></div>`:""}</div>${act}</li>`;
}
let folFilter="all";
function relatedHtml(p){
  const items=folItems(p),rels=[...new Set(items.map(f=>f.rel))];
  if(folFilter!=="all"&&!rels.includes(folFilter))folFilter="all";
  const shown=items.filter(f=>folFilter==="all"||f.rel===folFilter);
  const built=(p.b||[]).map(getP).filter(Boolean),led=P.filter(q=>q.b.includes(p.id));
  const found=st(p.id).found||[];
  return `<div style="max-width:900px">
<h2 style="margin-bottom:6px">Later work worth reading</h2>
<p class="meta" style="margin:0 0 12px">${items.length?"Papers that improved on this one, challenged or refuted it, explained it or replaced it. Curated, with 2026 papers for the newest topics; use “Find newer work” below for the latest.":"No curated list for papers you added. Use “Find newer work” below."}</p>
${rels.length>1?`<div class="seg" role="group" aria-label="Filter by relation" style="margin-bottom:12px;flex-wrap:wrap">${[["all","All"]].concat(rels.map(r=>[r,REL[r]])).map(([k,l])=>`<button data-folf="${k}" aria-pressed="${folFilter===k}">${esc(l)}</button>`).join("")}</div>`:""}
${shown.length?`<ul class="list">${shown.map(f=>itemRow(f,`data-folpin="${items.indexOf(f)}"`)).join("")}</ul>`:""}
<h2 style="margin:28px 0 6px">Find newer work</h2>
${sample?`<p class="meta" style="margin:0 0 10px">${canSearch?"Claude searches the web for recent improvements, refutations and follow-ups.":"Claude suggests from memory, so check each link."} Pin one to add it to your library.</p><button class="btn pri" id="findrel">${found.length?"Search again":"Find newer work"}</button>`:`<p class="empty">Open Paper Lab in Claude to search for newer work.</p>`}
<div id="relout" style="margin-top:12px">${found.length?`<ul class="list">${found.map((f,i)=>itemRow(f,`data-addfound="${i}"`)).join("")}</ul>`:""}</div>
${built.length||led.length?`<h2 style="margin:28px 0 6px">In this path</h2>`:""}
${built.length?`<h3 style="margin:12px 0 8px">Builds on</h3><ul class="list">${built.map(q=>rowHtml(q)).join("")}</ul>`:""}
${led.length?`<h3 style="margin:16px 0 8px">Led to</h3><ul class="list">${led.map(q=>rowHtml(q)).join("")}</ul>`:""}
</div>`;
}
function wireRelated(p){
  document.querySelectorAll("[data-folf]").forEach(b=>b.onclick=()=>{folFilter=b.dataset.folf;rerenderKeep()});
  document.querySelectorAll("[data-folpin]").forEach(b=>b.onclick=()=>{const f=folItems(p)[+b.dataset.folpin];if(f&&pinPaper(f,p.id)){toast("Pinned and added to your library");rerenderKeep()}});
  document.querySelectorAll("[data-addfound]").forEach(b=>b.onclick=()=>{const f=(st(p.id).found||[])[+b.dataset.addfound];if(f&&pinPaper(f,p.id)){toast("Pinned and added to your library");rerenderKeep()}});
  const b=$("#findrel");if(b)b.onclick=()=>findRelated(p,b);
}
function rerenderKeep(){const y=scrollY;render();scrollTo(0,y)}
async function findRelated(p,btn){
  btn.disabled=true;btn.textContent="Searching…";
  const known=[...new Set(allPapers().map(x=>x.t).concat(folItems(p).map(f=>f.title)))].join("; ");
  try{
    const v=await sample.json(`The reader is studying the paper "${p.t}"${p.y?` (${p.y})`:""}. Find the most important later work on it, published after it, favouring the last two or three years where such work exists: papers that substantially improved it, replaced it, refuted or challenged its claims, failed to replicate it, or explained why it works. Do not include papers the reader already has: ${known}.
Return JSON only: an array of up to 8 objects with keys "title" (exact title), "year" (number), "url" (https link, the arXiv abstract page if there is one), "relation" (one of "improves", "challenges", "extends", "explains", "replaces"), "why" (one sentence on what it changed about the original).`,{webSearch:canSearch,modelTier:"default"});
    const arr=(Array.isArray(v)?v:(v&&(v.papers||v.items))||[]).filter(x=>x&&typeof x.title==="string").slice(0,8).map(x=>({title:String(x.title).slice(0,300),year:Number(x.year)||"",url:safeUrl(String(x.url||"")),arxiv:arxivOf(x.url),rel:REL[x.relation]?String(x.relation):"extends",why:String(x.why||"").slice(0,400)}));
    save(p.id,{found:arr},0);
    if(cur.id===p.id&&cur.tab==="related")rerenderKeep();
  }catch(e){const o=$("#relout");if(o)o.innerHTML=`<p class="empty">${e&&e.code==="rate_limited"?"Claude is busy, try again in a minute.":"Couldn't search right now. Try again."}</p>`;btn.disabled=false;btn.textContent="Find newer work"}
}
/* Latest advances feed (Path page) */
function latestHtml(){
  const feed=st("feed"),items=feed.items||[];
  const recent=P.filter(p=>p.y>=2024).sort((a,b)=>b.y-a.y);
  return `<section class="sec"><h2 style="margin-bottom:6px">Latest advances</h2>
<p class="meta" style="margin:0 0 12px;max-width:70ch">The path runs to late 2026. ${sample?"Ask Claude to search the web for the notable papers of the last few months; each comes with the background paper to read first.":"Open Paper Lab in Claude to search the web for the newest papers."}</p>
${sample?`<div class="controls" style="margin-bottom:12px"><button class="btn pri" id="latest">${items.length?"Check again":"Find the latest papers"}</button>${feed.at?`<span class="meta">Last checked ${esc(new Date(feed.at).toLocaleDateString())}</span>`:""}</div>`:""}
<div id="latestout">${items.length?`<ul class="list">${items.map((f,i)=>itemRow(f,`data-latestpin="${i}"`)).join("")}</ul>`:`<h3 style="margin:4px 0 8px">Newest in the path</h3><ul class="list">${recent.map(p=>rowHtml(p,`<div class="meta" style="margin-top:4px">${esc(p.tldr.split(/(?<=\.)\s/)[0])}</div>`)).join("")}</ul>`}</div></section>`;
}
function wireLatest(){
  document.querySelectorAll("[data-latestpin]").forEach(b=>b.onclick=()=>{const f=(st("feed").items||[])[+b.dataset.latestpin];if(f&&pinPaper(f,f.bg)){toast("Pinned and added to your library");rerenderKeep()}});
  const b=$("#latest");if(!b)return;
  b.onclick=async()=>{
    if(!ready){toast("Still loading your library");return}
    b.disabled=true;b.textContent="Searching…";
    const today=new Date().toLocaleDateString("en-CA");
    try{
      const v=await sample.json(`Today's date is ${today}. Search the web for the most important new AI research papers and technical reports from about the last three months: the ones a newcomer to AI research should know about. Prefer work with real impact or wide discussion over minor results, and cover a range of areas.
Return JSON only: an array of up to 8 objects with keys "title" (exact title), "date" ("YYYY-MM"), "url" (https link, ideally the arXiv abstract page), "area" (one of "Language models", "Reasoning & agents", "Alignment & safety", "Interpretability", "Vision & generative", "Efficiency", "Other"), "why" (one or two plain sentences on what is new), "builds_on" (the id of the closest background paper from this list, or ""): ${P.map(p=>p.id+" = "+p.s).join(", ")}.`,{webSearch:canSearch,modelTier:"default"});
      const arr=(Array.isArray(v)?v:(v&&(v.papers||v.items))||[]).filter(x=>x&&typeof x.title==="string").slice(0,8).map(x=>({title:String(x.title).slice(0,300),date:String(x.date||"").slice(0,10),url:safeUrl(String(x.url||"")),arxiv:arxivOf(x.url),area:String(x.area||"").slice(0,40),why:String(x.why||"").slice(0,500),bg:BY[x.builds_on]?String(x.builds_on):""}));
      save("feed",{items:arr,at:Date.now()},0);
      if(cur.view==="path")rerenderKeep();
    }catch(e){toast(e&&e.code==="rate_limited"?"Claude is busy, try again in a minute.":"Couldn't search right now. Try again.");b.disabled=false;b.textContent="Find the latest papers"}
  };
}

