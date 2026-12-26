/* ---------------- Generated paper covers ----------------
   Each paper gets a flat cover in its track colour with a motif drawn from its core idea. */
function hashStr(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function seeded(seed){let s=seed%2147483647||1;return()=>(s=s*16807%2147483647)/2147483647}
const trackOf=p=>p.custom?hashStr(p.id)%TC.length:p.tr;
const shortOf=p=>p.s||String(p.t||"").replace(/[:(].*$/,"").split(/\s+/).slice(0,3).join(" ");
const MOTIF_OF={backprop:"net",alexnet:"conv",word2vec:"embed",dqn:"grid",adam:"contour",bahdanau:"align",resnet:"skip",transformer:"attn",rlhf:"pref",bert:"mask",scaling:"power",gpt3:"bars",ddpm:"noise",vit:"patch",clip:"pairs",lora:"lowrank",instructgpt:"pref",cot:"steps",chinchilla:"power",superposition:"star",cai:"loop",llama:"bars",dpo:"pref",mamba:"wave",mixtral:"experts",llava:"pairs",sd3:"flow",react:"loop",verify:"steps",ttc:"tree",r1:"tree",monosem:"star",faking:"mask",concrete:"shield",gcg:"mask",w2s:"pairs",control:"shield",sleeper:"mask",emergent:"noise",cotmon:"eye",iasr:"shield",implicit:"eye",rmcot:"eye",rhprobe:"star",pix2struct:"screen",mind2web:"screen",webarena:"screen",screenai:"screen",osworld:"screen",omniparser:"screen",uitars:"screen",genif:"screen",genui:"screen",qwenui:"screen",gemma4:"experts",modelcards:"check",helm:"grid",llmjudge:"pairs",arena:"pairs",swebench:"steps",extremerisk:"shield",gptsaregpts:"bars",genaiwork:"power",clio:"noise",metr:"power",gdpval:"bars",interactive:"tree",wc2026:"contour",handsoff:"steps",toxicity:"mask",truthfulqa:"check",harms:"grid",redteam:"shield",influence:"net",watermark:"wave",detectgpt:"contour",injection:"loop",llamaguard:"shield",persuasion:"align",hallucinate:"eye",trustmod:"check",slurs:"mask",deepfake:"eye",fraudgaps:"check",toolformer:"loop",sweagent:"screen",agentcompany:"grid",econindex:"bars",prodagents:"steps",agentindex:"check",mcptools:"net",agentfirst:"screen",mcpweb:"screen",agentarena:"pairs",hamming:"star",bitter:"power",troubling:"mask",hwlottery:"grid",everything:"bars",aiscientist:"tree",aiideas:"star",ideataste:"eye",tastechoice:"pairs",rtaste:"tree",ready:"check",hierarchy:"steps",agenticweb:"net",toolpro:"loop",agentprivacy:"shield",expguard:"shield",indtaste:"pairs",mf:"lowrank",bpr:"pairs",widedeep:"net",youtubednn:"steps",ncf:"net",dlrm:"grid",sasrec:"attn",bert4rec:"mask",offpolicy:"tree",feedbackloops:"loop",progress:"bars",dotproduct:"embed",dcnv2:"net",monolith:"wave",amplification:"power",genret:"embed",hstu:"attn",onerec:"experts",unipinrec:"attn",recogem:"steps",gr4adx:"tree",recloop:"loop",personaact:"eye",userside:"shield",agenticrec:"tree",llmrecsurvey:"tree",bubblesim:"loop",bep:"eye",oneranker:"experts",univa:"tree",tokeninit:"embed",lazformer:"attn",slide:"steps",evorec:"loop",lazunirec:"lowrank",covertresist:"mask",oversightloop:"eye",scalingagents:"power",cotwatch:"eye",tinkerbench:"bars",agentecho:"loop",rethinkgen:"noise",underspec:"pairs",othello:"grid",unfaithful:"mask",mirage:"power"};

function motif(kind,r,ink,W,H){
  const o=[],P=(d,w=2,a=.9)=>o.push(`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-opacity="${a}" stroke-linecap="round" stroke-linejoin="round"/>`),
    C=(x,y,rr,a=1)=>o.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr}" fill="${ink}" fill-opacity="${a}"/>`),
    Rr=(x,y,w,h,a=1,rx=2)=>o.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx}" fill="${ink}" fill-opacity="${a}"/>`);
  const T=34,B=250; // motif region
  switch(kind){
  case "net":{const L=[3,5,5,2],xs=L.map((_,i)=>40+i*(W-80)/(L.length-1)),pts=L.map((n,i)=>Array.from({length:n},(_,j)=>[xs[i],T+20+(j+.5)*(B-T-40)/n]));
    pts.slice(0,-1).forEach((a,i)=>a.forEach(p=>pts[i+1].forEach(q=>P(`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`,1.2,.25+.5*r()))));pts.flat().forEach(p=>C(p[0],p[1],7));break}
  case "conv":{const n=8,s=(W-60)/n;for(let i=0;i<n;i++)for(let j=0;j<6;j++)Rr(30+i*s+2,T+10+j*s+2,s-4,s-4,.15+.35*r());P(`M${30+2*s} ${T+10+1*s}h${3*s}v${3*s}h${-3*s}z`,3,1);break}
  case "embed":{for(let i=0;i<34;i++)C(30+r()*(W-60),T+10+r()*(B-T-20),3+r()*3,.55+.45*r());const a=[70,200],b=[190,90];P(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`,3,1);P(`M${b[0]-14} ${b[1]+2}L${b[0]} ${b[1]}L${b[0]-4} ${b[1]+14}`,3,1);break}
  case "grid":{const n=6,s=(W-80)/n;for(let i=0;i<n;i++)for(let j=0;j<5;j++)Rr(40+i*s+3,T+20+j*s+3,s-6,s-6,.18,4);let x=0,y=4;let d=`M${40+s/2} ${T+20+4*s+s/2}`;while(x<n-1||y>0){if(r()<.5&&x<n-1)x++;else if(y>0)y--;else x++;d+=`L${40+x*s+s/2} ${T+20+y*s+s/2}`}P(d,4,1);C(40+(n-.5)*s,T+20+s/2,9);break}
  case "contour":{const cx=W*.62,cy=T+(B-T)*.55;for(let k=1;k<=8;k++)o.push(`<ellipse cx="${cx}" cy="${cy}" rx="${k*16}" ry="${k*8}" transform="rotate(-28 ${cx} ${cy})" fill="none" stroke="${ink}" stroke-opacity="${.18+.05*k}" stroke-width="1.6"/>`);
    let x=40,y=T+20,d=`M${x} ${y}`;for(let i=0;i<9;i++){x+=(cx-x)*.35+(i%2?-14:14);y+=(cy-y)*.35;d+=`L${x.toFixed(1)} ${y.toFixed(1)}`}P(d,3.2,1);C(cx,cy,6);break}
  case "align":{const n=6;for(let i=0;i<n;i++){C(40,T+25+i*34,6);C(W-40,T+25+i*34,6)}for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=Math.exp(-Math.abs(i-j)*1.4)*(.6+.4*r());if(a>.12)P(`M46 ${T+25+i*34}C${W/2} ${T+25+i*34} ${W/2} ${T+25+j*34} ${W-46} ${T+25+j*34}`,1+4*a,a)}break}
  case "skip":{for(let i=0;i<4;i++){Rr(40+i*58,T+90,38,70,.35,6)}for(let i=0;i<4;i++)P(`M${59+i*58} ${T+90}C${59+i*58} ${T+30} ${117+i*58} ${T+30} ${117+i*58} ${T+90}`,3,.95);P(`M20 ${T+125}H${W-20}`,2,.6);break}
  case "attn":{const n=7,s=(W-70)/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=Math.min(1,(i===j?.5:0)+Math.pow(r(),2.2)*(j<=i?1:.35));Rr(35+j*s+2,T+8+i*s+2,s-4,s-4,.1+.9*a,3)}break}
  case "pref":{Rr(36,T+30,96,150,.25,10);Rr(W-132,T+30,96,150,.9,10);P(`M${W/2-14} ${T+105}h28M${W/2+4} ${T+93}l12 12-12 12`,3.5,1);for(let i=0;i<4;i++){Rr(50,T+52+i*28,68*(.4+.6*r()),8,.6,4);Rr(W-118,T+52+i*28,68*(.4+.6*r()),8,.35,4)}break}
  case "screen":{const x0=34,y0=T+14,w=W-68,h=B-T-40;Rr(x0,y0,w,h,.16,10);Rr(x0,y0,w,22,.35,10);[0,1,2].forEach(i=>C(x0+14+i*14,y0+11,4,.9));
    let y=y0+36;for(let l=0;l<4;l++){let x=x0+14;const n=2+Math.floor(r()*3);for(let k=0;k<n;k++){const ww=(w-28-(n-1)*8)/n;Rr(x,y,ww,l===0?30:20,l===0?.5:.32,5);x+=ww+8}y+=l===0?44:32}
    const cx=x0+w*.62,cy=y0+h*.62;Rr(x0+w*.48,y0+h*.55,w*.3,24,.95,12);P(`M${cx} ${cy}l0 26l7 -7l6 13l5 -2l-6 -13l10 0z`,2.4,1);break}
  case "shield":{const cx=W/2,cy=T+(B-T)/2,s=(B-T)*.36;for(let k=3;k>=1;k--){const q=s*(.55+.2*k);P(`M${cx} ${cy-q}C${cx+q*.5} ${cy-q*.7} ${cx+q*.9} ${cy-q*.75} ${cx+q*.9} ${cy-q*.75}C${cx+q*.95} ${cy+q*.2} ${cx+q*.4} ${cy+q*.8} ${cx} ${cy+q}C${cx-q*.4} ${cy+q*.8} ${cx-q*.95} ${cy+q*.2} ${cx-q*.9} ${cy-q*.75}C${cx-q*.9} ${cy-q*.75} ${cx-q*.5} ${cy-q*.7} ${cx} ${cy-q}z`,k===1?3.2:1.6,k===1?1:.35)}
    P(`M${cx-s*.35} ${cy}l${s*.25} ${s*.25}l${s*.45} ${-s*.5}`,5,1);break}
  case "eye":{const cx=W/2,cy=T+(B-T)*.36,a=W*.36,b=a*.48;P(`M${cx-a} ${cy}Q${cx} ${cy-2*b} ${cx+a} ${cy}Q${cx} ${cy+2*b} ${cx-a} ${cy}z`,3,1);C(cx,cy,b*.62,.35);C(cx,cy,b*.3,1);
    let y=cy+b*1.6+18;for(let l=0;l<5;l++){Rr(40,y,(W-80)*(.5+.5*r()),9,.28+(l===2?.6:0),4);y+=22}break}
  case "check":{let y=T+28;for(let l=0;l<5;l++){const on=l!==3;Rr(40,y,28,28,.22,7);if(on)P(`M46 ${y+14}l6 7l11 -14`,4,1);Rr(84,y+7,(W-134)*(.55+.45*r()),14,on?.5:.25,5);y+=40}break}
  case "mask":{const words=7;let y=T+30;for(let l=0;l<5;l++){let x=34;for(let w=0;w<words&&x<W-50;w++){const ww=20+r()*34,m=r()<.22;Rr(x,y,ww,16,m?1:.3,4);x+=ww+8}y+=38}break}
  case "power":{for(let k=0;k<5;k++){const a=.25+k*.12;let d="";for(let i=0;i<=40;i++){const t=i/40,x=34+t*(W-68),L=Math.pow((t+.03)/.03,-a),y=T+20+(B-T-40)*(1-L)*(.55+k*.1);d+=(i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)}P(d,2.6,.35+.15*k)}break}
  case "bars":{const n=9;for(let i=0;i<n;i++){const h=(B-T-30)*Math.exp(-i*.42)*(i?1:.98);Rr(34+i*(W-68)/n+3,B-h,(W-68)/n-6,h,i?.45:1,4)}break}
  case "noise":{for(let i=0;i<170;i++){const t=i/170*4*Math.PI+.4,rr=t/(4*Math.PI)*90,nz=Math.pow(i/170,1.6)*90;C(W/2+rr*Math.cos(t)+(r()-.5)*nz,T+(B-T)/2+rr*Math.sin(t)+(r()-.5)*nz,2.6,.9)}break}
  case "patch":{const n=5,s=(W-80)/n;for(let i=0;i<n;i++)for(let j=0;j<4;j++){const dx=(i-2)*6,dy=(j-1.5)*6;Rr(40+i*s+dx+2,T+15+j*s+dy+2,s-4,s-4,.2+.6*r(),3)}break}
  case "pairs":{for(let i=0;i<5;i++){const y=T+20+i*42;Rr(36,y,46,30,.9,4);Rr(W-140,y+8,104,12,.45,6);P(`M88 ${y+15}H${W-146}`,1.5,.4)}break}
  case "lowrank":{Rr(36,T+30,130,130,.2,4);P(`M${W-100} ${T+30}v130`,16,.95);P(`M${W-80} ${T+30}h50`,16,.6);o.push(`<text x="${W-66}" y="${T+110}" font-size="34" fill="${ink}" font-family="Instrument Serif,Georgia,serif">×</text>`);o.push(`<text x="172" y="${T+110}" font-size="34" fill="${ink}" font-family="Instrument Serif,Georgia,serif">+</text>`);break}
  case "steps":{let x=40,y=B-30;for(let i=0;i<6;i++){Rr(x,y,40,12,.4+.1*i,4);P(`M${x+40} ${y+6}L${x+56} ${y-24}`,2,.6);x+=36;y-=34}C(x+10,y+12,10);break}
  case "star":{const cx=W/2,cy=T+(B-T)/2,n=7;for(let i=0;i<n;i++){const a=i/n*2*Math.PI-Math.PI/2;P(`M${cx} ${cy}L${(cx+Math.cos(a)*95).toFixed(1)} ${(cy+Math.sin(a)*95).toFixed(1)}`,3,.4+.6*r());C(cx+Math.cos(a)*95,cy+Math.sin(a)*95,6)}o.push(`<circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 5" stroke-opacity=".6"/>`);break}
  case "loop":{const cx=W/2,cy=T+(B-T)/2;o.push(`<circle cx="${cx}" cy="${cy}" r="80" fill="none" stroke="${ink}" stroke-width="3" stroke-opacity=".8"/>`);for(let i=0;i<3;i++){const a=i/3*2*Math.PI-Math.PI/2;Rr(cx+Math.cos(a)*80-24,cy+Math.sin(a)*80-16,48,32,1,8)}break}
  case "wave":{for(let k=0;k<6;k++){let d="";for(let i=0;i<=60;i++){const x=30+i*(W-60)/60,y=T+40+k*32+Math.sin(i/6+k)*10*Math.exp(-i/40);d+=(i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)}P(d,2.4,.3+.12*k)}break}
  case "experts":{const cx=50,cy=T+(B-T)/2;C(cx,cy,10);for(let i=0;i<8;i++){const y=T+15+i*27,on=i===2||i===5;Rr(W-110,y,70,18,on?1:.25,5);P(`M${cx+10} ${cy}C${W/2} ${cy} ${W/2-20} ${y+9} ${W-112} ${y+9}`,on?3:1.2,on?1:.25)}break}
  case "flow":{for(let i=0;i<16;i++){const y0=T+15+r()*(B-T-30),y1=T+(B-T)/2+(i-8)*7;P(`M30 ${y0.toFixed(1)}L${W-30} ${y1.toFixed(1)}`,1.8,.35+.4*r());C(30,y0,3,.8);C(W-30,y1,3.5)}break}
  case "tree":{const lv=[[W/2]],y0=T+20;P(`M${W/2} ${y0}V${y0+10}`,2);let prev=[W/2];for(let d=1;d<5;d++){const nxt=[];prev.forEach(x=>{const sp=90/d;[x-sp/2,x+sp/2].forEach(nx=>{const good=r()>.35;P(`M${x} ${y0+(d-1)*52}L${nx} ${y0+d*52}`,good?2.6:1.2,good?.95:.35);nxt.push(nx)})});prev=nxt}prev.forEach((x,i)=>C(x,y0+4*52,i===5?8:4,i===5?1:.5));C(W/2,y0,7);break}
  default:{for(let i=0;i<5;i++)Rr(36,T+30+i*40,(W-72)*(.4+.6*r()),14,.5,6)}
  }
  return o.join("");
}
function cover(p,opt={}){
  const W=300,H=400,t=trackOf(p),bg=TC[t],ink=TI[t],r=seeded(hashStr(p.id));
  const kind=MOTIF_OF[p.id]||["net","attn","bars","embed","power","steps","noise"][hashStr(p.id)%7];
  const name=shortOf(p),fs=Math.min(50,Math.floor(248/(name.length*.53)));
  return `<svg viewBox="0 0 ${W} ${H}" class="cov" role="img" aria-label="${esc(p.t)}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="${bg}"/>${motif(kind,r,ink,W,H)}
${opt.mini?"":`<text x="24" y="28" font-family="Inter,system-ui,sans-serif" font-size="15" font-weight="600" fill="${ink}" fill-opacity=".85">${esc(p.y||"")}</text><text x="22" y="${H-34}" font-family="Instrument Serif,Georgia,serif" font-size="${fs}" fill="${ink}">${esc(name)}</text>`}</svg>`;
}
