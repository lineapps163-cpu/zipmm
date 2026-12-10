(() => {
'use strict';
const $ = (s, root=document) => root.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = message => { const node=$('#toast'); node.textContent=message; node.classList.add('show'); window.setTimeout(()=>node.classList.remove('show'),2600); };
const showModal = id => $('#'+id).classList.remove('hidden');
const hideModal = id => $('#'+id).classList.add('hidden');
const bucket = 'zipmm-community';
const cfg = window.ZIPMM_SUPABASE;
if (!window.supabase || !cfg) { $('#connectionState').textContent='CONFIG ERROR'; $('#posts').innerHTML='<p class="empty-state">ZIPMM backend configuration could not load. Please refresh later.</p>'; return; }
const db = window.supabase.createClient(cfg.url, cfg.publishableKey);
let user=null, profile=null, isOwner=false, posts=[], stories=[], people=[], follows=new Set(), activeShare=null, activeConversation=null, realtime=null, selectedPostFiles=[], selectedStory=null;
const profileMap = new Map();

function mediaUrl(path){ return db.storage.from(bucket).getPublicUrl(path).data.publicUrl; }
function isVideo(path){ return /\.(mp4|webm|mov)$/i.test(path||''); }
function initials(name){ return esc((name||'Z').trim().slice(0,1).toUpperCase()); }
function requireLogin(){ if(!user){ $('#authMessage').textContent='Please sign in or create an account to use this feature.'; showAuth(false); return false; } return true; }
function showAuth(signup){ $('#authTitle').textContent=signup?'Create your account':'Sign in'; $('#authIntro').textContent=signup?'Join ZIPMM to follow creators and connect with readers.':'Sign in to like, comment, follow and chat.'; $('#displayNameField').classList.toggle('hidden',!signup); $('#authPassword').autocomplete=signup?'new-password':'current-password'; $('#authSubmit').textContent=signup?'Create account':'Sign in'; $('#authSwitch').textContent=signup?'Already have an account? Sign in':'New to ZIPMM? Create an account'; $('#authForm').dataset.mode=signup?'signup':'login'; $('#authMessage').textContent=''; showModal('authModal'); }
function updateAccountUI(){
 const name=profile?.display_name || user?.email?.split('@')[0] || '';
 $('#accountBtn').textContent=user?(name.slice(0,16)||'Account'):'Sign in';
 $('#accountTitle').textContent=user?name:'Join ZIPMM';
 $('#accountDescription').textContent=user?(isOwner?'You are the ZIPMM owner. You can publish official posts and stories.':'Your account is ready. Enjoy the community.'):'Create an account to like, comment, follow, and message.';
 $('#accountAction').classList.toggle('hidden',!!user);
 $('#signOutBtn').classList.toggle('hidden',!user);
 $('#postForm').classList.toggle('hidden',!isOwner);
 $('#addStoryBtn').classList.toggle('hidden',!isOwner);
 $('#adminArea').classList.toggle('hidden',!isOwner);
 $('#connectionState').textContent='LIVE BACKEND';
 $('#connectionState').classList.add('connected');
}
async function refreshSession(session){
 user=session?.user||null; profile=null; isOwner=false;
 if(user){
  const [p,c]=await Promise.all([
   db.from('profiles').select('id,display_name,avatar_path,role').eq('id',user.id).maybeSingle(),
   db.from('community_profiles').select('user_id,display_name,avatar_path').eq('user_id',user.id).maybeSingle()
  ]);
  profile=c.data||{user_id:user.id,display_name:p.data?.display_name||user.user_metadata?.display_name||user.email?.split('@')[0]||'ZIPMM Reader',avatar_path:p.data?.avatar_path||null};
  isOwner=p.data?.role==='owner';
  if(!c.data){ await db.from('community_profiles').upsert({user_id:user.id,display_name:profile.display_name,avatar_path:profile.avatar_path},{onConflict:'user_id'}); }
 } else { follows.clear(); }
 updateAccountUI();
 await Promise.all([loadFeed(),loadStories(),loadPeople(),loadNotifications()]);
 if(isOwner) loadAdminStats();
 setupRealtime();
}
async function loadProfiles(ids){
 const unique=[...new Set((ids||[]).filter(Boolean))].filter(id=>!profileMap.has(id));
 if(!unique.length)return;
 const {data,error}=await db.from('community_profiles').select('user_id,display_name,avatar_path,joined_at').in('user_id',unique);
 if(!error)(data||[]).forEach(p=>profileMap.set(p.user_id,p));
}
function personName(id){ return profileMap.get(id)?.display_name || 'ZIPMM Member'; }
function avatarHTML(id){ const p=profileMap.get(id); if(p?.avatar_path)return '<img class="avatar-img" src="'+esc(mediaUrl(p.avatar_path))+'" alt="">'; return '<span class="avatar">'+initials(personName(id))+'</span>'; }

async function loadFeed(){
 const {data,error}=await db.from('community_posts').select('id,author_id,body,created_at,community_post_media(id,storage_path,sort_order)').eq('is_published',true).order('created_at',{ascending:false}).limit(40);
 if(error){ $('#posts').innerHTML='<p class="empty-state">Could not load posts right now. Please refresh.</p>'; return; }
 posts=data||[];
 const ids=posts.map(p=>p.author_id);
 const postIds=posts.map(p=>p.id);
 let likes=[],comments=[];
 if(postIds.length){
  const [l,c]=await Promise.all([
   db.from('community_post_likes').select('post_id,user_id').in('post_id',postIds),
   db.from('community_post_comments').select('id,post_id,user_id,body,created_at').in('post_id',postIds).order('created_at',{ascending:true})
  ]);
  likes=l.data||[]; comments=c.data||[]; ids.push(...comments.map(c=>c.user_id));
 }
 await loadProfiles(ids);
 const likeByPost=new Map(), commentByPost=new Map();
 likes.forEach(l=>{if(!likeByPost.has(l.post_id))likeByPost.set(l.post_id,[]);likeByPost.get(l.post_id).push(l.user_id);});
 comments.forEach(c=>{if(!commentByPost.has(c.post_id))commentByPost.set(c.post_id,[]);commentByPost.get(c.post_id).push(c);});
 $('#posts').innerHTML=posts.length?posts.map(p=>renderPost(p,likeByPost.get(p.id)||[],commentByPost.get(p.id)||[])).join(''):'<p class="empty-state">No official posts yet. ZIPMM updates will appear here.</p>';
 if(isOwner) $('#statPosts').textContent=posts.length;
}
function renderPost(p,likes,comments){
 const media=(p.community_post_media||[]).sort((a,b)=>a.sort_order-b.sort_order);
 const mediaHTML=media.length?'<div class="post-media">'+media.map(m=>isVideo(m.storage_path)?'<video controls playsinline preload="metadata" src="'+esc(mediaUrl(m.storage_path))+'"></video>':'<img loading="lazy" src="'+esc(mediaUrl(m.storage_path))+'" alt="ZIPMM post image">').join('')+'</div>':'';
 const liked=user&&likes.includes(user.id);
 const commentHTML=comments.map(c=>'<div class="comment-item"><b>'+esc(personName(c.user_id))+'</b><span>'+esc(c.body)+'</span></div>').join('');
 return '<article class="panel post-card" id="post-'+esc(p.id)+'"><div class="post-author">'+avatarHTML(p.author_id)+'<span><b>'+esc(personName(p.author_id))+'</b><small>'+new Date(p.created_at).toLocaleString()+'</small></span>'+(isOwner?'<button class="post-delete" data-delete-post="'+esc(p.id)+'" aria-label="Delete post">Delete</button>':'')+'</div>'+(p.body?'<p class="post-copy">'+esc(p.body)+'</p>':'')+mediaHTML+'<div class="post-actions"><button data-like="'+esc(p.id)+'" class="'+(liked?'active':'')+'">♥ '+likes.length+' Likes</button><button data-comment="'+esc(p.id)+'">▢ '+comments.length+' Comments</button><button data-share="'+esc(p.id)+'">↗ Share</button></div><div class="comment-list">'+commentHTML+'</div><form class="comment-box" data-comment-form="'+esc(p.id)+'"><input name="comment" maxlength="1000" placeholder="'+(user?'Write a comment…':'Sign in to comment')+'" '+(user?'':'disabled')+' required><button type="submit" '+(user?'':'disabled')+'>Send</button></form></article>';
}
async function loadStories(){
 const {data,error}=await db.from('community_stories').select('id,author_id,storage_path,caption,created_at,expires_at').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(30);
 stories=data||[]; await loadProfiles(stories.map(s=>s.author_id));
 $('#storyRow').innerHTML=stories.length?stories.map(s=>'<button class="story" data-story="'+esc(s.id)+'"><span class="story-ring">'+(isVideo(s.storage_path)?'▶':'✦')+'</span><small>'+esc(personName(s.author_id))+'</small></button>').join(''):'<p class="empty-inline">No active stories right now.</p>';
 if(isOwner)$('#statStories').textContent=stories.length;
}
async function loadPeople(){
 const {data,error}=await db.from('community_profiles').select('user_id,display_name,avatar_path,joined_at').order('joined_at',{ascending:false}).limit(50);
 people=data||[]; people.forEach(p=>profileMap.set(p.user_id,p));
 follows.clear();
 if(user){const f=await db.from('community_follows').select('following_id').eq('follower_id',user.id);(f.data||[]).forEach(x=>follows.add(x.following_id));}
 renderPeople();
}
function renderPeople(){
 const list=people.filter(p=>p.user_id!==user?.id).slice(0,18);
 $('#creatorList').innerHTML=list.length?list.map(p=>'<div class="creator-row">'+avatarHTML(p.user_id)+'<span><b>'+esc(p.display_name)+'</b><small>ZIPMM member</small></span><button class="follow-btn '+(follows.has(p.user_id)?'following':'')+'" data-follow="'+esc(p.user_id)+'">'+(follows.has(p.user_id)?'Following':'Follow')+'</button></div>').join(''):'<p class="empty-inline">New members will appear here.</p>';
 if(isOwner)$('#statMembers').textContent=people.length;
}
async function loadNotifications(){
 if(!user){$('#notificationList').innerHTML='<p class="empty-inline">Sign in to see notifications.</p>';$('#notificationCount').textContent='0';return;}
 const {data,error}=await db.from('community_notifications').select('id,actor_id,kind,message,is_read,created_at,post_id').order('created_at',{ascending:false}).limit(12);
 const rows=data||[]; await loadProfiles(rows.map(n=>n.actor_id));
 $('#notificationCount').textContent=rows.filter(n=>!n.is_read).length;
 $('#notificationList').innerHTML=rows.length?rows.map(n=>'<button class="notice '+(n.is_read?'read':'unread')+'" data-notice="'+esc(n.id)+'"><span class="notice-symbol">'+(n.kind==='like'?'♥':n.kind==='comment'?'▢':n.kind==='follow'?'＋':'✉')+'</span><span><b>'+esc(personName(n.actor_id))+'</b> '+esc(n.message)+'<small>'+new Date(n.created_at).toLocaleString()+'</small></span></button>').join(''):'<p class="empty-inline">You are all caught up.</p>';
}
async function loadAdminStats(){
 const [m,f]=await Promise.all([db.from('community_profiles').select('user_id',{count:'exact',head:true}),db.from('community_follows').select('following_id',{count:'exact',head:true}).eq('following_id',user.id)]);
 $('#statMembers').textContent=m.count||0; $('#statFollowers').textContent=f.count||0;
}
async function toggleLike(postId){
 if(!requireLogin())return;
 const {data}=await db.from('community_post_likes').select('post_id').eq('post_id',postId).eq('user_id',user.id).maybeSingle();
 const result=data?await db.from('community_post_likes').delete().eq('post_id',postId).eq('user_id',user.id):await db.from('community_post_likes').insert({post_id:postId,user_id:user.id});
 if(result.error)toast(result.error.message);else await loadFeed();
}
async function toggleFollow(target){
 if(!requireLogin())return;
 const result=follows.has(target)?await db.from('community_follows').delete().eq('follower_id',user.id).eq('following_id',target):await db.from('community_follows').insert({follower_id:user.id,following_id:target});
 if(result.error)toast(result.error.message);else{await loadPeople();toast(follows.has(target)?'Followed':'Unfollowed');}
}
async function addComment(postId,body){
 if(!requireLogin())return;
 const {error}=await db.from('community_post_comments').insert({post_id:postId,user_id:user.id,body:body.trim()});
 if(error)toast(error.message);else await loadFeed();
}
function postLink(id){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('post',id);return u.toString();}
async function logShare(id,platform){if(user)await db.from('community_post_shares').insert({post_id:id,user_id:user.id,platform});}
function openShare(id){
 activeShare=posts.find(p=>p.id===id);if(!activeShare)return;
 $('#shareUrl').value=postLink(id);$('#shareMessage').textContent='';
 showModal('shareModal');
}
async function copyShareLink(){
 const value=$('#shareUrl').value;
 try{await navigator.clipboard.writeText(value);}catch{ $('#shareUrl').focus();$('#shareUrl').select();document.execCommand('copy'); }
 await logShare(activeShare.id,'copy_link');$('#shareMessage').textContent='Post link copied. You can paste it anywhere.';
}
async function shareFacebook(){
 const url=$('#shareUrl').value;await logShare(activeShare.id,'facebook');
 window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url),'_blank','noopener,noreferrer');
}
async function shareNative(){
 const url=$('#shareUrl').value;await logShare(activeShare.id,'native');
 if(navigator.share){try{await navigator.share({title:'ZIPMM Community',text:activeShare.body||'Check out this ZIPMM post',url});}catch(e){if(e.name!=='AbortError')toast('Share menu is unavailable on this device.');}}
 else await copyShareLink();
}
async function uploadFile(file,folder){
 const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-80);
 const path=folder+'/'+user.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'-'+safe;
 const {error}=await db.storage.from(bucket).upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
 if(error)throw error;return path;
}
function previewFiles(files){
 $('#mediaPreview').innerHTML=files.map(f=>'<span>'+esc(f.name)+'</span>').join('');
 $('#imageCount').textContent=files.length?files.length+' file(s) selected':'No media selected';
}
$('#postImages').addEventListener('change',e=>{selectedPostFiles=[...e.target.files].slice(0,8);previewFiles(selectedPostFiles);});
$('#postForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!isOwner){toast('Only the ZIPMM owner can publish.');return;}
 const body=$('#postText').value.trim();if(!body&&!selectedPostFiles.length){toast('Write something or attach media first.');return;}
 const button=e.submitter;button.disabled=true;button.textContent='Publishing…';
 let uploaded=[];
 try{
  for(const file of selectedPostFiles)uploaded.push(await uploadFile(file,'posts'));
  const {data:post,error}=await db.from('community_posts').insert({author_id:user.id,body,is_published:true}).select().single();
  if(error)throw error;
  if(uploaded.length){const rows=uploaded.map((path,i)=>({post_id:post.id,storage_path:path,sort_order:i}));const media=await db.from('community_post_media').insert(rows);if(media.error)throw media.error;}
  $('#postText').value='';$('#postImages').value='';selectedPostFiles=[];previewFiles([]);
  await loadFeed();toast('Your post is now published.');
 }catch(err){toast(err.message||'Could not publish this post.');}
 finally{button.disabled=false;button.textContent='Publish post';}
});
$('#addStoryBtn').onclick=()=>{if(isOwner){$('#storyMessage').textContent='';showModal('storyModal');}};
$('#storyForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!isOwner)return;
 const file=$('#storyFile').files[0];if(!file)return;
 const button=e.submitter;button.disabled=true;button.textContent='Uploading…';
 try{const path=await uploadFile(file,'stories');const {error}=await db.from('community_stories').insert({author_id:user.id,storage_path:path,caption:$('#storyCaption').value.trim()});if(error)throw error;$('#storyForm').reset();hideModal('storyModal');await loadStories();toast('Story published for 24 hours.');}
 catch(err){toast(err.message||'Could not publish story.');}finally{button.disabled=false;button.textContent='Publish story';}
});
function openStory(id){
 const story=stories.find(s=>s.id===id);if(!story)return;
 const src=mediaUrl(story.storage_path);
 $('#storyViewerContent').innerHTML=isVideo(story.storage_path)?'<video controls autoplay playsinline src="'+esc(src)+'"></video>':'<img src="'+esc(src)+'" alt="ZIPMM story">';
 $('#storyViewerCaption').textContent=story.caption||personName(story.author_id);
 showModal('storyViewer');
}
async function deletePost(id){
 if(!isOwner||!confirm('Delete this ZIPMM post?'))return;
 const p=posts.find(x=>x.id===id);const paths=(p?.community_post_media||[]).map(m=>m.storage_path);
 if(paths.length)await db.storage.from(bucket).remove(paths);
 const {error}=await db.from('community_posts').delete().eq('id',id);
 if(error)toast(error.message);else{await loadFeed();toast('Post deleted.');}
}
async function openChat(){
 if(!requireLogin())return;
 showModal('chatModal');await Promise.all([loadPeopleForChat(),loadConversations()]);
}
async function loadPeopleForChat(filter=''){
 const q=filter.trim().toLowerCase();
 const rows=people.filter(p=>p.user_id!==user?.id&&(!q||p.display_name.toLowerCase().includes(q)));
 $('#peopleList').innerHTML=rows.length?rows.map(p=>'<button class="chat-person" data-chat-person="'+esc(p.user_id)+'">'+avatarHTML(p.user_id)+'<span>'+esc(p.display_name)+'</span><small>Message</small></button>').join(''):'<p class="empty-inline">No members found yet.</p>';
}
async function loadConversations(){
 const {data:m,error}=await db.from('community_conversation_members').select('conversation_id').eq('user_id',user.id);
 const ids=[...new Set((m||[]).map(x=>x.conversation_id))];
 if(!ids.length){$('#conversationList').innerHTML='<p class="empty-inline">Your conversations will appear here.</p>';return;}
 const [c,mem]=await Promise.all([db.from('community_conversations').select('id,created_at').in('id',ids).order('created_at',{ascending:false}),db.from('community_conversation_members').select('conversation_id,user_id').in('conversation_id',ids)]);
 const others=(mem.data||[]).filter(x=>x.user_id!==user.id);await loadProfiles(others.map(x=>x.user_id));
 $('#conversationList').innerHTML=(c.data||[]).map(conv=>{const other=others.find(x=>x.conversation_id===conv.id);return '<button class="chat-person" data-open-conversation="'+esc(conv.id)+'">'+avatarHTML(other?.user_id)+'<span>'+esc(other?personName(other.user_id):'Conversation')+'</span><small>Open</small></button>';}).join('')||'<p class="empty-inline">Your conversations will appear here.</p>';
}
async function startConversation(otherId){
 if(!requireLogin())return;
 const {data:mine}=await db.from('community_conversation_members').select('conversation_id').eq('user_id',user.id);
 const ids=(mine||[]).map(x=>x.conversation_id);
 if(ids.length){
  const {data:all}=await db.from('community_conversation_members').select('conversation_id,user_id').in('conversation_id',ids);
  const existing=(all||[]).find(x=>x.user_id===otherId);
  if(existing){await selectConversation(existing.conversation_id);return;}
 }
 const {data:conv,error}=await db.from('community_conversations').insert({created_by:user.id}).select().single();
 if(error){toast(error.message);return;}
 const {error:memberError}=await db.from('community_conversation_members').insert([{conversation_id:conv.id,user_id:user.id},{conversation_id:conv.id,user_id:otherId}]);
 if(memberError){toast(memberError.message);return;}
 await loadConversations();await selectConversation(conv.id);
}
async function selectConversation(id){
 activeConversation=id;
 const {data:members}=await db.from('community_conversation_members').select('user_id').eq('conversation_id',id);
 const other=(members||[]).find(x=>x.user_id!==user.id)?.user_id;await loadProfiles([other]);
 $('#chatHeading').textContent=other?personName(other):'Conversation';
 $('#messageInput').disabled=false;$('#messageForm button').disabled=false;
 await loadMessages();
}
async function loadMessages(){
 if(!activeConversation)return;
 const {data,error}=await db.from('community_messages').select('id,conversation_id,sender_id,body,created_at').eq('conversation_id',activeConversation).order('created_at',{ascending:true}).limit(150);
 if(error){$('#messageList').innerHTML='<p class="empty-inline">Could not load messages.</p>';return;}
 await loadProfiles((data||[]).map(m=>m.sender_id));
 $('#messageList').innerHTML=(data||[]).map(m=>'<div class="message-bubble '+(m.sender_id===user.id?'mine':'')+'"><b>'+esc(personName(m.sender_id))+'</b><span>'+esc(m.body)+'</span><small>'+new Date(m.created_at).toLocaleTimeString()+'</small></div>').join('');
 $('#messageList').scrollTop=$('#messageList').scrollHeight;
}
$('#messageForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!requireLogin()||!activeConversation)return;
 const input=$('#messageInput'),body=input.value.trim();if(!body)return;
 const {error}=await db.from('community_messages').insert({conversation_id:activeConversation,sender_id:user.id,body});
 if(error)toast(error.message);else{input.value='';await loadMessages();}
});
$('#peopleSearch').addEventListener('input',()=>loadPeopleForChat($('#peopleSearch').value));
$('#peopleList').addEventListener('click',e=>{const b=e.target.closest('[data-chat-person]');if(b)startConversation(b.dataset.chatPerson);});
$('#conversationList').addEventListener('click',e=>{const b=e.target.closest('[data-open-conversation]');if(b)selectConversation(b.dataset.openConversation);});
$('#inboxBtn').onclick=openChat;
$('#accountBtn').onclick=()=>user?openChat():showAuth(false);
$('#accountAction').onclick=()=>showAuth(true);
$('#signOutBtn').onclick=async()=>{await db.auth.signOut();toast('Signed out.');};
$('#authSwitch').onclick=()=>showAuth($('#authForm').dataset.mode!=='signup');
$('#authForm').addEventListener('submit',async e=>{
 e.preventDefault();const mode=e.currentTarget.dataset.mode,email=$('#authEmail').value.trim(),password=$('#authPassword').value;
 const button=$('#authSubmit');button.disabled=true;button.textContent=mode==='signup'?'Creating…':'Signing in…';$('#authMessage').textContent='';
 try{
  if(mode==='signup'){
   const displayName=$('#displayNameInput').value.trim()||email.split('@')[0];
   const {data,error}=await db.auth.signUp({email,password,options:{data:{display_name:displayName}}});
   if(error)throw error;
   if(data.session){hideModal('authModal');await refreshSession(data.session);toast('Welcome to ZIPMM!');}
   else $('#authMessage').textContent='Account created. Check your email to confirm your account, then sign in.';
  }else{
   const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;
   hideModal('authModal');await refreshSession(data.session);toast('Welcome back!');
  }
 }catch(err){$('#authMessage').textContent=err.message||'Authentication failed.';}
 finally{button.disabled=false;button.textContent=mode==='signup'?'Create account':'Sign in';}
});
$('#posts').addEventListener('click',async e=>{
 const like=e.target.closest('[data-like]'),comment=e.target.closest('[data-comment]'),share=e.target.closest('[data-share]'),del=e.target.closest('[data-delete-post]');
 if(like)await toggleLike(like.dataset.like);
 if(comment){const form=$('[data-comment-form="'+comment.dataset.comment+'"]');form?.querySelector('input')?.focus();}
 if(share)openShare(share.dataset.share);
 if(del)await deletePost(del.dataset.deletePost);
});
$('#posts').addEventListener('submit',async e=>{
 const form=e.target.closest('[data-comment-form]');if(!form)return;e.preventDefault();
 const input=form.querySelector('input');const body=input.value.trim();if(body){await addComment(form.dataset.commentForm,body);}
});
$('#creatorList').addEventListener('click',e=>{const b=e.target.closest('[data-follow]');if(b)toggleFollow(b.dataset.follow);});
$('#storyRow').addEventListener('click',e=>{const b=e.target.closest('[data-story]');if(b)openStory(b.dataset.story);});
$('#notificationList').addEventListener('click',async e=>{const b=e.target.closest('[data-notice]');if(!b)return;await db.from('community_notifications').update({is_read:true}).eq('id',b.dataset.notice);await loadNotifications();});
$('#shareFacebook').onclick=shareFacebook;$('#shareNative').onclick=shareNative;$('#shareCopy').onclick=copyShareLink;
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>hideModal(b.dataset.close)));
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)hideModal(m.id);}));
function setupRealtime(){
 if(realtime){db.removeChannel(realtime);realtime=null;}
 realtime=db.channel('zipmm-community-live')
 .on('postgres_changes',{event:'*',schema:'public',table:'community_posts'},()=>loadFeed())
 .on('postgres_changes',{event:'*',schema:'public',table:'community_post_likes'},()=>loadFeed())
 .on('postgres_changes',{event:'*',schema:'public',table:'community_post_comments'},()=>loadFeed())
 .on('postgres_changes',{event:'*',schema:'public',table:'community_stories'},()=>loadStories())
 .on('postgres_changes',{event:'*',schema:'public',table:'community_follows'},()=>loadPeople())
 .on('postgres_changes',{event:'INSERT',schema:'public',table:'community_notifications'},()=>loadNotifications())
 .on('postgres_changes',{event:'INSERT',schema:'public',table:'community_messages'},payload=>{if(activeConversation&&payload.new?.conversation_id===activeConversation)loadMessages();})
 .subscribe();
}
$('#year').textContent=new Date().getFullYear();
db.auth.onAuthStateChange((_event,session)=>{window.setTimeout(()=>refreshSession(session),0);});
db.auth.getSession().then(({data})=>refreshSession(data.session));
const pageParams=new URL(location.href).searchParams;if(pageParams.get('auth')==='1')setTimeout(()=>showAuth(false),500);\nconst postParam=pageParams.get('post');
if(postParam){setTimeout(()=>{const target=$('#post-'+CSS.escape(postParam));target?.scrollIntoView({behavior:'smooth',block:'center'});},1800);}
})();