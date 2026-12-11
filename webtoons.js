(()=>{'use strict';
const $=s=>document.querySelector(s),cfg=window.ZIPMM_SUPABASE;
const loginForm=$('#adminLogin'),loginStatus=$('#adminStatus');
if(!window.supabase?.createClient||!cfg?.url||!cfg?.publishableKey){
  if(loginStatus)loginStatus.textContent='Login စနစ် မဖွင့်နိုင်ပါ။ Internet ချိတ်ဆက်မှုကို စစ်ပြီး စာမျက်နှာကို ပြန်ဖွင့်ပါ။';
  console.error('ZIPMM: Supabase client/config unavailable');
  return;
}
const db=window.supabase.createClient(cfg.url,cfg.publishableKey),bucket='zipmm-webtoons';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=p=>db.storage.from(bucket).getPublicUrl(p).data.publicUrl;
let owner=null,series=[],seasonsByTitle={};
function status(msg){$('#adminStatus').textContent=msg}
async function loadWebtoons(){const grid=$('#webtoonGrid'),{data,error}=await db.from('titles').select('id,title_my,synopsis_my,genres,poster_path').eq('content_type','series').eq('is_published',true).order('created_at',{ascending:false});if(error){grid.innerHTML='<p class="empty">Webtoon များဖတ်မရပါ။ '+esc(error.message)+'</p>';return}if(!data?.length){grid.innerHTML='<p class="empty">လောလောဆယ် Publish လုပ်ထားတဲ့ Webtoon မရှိသေးပါ။</p>';return}grid.innerHTML=data.map(t=>'<article class="webtoon-card" data-id="'+esc(t.id)+'"><img loading="lazy" src="'+esc(t.poster_path?url(t.poster_path):'')+'" alt="'+esc(t.title_my)+'"><div><b>'+esc(t.title_my)+'</b><p>'+esc((t.genres||[]).join(' · '))+'</p><p>'+esc(t.synopsis_my||'ZIPMM Original Webtoon')+'</p></div></article>').join('')}
async function loadFlipbooks(){const grid=$('#flipbookGrid'),{data,error}=await db.from('flipbooks').select('id,title,description,cover_path,created_at').eq('is_published',true).order('created_at',{ascending:false});if(error){grid.innerHTML='<p class="empty">FlipBook များဖတ်မရပါ။ ခဏနောက် ပြန်ကြိုးစားပါ။</p>';return}if(!data?.length){grid.innerHTML='<p class="empty">PDF FlipBook မတင်ရသေးပါ။</p>';return}grid.innerHTML=data.map(b=>'<a class="flip-card" href="flipbook.html?id='+encodeURIComponent(b.id)+'">'+(b.cover_path?'<img loading="lazy" src="'+esc(url(b.cover_path))+'" alt="">':'<div class="flip-placeholder">▤</div>')+'<div><b>'+esc(b.title)+'</b><small>'+esc((b.description||'').slice(0,90))+'</small></div></a>').join('')}
function selectTab(tab,updateUrl=true){const isFlip=tab==='flipbooks';const activePanel=isFlip?$('#flipbookPanel'):$('#webtoonPanel');activePanel.prepend($('#ownerAccess'));$('#webtoonPanel').hidden=isFlip;$('#flipbookPanel').hidden=!isFlip;$('#webtoonTab').setAttribute('aria-selected',String(!isFlip));$('#flipbookTab').setAttribute('aria-selected',String(isFlip));if(updateUrl){const u=new URL(location.href);if(isFlip)u.searchParams.set('tab','flipbooks');else u.searchParams.delete('tab');history.replaceState({},'',u)}}
async function upload(file,folder){const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'');const path=folder+'/'+owner.id+'/'+crypto.randomUUID()+'.'+ext;const {error}=await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type,cacheControl:'3600'});if(error)throw error;return path}
async function loadAdminLists(){const {data,error}=await db.from('titles').select('id,title_my,is_published').eq('content_type','series').order('created_at',{ascending:false});if(error){status('Webtoon စာရင်းဖတ်မရပါ: '+error.message);console.error(error);return}series=data||[];$('#episodeSeries').innerHTML='<option value="">Webtoon ရွေးပါ</option>'+series.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.title_my)+'</option>').join('');$('#episodeSeason').innerHTML='<option value="">အရင် Webtoon ရွေးပါ</option>';$('#adminSeriesList').innerHTML=series.map(s=>'<div class="admin-row"><span>'+esc(s.title_my)+' · '+(s.is_published?'Published':'Draft')+'</span>'+(s.is_published?'':'<button class="browse-tab" data-publish="'+esc(s.id)+'">Publish</button>')+'</div>').join('')||'<p class="empty">Webtoon မရှိသေးပါ။</p>';const {data:books,error:be}=await db.from('flipbooks').select('id,title,is_published').order('created_at',{ascending:false});if(be){status(be.message);return}$('#adminFlipbookList').innerHTML=(books||[]).map(b=>'<div class="admin-row"><span>'+esc(b.title)+' · '+(b.is_published?'Published':'Draft')+'</span></div>').join('')||'<p class="empty">FlipBook မရှိသေးပါ။</p>'}
async function loadSeasonChoices(titleId){const sel=$('#episodeSeason');if(!sel)return;sel.innerHTML='<option value="">Season ရွေးပါ</option>';if(!titleId){sel.innerHTML='<option value="">အရင် Webtoon ရွေးပါ</option>';return}const {data,error}=await db.from('seasons').select('id,season_number,title_my').eq('title_id',titleId).order('season_number');if(error){status('Season စာရင်းဖတ်မရပါ: '+error.message);console.error(error);return}for(const s of(data||[])){const o=document.createElement('option');o.value=s.id;o.textContent=(s.title_my||('Season '+s.season_number))+' (#'+s.season_number+')';sel.append(o)}if(!data?.length)status('ဒီ Webtoon မှာ Season မရှိသေးပါ။ Season အသစ်ဖန်တီးပါ။')}
async function verifySession(session){owner=null;$('#adminTools').hidden=true;$('#webtoonAdminTools').hidden=true;$('#flipbookAdminTools').hidden=true;$('#adminLogin').hidden=false;if(!session?.user){status('Admin လုပ်ဆောင်ရန် Owner Account ဖြင့် ဝင်ပါ။');return}const {data,error}=await db.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(error||data?.role!=='owner'){await db.auth.signOut();status('ဒီ Account မှာ Admin / Owner ခွင့်ပြုချက်မရှိပါ။');return}owner=session.user;$('#adminLogin').hidden=true;$('#adminTools').hidden=false;$('#webtoonAdminTools').hidden=false;$('#flipbookAdminTools').hidden=false;status('Owner အဖြစ် ဝင်ရောက်ထားပါသည်။');await loadAdminLists()}
async function handleOwnerLogin(e){
 e.preventDefault();
 const btn=loginForm.querySelector('button[type="submit"]');
 if(btn)btn.disabled=true;
 status('အကောင့်ဝင်နေပါသည်…');
 try{
  const email=$('#adminEmail').value.trim(),password=$('#adminPassword').value;
  if(!email||!password){status('Email နဲ့ Password ဖြည့်ပေးပါ။');return}
  const {data,error}=await db.auth.signInWithPassword({email,password});
  if(error){status('Login မအောင်မြင်ပါ: '+error.message);return}
  await verifySession(data.session);
 }catch(err){
  console.error('ZIPMM owner login error:',err);
  status('Login လုပ်ရာတွင် ပြဿနာရှိနေပါသည်။ Internet ကိုစစ်ပြီး ပြန်ကြိုးစားပါ။');
 }finally{if(btn)btn.disabled=false}
}
loginForm.addEventListener('submit',handleOwnerLogin);
$('#adminSignOut').addEventListener('click',async()=>{await db.auth.signOut();owner=null;$('#adminTools').hidden=true;$('#webtoonAdminTools').hidden=true;$('#flipbookAdminTools').hidden=true;$('#adminLogin').hidden=false;status('Sign out လုပ်ပြီးပါပြီ။')});
$('#adminSeriesForm').addEventListener('submit',async e=>{e.preventDefault();if(!owner)return;const btn=e.submitter;btn.disabled=true;try{const file=$('#seriesCover').files[0];if(!file)throw Error('Cover ပုံရွေးပါ။');const poster=await upload(file,'covers');const genres=$('#seriesGenres').value.split(',').map(x=>x.trim()).filter(Boolean);const {data:title,error}=await db.from('titles').insert({title_my:$('#seriesTitle').value.trim(),synopsis_my:$('#seriesSynopsis').value.trim(),content_type:'series',genres,poster_path:poster,is_published:false,uploaded_by:owner.id}).select().single();if(error)throw error;const {error:se}=await db.from('seasons').insert({title_id:title.id,season_number:1,title_my:'Season 1'});if(se)throw se;e.target.reset();status('Webtoon ကို Draft အဖြစ် သိမ်းပြီးပါပြီ။ Publish ခလုတ်နှိပ်ပြီး Browse မှာ ပြပါ။');await loadAdminLists()}catch(err){status('တင်မရပါ: '+(err.message||'Unknown error'))}finally{btn.disabled=false}});
$('#episodeSeries').addEventListener('change',()=>loadSeasonChoices($('#episodeSeries').value));
$('#addSeasonBtn').addEventListener('click',async()=>{
 if(!owner){status('Owner Account ဖြင့် အရင် Login ဝင်ပါ။');return}
 const titleId=$('#episodeSeries').value;
 if(!titleId){status('Webtoon ကို အရင်ရွေးပါ။');$('#episodeSeries').focus();return}
 const nameInput=$('#newSeasonName');
 try{
  const {data:existing,error}=await db.from('seasons').select('season_number').eq('title_id',titleId).order('season_number',{ascending:false}).limit(1);
  if(error)throw error;
  const next=(existing?.[0]?.season_number||0)+1;
  const name=(nameInput?.value||'').trim()||('Season '+next);
  const btn=$('#addSeasonBtn');btn.disabled=true;status('Season ဖန်တီးနေပါသည်…');
  const {data,error:insertError}=await db.from('seasons').insert({title_id:titleId,season_number:next,title_my:name}).select().single();
  if(insertError)throw insertError;
  await loadSeasonChoices(titleId);$('#episodeSeason').value=data.id;
  if(nameInput)nameInput.value='';
  status('Season အသစ် ဖန်တီးပြီးပါပြီ။');
 }catch(err){console.error('ZIPMM season create:',err);status('Season ဖန်တီးမရပါ: '+(err.message||'ပြန်ကြိုးစားပါ။'))}
 finally{$('#addSeasonBtn').disabled=false}
});
$('#adminEpisodeForm').addEventListener('submit',async e=>{e.preventDefault();if(!owner)return;const btn=e.submitter;btn.disabled=true;try{const titleId=$('#episodeSeries').value,seasonId=$('#episodeSeason').value,files=[...$('#episodePages').files];if(!titleId)throw Error('Webtoon ရွေးပါ။');if(!seasonId)throw Error('Season ရွေးပါ။');if(!files.length||files.length>30)throw Error('ပုံ ၁ မှ ၃၀ အထိ ရွေးပါ။');const paths=[];for(const f of files){if(!f.type.startsWith('image/'))throw Error('ပုံဖိုင်များသာ တင်နိုင်ပါတယ်။');paths.push(await upload(f,'pages'))}const {error}=await db.from('episodes').insert({season_id:seasonId,episode_number:Number($('#episodeNumber').value),title_my:$('#episodeTitle').value.trim(),synopsis_my:$('#episodeSynopsis').value.trim(),page_paths:paths,is_published:true});if(error)throw error;e.target.reset();status('Episode တင်ပြီးပါပြီ။')}catch(err){status('Episode တင်မရပါ: '+(err.message||'Unknown error'))}finally{btn.disabled=false}});
$('#adminFlipbookForm').addEventListener('submit',async e=>{e.preventDefault();if(!owner)return;const btn=e.submitter;btn.disabled=true;let pdfPath=null,coverPath=null;try{const pdf=$('#flipbookPdf').files[0];if(!pdf||pdf.type!=='application/pdf')throw Error('PDF ဖိုင်ကို ရွေးပါ။');if(pdf.size>50*1024*1024)throw Error('PDF ဖိုင် 50 MB ထက် မကျော်ရပါ။');pdfPath=await upload(pdf,'flipbooks');const cover=$('#flipbookCover').files[0];if(cover){if(!cover.type.startsWith('image/'))throw Error('Cover ပုံဖိုင် မမှန်ပါ။');coverPath=await upload(cover,'flipbook-covers')}const {error}=await db.from('flipbooks').insert({title:$('#flipbookTitle').value.trim(),description:$('#flipbookDescription').value.trim(),pdf_path:pdfPath,cover_path:coverPath,file_size_bytes:pdf.size,is_published:$('#flipbookPublish').checked,uploaded_by:owner.id});if(error)throw error;e.target.reset();status('PDF FlipBook တင်ပြီးပါပြီ။');await loadAdminLists()}catch(err){status('FlipBook တင်မရပါ: '+(err.message||'Unknown error'));if(pdfPath)await db.storage.from(bucket).remove([pdfPath]);if(coverPath)await db.storage.from(bucket).remove([coverPath])}finally{btn.disabled=false}});
$('#adminSeriesList').addEventListener('click',async e=>{const b=e.target.closest('[data-publish]');if(!b||!owner)return;b.disabled=true;const {error}=await db.from('titles').update({is_published:true}).eq('id',b.dataset.publish);if(error)status(error.message);else{status('Webtoon Publish လုပ်ပြီးပါပြီ။');await loadAdminLists();await loadWebtoons()}});
$('#webtoonTab').addEventListener('click',()=>selectTab('webtoons'));$('#flipbookTab').addEventListener('click',()=>selectTab('flipbooks'));$('#webtoonGrid').addEventListener('click',e=>{const card=e.target.closest('[data-id]');if(card)location.href='reader.html?title='+encodeURIComponent(card.dataset.id)});
selectTab(new URLSearchParams(location.search).get('tab')==='flipbooks'?'flipbooks':'webtoons',false);
db.auth.getSession().then(({data,error})=>{if(error)throw error;return verifySession(data.session)}).catch(err=>{console.error(err);status('အကောင့်စစ်ဆေးမရပါ။ Internet ချိတ်ဆက်မှုကို စစ်ပါ။')});
db.auth.onAuthStateChange((_event,session)=>{verifySession(session).catch(err=>{console.error(err);status('အကောင့်အခြေအနေ စစ်ဆေးမရပါ။')})});
loadWebtoons();loadFlipbooks();
})();