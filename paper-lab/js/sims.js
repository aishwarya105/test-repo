/* ---------------- Simulations ---------------- */
function sizeCanvas(cv,h){const w=cv.clientWidth||600,d=devicePixelRatio||1;cv.width=w*d;cv.height=h*d;cv.style.height=h+"px";const g=cv.getContext("2d");g.setTransform(d,0,0,d,0,0);return [g,w,h]}
function loop(step){let id,on=true;const f=()=>{if(!on)return;step();id=requestAnimationFrame(f)};id=requestAnimationFrame(f);return()=>{on=false;cancelAnimationFrame(id)}}
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
function rgb(h){const m=String(h).match(/rgba?\(([^)]+)\)/);if(m)return m[1].split(/[ ,]+/).slice(0,3).map(Number);h=h.replace("#","");if(h.length===3)h=h.split("").map(c=>c+c).join("");const n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255]}
function mix(a,b,t){return a.map((v,i)=>Math.round(v+(b[i]-v)*t))}

const SIM={};
/* Optimiser race on the Rosenbrock valley */
SIM.gd=el=>{
  el.innerHTML=`<div class="simgrid"><div><canvas id="gdc" aria-label="Loss surface; tap to choose a starting point"></canvas></div><div>
<h3>Optimiser race</h3><p class="meta" style="font-size:15px">A banana-shaped valley with its lowest point at the cross. Tap the map to choose a start, then watch three optimisers race down. Plain gradient descent zig-zags across the steep walls; momentum and Adam follow the valley floor.</p>
<div class="controls" style="margin:10px 0"><label>Learning rate <input type="range" id="gdlr" min="-3" max="-0.7" step="0.05" value="-2"></label><span class="readout" id="gdlrv"></span></div>
<div class="controls"><button class="btn pri" id="gdgo">Run</button><button class="btn" id="gdreset">Reset</button></div>
<div class="readout" id="gdout" style="margin-top:12px"></div></div></div>`;
  const cv=el.querySelector("#gdc");let [g,w,h]=sizeCanvas(cv,360);
  const f=(x,y)=>(1-x)**2+5*(y-x*x)**2,gr=(x,y)=>[-2*(1-x)-20*x*(y-x*x),10*(y-x*x)];
  const X0=-2,X1=2,Y0=-1,Y1=3;const toPx=(x,y)=>[(x-X0)/(X1-X0)*w,(1-(y-Y0)/(Y1-Y0))*h];
  let bg;function paintBg(){const img=g.createImageData(Math.ceil(w),Math.ceil(h));const a=rgb(cssv("--zone")),b=rgb(cssv("--cob"));const d=devicePixelRatio||1;
    const off=document.createElement("canvas");off.width=Math.ceil(w);off.height=Math.ceil(h);const og=off.getContext("2d");
    for(let j=0;j<off.height;j++)for(let i=0;i<off.width;i++){const x=X0+i/off.width*(X1-X0),y=Y1-j/off.height*(Y1-Y0);const v=Math.log10(f(x,y)+0.01);const t=Math.max(0,Math.min(1,(v+2)/4.3));
      const band=Math.abs((v*4)%1)<0.06?0.12:0;const c=mix(b,a,Math.min(1,t+band));const k=(j*off.width+i)*4;img.data[k]=c[0];img.data[k+1]=c[1];img.data[k+2]=c[2];img.data[k+3]=255}
    og.putImageData(img,0,0);bg=off}
  paintBg();
  const opts=[["Gradient descent",cssv("--hot")],["Momentum","#0f9d8a"],["Adam",cssv("--ink")]];
  let start=[-1.5,2.2],runs=null,step=0,running=false;
  const lrIn=el.querySelector("#gdlr"),lrv=el.querySelector("#gdlrv"),out=el.querySelector("#gdout");
  const lr=()=>10**+lrIn.value;lrIn.oninput=()=>{lrv.textContent=lr().toFixed(4);reset()};lrv.textContent=lr().toFixed(4);
  function reset(){runs=opts.map(()=>({p:[...start],m:[0,0],v:[0,0],path:[[...start]],dead:false}));step=0;draw()}
  function tick(){
    step++;const a=lr();
    runs.forEach((r,k)=>{if(r.dead)return;const [gx,gy]=gr(...r.p);let dx,dy;
      if(k===0){dx=a*gx;dy=a*gy}
      else if(k===1){r.m=[0.9*r.m[0]+gx,0.9*r.m[1]+gy];dx=a*r.m[0];dy=a*r.m[1]}
      else{const A=Math.max(a*5,0.003);r.m=r.m.map((m,i)=>0.9*m+0.1*[gx,gy][i]);r.v=r.v.map((v,i)=>0.999*v+0.001*[gx,gy][i]**2);const mh=r.m.map(m=>m/(1-0.9**step)),vh=r.v.map(v=>v/(1-0.999**step));dx=A*mh[0]/(Math.sqrt(vh[0])+1e-8);dy=A*mh[1]/(Math.sqrt(vh[1])+1e-8)}
      r.p=[r.p[0]-dx,r.p[1]-dy];if(!Number.isFinite(r.p[0])||Math.abs(r.p[0])>50||Math.abs(r.p[1])>50){r.dead=true;return}r.path.push([...r.p])});
  }
  function draw(){
    g.clearRect(0,0,w,h);g.drawImage(bg,0,0,w,h);
    const [mx,my]=toPx(1,1);g.strokeStyle=cssv("--ink");g.lineWidth=2;g.beginPath();g.moveTo(mx-7,my-7);g.lineTo(mx+7,my+7);g.moveTo(mx+7,my-7);g.lineTo(mx-7,my+7);g.stroke();
    runs.forEach((r,k)=>{g.strokeStyle=opts[k][1];g.lineWidth=2.2;g.beginPath();r.path.forEach((q,i)=>{const [x,y]=toPx(...q);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();const [x,y]=toPx(...r.path[r.path.length-1]);g.fillStyle=opts[k][1];g.beginPath();g.arc(x,y,5,0,7);g.fill()});
    const [sx,sy]=toPx(...start);g.strokeStyle=cssv("--ink");g.lineWidth=1.5;g.beginPath();g.arc(sx,sy,7,0,7);g.stroke();
    out.innerHTML=`step ${step}<br>`+runs.map((r,k)=>`<span style="color:${opts[k][1]}">■</span> ${opts[k][0]}: ${r.dead?"diverged (step too big)":"loss "+fmt(f(...r.p))}`).join("<br>");
  }
  cv.onpointerdown=e=>{const b=cv.getBoundingClientRect();start=[X0+(e.clientX-b.left)/b.width*(X1-X0),Y1-(e.clientY-b.top)/b.height*(Y1-Y0)];reset()};
  const go=el.querySelector("#gdgo");go.onclick=()=>{running=!running;go.textContent=running?"Pause":"Run"};
  el.querySelector("#gdreset").onclick=()=>{running=false;go.textContent="Run";reset()};
  reset();
  const ro=new ResizeObserver(()=>{[g,w,h]=sizeCanvas(cv,360);paintBg();draw()});ro.observe(cv);
  const stop=loop(()=>{if(!running)return;for(let i=0;i<(reduce?10:3);i++)tick();if(step>4000){running=false;go.textContent="Run"}draw()});
  return()=>{stop();ro.disconnect()};
};
/* Neural network trainer */
SIM.mlp=el=>{
  el.innerHTML=`<div class="simgrid"><div><canvas id="nnc" aria-label="Decision boundary of a small neural network"></canvas></div><div>
<h3>Train a neural network</h3><p class="meta" style="font-size:15px">A network with one hidden layer learns to separate blue points from orange ones, trained with backpropagation. Shading is its prediction. With 1–2 hidden units it can only draw simple boundaries; add units and it can bend around the data.</p>
<div class="controls" style="margin:10px 0"><div class="seg" role="group" aria-label="Dataset">${["circle","xor","spiral"].map((d,i)=>`<button data-ds="${d}" aria-pressed="${i===0}">${d[0].toUpperCase()+d.slice(1)}</button>`).join("")}</div></div>
<div class="controls"><label>Hidden units <input type="range" id="nnh" min="1" max="16" value="6"></label><span class="readout" id="nnhv">6</span></div>
<div class="controls"><label>Learning rate <input type="range" id="nnlr" min="0.05" max="3" step="0.05" value="0.8"></label><span class="readout" id="nnlrv">0.8</span></div>
<div class="controls" style="margin-top:8px"><button class="btn pri" id="nngo">Train</button><button class="btn" id="nnreset">New weights</button></div>
<div class="readout" id="nnout" style="margin-top:12px"></div></div></div>`;
  const cv=el.querySelector("#nnc");let [g,w,h]=sizeCanvas(cv,340);
  let rs=1;const rnd=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};const gauss=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.2832*rnd());
  let ds="circle",data=[],H=6,W1,b1,W2,b2,ep=0,running=false,loss=0;
  function makeData(){rs=7;data=[];for(let i=0;i<220;i++){let x,y,c;
    if(ds==="circle"){x=rnd()*2-1;y=rnd()*2-1;c=x*x+y*y<0.36?1:0}
    else if(ds==="xor"){x=rnd()*2-1;y=rnd()*2-1;c=x*y>0?1:0;x+=Math.sign(x)*0.05;y+=Math.sign(y)*0.05}
    else{const k=i%2,t=(i>>1)/110*3.2;const r=t/3.4;x=r*Math.cos(t*2.2+k*Math.PI)+gauss()*0.04;y=r*Math.sin(t*2.2+k*Math.PI)+gauss()*0.04;c=k}
    data.push([x,y,c])}}
  function init(){rs=Math.floor(Math.random()*1e6)+1;W1=[...Array(H)].map(()=>[gauss(),gauss()]);b1=[...Array(H)].map(()=>gauss()*0.3);W2=[...Array(H)].map(()=>gauss());b2=0;ep=0}
  const fwd=(x,y)=>{const hh=W1.map((w_,j)=>Math.tanh(w_[0]*x+w_[1]*y+b1[j]));let z=b2;hh.forEach((v,j)=>z+=W2[j]*v);return [hh,1/(1+Math.exp(-z))]};
  function train(){const lr=+el.querySelector("#nnlr").value;const gW1=W1.map(()=>[0,0]),gb1=b1.map(()=>0),gW2=W2.map(()=>0);let gb2=0;loss=0;
    for(const [x,y,c] of data){const [hh,p]=fwd(x,y);loss-=c*Math.log(p+1e-9)+(1-c)*Math.log(1-p+1e-9);const dz=p-c;gb2+=dz;
      hh.forEach((v,j)=>{gW2[j]+=dz*v;const dh=dz*W2[j]*(1-v*v);gW1[j][0]+=dh*x;gW1[j][1]+=dh*y;gb1[j]+=dh})}
    const n=data.length;W1.forEach((w_,j)=>{w_[0]-=lr*gW1[j][0]/n;w_[1]-=lr*gW1[j][1]/n;b1[j]-=lr*gb1[j]/n;W2[j]-=lr*gW2[j]/n});b2-=lr*gb2/n;loss/=n;ep++}
  function draw(){
    const A=rgb(cssv("--cob")),B=rgb(cssv("--hot")),Z=rgb(cssv("--card"));const N=50,cw=w/N,ch=h/N;
    for(let i=0;i<N;i++)for(let j=0;j<N;j++){const x=-1.2+(i+.5)/N*2.4,y=1.2-(j+.5)/N*2.4;const p=fwd(x,y)[1];const c=p>.5?mix(Z,A,(p-.5)*1.3):mix(Z,B,(.5-p)*1.3);g.fillStyle=`rgb(${c})`;g.fillRect(i*cw,j*ch,cw+1,ch+1)}
    let acc=0;for(const [x,y,c] of data){const p=fwd(x,y)[1];if((p>.5)==c)acc++;g.fillStyle=c?`rgb(${A})`:`rgb(${B})`;g.strokeStyle="#fff";g.lineWidth=1.2;g.beginPath();g.arc((x+1.2)/2.4*w,(1.2-y)/2.4*h,4,0,7);g.fill();g.stroke()}
    el.querySelector("#nnout").innerHTML=`epoch ${ep}<br>loss ${loss.toFixed(4)}<br>accuracy ${(acc/data.length*100).toFixed(1)}%<br>parameters ${H*4+1}`;
  }
  el.querySelectorAll("[data-ds]").forEach(b=>b.onclick=()=>{ds=b.dataset.ds;el.querySelectorAll("[data-ds]").forEach(x=>x.setAttribute("aria-pressed",x===b));makeData();init();draw()});
  const hin=el.querySelector("#nnh");hin.oninput=()=>{H=+hin.value;el.querySelector("#nnhv").textContent=H;init();draw()};
  const lin=el.querySelector("#nnlr");lin.oninput=()=>el.querySelector("#nnlrv").textContent=lin.value;
  const go=el.querySelector("#nngo");go.onclick=()=>{running=!running;go.textContent=running?"Pause":"Train"};
  el.querySelector("#nnreset").onclick=()=>{init();draw()};
  makeData();init();draw();
  const ro=new ResizeObserver(()=>{[g,w,h]=sizeCanvas(cv,340);draw()});ro.observe(cv);
  const stop=loop(()=>{if(!running)return;for(let i=0;i<(reduce?20:6);i++)train();draw()});
  return()=>{stop();ro.disconnect()};
};
/* Self-attention heatmap */
SIM.attn=el=>{
  const F={the:"f",a:"f",an:"f",cat:"n",dog:"n",animal:"n",bird:"n",mat:"t",street:"t",ball:"t",road:"t",tree:"t",it:"p",she:"p",he:"p",they:"p",sat:"v",chased:"v",was:"v",crossed:"v",ran:"v",slept:"v",because:"c",and:"c",but:"c",on:"r",in:"r",under:"r",tired:"j",wide:"j",big:"j",happy:"j",fast:"j"};
  const S={p:{n:3,t:1.6,p:.2},v:{n:2.2,p:1.6,t:.8},j:{p:2.4,n:1.4,t:1.2,v:.4},f:{n:2,t:2},r:{t:2.6,v:.8},c:{v:2,p:.6},n:{v:1.2,f:.8,j:1},t:{r:1.8,f:1,j:1}};
  el.innerHTML=`<div class="simgrid"><div><div class="scroll" id="atbl"></div></div><div>
<h3>Self-attention</h3><p class="meta" style="font-size:15px">Each row is a word asking “who should I listen to?”. Darker cells get more weight, and each row adds up to 100%. Here words carry hand-made features (noun, pronoun, verb…) so you can see sensible patterns: pronouns look for nouns, adjectives look for what they describe. In a real model these patterns are learned.</p>
<input id="atin" type="text" value="the animal didn't cross the street because it was tired" aria-label="Sentence">
<div class="controls" style="margin-top:10px"><label>Sharpness (1/temperature) <input type="range" id="atsh" min="0.2" max="4" step="0.1" value="1.4"></label><span class="readout" id="atshv"></span></div>
<div class="controls"><label><input type="checkbox" id="atcausal"> Causal mask (GPT-style: no looking ahead)</label></div>
<div class="readout" id="atout" style="margin-top:10px"></div></div></div>`;
  const inp=el.querySelector("#atin"),sh=el.querySelector("#atsh"),cz=el.querySelector("#atcausal");let sel=-1;
  function feat(wd){wd=wd.toLowerCase().replace(/[^a-z']/g,"");if(F[wd])return F[wd];if(/n't$/.test(wd))return "v";if(/ed$/.test(wd))return "v";if(/ly$|y$/.test(wd))return "j";return "n"}
  function draw(){
    const ws=inp.value.trim().split(/\s+/).filter(Boolean).slice(0,14);const fs=ws.map(feat);const k=+sh.value;el.querySelector("#atshv").textContent=k.toFixed(1);
    const A=ws.map((_,i)=>{const sc=ws.map((_,j)=>{if(cz.checked&&j>i)return -Infinity;let s=(S[fs[i]]||{})[fs[j]]||0;if(i===j)s+=0.6;s-=Math.abs(i-j)*0.12;if(fs[j]==="f"&&fs[i]!=="f")s-=1;return s*k});const m=Math.max(...sc);const e=sc.map(v=>Math.exp(v-m));const z=e.reduce((a,b)=>a+b,0);return e.map(v=>v/z)});
    const cob=rgb(cssv("--cob")),card=rgb(cssv("--card"));
    let t=`<table class="heat"><tr><th></th>${ws.map((w_,j)=>`<th class="k">${esc(w_)}</th>`).join("")}</tr>`;
    A.forEach((row,i)=>{t+=`<tr><th class="q"><button class="btn sm" data-q="${i}" aria-pressed="${sel===i}" style="min-height:30px;padding:2px 8px">${esc(ws[i])}</button></th>`+row.map(v=>`<td title="${(v*100).toFixed(0)}%" style="background:rgb(${mix(card,cob,Math.sqrt(v))});color:${v>.3?"#fff":"transparent"};font-size:11px">${(v*100).toFixed(0)}</td>`).join("")+"</tr>"});
    el.querySelector("#atbl").innerHTML=t+"</table>";
    el.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{sel=+b.dataset.q;draw()});
    const i=sel>=0&&sel<ws.length?sel:ws.findIndex((w_,j)=>fs[j]==="p");
    if(i>=0){const top=A[i].map((v,j)=>[v,j]).sort((a,b)=>b[0]-a[0]).slice(0,3);el.querySelector("#atout").innerHTML=`“${esc(ws[i])}” attends most to: `+top.map(([v,j])=>`${esc(ws[j])} ${(v*100).toFixed(0)}%`).join(", ")}
    else el.querySelector("#atout").textContent="Tap a word on the left to see what it attends to.";
  }
  inp.oninput=draw;sh.oninput=draw;cz.onchange=draw;draw();
  return()=>{};
};
/* Next-token sampling */
SIM.temp=el=>{
  const prompts={"The capital of France is":[["Paris",6],["located",2.8],["Lyon",3],["a",2.5],["the",2],["beautiful",1.5],["home",1.2],["London",1],["pizza",-1]],
  "Once upon a":[["time",7],["midnight",3],["hill",2],["dream",1.8],["star",1.5],["Tuesday",0.5],["spreadsheet",-1.5]],
  "My favourite food is":[["pizza",3.2],["sushi",3],["pasta",2.9],["chocolate",2.6],["anything",2],["ramen",2.4],["soup",1.8],["gravel",-2]]};
  el.innerHTML=`<div class="simgrid"><div><div class="pbars" id="tpb"></div><div id="tpsamp" class="panel" style="margin-top:14px;min-height:60px"></div></div><div>
<h3>Next-token sampling</h3><p class="meta" style="font-size:15px">A language model outputs a score (logit) for every possible next token. Softmax with temperature turns scores into probabilities, then one token is drawn at random. Low temperature is safe and repetitive; high temperature is creative and error-prone. Top-k keeps only the k most likely tokens.</p>
<select id="tpp" aria-label="Prompt">${Object.keys(prompts).map(p=>`<option>${esc(p)}</option>`).join("")}</select>
<div class="controls" style="margin-top:10px"><label>Temperature <input type="range" id="tpt" min="0.05" max="3" step="0.05" value="1"></label><span class="readout" id="tptv"></span></div>
<div class="controls"><label>Top-k <input type="range" id="tpk" min="1" max="9" step="1" value="9"></label><span class="readout" id="tpkv"></span></div>
<div class="controls" style="margin-top:8px"><button class="btn pri" id="tpgo">Sample 12 times</button></div></div></div>`;
  const sel=el.querySelector("#tpp"),T=el.querySelector("#tpt"),K=el.querySelector("#tpk");
  const probs=()=>{const L=prompts[sel.value],k=Math.min(+K.value,L.length);const keep=new Set([...L].sort((a,b)=>b[1]-a[1]).slice(0,k).map(x=>x[0]));const s=L.map(([t,l])=>keep.has(t)?l/ +T.value:-Infinity);const m=Math.max(...s);const e=s.map(v=>Math.exp(v-m));const z=e.reduce((a,b)=>a+b,0);return L.map(([t],i)=>[t,e[i]/z])};
  function draw(){el.querySelector("#tptv").textContent=(+T.value).toFixed(2);el.querySelector("#tpkv").textContent=K.value;
    el.querySelector("#tpb").innerHTML=`<p class="meta" style="margin:0 0 6px">“${esc(sel.value)} …”</p>`+probs().map(([t,p])=>`<div><span>${esc(t)}</span><i><b style="width:${(p*100).toFixed(1)}%"></b></i><span class="readout">${(p*100).toFixed(1)}%</span></div>`).join("")}
  el.querySelector("#tpgo").onclick=()=>{const ps=probs();const out=[];for(let i=0;i<12;i++){let r=Math.random(),c=0;for(const [t,p] of ps){c+=p;if(r<=c){out.push(t);break}}}
    el.querySelector("#tpsamp").innerHTML=`<div class="meta" style="margin-bottom:6px">12 samples at T=${(+T.value).toFixed(2)}</div><div class="chips">${out.map(t=>`<span class="pill">${esc(t)}</span>`).join("")}</div>`};
  sel.onchange=draw;T.oninput=draw;K.oninput=draw;draw();
  el.querySelector("#tpsamp").innerHTML=`<p class="meta" style="margin:0">Press “Sample 12 times”.</p>`;
  return()=>{};
};
/* Word vectors */
SIM.embed=el=>{
  const V={king:[-1,2],queen:[1,2],prince:[-1,1.3],princess:[1,1.3],man:[-1,0],woman:[1,0],boy:[-1,-.8],girl:[1,-.8],france:[3,-2.2],paris:[3,-.9],italy:[4.4,-2.2],rome:[4.4,-.9],japan:[5.8,-2.2],tokyo:[5.8,-.9]};
  Object.keys(V).forEach((k,i)=>{V[k]=[V[k][0]+Math.sin(i*7.3)*.12,V[k][1]+Math.cos(i*3.1)*.12]});
  const pre=[["man","king","woman"],["woman","girl","man"],["france","paris","italy"],["italy","rome","japan"],["king","queen","prince"]];
  el.innerHTML=`<div class="simgrid"><div><canvas id="emc" aria-label="Words placed on a 2D map"></canvas></div><div>
<h3>Word vectors</h3><p class="meta" style="font-size:15px">Words become points, and directions carry meaning: the arrow from <i>man</i> to <i>king</i> means “royal”. Add that arrow to <i>woman</i> and you land near <i>queen</i>. Real embeddings have hundreds of dimensions; this map uses two so you can see it.</p>
<div class="controls" style="margin:10px 0"><select id="ema" style="width:auto" aria-label="a"></select> is to <select id="emb" style="width:auto" aria-label="b"></select> as <select id="emc2" style="width:auto" aria-label="c"></select> is to <b id="emans">?</b></div>
<div class="chips">${pre.map((p,i)=>`<button class="btn sm" data-pre="${i}">${p[0]} : ${p[1]} :: ${p[2]} : ?</button>`).join("")}</div>
<div class="readout" id="emout" style="margin-top:10px"></div></div></div>`;
  const ks=Object.keys(V);["#ema","#emb","#emc2"].forEach((s,i)=>{el.querySelector(s).innerHTML=ks.map(k=>`<option ${k===pre[0][i]?"selected":""}>${k}</option>`).join("")});
  const cv=el.querySelector("#emc");let [g,w,h]=sizeCanvas(cv,340);
  const X=x=>(x+2)/8.4*w,Y=y=>h-(y+3)/5.6*h;
  function draw(){
    const a=el.querySelector("#ema").value,b=el.querySelector("#emb").value,c=el.querySelector("#emc2").value;
    const t=[V[b][0]-V[a][0]+V[c][0],V[b][1]-V[a][1]+V[c][1]];
    const best=ks.filter(k=>![a,b,c].includes(k)).map(k=>[k,Math.hypot(V[k][0]-t[0],V[k][1]-t[1])]).sort((p,q)=>p[1]-q[1])[0];
    el.querySelector("#emans").textContent=best[0];el.querySelector("#emout").textContent=`${c} + (${b} − ${a}) lands ${best[1].toFixed(2)} away from “${best[0]}”.`;
    g.clearRect(0,0,w,h);const ink=cssv("--ink"),cob=cssv("--cob"),hot=cssv("--hot"),mute=cssv("--mute");
    const arrow=(p,q,col,dash)=>{g.strokeStyle=col;g.fillStyle=col;g.lineWidth=2.4;g.setLineDash(dash?[6,5]:[]);g.beginPath();g.moveTo(X(p[0]),Y(p[1]));g.lineTo(X(q[0]),Y(q[1]));g.stroke();g.setLineDash([]);const an=Math.atan2(Y(q[1])-Y(p[1]),X(q[0])-X(p[0]));g.beginPath();g.moveTo(X(q[0]),Y(q[1]));g.lineTo(X(q[0])-10*Math.cos(an-.4),Y(q[1])-10*Math.sin(an-.4));g.lineTo(X(q[0])-10*Math.cos(an+.4),Y(q[1])-10*Math.sin(an+.4));g.fill()};
    arrow(V[a],V[b],cob);arrow(V[c],t,hot,true);
    g.font="13px Inter,sans-serif";ks.forEach(k=>{const on=[a,b,c,best[0]].includes(k);g.fillStyle=on?ink:mute;g.beginPath();g.arc(X(V[k][0]),Y(V[k][1]),on?5:3.5,0,7);g.fill();g.fillText(k,X(V[k][0])+7,Y(V[k][1])-6)});
    g.strokeStyle=hot;g.lineWidth=2;g.beginPath();g.arc(X(t[0]),Y(t[1]),9,0,7);g.stroke();
  }
  el.querySelectorAll("select").forEach(s=>s.onchange=draw);
  el.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>{const p=pre[+b.dataset.pre];["#ema","#emb","#emc2"].forEach((s,i)=>el.querySelector(s).value=p[i]);draw()});
  draw();const ro=new ResizeObserver(()=>{[g,w,h]=sizeCanvas(cv,340);draw()});ro.observe(cv);
  return()=>ro.disconnect();
};
/* Diffusion forward process */
SIM.diffusion=el=>{
  el.innerHTML=`<div class="simgrid"><div><canvas id="dfc" aria-label="Points being noised"></canvas><canvas id="dfs" style="margin-top:10px" aria-label="Signal and noise scale by step"></canvas></div><div>
<h3>Diffusion: noise in, noise out</h3><p class="meta" style="font-size:15px">Drag the step slider to add noise to a spiral of data points with DDPM's schedule: x_t = √ᾱ·x₀ + √(1−ᾱ)·ε. By t = 1000 the spiral is pure Gaussian noise. A diffusion model learns to predict ε so it can walk back from noise to data. “Denoise” here replays the reverse path with the true noise known, which is what a perfect model would do.</p>
<div class="controls" style="margin:10px 0"><label>Step t <input type="range" id="dft" min="0" max="999" value="0" style="width:200px"></label><span class="readout" id="dftv"></span></div>
<div class="controls"><button class="btn pri" id="dfgo">Add noise</button><button class="btn" id="dfback">Denoise</button></div>
<div class="readout" id="dfout" style="margin-top:10px"></div></div></div>`;
  const T=1000,beta=[...Array(T)].map((_,i)=>1e-4+(0.02-1e-4)*i/(T-1));const ab=[];beta.reduce((a,b,i)=>(ab[i]=a*(1-b)),1);
  let rs=3;const rnd=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};const gauss=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.2832*rnd());
  const x0=[...Array(260)].map((_,i)=>{const t=i/260*4*Math.PI+0.6,r=t/(4*Math.PI)*1.6;return [r*Math.cos(t),r*Math.sin(t)]});const eps=x0.map(()=>[gauss(),gauss()]);
  const cv=el.querySelector("#dfc"),cs=el.querySelector("#dfs");let [g,w,h]=sizeCanvas(cv,300),[g2,w2,h2]=sizeCanvas(cs,110);
  const ts=el.querySelector("#dft");let anim=0;
  function draw(){const t=+ts.value,a=Math.sqrt(ab[t]),b=Math.sqrt(1-ab[t]);el.querySelector("#dftv").textContent=t;
    el.querySelector("#dfout").innerHTML=`signal kept √ᾱ = ${a.toFixed(3)}<br>noise level √(1−ᾱ) = ${b.toFixed(3)}`;
    g.clearRect(0,0,w,h);const s=Math.min(w,h)/7,cx=w/2,cy=h/2;g.fillStyle=cssv("--cob");
    x0.forEach((p,i)=>{const x=a*p[0]+b*eps[i][0],y=a*p[1]+b*eps[i][1];g.beginPath();g.arc(cx+x*s,cy-y*s,2.6,0,7);g.fill()});
    g2.clearRect(0,0,w2,h2);const L=30,Y=v=>8+(1-v)*(h2-24),X=i=>L+i/(T-1)*(w2-L-8);g2.font="12px Inter,sans-serif";
    [[ab.map(Math.sqrt),cssv("--cob"),"signal"],[ab.map(v=>Math.sqrt(1-v)),cssv("--hot"),"noise"]].forEach(([arr,col,lab],k)=>{g2.strokeStyle=col;g2.lineWidth=2;g2.beginPath();arr.forEach((v,i)=>i?g2.lineTo(X(i),Y(v)):g2.moveTo(X(i),Y(v)));g2.stroke();g2.fillStyle=col;g2.fillText(lab,X(k?60:700),Y(arr[k?60:700])+(k?-6:16))});
    g2.strokeStyle=cssv("--ink");g2.lineWidth=1;g2.beginPath();g2.moveTo(X(t),4);g2.lineTo(X(t),h2-16);g2.stroke();g2.fillStyle=cssv("--mute");g2.fillText("1",8,Y(1)+4);g2.fillText("0",8,Y(0)+4);g2.fillText("t",w2-14,h2-2)}
  ts.oninput=()=>{anim=0;draw()};
  el.querySelector("#dfgo").onclick=()=>{anim=reduce?0:1;if(reduce){ts.value=999;draw()}};el.querySelector("#dfback").onclick=()=>{anim=reduce?0:-1;if(reduce){ts.value=0;draw()}};
  draw();const ro=new ResizeObserver(()=>{[g,w,h]=sizeCanvas(cv,300);[g2,w2,h2]=sizeCanvas(cs,110);draw()});ro.observe(cv);
  const stop=loop(()=>{if(!anim)return;let t=+ts.value+anim*8;if(t>=999||t<=0){t=Math.max(0,Math.min(999,t));anim=0}ts.value=t;draw()});
  return()=>{stop();ro.disconnect()};
};
/* Compute-optimal scaling */
SIM.scaling=el=>{
  el.innerHTML=`<div class="simgrid"><div><canvas id="scc" aria-label="Loss versus model size at a fixed compute budget"></canvas></div><div>
<h3>Compute-optimal scaling</h3><p class="meta" style="font-size:15px">Pick a compute budget. Training cost is about 6 × parameters × tokens, so a bigger model means fewer training tokens. The curve uses the fitted Chinchilla loss L(N,D) = 1.69 + 406.4/N^0.34 + 410.7/D^0.28. Its lowest point is the best model you can train for that budget. This fitted formula is one of the paper's three estimates and leans toward more tokens per parameter than the famous ~20 rule of thumb.</p>
<div class="controls" style="margin:10px 0"><label>Compute budget <input type="range" id="scb" min="18" max="26" step="0.1" value="23.8" style="width:200px"></label><span class="readout" id="scbv"></span></div>
<div class="controls"><label>Try a model of size <input type="range" id="scn" min="8" max="12.5" step="0.05" value="11.24" style="width:160px"></label></div>
<div class="readout" id="scout" style="margin-top:10px"></div></div></div>`;
  const L=(N,D)=>1.69+406.4/N**0.34+410.7/D**0.28;const cv=el.querySelector("#scc");let [g,w,h]=sizeCanvas(cv,340);
  const big=n=>n>=1e12?(n/1e12).toFixed(1)+"T":n>=1e9?(n/1e9).toFixed(1)+"B":n>=1e6?(n/1e6).toFixed(0)+"M":n.toExponential(1);
  function draw(){
    const C=10**+el.querySelector("#scb").value,Nt=10**+el.querySelector("#scn").value;el.querySelector("#scbv").textContent=C.toExponential(1)+" FLOPs";
    const pts=[];for(let e=8;e<=12.5;e+=0.02){const N=10**e,D=C/(6*N);if(D<1e6)continue;pts.push([e,L(N,D),D])}
    const best=pts.reduce((a,b)=>b[1]<a[1]?b:a);const lo=best[1]-0.05,hi=Math.min(Math.max(...pts.map(p=>p[1])),best[1]+1.6);
    const l=48,r=12,t=14,b=34,X=e=>l+(e-8)/4.5*(w-l-r),Yp=v=>t+(hi-Math.min(v,hi))/(hi-lo)*(h-t-b);
    g.clearRect(0,0,w,h);g.font="12px Inter,sans-serif";g.fillStyle=cssv("--mute");g.strokeStyle=cssv("--line");g.lineWidth=1;
    for(let e=8;e<=12;e++){g.beginPath();g.moveTo(X(e),t);g.lineTo(X(e),h-b);g.stroke();g.fillText(big(10**e),X(e)-12,h-b+16)}
    g.fillText("model size (parameters, log scale)",l,h-4);[lo,(lo+hi)/2,hi].forEach(v=>g.fillText(v.toFixed(2),4,Yp(v)+4));
    g.strokeStyle=cssv("--cob");g.lineWidth=2.5;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(X(p[0]),Yp(p[1])):g.moveTo(X(p[0]),Yp(p[1])));g.stroke();
    g.fillStyle=cssv("--cob");g.beginPath();g.arc(X(best[0]),Yp(best[1]),6,0,7);g.fill();
    const De=C/(6*Nt),Le=L(Nt,Math.max(De,1));g.fillStyle=cssv("--hot");g.beginPath();g.arc(X(Math.log10(Nt)),Yp(Le),6,0,7);g.fill();
    const Nb=10**best[0];
    el.querySelector("#scout").innerHTML=`<span style="color:var(--cob)">●</span> optimum: ${big(Nb)} params, ${big(best[2])} tokens (${(best[2]/Nb).toFixed(0)} tokens/param), loss ${best[1].toFixed(3)}<br><span style="color:var(--hot)">●</span> your pick: ${big(Nt)} params, ${big(De)} tokens (${(De/Nt).toFixed(1)} tokens/param), loss ${Le.toFixed(3)}<br><span class="meta">For reference: GPT-3 was 175B params on 300B tokens (~3.1e23 FLOPs); Chinchilla was 70B on 1.4T (~5.9e23).</span>`;
  }
  el.querySelectorAll("input").forEach(i=>i.oninput=draw);draw();
  const ro=new ResizeObserver(()=>{[g,w,h]=sizeCanvas(cv,340);draw()});ro.observe(cv);return()=>ro.disconnect();
};

