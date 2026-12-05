(()=>{"use strict";
const $=id=>document.getElementById(id), endpoint="https://photo-style-ai.sinjisub99.workers.dev", key="photo-ai-session-v1";
const quality=document.createElement("select");quality.id="ai-quality";quality.setAttribute("aria-label","변환 품질");quality.add(new Option("GPT 고품질","gpt"));$("ai-style").after(quality);
let token="", source="", result="", busy=false;
const history=document.createElement("section");history.innerHTML='<h3>생성 기록</h3><p>이 기기에 자동 보관됩니다. 브라우저 데이터 삭제 시 사라질 수 있습니다.</p><button type="button">전체 삭제</button><div></div>'; $("ai-save").after(history);
const gallery=history.lastElementChild;
const db=new Promise((resolve,reject)=>{const r=indexedDB.open("photo-ai-history",1);r.onupgradeneeded=()=>r.result.createObjectStore("images",{keyPath:"id",autoIncrement:true});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function store(mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction("images",mode),r=fn(t.objectStore("images"));t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}
async function renderHistory(){const rows=await store("readonly",s=>s.getAll());gallery.replaceChildren();for(const item of rows.reverse()){const card=document.createElement("div"),im=document.createElement("img"),view=document.createElement("button"),del=document.createElement("button");im.src=item.image;im.style.cssText="width:120px;max-width:100%;display:block";view.type=del.type="button";view.textContent="보기 / 저장";del.textContent="삭제";view.onclick=()=>{result=item.image;$("ai-result").src=result;$("ai-result").hidden=false;$("ai-save").hidden=false;$("ai-result").scrollIntoView({block:"center"});};del.onclick=async()=>{if(confirm("이 기록을 삭제할까요?")){await store("readwrite",s=>s.delete(item.id));await renderHistory();}};card.append(im,document.createTextNode((()=>{const d=new Date(item.time);return String(d.getFullYear()).slice(-2)+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0")+" · "+(item.style||"스타일 미기록");})()),view,del);gallery.append(card);}}
history.querySelector("button").onclick=async()=>{if(confirm("생성 기록을 모두 삭제할까요?")){await store("readwrite",s=>s.clear());await renderHistory();}};
renderHistory().catch(()=>{gallery.textContent="기록 저장소를 사용할 수 없습니다.";});
try{token=localStorage.getItem(key)||"";}catch{}
const msg=t=>$("ai-status").textContent=t;
function authUI(){$("ai-password").hidden=!!token;$("ai-logout").hidden=!token;}
function forget(){token="";try{localStorage.removeItem(key);}catch{}authUI();}
authUI();$("ai-logout").onclick=forget;
$("ai-file").onchange=()=>{if(source)URL.revokeObjectURL(source);source="";$("ai-original").hidden=true;$("ai-result").hidden=true;$("ai-save").hidden=true;result="";const f=$("ai-file").files[0];if(f){source=URL.createObjectURL(f);$("ai-original").src=source;$("ai-original").hidden=false;}};
async function call(path,body,headers){const r=await fetch(endpoint+path,{method:"POST",body,headers,cache:"no-store"});const d=await r.json();if(!r.ok){if(r.status===401)forget();throw Error(d.error||"요청 실패");}return d;}
$("ai-generate").onclick=async()=>{
 if(busy)return;const f=$("ai-file").files[0];if(!f)return msg("사진을 선택하세요.");
 if(quality.value==="gpt"&&!confirm("GPT 고품질 변환 가능 횟수가 1회 차감됩니다. 사용 횟수는 제한되어 있으며 실패 시에도 차감될 수 있습니다. 계속할까요?"))return;
 busy=true;$("ai-generate").disabled=true;$("ai-file").disabled=true;$("ai-style").disabled=true;quality.disabled=true;$("ai-save").hidden=true;
 try{
 if(!token){const password=$("ai-password").value;if(!password)throw Error("가족 비밀번호를 입력하세요.");const d=await call("/login",JSON.stringify({password}),{"Content-Type":"application/json"});token=d.token;try{localStorage.setItem(key,token);}catch{}$("ai-password").value="";authUI();}
 msg("사진 준비 중...");
 const im=new Image();im.src=source;await im.decode();
 const scale=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.88));if(!blob)throw Error("사진 변환 실패");
 const ratio=im.naturalWidth/im.naturalHeight,dim=n=>Math.max(256,Math.min(768,Math.round(n/16)*16));
 const form=new FormData();form.append("image",blob,"photo.jpg");form.append("quality",quality.value);form.append("style",$("ai-style").value);form.append("width",String(dim(ratio>=1?768:768*ratio)));form.append("height",String(dim(ratio>=1?768/ratio:768)));
 msg("AI 변환 중...");
 const d=await call("/generate",form,{"Authorization":"Bearer "+token});
 const generated=new Image();generated.src="data:image/jpeg;base64,"+d.image;await generated.decode();
 const out=document.createElement("canvas");const edge=Math.max(generated.naturalWidth,generated.naturalHeight);out.width=Math.max(1,Math.round(ratio>=1?edge:edge*ratio));out.height=Math.max(1,Math.round(ratio>=1?edge/ratio:edge));const oc=out.getContext("2d");oc.fillStyle="#fff";oc.fillRect(0,0,out.width,out.height);const fit=Math.min(out.width/generated.naturalWidth,out.height/generated.naturalHeight);const gw=generated.naturalWidth*fit,gh=generated.naturalHeight*fit;oc.drawImage(generated,(out.width-gw)/2,(out.height-gh)/2,gw,gh);result=out.toDataURL("image/jpeg",.95);$("ai-result").src=result;$("ai-result").hidden=false;$("ai-save").hidden=false;msg("완료 · 오늘 가족 변환 요청 "+d.used+"회"+(d.gptUsed?" · 전체 "+d.gptUsed+"회 사용":""));try{await store("readwrite",s=>s.add({image:result,time:Date.now(),style:$("ai-style").selectedOptions[0].textContent}));await renderHistory();}catch{msg("변환 완료 · 자동 기록 실패. 사진을 직접 저장하세요.");}
 }catch(e){msg(e.message);}finally{busy=false;$("ai-generate").disabled=false;$("ai-file").disabled=false;$("ai-style").disabled=false;quality.disabled=false;}
};
const shareButton=document.createElement("button");shareButton.type="button";shareButton.className="btn";shareButton.textContent="저장(아이폰용)";$("ai-save").after(shareButton);$("ai-save").textContent="저장(갤럭시용)";
function photoFile(){const raw=atob(result.split(",")[1]);return new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],"AI-photo-"+Date.now()+".jpg",{type:"image/jpeg"});}
$("ai-save").onclick=()=>{if(!result)return;try{const file=photoFile(),url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);msg("다운로드 요청 완료. 갤러리 또는 내 파일의 다운로드 폴더를 확인하세요.");}catch(e){msg("저장 실패: "+e.message);}};
shareButton.onclick=async()=>{if(!result)return msg("먼저 변환 사진을 선택하세요.");try{const file=photoFile();if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else $("ai-save").click();}catch(e){if(e.name!=="AbortError")msg("공유 실패: "+e.message);}};
})();