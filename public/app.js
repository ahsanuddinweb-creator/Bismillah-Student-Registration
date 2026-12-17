const $ = (id) => document.getElementById(id);
let students = [];
async function api(path, options={}) {
  const response = await fetch(path, { credentials:'same-origin', headers:{'Content-Type':'application/json',...(options.headers||{})}, ...options });
  const data = await response.json().catch(()=>({error:'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি'}));
  if (!response.ok) throw new Error(data.error || 'অনুরোধ সম্পন্ন হয়নি');
  return data;
}
function show(view) {
  $('publicNotice').hidden = view !== 'public';
  $('loginView').hidden = view !== 'login';
  $('dashboard').hidden = view !== 'dashboard';
}
async function refresh() {
  const data = await api('/api/students');
  students = data.students || [];
  $('totalCount').textContent = students.length.toLocaleString('bn-BD');
  $('pendingCount').textContent = students.filter(s=>s.status==='Pending').length.toLocaleString('bn-BD');
  $('completedCount').textContent = students.filter(s=>s.status==='Completed').length.toLocaleString('bn-BD');
  renderRows();
}
function renderRows() {
  const q = $('search').value.trim().toLowerCase();
  const rows = students.filter(s=>[s.id,s.name,s.phone,s.course].some(v=>String(v||'').toLowerCase().includes(q)));
  $('studentRows').innerHTML = rows.length ? rows.map(s=>`<tr><td>${escapeHtml(s.id)}</td><td><b>${escapeHtml(s.name)}</b><br><small>${escapeHtml(s.phone)}</small></td><td>${escapeHtml(s.course)}</td><td><span class="status ${s.status==='Completed'?'completed':''}">${escapeHtml(s.status)}</span></td></tr>`).join('') : '<tr><td colspan="4">কোনো শিক্ষার্থী পাওয়া যায়নি।</td></tr>';
}
function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginError').textContent='';try{await api('/api/login',{method:'POST',body:JSON.stringify({password:$('password').value})});$('password').value='';show('dashboard');await refresh();}catch(err){$('loginError').textContent=err.message;}});
$('logoutBtn').addEventListener('click',async()=>{await api('/api/logout',{method:'POST',body:'{}'}).catch(()=>{});show('public');});
$('studentForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const values=Object.fromEntries(new FormData(form));$('formMessage').textContent='সংরক্ষণ হচ্ছে…';try{const result=await api('/api/students',{method:'POST',body:JSON.stringify(values)});form.reset();$('formMessage').textContent='রেজিস্ট্রেশন সংরক্ষিত হয়েছে: '+result.student.id;await refresh();}catch(err){$('formMessage').textContent=err.message;}});
$('search').addEventListener('input',renderRows);
(async()=>{try{await api('/api/me');show('dashboard');await refresh();}catch{show('public');const admin = location.pathname === '/admin' || new URLSearchParams(location.search).get('admin')==='1';if(admin)show('login');}})();