// Deploy separately to Cloudflare, not GitHub Pages.
const ORIGIN="https://js-0823.github.io";
const styles={
 soft:"Transform the reference photo into a nostalgic hand-drawn Japanese animated film illustration, Studio Ghibli inspired aesthetic, soft watercolor textures, warm natural lighting, expressive details, beautiful pastel colors.",
 classic:"Classic Japanese animated feature film, crisp clean ink outlines, rich saturated natural colors, cel shading, hand-painted detailed backgrounds, expressive faces, cinematic daylight, no washed-out watercolor.",
 three:"Cinematic 3D animated feature, expressive sculpted characters, soft global illumination, detailed materials.",
 watercolor:"Traditional watercolor painting, transparent washes, paper texture, delicate pigment blooms.",
 pencil:"Graphite pencil drawing on white paper, detailed linework, crosshatching, monochrome.",
 oil:"Traditional oil painting, rich pigments, visible brush strokes, layered canvas texture."
};
const enc=new TextEncoder();
async function sign(value,secret){const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(value))),x=>x.toString(16).padStart(2,"0")).join("");}
function equal(a,b){if(typeof a!=="string"||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
export default {async fetch(req,env){
 const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
 const json=(data,status=200)=>Response.json(data,{status,headers:cors});
 if(req.headers.get("Origin")!==ORIGIN)return json({error:"허용되지 않은 출처"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return json({error:"Not found"},404);
 if(!env.APP_PASSWORD||!env.AI||!env.QUOTA)return json({error:"서버 설정 필요"},503);
 const path=new URL(req.url).pathname;
 try{
 if(path==="/login"){
 const ip=req.headers.get("CF-Connecting-IP")||"unknown";
 const bucket="login:"+await sign(ip,env.APP_PASSWORD)+":"+Math.floor(Date.now()/900000);
 const attempt=await env.QUOTA.prepare("INSERT INTO daily_quota(day,used) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<10 RETURNING used").bind(bucket).first();
 if(!attempt)return json({error:"인증 시도 제한. 15분 후 다시 시도하세요."},429);
 const body=await req.json();
 if(!equal(body.password,env.APP_PASSWORD))return json({error:"비밀번호 오류"},401);
 const expiry=String(Date.now()+30*86400000);
 return json({token:expiry+"."+await sign(expiry,env.APP_PASSWORD)});
 }
 const [expiry,signature]=(req.headers.get("Authorization")||"").replace(/^Bearer /,"").split(".");
 if(!expiry||!signature||!Number.isFinite(Number(expiry))||Number(expiry)<Date.now()||!equal(signature,await sign(expiry,env.APP_PASSWORD)))return json({error:"다시 인증하세요"},401);
 if(path!=="/generate")return json({error:"Not found"},404);
 if(Number(req.headers.get("Content-Length"))>6*1024*1024)return json({error:"사진 용량 초과"},413);
 const form=await req.formData(),file=form.get("image"),style=form.get("style"),w=Number(form.get("width")),h=Number(form.get("height"));
 if(!(file instanceof File)||!file.size||file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)||!Object.hasOwn(styles,style)||![w,h].every(n=>Number.isInteger(n)&&n>=256&&n<=768&&n%16===0))return json({error:"사진 또는 스타일 설정 오류"},400);
 const day=new Date().toISOString().slice(0,10);
 const reserved=await env.QUOTA.prepare("INSERT INTO daily_quota(day,used) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 RETURNING used").bind(day).first();
 if(!reserved)return json({error:"사용량 기록 실패"},503);
 const quality=form.get("quality")||"high";
 if(!["high","normal","gpt"].includes(quality))return json({error:"품질 설정 오류"},400);
 const payload=new FormData();
 payload.append("prompt","Edit the supplied reference photograph, rather than inventing a new scene. Keep exactly the same people, their individual facial geometry, apparent age, expressions, gaze, eyewear, hairstyles, clothing, body proportions, hand gestures and positions. Preserve camera viewpoint, framing, background objects and spatial relationships. Keep hands anatomically plausible and avoid duplicated or missing people, limbs or objects. Change only the rendering medium and its characteristic lighting, texture and palette. "+styles[style]+" Maintain recognizable individual likeness and fine facial details; do not beautify, reshape faces or add invented details.");
 payload.append("input_image_0",file);payload.append("width",String(w));payload.append("height",String(h));
 const p=new Response(payload);
 if(quality==="gpt"){
 if(!env.OPENAI_API_KEY)return json({error:"GPT 서버 설정 필요"},503);
 const slot=await env.QUOTA.prepare("INSERT INTO daily_quota(day,used) VALUES ('gpt:trial:v1',1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<3 RETURNING used").first();
 if(!slot)return json({error:"GPT 시험 사용 3회 한도 도달"},429);
 const edit=new FormData();
 edit.append("model","gpt-image-2.5-sunburst");edit.append("image",file);edit.append("prompt",payload.get("prompt"));edit.append("quality","high");edit.append("size",w===h?"1024x1024":w>h?"1536x1024":"1024x1536");edit.append("output_format","jpeg");edit.append("n","1");
 const response=await fetch("https://api.openai.com/v1/images/edits",{method:"POST",headers:{Authorization:"Bearer "+env.OPENAI_API_KEY},body:edit});
 if(!response.ok){console.error("OpenAI status",response.status);return json({error:"GPT 요청 실패 ("+response.status+"). 시험 횟수는 차감됩니다."},502);}
 const data=await response.json();if(!data.data?.[0]?.b64_json)return json({error:"GPT 이미지 응답 없음"},502);
 return json({image:data.data[0].b64_json,used:reserved.used,gptUsed:slot.used});
 }
 const model=quality==="high"?"@cf/black-forest-labs/flux-2-klein-9b":"@cf/black-forest-labs/flux-2-klein-4b";
 const result=await env.AI.run(model,{multipart:{body:p.body,contentType:p.headers.get("Content-Type")}});
 if(!result.image)throw Error("missing image");
 return json({image:result.image,used:reserved.used});
 }catch(e){console.error(e.message);if(/quota|neurons|rate limit|allocation|\b429\b/i.test(String(e.message)))return json({error:"AI 사용량 제한에 도달했습니다. 무료 한도는 한국 시간 오전 9시에 초기화됩니다."},429);return json({error:"처리 실패. 서버 로그 확인"},500);}
}};
