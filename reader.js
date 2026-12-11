(()=>{'use strict';
const $=s=>document.querySelector(s),cfg=window.ZIPMM_SUPABASE,db=window.supabase.createClient(cfg.url,cfg.publishableKey),bucket='zipmm-webtoons',titleId=new URLSearchParams(location.search).get('title');
let episodes=[],current=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=p=>db.storage.from(bucket).getPublicUrl(p).data.publicUrl;
async function load(){
 if(!titleId){$('#episodePages').innerHTML='<p class="reader-empty">Webtoon မရွေးထားပါ။</p>';return}
 const {data:title,error}=await db.from('titles').select('id,title_my,synopsis_my').eq('id',titleId).eq('is_published',true).single();
 if(error||!title){$('#episodePages').innerHTML='<p class="reader-empty">ဒီ Webtoon ကို ရှာမတွေ့ပါ။</p>';return}
 $('#titleName').textContent=title.title_my;$('#readerHeading').textContent=title.title_my;$('#titleSynopsis').textContent=title.synopsis_my||'';
 const {data:seasons,error:seasonError}=await db.from('seasons').select('id,season_number,title_my').eq('title_id',titleId).order('season_number');
 if(seasonError||!seasons?.length){$('#episodePages').innerHTML='<p class="reader-empty">Episode မတင်ရသေးပါ။</p>';return}
 const ids=seasons.map(s=>s.id);
 const {data,error:epError}=await db.from('episodes').select('id,season_id,episode_number,title_my,synopsis_my,page_paths').in('season_id',ids).eq('is_published',true).order('episode_number');
 if(epError||!data?.length){$('#episodePages').innerHTML='<p class="reader-empty">ဖတ်ရန် Episode မရှိသေးပါ။</p>';return}
 const order=new Map(seasons.map((s,i)=>[s.id,{...s,index:i}]));
 episodes=data.sort((a,b)=>(order.get(a.season_id)?.index-order.get(b.season_id)?.index)||a.episode_number-b.episode_number).map(e=>({...e,season:order.get(e.season_id)}));
 $('#episodeSelect').innerHTML=episodes.map((e,i)=>'<option value="'+i+'">'+esc(e.season?.title_my||('Season '+e.season?.season_number))+' · Episode '+e.episode_number+' · '+esc(e.title_my||'')+'</option>').join('');
 $('#episodeSelect').onchange=()=>show(Number($('#episodeSelect').value));$('#prevEpisode').onclick=()=>show(current-1);$('#nextEpisode').onclick=()=>show(current+1);$('#topNext').onclick=()=>show(current+1);show(0)
}
function show(i){
 if(i<0||i>=episodes.length)return;current=i;const e=episodes[i];$('#episodeSelect').value=String(i);
 $('#readerHeading').textContent=(e.season?.title_my||('Season '+e.season?.season_number))+' · Episode '+e.episode_number+' · '+(e.title_my||'');
 $('#episodePages').innerHTML='<div class="reader-info"><h2>'+esc(e.season?.title_my||('Season '+e.season?.season_number))+' · '+esc(e.title_my||('Episode '+e.episode_number))+'</h2><p>'+esc(e.synopsis_my||'')+'</p></div>'+(e.page_paths||[]).map((p,n)=>'<img loading="'+(n<2?'eager':'lazy')+'" src="'+esc(url(p))+'" alt="Episode page '+(n+1)+'">').join('')||'<p class="reader-empty">Episode ပုံမရှိပါ။</p>';
 $('#prevEpisode').disabled=i===0;$('#nextEpisode').disabled=i===episodes.length-1;$('#topNext').disabled=i===episodes.length-1;window.scrollTo({top:0,behavior:'smooth'})
}
load();
})();