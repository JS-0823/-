(()=>{"use strict";
const $=id=>document.getElementById(id), endpoint="https://photo-style-ai.sinjisub99.workers.dev", key="photo-ai-session-v1";
const quality=document.createElement("select");quality.id="ai-quality";quality.setAttribute("aria-label","변환 품질");quality.add(new Option("고품질 · 9B (무료)","high"));quality.add(new Option("GPT 고품질","gpt"));quality.add(new Option("일반 · 4B","normal"));$("ai-style").after(quality);
let token="", source="", result="", busy=false;
try{token=localStorage.getItem(key)||"";}catch{}
const msg=t=>$("ai-status").textContent=t;
function authUI(){$("ai-password").hidden=!!token;$("ai-logout").hidden=!token;}
function forget(){token="";try{localStorage.removeItem(key);}catch{}authUI();}
authUI();$("ai-logout").onclick=forget;
$("ai-file").onchange=()=>{if(source)URL.revokeObjectURL(source);source="";$("ai-original").hidden=true;$("ai-result").hidden=true;$("ai-save").hidden=true;result="";const f=$("ai-file").files[0];if(f){source=URL.createObjectURL(f);$("ai-original").src=source;$("ai-original").hidden=false;}};
async function call(path,body,headers){const r=await fetch(endpoint+path,{method:"POST",body,headers,cache:"no-store"});const d=await r.json();if(!r.ok){if(r.status===401)forget();throw Error(d.error||"요청 실패");}return d;}
$("ai-generate").onclick=async()=>{
 if(busy)return;const f=$("ai-file").files[0];if(!f)return msg("사진을 선택하세요.");
 if(quality.value==="gpt"&&!confirm("GPT 고품질 변환을 1회 요청합니다. API 잔액이 차감됩니다. 사진이 OpenAI로 전송되며 실패해도 시험 횟수가 차감될 수 있습니다. 계속할까요?"))return;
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
 const out=document.createElement("canvas");const edge=Math.max(generated.naturalWidth,generated.naturalHeight);out.width=Math.max(1,Math.round(ratio>=1?edge:edge*ratio));out.height=Math.max(1,Math.round(ratio>=1?edge/ratio:edge));const oc=out.getContext("2d");oc.fillStyle="#fff";oc.fillRect(0,0,out.width,out.height);const fit=Math.min(out.width/generated.naturalWidth,out.height/generated.naturalHeight);const gw=generated.naturalWidth*fit,gh=generated.naturalHeight*fit;oc.drawImage(generated,(out.width-gw)/2,(out.height-gh)/2,gw,gh);result=out.toDataURL("image/jpeg",.95);$("ai-result").src=result;$("ai-result").hidden=false;$("ai-save").hidden=false;msg("완료 · 오늘 가족 변환 요청 "+d.used+"회"+(d.gptUsed?" · GPT 시험 "+d.gptUsed+"/3회":""));
 }catch(e){msg(e.message);}finally{busy=false;$("ai-generate").disabled=false;$("ai-file").disabled=false;$("ai-style").disabled=false;quality.disabled=false;}
};
$("ai-save").onclick=async()=>{if(!result)return;try{const blob=await (await fetch(result)).blob();const file=new File([blob],"ai-style.jpg",{type:"image/jpeg"});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}const a=document.createElement("a");a.href=result;a.download="ai-style.jpg";a.click();}catch(e){if(e.name!=="AbortError")msg("저장 실패: "+e.message);}};
})();