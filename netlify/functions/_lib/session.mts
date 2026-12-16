const enc=new TextEncoder();
const COOKIE="bc_admin_session";
function b64url(bytes:Uint8Array){return btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");}
function fromB64url(s:string){const raw=atob(s.replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function sign(value:string){const secret=Netlify.env.get("SESSION_SECRET");if(!secret||secret.length<32)throw new Error("SESSION_SECRET must be at least 32 characters");const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64url(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(value))));}
export async function createSession(){const payload=b64url(enc.encode(JSON.stringify({exp:Date.now()+6*60*60*1000,nonce:crypto.randomUUID()})));return payload+"."+await sign(payload);}
export async function isAdmin(req:Request){const cookie=req.headers.get("cookie")||"";const raw=cookie.split(";").map(v=>v.trim()).find(v=>v.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);if(!raw)return false;const [payload,signature]=raw.split(".");if(!payload||!signature)return false;try{if(await sign(payload)!==signature)return false;const data=JSON.parse(new TextDecoder().decode(fromB64url(payload)));return Number(data.exp)>Date.now();}catch{return false;}}
export function sessionCookie(value:string){return COOKIE+"="+value+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=21600";}
export function clearSessionCookie(){return COOKIE+"=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";}
