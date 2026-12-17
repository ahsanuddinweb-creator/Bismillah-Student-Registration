import type { Config } from "@netlify/functions";
import { isAdmin } from "./_lib/session.mts";
import { sheetRequest, assertStudentsSheet } from "./_lib/google.mts";
const json=(data:unknown,status=200)=>Response.json(data,{status});
const clean=(v:unknown,max=250)=>String(v??"").trim().slice(0,max);
function mapRow(row:string[]){return {id:row[0]||"",name:row[1]||"",father:row[2]||"",phone:row[3]||"",address:row[4]||"",education:row[5]||"",course:row[6]||"",duration:row[7]||"",notes:row[8]||"",status:row[9]||"Pending",createdAt:row[10]||"",updatedAt:row[11]||""};}
export default async(req:Request)=>{
  if(!(await isAdmin(req)))return json({error:"অনুগ্রহ করে অ্যাডমিন হিসেবে লগইন করুন।"},401);
  if(req.method!=="GET"&&req.method!=="POST")return json({error:"Method not allowed"},405);
  try{
    await assertStudentsSheet();
    if(req.method==="GET"){
      const data=await sheetRequest("/values/"+encodeURIComponent("'Students'!A2:L"));
      const rows=(data.values||[]).map(mapRow).reverse();
      return json({students:rows});
    }
    if(req.method==="POST"){
      let body:any={};try{body=await req.json()}catch{return json({error:"সঠিক তথ্য দিন।"},400);}
      const name=clean(body.name,100),phone=clean(body.phone,20),course=clean(body.course,100);
      if(!name||!phone||!course)return json({error:"নাম, মোবাইল ও কোর্স আবশ্যক।"},400);
      const now=new Date().toISOString();const date=now.slice(0,10).replace(/-/g,"");
      const random=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,"0").slice(0,6);
      const id="BCSR-"+date+"-"+random;
      const values=[[id,name,clean(body.father,100),phone,clean(body.address),clean(body.education,100),course,clean(body.duration,80),clean(body.notes,500),"Pending",now,now]];
      await sheetRequest("/values/"+encodeURIComponent("'Students'!A:L")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:"POST",body:JSON.stringify({majorDimension:"ROWS",values})});
      return json({ok:true,student:mapRow(values[0])},201);
    }
  }catch(error){return json({error:error instanceof Error?error.message:"সার্ভার সমস্যা হয়েছে।"},500);}
}
export const config:Config={path:"/api/students",rateLimit:{action:"rate_limit",aggregateBy:"ip",windowSize:60,windowLimit:60}};
