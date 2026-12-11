const cfg=window.ZIPMM_SUPABASE;
const db=window.supabase.createClient(cfg.url,cfg.publishableKey);
const bucket='zipmm-webtoons';
let comics=[],filtered=[];
const saved=new Set((JSON.parse(localStorage.getItem('zipmm-saved')||'[]')).map(String));
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const coverUrl=p=>p?db.storage.from(bucket).getPublicUrl(p).data.publicUrl:'';
function card(c){const img=coverUrl(c.poster_path);return '<article class="comic-card"><div class="cover" data-read="'+c.id+'" style="--cover:linear-gradient(145deg,#29344b,#875b84 65%,#211d32)">'+(img?'<img class="cover-image" loading="lazy" src="'+esc(img)+'" alt="'+esc(c.title_my)+'">':'<div class="cover-art">漫</div>')+'<div><span class="cover-label">ZIPMM ORIGINAL</span><h3>'+esc(c.title_my)+'</h3></div><button class="save-btn '+(saved.has(String(c.id))?'saved':'')+'" data-save="'+c.id+'" aria-label="Save '+esc(c.title_my)+'">'+(saved.has(String(c.id))?'♥':'♡')+'</button></div><div class="comic-meta"><span>'+esc((c.genres||[]).join(' · ')||'Webtoon')+'</span><span>Read now ↗</span></div></article>'}
function renderShelf(id,items){const el=$(id);if(!el)return;el.innerHTML=items.map(card).join('')||'<p class="empty-state">ဒီအမျိုးအစား Webtoon မရှိသေးပါ။</p>'}
function render(){const cards=filtered.map(card).join('');$('comicGrid').innerHTML=cards||'<p class="empty-state">လောလောဆယ် Publish လုပ်ထားတဲ့ Webtoon မရှိသေးပါ။ Creator Studio မှာ Webtoon တင်နိုင်ပါတယ်။</p>';$('libraryGrid').innerHTML=comics.filter(c=>saved.has(String(c.id))).map(card).join('')||'<p class="empty-state">သိမ်းထားတဲ့ Webtoon မရှိသေးပါ။ Webtoon တစ်ခုကို ♡ နှိပ်ပြီး သိမ်းနိုင်ပါတယ်။</p>';$('libraryCount').textContent=saved.size+' saved';const has=(c,terms)=>(c.genres||[]).some(g=>terms.some(t=>String(g).toLowerCase().includes(t)));renderShelf('actionGrid',comics.filter(c=>has(c,['action','adventure'])));renderShelf('romanceGrid',comics.filter(c=>has(c,['romance','drama','comedy'])));renderShelf('fantasyGrid',comics.filter(c=>has(c,['fantasy','supernatural'])));renderShelf('comedyGrid',comics.filter(c=>has(c,['comedy','slice of life'])));renderShelf('mysteryGrid',comics.filter(c=>has(c,['mystery','thriller','horror'])));renderShelf('discoverGrid',comics.slice(0,18));updateProgress()}
async function loadLatestEpisodes(){const box=$('latestUpdates');if(!box)return;const {data,error}=await db.from('episodes').select('id,episode_number,title_my,created_at,seasons!inner(title_id,titles!inner(id,title_my,poster_path,genres))').eq('is_published',true).order('created_at',{ascending:false}).limit(12);if(error||!data?.length){box.innerHTML='<p class="empty-state">Episode အသစ်များ မရှိသေးပါ။</p>';return}box.innerHTML=data.map(ep=>{const title=ep.seasons?.titles; if(!title)return '';const image=coverUrl(title.poster_path);const stamp=ep.created_at?new Date(ep.created_at).toLocaleDateString():'';return '<article class="update-row" data-read="'+title.id+'"><img src="'+esc(image)+'" alt="" loading="lazy"><div class="update-copy"><b>'+esc(title.title_my)+'</b><span>Episode '+esc(ep.episode_number)+(ep.title_my?' · '+esc(ep.title_my):'')+'</span><small>'+esc((title.genres||[]).join(' · '))+(stamp?' · '+esc(stamp):'')+'</small></div><span class="update-arrow">›</span></article>'}).join('')||'<p class="empty-state">Episode အသစ်များ မရှိသေးပါ။</p>'}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function save(id){id=String(id);saved.has(id)?saved.delete(id):saved.add(id);localStorage.setItem('zipmm-saved',JSON.stringify([...saved]));render();toast(saved.has(id)?'Library ထဲသိမ်းပြီးပါပြီ':'Library မှဖယ်ရှားပြီးပါပြီ')}
async function loadTitles(){const {data,error}=await db.from('titles').select('id,title_my,synopsis_my,genres,poster_path').eq('content_type','series').eq('is_published',true).order('created_at',{ascending:false});if(error){$('comicGrid').innerHTML='<p class="empty-state">Webtoon များဖတ်မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။</p>';return}comics=data||[];filtered=comics;render();loadLatestEpisodes()}
let readerEpisodes=[],readerIndex=0;
async function openReader(id){const c=comics.find(x=>String(x.id)===String(id));if(!c)return;$('readerTitle').textContent=c.title_my;$('readerContent').innerHTML='<p class="empty-state">Episode များကို ဖတ်ရှုနေပါသည်…</p>';$('reader').classList.remove('hidden');document.body.style.overflow='hidden';$('readerSave').textContent=saved.has(String(id))?'♥ Saved':'♡ Save';$('readerSave').dataset.id=id;
const {data:seasons,error}=await db.from('seasons').select('id,season_number').eq('title_id',id).order('season_number');if(error||!seasons?.length){$('readerContent').innerHTML='<p class="empty-state">Episode မတင်ရသေးပါ။</p>';return}
const {data:eps,error:epError}=await db.from('episodes').select('id,episode_number,title_my,synopsis_my,page_paths').eq('season_id',seasons[0].id).eq('is_published',true).order('episode_number');if(epError||!eps?.length){$('readerContent').innerHTML='<p class="empty-state">ဖတ်ရန် Episode မရှိသေးပါ။</p>';return}
readerEpisodes=eps;readerIndex=0;
function showEpisode(i){if(i<0||i>=readerEpisodes.length)return;readerIndex=i;const ep=readerEpisodes[i];$('readerContent').innerHTML='<div class="reader-episode-head"><label>Episode <select id="readerEpisodeSelect">'+readerEpisodes.map((e,n)=>'<option value="'+n+'" '+(n===i?'selected':'')+'>'+e.episode_number+' · '+esc(e.title_my||'')+'</option>').join('')+'</select></label><h2>'+esc(ep.title_my||('Episode '+ep.episode_number))+'</h2><p>'+esc(ep.synopsis_my||'')+'</p></div><div class="reader-pages">'+(ep.page_paths||[]).map((p,n)=>'<img loading="'+(n<2?'eager':'lazy')+'" src="'+esc(coverUrl(p))+'" alt="Page '+(n+1)+'">').join('')+'</div><div class="reader-episode-nav"><button id="readerPrev" '+(i===0?'disabled':'')+'>← Previous</button><button id="readerNext" '+(i===readerEpisodes.length-1?'disabled':'')+'>Next →</button></div>';$('readerEpisodeSelect').onchange=e=>showEpisode(Number(e.target.value));$('readerPrev').onclick=()=>showEpisode(i-1);$('readerNext').onclick=()=>showEpisode(i+1);$('reader').scrollTop=0}
showEpisode(0)}
document.addEventListener('click',e=>{const s=e.target.closest('[data-save]'),r=e.target.closest('[data-read]'),g=e.target.closest('[data-genre]');if(s){e.stopPropagation();save(s.dataset.save)}else if(r)location.href='reader.html?title='+encodeURIComponent(r.dataset.read);else if(g){const genre=g.dataset.genre.toLowerCase();filtered=comics.filter(c=>(c.genres||[]).some(x=>x.toLowerCase().includes(genre)));render();($('featured')||$('comicGrid'))?.scrollIntoView({behavior:'smooth'})}});
$('closeReader').onclick=()=>{$('reader').classList.add('hidden');document.body.style.overflow=''};
$('readerSave').onclick=e=>save(e.currentTarget.dataset.id);
const overlay=$('searchOverlay');$('searchToggle').onclick=()=>{overlay.classList.remove('hidden');$('searchInput').focus()};$('closeSearch').onclick=()=>overlay.classList.add('hidden');overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.classList.add('hidden')});
$('searchInput').oninput=e=>{const q=e.target.value.toLowerCase();$('searchResults').innerHTML=comics.filter(c=>(c.title_my+' '+(c.genres||[]).join(' ')+' '+(c.synopsis_my||'')).toLowerCase().includes(q)).map(c=>'<div class="result-row" data-result="'+c.id+'">'+esc(c.title_my)+'<small>'+esc((c.genres||[]).join(' · '))+'</small></div>').join('')||'<p class="empty-state">ရှာမတွေ့ပါ။</p>'};
$('searchResults').onclick=e=>{const r=e.target.closest('[data-result]');if(r){overlay.classList.add('hidden');location.href='reader.html?title='+encodeURIComponent(r.dataset.result)}};
$('profileBtn').onclick=()=>location.href='community.html?auth=1';const creatorBtn=$('creatorBtn');if(creatorBtn)creatorBtn.onclick=()=>location.href='creator.html';$('year').textContent=new Date().getFullYear();
const carousel=$('comicGrid'),progress=$('carouselProgress'),status=$('carouselStatus');
function updateProgress(){if(!carousel||!progress||!status)return;const max=Math.max(0,carousel.scrollWidth-carousel.clientWidth),ratio=max?carousel.scrollLeft/max:0;progress.style.width=Math.max(12.5,ratio*100)+'%';const total=Math.max(1,filtered.length);status.textContent=String(Math.min(total,Math.max(1,Math.round(ratio*(total-1))+1))).padStart(2,'0')+' / '+String(total).padStart(2,'0')}
if(carousel)carousel.addEventListener('scroll',updateProgress,{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();overlay.classList.add('hidden');if(!$('reader').classList.contains('hidden')){$('reader').classList.add('hidden');document.body.style.overflow=''}}});
loadTitles();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
const menuToggle=$('menuToggle'),mainNav=$('mainNav');
function closeMenu(){if(!menuToggle||!mainNav)return;mainNav.classList.remove('nav-open');menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Open navigation')}
if(menuToggle&&mainNav){
 const setMenu=open=>{
  mainNav.classList.toggle('nav-open',open);
  menuToggle.setAttribute('aria-expanded',String(open));
  menuToggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  menuToggle.textContent=open?'✕':'☰';
 };
 setMenu(false);
 menuToggle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setMenu(!mainNav.classList.contains('nav-open'))});
 mainNav.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false)});
 document.addEventListener('click',e=>{if(!mainNav.contains(e.target)&&!menuToggle.contains(e.target))setMenu(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)});
}


// Horizontal shelf navigation used by every homepage carousel.
document.addEventListener('click',e=>{const b=e.target.closest('[data-scroll][data-target]');if(!b)return;const el=$(b.dataset.target);if(el)el.scrollBy({left:Number(b.dataset.scroll)*el.clientWidth*.82,behavior:'smooth'})});
