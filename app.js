const comics=[
{id:1,title:"Moonlit Promise",genre:"Romance · Fantasy",tag:"NEW EPISODE",symbol:"月",color:"linear-gradient(145deg,#253653,#9c628d 65%,#29223f)",episodes:24,description:"A mysterious promise written beneath a moon that never sets."},
{id:2,title:"The Ember Crown",genre:"Fantasy · Action",tag:"TRENDING",symbol:"火",color:"linear-gradient(145deg,#522b35,#d17b69 60%,#271c30)",episodes:18,description:"An ordinary student discovers a power that could reshape the kingdom."},
{id:3,title:"After the Rain",genre:"Drama · Romance",tag:"COMPLETED",symbol:"雨",color:"linear-gradient(145deg,#31505b,#8ba5a4 60%,#293448)",episodes:42,description:"Two strangers meet again in the city where their memories began."},
{id:4,title:"Paper Kingdom",genre:"Mystery · Drama",tag:"EDITOR'S PICK",symbol:"紙",color:"linear-gradient(145deg,#34304c,#a28aaf 60%,#29253d)",episodes:12,description:"Every page in an old book reveals a secret about its reader."},
{id:5,title:"Starfall Academy",genre:"Fantasy · Drama",tag:"POPULAR",symbol:"星",color:"linear-gradient(145deg,#263d5c,#6688ad 60%,#29233f)",episodes:31,description:"At a school for sky-born magic, one student has no star."},
{id:6,title:"Crimson Echo",genre:"Action · Mystery",tag:"NEW",symbol:"響",color:"linear-gradient(145deg,#512b42,#b35e75 60%,#251b31)",episodes:9,description:"A city hears a strange melody every night at midnight."},
{id:7,title:"Little Sun Cafe",genre:"Romance · Slice of Life",tag:"FEEL GOOD",symbol:"☀",color:"linear-gradient(145deg,#75503e,#d7a477 60%,#45334a)",episodes:27,description:"A tiny cafe brings unexpected warmth to a rainy street."},
{id:8,title:"Beyond Zero",genre:"Sci-fi · Action",tag:"UPDATING",symbol:"零",color:"linear-gradient(145deg,#203e4b,#4d8b91 60%,#24243d)",episodes:15,description:"The last signal from Earth arrives from the future."}
];
const saved=new Set(JSON.parse(localStorage.getItem('zipmm-saved')||'[]'));
const grid=document.getElementById('comicGrid'),library=document.getElementById('libraryGrid');
function card(c){return `<article class="comic-card"><div class="cover" style="--cover:${c.color}" data-read="${c.id}"><div class="cover-art">${c.symbol}</div><div><span class="cover-label">${c.tag}</span><h3>${c.title}</h3></div><button class="save-btn ${saved.has(c.id)?'saved':''}" data-save="${c.id}" aria-label="Save ${c.title}">${saved.has(c.id)?'♥':'♡'}</button></div><div class="comic-meta"><span>${c.genre}</span><span>${c.episodes} eps</span></div></article>`}
function render(){grid.innerHTML=comics.map(card).join('');library.innerHTML=[...saved].map(id=>comics.find(c=>c.id===id)).filter(Boolean).map(card).join('')||'<p class="empty-state">Your saved stories will appear here. Tap ♡ on any comic to keep it close.</p>';document.getElementById('libraryCount').textContent=saved.size+' saved'}
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function save(id){saved.has(id)?saved.delete(id):saved.add(id);localStorage.setItem('zipmm-saved',JSON.stringify([...saved]));render();toast(saved.has(id)?'Added to your library':'Removed from your library')}
function openReader(id){const c=comics.find(x=>x.id===id);if(!c)return;document.getElementById('readerTitle').textContent=c.title;document.getElementById('readerContent').innerHTML='<div class="episode-panel">ZIPMM ORIGINAL<br>'+c.title+'<small>EPISODE 01 · A NEW BEGINNING</small></div>'+Array.from({length:5},(_,i)=>'<div class="episode-panel">'+(i===0?'Every story begins somewhere...':i===4?'TO BE CONTINUED':'✦')+'<small>COMIC PREVIEW PANEL '+(i+1)+'</small></div>').join('');document.getElementById('reader').classList.remove('hidden');document.body.style.overflow='hidden';document.getElementById('readerSave').textContent=saved.has(id)?'♥ Saved':'♡ Save';document.getElementById('readerSave').dataset.id=id}
document.addEventListener('click',e=>{const s=e.target.closest('[data-save]'),r=e.target.closest('[data-read]'),g=e.target.closest('[data-genre]');if(s){e.stopPropagation();save(Number(s.dataset.save))}else if(r)openReader(Number(r.dataset.read));else if(g){const genre=g.dataset.genre;grid.innerHTML=comics.filter(c=>c.genre.toLowerCase().includes(genre.toLowerCase())).map(card).join('')||'<p class="empty-state">More stories in this genre are coming soon.</p>';updateCarouselProgress();document.getElementById('explore').scrollIntoView({behavior:'smooth'})}});
document.getElementById('closeReader').onclick=()=>{document.getElementById('reader').classList.add('hidden');document.body.style.overflow=''};document.getElementById('readerSave').onclick=e=>save(Number(e.currentTarget.dataset.id));
const overlay=document.getElementById('searchOverlay');document.getElementById('searchToggle').onclick=()=>{overlay.classList.remove('hidden');document.getElementById('searchInput').focus()};document.getElementById('closeSearch').onclick=()=>overlay.classList.add('hidden');document.getElementById('searchInput').oninput=e=>{const q=e.target.value.toLowerCase();document.getElementById('searchResults').innerHTML=comics.filter(c=>(c.title+' '+c.genre).toLowerCase().includes(q)).map(c=>'<div class="result-row" data-result="'+c.id+'">'+c.title+'<small>'+c.genre+'</small></div>').join('')||'<p class="empty-state">No stories found.</p>'};document.getElementById('searchResults').onclick=e=>{const row=e.target.closest('[data-result]');if(row){overlay.classList.add('hidden');openReader(Number(row.dataset.result))}};
document.getElementById('profileBtn').onclick=()=>toast('Account sign-in will be added with the backend setup.');document.getElementById('creatorBtn').onclick=()=>toast('Creator tools are planned for the next development stage.');document.getElementById('year').textContent=new Date().getFullYear();render();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
/* Mouse, touch and arrow navigation for the comic carousel */
const carousel=document.getElementById('comicGrid');
const progress=document.getElementById('carouselProgress');
const status=document.getElementById('carouselStatus');
function updateCarouselProgress(){
 if(!carousel||!progress||!status)return;
 const max=Math.max(0,carousel.scrollWidth-carousel.clientWidth);
 const ratio=max?carousel.scrollLeft/max:0;
 progress.style.width=(Math.max(12.5,ratio*100))+'%';
 const current=Math.min(comics.length,Math.max(1,Math.round(ratio*(comics.length-1))+1));
 status.textContent=String(current).padStart(2,'0')+' / '+String(comics.length).padStart(2,'0');
}
document.getElementById('slidePrev').addEventListener('click',()=>carousel.scrollBy({left:-carousel.clientWidth*.82,behavior:'smooth'}));
document.getElementById('slideNext').addEventListener('click',()=>carousel.scrollBy({left:carousel.clientWidth*.82,behavior:'smooth'}));
carousel.addEventListener('scroll',updateCarouselProgress,{passive:true});
carousel.addEventListener('keydown',e=>{if(e.key==='ArrowRight')carousel.scrollBy({left:carousel.clientWidth*.7,behavior:'smooth'});if(e.key==='ArrowLeft')carousel.scrollBy({left:-carousel.clientWidth*.7,behavior:'smooth'})});
let dragStart=0,dragScroll=0,isDragging=false;
carousel.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){isDragging=true;dragStart=e.clientX;dragScroll=carousel.scrollLeft;carousel.classList.add('dragging')}});
window.addEventListener('pointerup',()=>{isDragging=false;carousel.classList.remove('dragging')});
carousel.addEventListener('pointermove',e=>{if(!isDragging)return;carousel.scrollLeft=dragScroll-(e.clientX-dragStart)});

updateCarouselProgress();
