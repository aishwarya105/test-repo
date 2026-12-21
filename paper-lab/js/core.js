/* ---------------- Helpers ---------------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=u=>/^https:\/\//i.test(u||"")?u:"";
const cssCache={};let probe;
const cssv=n=>{const k=n+(document.documentElement.dataset.theme||"")+matchMedia("(prefers-color-scheme: dark)").matches;if(cssCache[k])return cssCache[k];
  if(!probe){probe=document.createElement("i");probe.style.display="none";document.body.appendChild(probe)}
  probe.style.color="var("+n+")";return cssCache[k]=getComputedStyle(probe).color||"#1240e0"};
let toastT;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),2600)}
function md(src){
  let s=esc(src);const blocks=[];
  s=s.replace(/```[^\n]*\n?([\s\S]*?)(```|$)/g,(m,c)=>{blocks.push(c);return "\u0001"+(blocks.length-1)+"\u0001"});
  s=s.replace(/`([^`\n]+)`/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<b>$1</b>");
  const out=[];let list=null,para=[];
  const flush=()=>{if(para.length){out.push("<p>"+para.join("<br>")+"</p>");para=[]}if(list){out.push("<ul>"+list.join("")+"</ul>");list=null}};
  for(const line of s.split("\n")){
    const t=line.trim();
    if(!t){flush();continue}
    if(/^\u0001\d+\u0001$/.test(t)){flush();out.push(t);continue}
    let m;
    if(m=t.match(/^#{1,4}\s+(.*)/)){flush();out.push("<h4>"+m[1]+"</h4>");continue}
    if(m=t.match(/^([-*•]|\d+[.)])\s+(.*)/)){if(para.length){out.push("<p>"+para.join("<br>")+"</p>");para=[]}(list=list||[]).push("<li>"+m[2]+"</li>");continue}
    if(list){out.push("<ul>"+list.join("")+"</ul>");list=null}
    para.push(t);
  }
  flush();
  return out.join("").replace(/\u0001(\d+)\u0001/g,(m,i)=>"<pre><code>"+blocks[+i]+"</code></pre>");
}
const links=p=>{
  if(p.arxiv)return [["arXiv page","https://arxiv.org/abs/"+p.arxiv],["PDF","https://arxiv.org/pdf/"+p.arxiv],["HTML (phone-friendly)","https://arxiv.org/html/"+p.arxiv]];
  const u=safeUrl(p.url);return u?[["Open paper",u]]:[];
};

/* ---------------- State & storage ---------------- */
const LS="paperlab.v1";
let U={};               // pid -> {pinned,status,notes,code,custom,ts}
let ready=false,mode="local",db=null,uid=null,sample=null,canSearch=false;
const drafts={};        // unsent text: ask box, passage, add box
const chats={};         // pid -> [{role,content}]
try{U=JSON.parse(localStorage.getItem(LS)||"{}")||{}}catch(e){U={}}
const allPapers=()=>P.concat(Object.entries(U).filter(([k,v])=>v&&v.custom).map(([k,v])=>({...v.custom,id:k,custom:true})));
const getP=id=>BY[id]||(U[id]&&U[id].custom?{...U[id].custom,id,custom:true}:null);
const st=id=>U[id]||{};
const timers={},chain={};
function persistLocal(){try{localStorage.setItem(LS,JSON.stringify(U))}catch(e){}}
function save(id,patch,delay=500){
  if(!ready){toast("Still loading your library, try again in a moment");return false}
  U[id]={...(U[id]||{}),...patch,ts:Date.now()};persistLocal();
  if(mode!=="db")return true;
  clearTimeout(timers[id]);
  timers[id]=setTimeout(()=>{
    const data=JSON.parse(JSON.stringify(U[id]));
    chain[id]=(chain[id]||Promise.resolve()).then(()=>db.doc("data/users/"+uid+"/"+id).set(data)).then(()=>setSync("Synced across your devices")).catch(e=>{setSync("Sync failed, saved on this device");console.warn(e)});
  },delay);
  return true;
}
function remove(id){
  if(!ready)return;delete U[id];persistLocal();
  if(mode==="db")(chain[id]||Promise.resolve()).then(()=>db.doc("data/users/"+uid+"/"+id).delete()).catch(e=>console.warn(e));
}
function setSync(t){$("#sync").textContent=t}

async function initDb(){
  let done=false;
  const fallback=setTimeout(()=>{if(!done){done=true;ready=true;mode="local";setSync("Saved on this device only");render()}},10000);
  try{
    const [d,u]=await Promise.all([claude.use("db"),claude.use("user")]);
    if(!d||!u)throw new Error("no db");
    const id=await u.id();if(!id)throw new Error("no id");
    db=d;uid=id;
    db.collection("data/users/"+uid).onSnapshot(snap=>{
      if(snap.metadata&&snap.metadata.fromCache&&!snap.docs.length&&!ready)return;
      const remote={};snap.docs.forEach(x=>{remote[x.id]=JSON.parse(JSON.stringify(x.data()))});
      if(!ready){
        // first answer: carry over anything saved on this device that the cloud lacks
        const local=U;U=remote;
        for(const [k,v] of Object.entries(local)){if(!remote[k]||(v.ts||0)>(remote[k].ts||0)){U[k]=v;db.doc("data/users/"+uid+"/"+k).set(JSON.parse(JSON.stringify(v))).catch(()=>{})}}
      }else{
        for(const [k,v] of Object.entries(remote)){if(!U[k]||(v.ts||0)>=(U[k].ts||0))U[k]=v}
        for(const k of Object.keys(U))if(!remote[k]&&!timers[k])delete U[k];
      }
      persistLocal();
      if(!done){done=true;clearTimeout(fallback)}
      const first=!ready;ready=true;mode="db";setSync("Synced across your devices");
      softRender(first);
    },err=>{console.warn(err);if(!done){done=true;clearTimeout(fallback);ready=true;mode="local";setSync("Saved on this device only");render()}});
  }catch(e){if(!done){done=true;clearTimeout(fallback);ready=true;mode="local";setSync("Saved on this device only");render()}}
}
async function initSample(){
  claude.use("assets").then(a=>{assets=a;if(cur.view==="paper"&&cur.tab==="read"&&!R&&!st(cur.id).pdf)rerenderKeep()}).catch(()=>{});
  try{sample=await claude.use("sample");if(sample&&sample.limits){const l=await sample.limits();canSearch=!!(l&&l.webSearch)}}catch(e){sample=null}
  document.querySelectorAll(".needsearch").forEach(e=>e.hidden=!canSearch);
  if(cur.view==="path"||(cur.view==="paper"&&(cur.tab==="ask"||cur.tab==="related")))rerenderKeep();
}

function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("Couldn't load "+src));document.head.appendChild(s)})}

/* ---------------- Routing ---------------- */
let cur={view:"path"},cleanup=null;
function parse(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(!h||h==="path")return{view:"path"};
  if(h==="library"||h==="notes"||h==="cases")return{view:h};
  const cm=h.match(/^case\/([a-z0-9]+)$/i);if(cm)return{view:"case",id:cm[1]};
  const m=h.match(/^([a-z0-9]+)(?:-([a-z]+))?$/i);
  if(m&&getP(m[1]))return{view:"paper",id:m[1],tab:m[2]||"overview"};
  return{view:"path"};
}
function render(){
  if(cleanup){cleanup();cleanup=null}
  cur=parse();
  document.querySelectorAll(".top nav a").forEach(a=>{a.toggleAttribute("aria-current",a.getAttribute("href")==="#"+(cur.view==="case"?"cases":cur.view))});
  const app=$("#app");
  if(cur.view==="path")app.innerHTML=viewPath();
  else if(cur.view==="library")app.innerHTML=viewLibrary();
  else if(cur.view==="notes")app.innerHTML=viewNotes();
  else if(cur.view==="cases")app.innerHTML=viewCases();
  else if(cur.view==="case")app.innerHTML=viewCase(cur.id);
  else app.innerHTML=viewPaper(cur.id,cur.tab);
  after();
}
function softRender(first){
  // keep an in-progress note or code editor untouched
  const a=document.activeElement;
  if(!first&&a&&(a.id==="notes-ta"||a.id==="code-ta"||a.id==="askq"||a.id==="passage"||a.id==="addq"||a.id==="libq"||a.id==="caseq"))return;
  if(!first&&cur.view==="paper"&&cur.tab==="code")return;
  if(!first&&cur.view==="paper"&&(cur.tab==="simulate"||cur.tab==="read"))return;
  const y=scrollY;render();scrollTo(0,y);
}
addEventListener("hashchange",()=>{render();scrollTo(0,0)});

