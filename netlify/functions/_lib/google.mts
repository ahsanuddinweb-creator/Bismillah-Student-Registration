const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const json64 = (v: unknown) => b64url(enc.encode(JSON.stringify(v)));
function pemBytes(pem: string) {
  const clean = pem.replace(/\\n/g,"\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const raw = atob(clean); return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
const STUDENT_HEADERS = [
  "Registration ID", "Student Name", "Father/Guardian Name", "Phone",
  "Address", "Education", "Course", "Duration", "Notes", "Status",
  "Created At", "Updated At"
] as const;

export async function sheetsAccessToken() {
  const email=Netlify.env.get("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const key=Netlify.env.get("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY");
  if(!email||!key) throw new Error("Google Sheets সংযোগের credentials Netlify-তে সেট করা হয়নি।");
  const now=Math.floor(Date.now()/1000);
  const unsigned=json64({alg:"RS256",typ:"JWT"})+"."+json64({iss:email,scope:"https://www.googleapis.com/auth/spreadsheets",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
  const cryptoKey=await crypto.subtle.importKey("pkcs8",pemBytes(key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",cryptoKey,enc.encode(unsigned)));
  const assertion=unsigned+"."+b64url(signature);
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  const data=await response.json(); if(!response.ok||!data.access_token) throw new Error("Google authentication failed");
  return data.access_token as string;
}
export async function sheetRequest(path:string,init:RequestInit={}) {
  const id=Netlify.env.get("STUDENT_SPREADSHEET_ID")||"1uMuN5RsMD07JXdDuaqJ3aGeHTvAV3rDTLZBcwBFgz1E";
  const token=await sheetsAccessToken();
  const response=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(id)+path,{...init,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(init.headers||{})}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error("Google Sheets request failed ("+response.status+")");
  return data;
}

/**
 * Read-only schema guard. Never creates, clears, reorders, or overwrites a tab.
 * Refuse all student reads/writes if the existing Students header row is unexpected.
 */
export async function assertStudentsSheet() {
  const data=await sheetRequest("/values/"+encodeURIComponent("'Students'!A1:L1"));
  const actual=(data.values?.[0]||[]).map((value:unknown)=>String(value??"").trim());
  const valid=STUDENT_HEADERS.every((header,index)=>actual[index]===header);
  if(!valid) throw new Error("আগের Google Sheet-এর Students ট্যাবের A1:L1 হেডার প্রত্যাশিত ফরম্যাটে নেই। কোনো তথ্য লেখা হয়নি। আগে হেডার যাচাই করুন।");
}
