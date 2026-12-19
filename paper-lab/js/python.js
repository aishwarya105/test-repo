/* ---------------- Python (Pyodide) ---------------- */
let py=null,pyLoading=null;
const PYV="0.26.4";
function loadPy(stat){
  if(py)return Promise.resolve(py);
  if(pyLoading)return pyLoading;
  pyLoading=new Promise((res,rej)=>{
    stat.textContent="Downloading Python…";
    const s=document.createElement("script");s.src=`https://cdn.jsdelivr.net/pyodide/v${PYV}/full/pyodide.js`;
    s.onload=async()=>{try{
      const pyo=await loadPyodide({indexURL:`https://cdn.jsdelivr.net/pyodide/v${PYV}/full/`});
      stat.textContent="Loading numpy…";await pyo.loadPackage("numpy");
      window.lab_plot=(series,labels)=>drawPlot(series.toJs?series.toJs():series,labels&&labels.toJs?labels.toJs():labels||[]);
      await pyo.runPythonAsync(`from js import lab_plot\nfrom pyodide.ffi import to_js\ndef plot(*series, labels=None):\n    s=[[float(v) for v in list(x)] for x in series]\n    lab_plot(to_js(s), to_js(list(labels or [])))\n`);
      py=pyo;res(py)}catch(e){pyLoading=null;rej(e)}};
    s.onerror=()=>{pyLoading=null;rej(new Error("Couldn't download Python"))};
    document.head.appendChild(s);
  });
  return pyLoading;
}
let lastPlot=null;
function drawPlot(series,labels){
  lastPlot=[series,labels];const cv=$("#pyplot");if(!cv)return;
  const w=cv.clientWidth,h=220,dpr=devicePixelRatio||1;cv.width=w*dpr;cv.height=h*dpr;const g=cv.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  const all=series.flat().filter(Number.isFinite);if(!all.length)return;
  let lo=Math.min(...all),hi=Math.max(...all);if(hi===lo){hi+=1;lo-=1}
  const n=Math.max(...series.map(s=>s.length)),L=44,R=10,T=10+16*Math.ceil(series.length/2),B=22;
  const X=i=>L+(n<=1?0:i/(n-1))*(w-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(h-T-B);
  const ink=cssv("--mute"),cols=[cssv("--cob"),cssv("--hot"),"#0f9d8a","#9b51e0"];
  g.strokeStyle=cssv("--line");g.fillStyle=ink;g.font="12px Inter,sans-serif";g.lineWidth=1;
  [lo,(lo+hi)/2,hi].forEach(v=>{g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-R,Y(v));g.stroke();g.fillText(fmt(v),4,Y(v)+4)});
  g.fillText("0",L,h-6);g.fillText(String(n-1),w-R-g.measureText(String(n-1)).width,h-6);
  series.forEach((s,k)=>{g.strokeStyle=cols[k%4];g.lineWidth=2;g.beginPath();s.forEach((v,i)=>{if(!Number.isFinite(v))return;i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v))});g.stroke();
    if(labels[k]){const lx=L+(k%2)*(w-L)/2,ly=14+16*Math.floor(k/2);g.fillStyle=cols[k%4];g.fillRect(lx,ly-8,10,3);g.fillStyle=ink;g.fillText(String(labels[k]).slice(0,48),lx+14,ly-3)}});
}
const fmt=v=>Math.abs(v)>=1e4||(Math.abs(v)<1e-2&&v!==0)?v.toExponential(1):(+v.toFixed(3)).toString();
function wireCode(p){
  const ta=$("#code-ta"),out=$("#pyout"),stat=$("#pystat"),run=$("#run");
  ta.addEventListener("keydown",e=>{if(e.key==="Tab"&&!e.shiftKey){e.preventDefault();const s=ta.selectionStart;ta.setRangeText("    ",s,ta.selectionEnd,"end");ta.dispatchEvent(new Event("input"))}else if((e.metaKey||e.ctrlKey)&&e.key==="Enter"){e.preventDefault();run.click()}});
  ta.oninput=()=>save(p.id,{code:ta.value},1200);
  $("#resetcode").onclick=()=>{ta.value=CODE[p.code||"blank"];save(p.id,{code:ta.value},0);toast("Starter code restored")};
  run.onclick=async()=>{
    run.disabled=true;out.textContent="";
    try{
      const pyo=await loadPy(stat);stat.textContent="Running…  (Ctrl/⌘+Enter runs too)";
      let buf="";pyo.setStdout({batched:s=>{buf+=s+"\n";out.textContent=buf}});pyo.setStderr({batched:s=>{buf+=s+"\n";out.textContent=buf}});
      const cv=$("#pyplot");cv.getContext("2d").clearRect(0,0,cv.width,cv.height);lastPlot=null;
      await new Promise(r=>setTimeout(r,20));
      const t0=performance.now();await pyo.runPythonAsync(ta.value);
      if(!buf)out.textContent="(no output)";stat.textContent=`Finished in ${((performance.now()-t0)/1000).toFixed(2)} s.`;
    }catch(e){out.textContent+=(out.textContent?"\n":"")+String(e.message||e).split("\n").slice(-8).join("\n");stat.textContent="Error. The last lines of the traceback are shown."}
    run.disabled=false;
  };
  if(lastPlot&&false)drawPlot(...lastPlot);
}

