(()=>{'use strict';
const $=id=>document.getElementById(id),cfg=window.ZIPMM_SUPABASE,status=$('accountStatus');
if(!window.supabase?.createClient||!cfg?.url||!cfg?.publishableKey){status.textContent='အကောင့်စနစ် ချိတ်ဆက်မရပါ။ Internet ကိုစစ်ပြီး ပြန်ဖွင့်ပါ။';return}
const db=window.supabase.createClient(cfg.url,cfg.publishableKey);
function message(text,type=''){status.textContent=text;status.className='account-status '+type}
function selectTab(tab){const login=tab==='login';$('loginForm').hidden=!login;$('registerForm').hidden=login;$('loginTab').setAttribute('aria-selected',String(login));$('registerTab').setAttribute('aria-selected',String(!login));message('')}
$('loginTab').addEventListener('click',()=>selectTab('login'));
$('registerTab').addEventListener('click',()=>selectTab('register'));
function showSession(user){$('signedIn').hidden=!user;$('accountEmail').textContent=user?.email||'';$('loginForm').hidden=!!user;$('registerForm').hidden=!!user;$('loginTab').hidden=!!user;$('registerTab').hidden=!!user;if(user)message('အကောင့်ဝင်ပြီးပါပြီ။','ok')}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;message('Login ဝင်နေပါသည်…');try{const {data,error}=await db.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});if(error)throw error;showSession(data.user);message('အောင်မြင်စွာ Login ဝင်ပြီးပါပြီ။','ok')}catch(err){message('Login မအောင်မြင်ပါ: '+(err.message||'ပြန်ကြိုးစားပါ။'),'error')}finally{btn.disabled=false}});
$('registerForm').addEventListener('submit',async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;message('အကောင့်ဖွင့်နေပါသည်…');try{const {data,error}=await db.auth.signUp({email:$('registerEmail').value.trim(),password:$('registerPassword').value,options:{data:{display_name:$('registerName').value.trim()}}});if(error)throw error;if(data.session){showSession(data.user);message('အကောင့်ဖွင့်ပြီးပါပြီ။','ok')}else{selectTab('login');$('loginEmail').value=$('registerEmail').value.trim();message('အကောင့်ဖွင့်ပြီးပါပြီ။ Email အတည်ပြုရန် စာပို့ထားနိုင်ပါတယ်။ Inbox ကိုစစ်ပါ။','ok')}}catch(err){message('အကောင့်ဖွင့်မရပါ: '+(err.message||'ပြန်ကြိုးစားပါ။'),'error')}finally{btn.disabled=false}});
$('signOut').addEventListener('click',async()=>{const {error}=await db.auth.signOut();if(error){message(error.message,'error');return}showSession(null);selectTab('login');message('Logout လုပ်ပြီးပါပြီ။','ok')});
db.auth.getSession().then(({data,error})=>{if(error)throw error;showSession(data.session?.user||null)}).catch(err=>message('အကောင့်အခြေအနေ စစ်ဆေးမရပါ: '+err.message,'error'));
db.auth.onAuthStateChange((_event,session)=>showSession(session?.user||null));
})();