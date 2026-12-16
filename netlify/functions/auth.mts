import type { Config } from "@netlify/functions";
import { createSession,isAdmin,sessionCookie,clearSessionCookie } from "./_lib/session.mts";
const json=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers});
export default async (req:Request)=>{
  const url=new URL(req.url);const action=url.pathname.split("/").filter(Boolean).pop();
  if(req.method==="GET"&&action==="me")return isAdmin(req)?json({authenticated:true}):json({authenticated:false},401);
  if(req.method==="POST"&&action==="logout")return json({ok:true},200,{"Set-Cookie":clearSessionCookie()});
  if(req.method==="POST"&&action==="login"){
    const expected=Netlify.env.get("ADMIN_PASSWORD");if(!expected)return json({error:"ADMIN_PASSWORD সেট করা হয়নি।"},503);
    let body:any={};try{body=await req.json()}catch{return json({error:"Invalid request"},400);}
    const supplied=String(body.password||"");const a=new TextEncoder().encode(supplied);const b=new TextEncoder().encode(expected);
    let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a[i]||0)^(b[i]||0);
    if(diff!==0)return json({error:"পাসওয়ার্ড সঠিক নয়।"},401);
    try{const session=await createSession();return json({ok:true},200,{"Set-Cookie":sessionCookie(session)});}catch{return json({error:"Session configuration is missing."},503);}
  }
  return json({error:"Not found"},404);
};
export const config:Config={path:["/api/login","/api/logout","/api/me"],rateLimit:{action:"rate_limit",aggregateBy:"ip",windowSize:60,windowLimit:10}};
