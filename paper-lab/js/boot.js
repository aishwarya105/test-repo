/* ---------------- Boot ---------------- */
function start(data){
  if(data&&data.drafts)Object.assign(drafts,data.drafts);
  if(data&&data.libFilter)libFilter=data.libFilter;
  window.claude?.hot?.snapshot?.(()=>({drafts,libFilter}));
  render();
  if(window.claude&&claude.use){initDb();initSample()}else{ready=true;mode="local";setSync("Saved on this device only");render()}
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
addEventListener("claude:export",e=>e.detail.setRows&&e.detail.setRows("#app",allPapers().map(p=>({Title:p.t,Authors:p.a||"",Year:String(p.y||""),Status:statusLabel[st(p.id).status||"todo"],Pinned:st(p.id).pinned?"yes":"",Link:(links(p)[0]||["",""])[1],Notes:st(p.id).notes||""}))));
