import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, Bell, Bookmark, Camera, Check, CheckCheck,
  ChevronDown, CircleHelp, Compass, Ellipsis, Heart, Home, Image as ImageIcon,
  Languages, LogOut, Menu, MessageCircle, MessageSquare, MoreHorizontal,
  Plus, Search, Send, Settings, ShieldCheck, Sparkles, UserRound, UserRoundPlus,
  Users, X, RefreshCw, Trash2, Copy, ExternalLink, LockKeyhole, Eye, EyeOff
} from 'lucide-react';
import { api, authApi, profileApi, socialApi, assistantApi, securityApi, imageSource, imageToBase64 } from './api';

const BLUE = '#087BFF';
const initials = (u = {}) => `${u.firstName?.[0] || ''}${u.lastName?.[0] || ''}`.toUpperCase() || (u.username?.[0] || 'P').toUpperCase();
const fullName = (u = {}) => `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || 'Utilisateur Pal';
const usernameLabel = (u = {}) => u.username ? `@${u.username.replace(/^@/, '')}` : '';
const dateLabel = (v) => { if (!v) return ''; let value=v; if (typeof v==='object') value=(v.seconds||v._seconds||0)*1000; if (typeof value==='number'&&value>0&&value<1000000000000) value*=1000; const d = new Date(value); if (Number.isNaN(d.getTime())) return ''; return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d); };
const getArray = (o, key) => Array.isArray(o?.[key]) ? o[key] : [];

function Avatar({ user, size = 'md', onClick }) {
  const src = imageSource(user?.photoURL || user?.avatar || user?.photoData);
  return <button type="button" className={`avatar avatar-${size}`} onClick={onClick} aria-label={`Profil de ${fullName(user)}`}>
    {src ? <img src={src} alt="" /> : <span>{initials(user)}</span>}
  </button>;
}

function Brand({ compact = false }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}><img src="/pal_logo.png" alt="Pal" /><div><strong>Pal</strong>{!compact && <small>MESSENGER</small>}</div></div>;
}

function Notice({ notice, clear }) {
  if (!notice) return null;
  return <div className={`notice ${notice.type || 'info'}`} role="status"><span>{notice.text}</span><button onClick={clear} aria-label="Fermer"><X size={16}/></button></div>;
}

function AuthScreen({ onDone, setNotice }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ firstName: '', lastName: '', username: '', birthDate: '', gender: 'prefer_not_say', email: '', password: '', code: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const change = (key, value) => setForm(p => ({ ...p, [key]: value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      let result;
      if (mode === 'register') result = await authApi.register(form);
      else if (mode === '2fa') result = await authApi.twoFactor(form.code);
      else if (mode === 'verify') result = await authApi.verify(form.password);
      else result = await authApi.login(form.email, form.password);
      if (mode === 'register') { setMode('verify'); setMessage('Compte créé. Confirme ton mot de passe pour continuer.'); return; }
      if (mode === '2fa') {
        if (!(result.user?.emailVerified ?? false)) { setMode('verify'); setMessage('Confirme ton mot de passe pour activer ton compte.'); return; }
        onDone(result.user); return;
      }
      if (mode === 'verify') { onDone(result.user || null); return; }
      if (result.twoFactorRequired) { setMode('2fa'); setMessage('Saisis ton code 2FA ou un code de récupération.'); return; }
      if (!(result.user?.emailVerified ?? false)) { setMode('verify'); setMessage('Confirme ton mot de passe pour activer ton compte.'); return; }
      onDone(result.user || null);
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };
  const title = mode === 'register' ? 'Rejoindre Pal' : mode === '2fa' ? 'Vérification de sécurité' : mode === 'verify' ? 'Vérification du compte' : 'Connexion au réseau Pal';
  return <main className="auth-page"><div className="auth-art"><div className="auth-orbit orbit-one"/><div className="auth-orbit orbit-two"/><Brand/><div className="auth-hero-copy"><span className="eyebrow">VOTRE RÉSEAU. VOTRE UNIVERS.</span><h1>Tout ce qui compte,<br/><em>au même endroit.</em></h1><p>Partage, conversations et intelligence artificielle. Retrouvez votre univers Pal, partout.</p></div><div className="auth-foot">DRC — USA <span>•</span> Pal Messenger</div></div>
    <section className="auth-panel"><div className="auth-mobile-brand"><Brand/></div><form className="auth-card" onSubmit={submit}><span className="eyebrow">BIENVENUE SUR PAL</span><h2>{title}</h2><p className="muted">{mode === 'register' ? 'Crée ton compte et rejoins la communauté.' : mode === 'verify' ? 'Une dernière vérification pour sécuriser ton compte.' : mode === '2fa' ? 'Entre ton code d’authentification ou un code de récupération.' : 'Connecte-toi pour retrouver tes conversations et ta communauté.'}</p>
      {mode === 'register' && <div className="form-grid"><Field label="Prénom" value={form.firstName} onChange={v=>change('firstName',v)} required/><Field label="Nom" value={form.lastName} onChange={v=>change('lastName',v)} required/><Field label="Nom d’utilisateur (facultatif)" value={form.username} onChange={v=>change('username',v)} placeholder="firmin"/><Field label="Date de naissance" type="date" value={form.birthDate} onChange={v=>change('birthDate',v)} required/><label className="field"><span>Genre</span><select value={form.gender} onChange={e=>change('gender',e.target.value)}><option value="prefer_not_say">Préfère ne pas répondre</option><option value="female">Femme</option><option value="male">Homme</option><option value="other">Autre</option></select></label></div>}
      {mode !== '2fa' && mode !== 'verify' && <Field label="Adresse e-mail" type="email" value={form.email} onChange={v=>change('email',v)} required autoComplete="email"/>}
      {(mode === 'login' || mode === 'register' || mode === 'verify') && <label className="field"><span>Mot de passe</span><div className="password-wrap"><input type={showPassword?'text':'password'} value={form.password} onChange={e=>change('password',e.target.value)} required autoComplete={mode==='login'?'current-password':'new-password'}/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label="Afficher le mot de passe">{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>}
      {mode === '2fa' && <Field label="Code de vérification ou code de récupération" value={form.code} onChange={v=>change('code',v)} required autoFocus/>}
      {message && <div className="inline-message">{message}</div>}
      <button className="btn btn-primary btn-wide" disabled={busy}>{busy?'Chargement…':mode==='register'?'Créer mon compte':mode==='2fa'?'Vérifier':mode==='verify'?'Vérifier et continuer':'Se connecter'} <ArrowRight size={17}/></button>
      {mode === 'login' && <button type="button" className="text-button" onClick={()=>{setMode('register');setMessage('');}}>Pas encore de compte ? <b>Rejoindre Pal</b></button>}
      {mode === 'register' && <button type="button" className="text-button" onClick={()=>{setMode('login');setMessage('');}}>Déjà inscrit ? <b>Se connecter</b></button>}
      {(mode === '2fa' || mode === 'verify') && <button type="button" className="text-button" onClick={()=>{setMode('login');setMessage('');setForm(p=>({...p,password:'',code:''}));}}>Retour à la connexion</button>}
    </form><p className="auth-legal">En continuant, tu acceptes d’utiliser Pal dans le respect de sa communauté.</p></section></main>;
}

function Field({ label, value, onChange, type='text', required=false, placeholder='', autoComplete, autoFocus=false }) {
  return <label className="field"><span>{label}</span><input type={type} value={value ?? ''} onChange={e=>onChange(e.target.value)} required={required} placeholder={placeholder} autoComplete={autoComplete} autoFocus={autoFocus}/></label>;
}

function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [view, setView] = useState('home');
  const [notice, setNotice] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [settingsSection, setSettingsSection] = useState('main');
  const [publicHandle, setPublicHandle] = useState('');
  const [profileRefresh, setProfileRefresh] = useState(0);
  const clearNotice = () => setNotice(null);
  const notify = useCallback((text, type='info') => { setNotice({ text, type }); window.clearTimeout(notify.timer); notify.timer = window.setTimeout(()=>setNotice(null), 6500); }, []);

  const refreshProfile = useCallback(async () => {
    const data = await profileApi.get();
    setProfile(data.profile || {});
    return data.profile || {};
  }, []);

  useEffect(() => {
    const path = decodeURIComponent(window.location.pathname).replace(/^\/+|\/+$/g, '');
    if (path.toLowerCase().startsWith('pal.@')) setPublicHandle(path.slice(5).replace(/^@/, ''));
    (async () => {
      try {
        const result = await authApi.me();
        if (result.success && result.user) {
          setUser(result.user);
          try { await refreshProfile(); } catch { /* auth remains valid */ }
        }
      } catch { /* logged out or session expired */ }
      finally { setChecking(false); }
    })();
  }, [refreshProfile]);

  const go = useCallback((next) => { setView(next); setSelectedUser(null); setActiveChat(null); setSettingsSection('main'); setMobileNav(false); if (window.location.pathname !== '/') window.history.pushState({}, '', '/'); window.scrollTo({top:0,behavior:'smooth'}); }, []);
  const openProfile = useCallback(async (target) => {
    if (!target) return;
    setSelectedUser(target); setView('profile'); setActiveChat(null); setMobileNav(false);
    if (target.username) window.history.pushState({}, '', `/Pal.@${encodeURIComponent(target.username.replace(/^@/, ''))}`);
  }, []);
  useEffect(() => {
    const onPopState = () => {
      const path = decodeURIComponent(window.location.pathname).replace(/^\/+|\/+$/g, '');
      if (path.toLowerCase().startsWith('pal.@')) { setPublicHandle(path.slice(5).replace(/^@/, '')); setView('search'); }
      else { setPublicHandle(''); setSelectedUser(null); setView('home'); }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const logout = async () => {
    try { await authApi.logout(); } catch (err) { notify(err.message, 'error'); return; }
    setUser(null); setProfile(null); setSelectedUser(null); setActiveChat(null); setView('home'); setPublicHandle(''); notify('Tu es déconnecté de Pal.', 'success');
  };

  useEffect(() => {
    if (!user || !publicHandle) return;
    (async () => {
      try {
        const result = await socialApi.search(publicHandle);
        const match = getArray(result,'users').find(u => (u.username || '').toLowerCase() === publicHandle.toLowerCase());
        if (match) openProfile(match); else notify('Ce profil Pal est introuvable.', 'error');
      } catch (err) { notify(err.message, 'error'); }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, publicHandle]);

  if (checking) return <div className="loading-screen"><Brand/><div className="spinner"/><span>Connexion à Pal…</span></div>;
  if (!user) return <><AuthScreen onDone={async u=>{setUser(u || {}); try { await refreshProfile(); } catch {} notify('Bienvenue sur Pal !','success');}}/><Notice notice={notice} clear={clearNotice}/></>;

  const displayUser = profile ? { ...user, ...profile } : user;
  const navItems = [
    { id:'home', label:'Accueil', icon:Home }, { id:'search', label:'Recherche', icon:Search },
    { id:'ai', label:'Pal AI', icon:Sparkles }, { id:'notifications', label:'Notifications', icon:Bell },
    { id:'messages', label:'Messages', icon:MessageCircle }
  ];
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'sidebar-open':''}`}><div className="sidebar-top"><Brand/><button className="icon-button mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="sidebar-profile" onClick={()=>go('settings')}><Avatar user={displayUser} size="lg"/><div className="user-meta"><b>{fullName(displayUser)}</b><span>{usernameLabel(displayUser)}</span></div><ChevronDown size={16}/></div>
      <nav className="side-nav">{navItems.map(item=><button key={item.id} className={view===item.id?'active':''} onClick={()=>go(item.id)}><item.icon size={19}/><span>{item.label}</span>{item.id==='ai'&&<i className="nav-new">AI</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-promo"><div className="promo-icon"><Sparkles size={18}/></div><b>Un univers à découvrir</b><p>Partage tes idées et reste connecté avec ta communauté.</p><button onClick={()=>go('ai')}>Découvrir Pal AI <ArrowRight size={14}/></button></div><button className="side-settings" onClick={()=>go('settings')}><Settings size={18}/> Paramètres</button><div className="sidebar-foot">PAL · DRC — USA</div></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={()=>setMobileNav(false)} aria-label="Fermer le menu"/>}
    <main className="main-area"><header className="topbar"><button className="icon-button mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div className="topbar-title"><span className="topbar-kicker">PAL MESSENGER</span><b>{view==='home'?'Ton fil d’actualité':view==='search'?'Découvrir':view==='messages'?'Messages':view==='notifications'?'Notifications':view==='ai'?'Pal AI':view==='settings'?'Paramètres':'Profil'}</b></div><div className="topbar-actions"><button className="icon-button" title="Recherche" onClick={()=>go('search')}><Search size={19}/></button><button className="icon-button" title="Notifications" onClick={()=>go('notifications')}><Bell size={19}/></button><Avatar user={displayUser} size="sm" onClick={()=>go('settings')}/></div></header>
      <div className="page-wrap"><Notice notice={notice} clear={clearNotice}/>
        {view==='home'&&<FeedView user={displayUser} notify={notify} openProfile={openProfile} go={go}/>}
        {view==='search'&&<SearchView notify={notify} openProfile={openProfile} openChat={u=>{setActiveChat(u);setView('messages');}}/>}
        {view==='messages'&&<MessagesView user={displayUser} initialChat={activeChat} clearInitial={()=>setActiveChat(null)} notify={notify} openProfile={openProfile} go={go}/>}
        {view==='notifications'&&<NotificationsView notify={notify} openProfile={openProfile} go={go}/>}
        {view==='ai'&&<AiView profile={profile} notify={notify}/>}
        {view==='profile'&&<PublicProfileView target={selectedUser} notify={notify} openProfile={openProfile} openChat={u=>{setActiveChat(u);setView('messages');}} currentUser={displayUser} go={go}/>}
        {view==='settings'&&<SettingsView section={settingsSection} setSection={setSettingsSection} profile={displayUser} setProfile={setProfile} refreshProfile={refreshProfile} notify={notify} logout={logout} go={go} onAvatarUpdated={()=>setProfileRefresh(v=>v+1)}/>}
      </div>
    </main>
    <nav className="mobile-bottom-nav">{navItems.map(item=><button key={item.id} className={view===item.id?'active':''} onClick={()=>go(item.id)}><item.icon size={19}/><span>{item.id==='notifications'?'Alertes':item.id==='messages'?'Chats':item.label}</span></button>)}</nav>
  </div>;
}

function PageHeading({ eyebrow, title, subtitle, action }) { return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>; }
function EmptyState({ icon:Icon=Activity, title, text, action }) { return <div className="empty-state"><div className="empty-icon"><Icon size={25}/></div><h3>{title}</h3><p>{text}</p>{action}</div>; }

function FeedView({ user, notify, openProfile, go }) {
  const [posts,setPosts]=useState([]); const [stories,setStories]=useState([]); const [loading,setLoading]=useState(true); const [text,setText]=useState(''); const [photo,setPhoto]=useState(null); const [posting,setPosting]=useState(false); const [storyFile,setStoryFile]=useState(null); const [storyBusy,setStoryBusy]=useState(false); const [storyIndex,setStoryIndex]=useState(null); const fileRef=useRef(null); const storyRef=useRef(null);
  const load=useCallback(async()=>{setLoading(true);try{const [f,s]=await Promise.all([socialApi.feed(30),socialApi.stories()]);setPosts(getArray(f,'posts'));setStories(getArray(s,'stories'));}catch(e){notify(e.message,'error');}finally{setLoading(false);}},[notify]);
  useEffect(()=>{load();},[load]);
  const publish=async()=>{if(!text.trim()&&!photo)return;setPosting(true);try{await socialApi.createPost(text.trim(),photo?.data,photo?.mime);setText('');setPhoto(null);notify('Publication partagée.','success');await load();}catch(e){notify(e.message,'error');}finally{setPosting(false);}};
  const choosePhoto=async(e)=>{try{const item=await imageToBase64(e.target.files?.[0]);if(item)setPhoto(item);}catch(err){notify(err.message,'error');}e.target.value='';};
  const addStory=async(e)=>{try{const item=await imageToBase64(e.target.files?.[0],1600,.86);if(!item)return;setStoryBusy(true);await socialApi.createStory(item.data,item.mime);notify('Story publiée pour 24 heures.','success');await load();}catch(err){notify(err.message,'error');}finally{setStoryBusy(false);e.target.value='';}};
  return <div className="feed-layout"><section className="feed-column"><PageHeading eyebrow="LA COMMUNAUTÉ PAL" title="Ton fil d’actualité" subtitle="Les moments et les idées de ta communauté." action={<button className="btn btn-primary" onClick={()=>document.getElementById('post-composer')?.scrollIntoView({behavior:'smooth'})}><Plus size={17}/> Publier</button>}/>
    <div className="stories-strip"><div className="stories-header"><b>Stories</b><span>Disparaissent après 24 h</span></div><div className="stories-row"><button className="story-add" onClick={()=>storyRef.current?.click()}><span><Plus size={22}/></span><small>Ta story</small></button>{stories.map((group,i)=>{const a=group.author||{};const s=group.stories?.[0]||{};return <button className="story-item" key={a.uid||i} onClick={()=>setStoryIndex(i)}><span className="story-ring"><img src={imageSource(s.photoData,s.photoMimeType)} alt=""/></span><small>{a.firstName||a.username||'Pal'}</small></button>;})}</div><input ref={storyRef} hidden type="file" accept="image/*" onChange={addStory}/>{storyBusy&&<small className="muted">Publication de la story…</small>}</div>
    <div className="composer card" id="post-composer"><div className="composer-top"><Avatar user={user} size="md"/><button className="composer-prompt" onClick={()=>document.getElementById('post-text')?.focus()}>Quoi de neuf, {user.firstName||'Pal'} ?</button></div><textarea id="post-text" rows="3" value={text} onChange={e=>setText(e.target.value)} placeholder="Partage une pensée avec ta communauté…"/><div className="composer-bottom">{photo&&<div className="attached-preview"><img src={imageSource(photo.data,photo.mime)} alt="Aperçu"/><button onClick={()=>setPhoto(null)}><X size={14}/></button></div>}<div className="composer-tools"><button className="tool-button" onClick={()=>fileRef.current?.click()}><ImageIcon size={18}/> Photo</button><input ref={fileRef} hidden type="file" accept="image/*" onChange={choosePhoto}/><span className="muted">Partage avec respect.</span><button className="btn btn-primary" disabled={posting||(!text.trim()&&!photo)} onClick={publish}>{posting?'Publication…':'Publier'} <Send size={15}/></button></div></div></div>
    <div className="feed-section-title"><b>Publications récentes</b><button className="icon-button" onClick={load} title="Actualiser"><RefreshCw size={17}/></button></div>
    {loading?<div className="loading-inline"><div className="spinner"/>Chargement du fil…</div>:posts.length===0?<EmptyState icon={Users} title="Ton fil commence ici" text="Quand ta communauté publiera, ses moments apparaîtront ici."/>:posts.map(post=><PostCard key={post.id} post={post} user={user} notify={notify} openProfile={openProfile} refresh={load}/>)}
    </section><aside className="right-rail"><div className="rail-card"><span className="eyebrow">TON ESPACE</span><div className="rail-user"><Avatar user={user} size="lg"/><div><b>{fullName(user)}</b><span>{usernameLabel(user)}</span></div></div><button className="rail-link" onClick={()=>go('settings')}>Gérer mon profil <ArrowRight size={15}/></button></div><div className="rail-card rail-ai"><div className="ai-orb"><Sparkles size={20}/></div><span className="eyebrow">ASSISTANT INTELLIGENT</span><h3>Une idée ? Parlons-en.</h3><p>Découvre Pal AI, ton assistant intégré à Pal Messenger.</p><button className="btn btn-primary btn-wide" onClick={()=>go('ai')}>Ouvrir Pal AI <ArrowRight size={15}/></button></div><div className="rail-note">Pal Messenger <span>•</span> DRC — USA<br/>Un réseau, une communauté, un univers.</div></aside>
    {storyIndex!==null&&<StoryViewer groups={stories} index={storyIndex} setIndex={setStoryIndex} currentUid={user.uid}/>}
  </div>;
}

function PostCard({post,user,notify,openProfile,refresh}) {
  const [liked,setLiked]=useState(!!post.likedByMe);const [likes,setLikes]=useState(post.likesCount||0);const [saved,setSaved]=useState(!!post.favoritedByMe);const [menu,setMenu]=useState(false);const [translatedText,setTranslatedText]=useState('');const [showTranslation,setShowTranslation]=useState(false);const [translating,setTranslating]=useState(false);const [commentsOpen,setCommentsOpen]=useState(false);const [comments,setComments]=useState([]);const [comment,setComment]=useState('');const [sending,setSending]=useState(false);const author=post.author||{};
  const toggleLike=async()=>{const old=liked;setLiked(!old);setLikes(n=>Math.max(0,n+(old?-1:1)));try{const r=await socialApi.like(post.id);if(typeof r.liked==='boolean')setLiked(r.liked);else if(typeof r.likedByMe==='boolean')setLiked(r.likedByMe);if(typeof r.likesCount==='number')setLikes(r.likesCount);}catch(e){setLiked(old);setLikes(n=>Math.max(0,n+(old?1:-1)));notify(e.message,'error');}};
  const toggleSave=async()=>{const old=saved;setSaved(!old);try{const r=await socialApi.favorite(post.id);if(typeof r.favorited==='boolean')setSaved(r.favorited);else if(typeof r.favoritedByMe==='boolean')setSaved(r.favoritedByMe);notify(old?'Retiré des favoris.':'Ajouté aux favoris.','success');}catch(e){setSaved(old);notify(e.message,'error');}};
  const loadComments=async()=>{try{const r=await socialApi.comments(post.id);const d=r.data||r.result||r;setComments(getArray(d,'comments'));}catch(e){notify(e.message,'error');}};
  const sendComment=async()=>{if(!comment.trim())return;setSending(true);try{await socialApi.addComment(post.id,comment.trim());setComment('');await loadComments();notify('Commentaire publié.','success');}catch(e){notify(e.message,'error');}finally{setSending(false);}};
  const share=async()=>{const url=`${location.origin}/Pal.@${author.username||''}`;const content=`Publication de ${fullName(author)} sur Pal : ${post.text||''}\n${url}`;try{if(navigator.share)await navigator.share({title:'Pal Messenger',text:content,url});else{await navigator.clipboard.writeText(content);notify('Lien copié.','success');}}catch{/* user cancelled */}};
  const remove=async()=>{if(!window.confirm('Supprimer cette publication ?'))return;try{await socialApi.deletePost(post.id);notify('Publication supprimée.','success');refresh();}catch(e){notify(e.message,'error');}};
  const translate=async()=>{if(translatedText){setShowTranslation(v=>!v);return;}setTranslating(true);try{const r=await socialApi.translate(post.text, user?.language||'en');const d=r.data||r.result||r;const value=d.translatedText;if(!value)throw new Error(r.message||'Impossible de traduire cette publication.');setTranslatedText(value);setShowTranslation(true);}catch(e){notify(e.message,'error');}finally{setTranslating(false);}};
  return <article className="post-card card"><div className="post-head"><Avatar user={author} size="md" onClick={()=>openProfile(author)}/><div className="post-author"><button onClick={()=>openProfile(author)}>{fullName(author)} {author.verified&&<span className="verified">✓</span>}</button><small>{usernameLabel(author)} <span>·</span> {dateLabel(post.createdAt)}</small></div><div className="post-menu-wrap"><button className="icon-button" onClick={()=>setMenu(!menu)}><MoreHorizontal size={20}/></button>{menu&&<div className="dropdown"><button onClick={share}><ExternalLink size={15}/> Partager</button>{author.uid===user.uid&&<button className="danger-text" onClick={remove}><Trash2 size={15}/> Supprimer</button>}</div>}</div></div>
    {post.text&&<><p className="post-text">{showTranslation?translatedText:post.text}</p><button className="translate-link" disabled={translating} onClick={translate}>{translating?'Traduction…':showTranslation?'Voir l’original':translatedText?'Voir la traduction':'Traduire'}</button></>}{post.photoData&&<div className="post-image"><img src={imageSource(post.photoData,post.photoMimeType)} alt="Publication" loading="lazy"/></div>}
    <div className="post-stats"><span>{likes} réaction{likes!==1?'s':''}</span><button onClick={()=>{setCommentsOpen(!commentsOpen);if(!commentsOpen)loadComments();}}>{post.commentsCount||comments.length||0} commentaire{(post.commentsCount||0)!==1?'s':''}</button></div>
    <div className="post-actions"><button className={liked?'is-liked':''} onClick={toggleLike}><Heart size={18} fill={liked?'currentColor':'none'}/> J’aime</button><button onClick={()=>{setCommentsOpen(!commentsOpen);if(!commentsOpen)loadComments();}}><MessageCircle size={18}/> Commenter</button><button onClick={share}><ExternalLink size={17}/> Partager</button><button className={saved?'is-saved':''} onClick={toggleSave} title="Ajouter aux favoris"><Bookmark size={18} fill={saved?'currentColor':'none'}/></button></div>
    {commentsOpen&&<div className="comments-area">{comments.map(c=><div className="comment-row" key={c.id}><Avatar user={c.author||{}} size="xs"/><div><b>{fullName(c.author||{})}</b><p>{c.text}</p></div></div>)}<div className="comment-compose"><input value={comment} onChange={e=>setComment(e.target.value)} placeholder="Écrire un commentaire…" onKeyDown={e=>e.key==='Enter'&&sendComment()}/><button className="icon-button blue-icon" disabled={sending||!comment.trim()} onClick={sendComment}><Send size={17}/></button></div></div>}
  </article>;
}

function StoryViewer({groups,index,setIndex,currentUid}) {
  const group=groups[index];const [slide,setSlide]=useState(0);const stories=group?.stories||[];const story=stories[slide];
  useEffect(()=>{setSlide(0);},[index]);useEffect(()=>{if(!story)return;const t=setTimeout(()=>{if(slide<stories.length-1)setSlide(s=>s+1);else if(index<groups.length-1)setIndex(index+1);else setIndex(null);},5500);return()=>clearTimeout(t);},[story,slide,index,stories.length,groups.length,setIndex]);
  if(!group||!story)return null;const author=group.author||{};
  return <div className="modal-backdrop story-backdrop" onClick={()=>setIndex(null)}><div className="story-viewer" onClick={e=>e.stopPropagation()}><div className="story-progress">{stories.map((s,i)=><span key={s.id||i}><i className={i<slide?'done':i===slide?'current':''}/></span>)}</div><div className="story-author"><Avatar user={author} size="xs"/><b>{fullName(author)}</b><small>{dateLabel(story.createdAt)}</small><button onClick={()=>setIndex(null)}><X/></button></div><img className="story-photo" src={imageSource(story.photoData,story.photoMimeType)} alt="Story"/><button className="story-prev" onClick={()=>slide>0?setSlide(slide-1):setIndex(Math.max(0,index-1))}/><button className="story-next" onClick={()=>slide<stories.length-1?setSlide(slide+1):index<groups.length-1?setIndex(index+1):setIndex(null)}/></div></div>;
}

function SearchView({notify,openProfile,openChat}) {
  const [query,setQuery]=useState('');const [users,setUsers]=useState([]);const [loading,setLoading]=useState(false);const [searched,setSearched]=useState(false);const [busyUid,setBusyUid]=useState('');
  const search=async(e)=>{e?.preventDefault();if(query.trim().length<2){notify('Entre au moins deux caractères pour rechercher.','error');return;}setLoading(true);setSearched(true);try{const r=await socialApi.search(query);setUsers(getArray(r,'users'));}catch(err){notify(err.message,'error');}finally{setLoading(false);}};
  const add=async(u)=>{setBusyUid(u.uid);try{const r=await socialApi.requestFriend(u.uid);notify(r.message||'Demande envoyée.','success');setUsers(p=>p.map(x=>x.uid===u.uid?{...x,relationship:'outgoing_pending'}:x));}catch(e){notify(e.message,'error');}finally{setBusyUid('');}};
  return <section className="content-narrow"><PageHeading eyebrow="DÉCOUVRIR" title="Trouve ta communauté" subtitle="Recherche des personnes par nom ou nom d’utilisateur."/><form className="search-bar card" onSubmit={search}><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nom, prénom ou @nom d’utilisateur"/><button className="btn btn-primary" disabled={loading}>{loading?'Recherche…':'Rechercher'}</button></form>
    {loading?<div className="loading-inline"><div className="spinner"/>Recherche en cours…</div>:users.length? <div className="user-results">{users.map(u=><div className="user-result card" key={u.uid}><Avatar user={u} size="lg" onClick={()=>openProfile(u)}/><div className="user-result-info"><button className="person-name" onClick={()=>openProfile(u)}>{fullName(u)} {u.verified&&<span className="verified">✓</span>}</button><span>{usernameLabel(u)}</span><small>{u.relationship==='friends'?'Vous êtes amis':u.relationship==='outgoing_pending'?'Demande envoyée':u.relationship==='incoming_pending'?'Vous a envoyé une demande':'Membre de Pal'}</small></div><div className="user-result-actions">{u.relationship==='friends'?<button className="btn btn-secondary" onClick={()=>openChat(u)}><MessageCircle size={16}/> Message</button>:u.relationship==='incoming_pending'?<button className="btn btn-primary" onClick={async()=>{try{await socialApi.acceptFriend(u.uid);setUsers(p=>p.map(x=>x.uid===u.uid?{...x,relationship:'friends'}:x));notify('Demande acceptée.','success');}catch(e){notify(e.message,'error');}}}><Check size={16}/> Accepter</button>:u.relationship==='outgoing_pending'?<button className="btn btn-secondary" disabled>En attente</button>:<button className="btn btn-primary" disabled={busyUid===u.uid} onClick={()=>add(u)}><UserRoundPlus size={16}/> Ajouter</button>}<button className="icon-button" onClick={()=>openProfile(u)} title="Voir le profil"><ArrowRight size={17}/></button></div></div>)}</div>:searched?<EmptyState icon={Search} title="Aucun résultat" text="Essaie avec un autre nom ou un nom d’utilisateur."/>:<div className="search-intro card"><div className="search-intro-icon"><Compass size={24}/></div><h3>Explore Pal</h3><p>Les personnes que tu recherches apparaîtront ici.</p></div>}
  </section>;
}

function MessagesView({user,initialChat,clearInitial,notify,openProfile,go}) {
  const [conversations,setConversations]=useState([]);const [selected,setSelected]=useState(initialChat||null);const [loading,setLoading]=useState(true);const [messages,setMessages]=useState([]);const [draft,setDraft]=useState('');const [image,setImage]=useState(null);const [sending,setSending]=useState(false);const [error,setError]=useState('');const fileRef=useRef(null);const bottomRef=useRef(null);
  const loadConversations=useCallback(async()=>{try{const r=await socialApi.conversations();setConversations(getArray(r,'conversations'));}catch(e){notify(e.message,'error');}finally{setLoading(false);}},[notify]);
  useEffect(()=>{loadConversations();},[loadConversations]);useEffect(()=>{if(initialChat){setSelected(initialChat);clearInitial?.();}},[initialChat,clearInitial]);
  const uid=selected?.uid;
  const loadMessages=useCallback(async()=>{if(!uid)return;try{const r=await socialApi.messages(uid);setMessages(getArray(r,'messages'));await socialApi.readMessages(uid).catch(()=>{});}catch(e){setError(e.message);}},[uid]);
  useEffect(()=>{if(!uid)return;setError('');loadMessages();const timer=setInterval(loadMessages,7000);return()=>clearInterval(timer);},[uid,loadMessages]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'});},[messages]);
  const send=async()=>{if((!draft.trim()&&!image)||!uid)return;setSending(true);try{await socialApi.sendMessage(uid,draft.trim(),image?.data,image?.mime);setDraft('');setImage(null);await loadMessages();await loadConversations();}catch(e){notify(e.message,'error');}finally{setSending(false);}};
  const pick=async(e)=>{try{const f=await imageToBase64(e.target.files?.[0],1200,.82);if(f)setImage(f);}catch(err){notify(err.message,'error');}e.target.value='';};
  return <section className="messages-page"><div className="messages-heading"><div><span className="eyebrow">RESTE CONNECTÉ</span><h1>Messages</h1><p>Discute avec les personnes de ta communauté.</p></div><button className="btn btn-secondary" onClick={()=>notify('Pour démarrer une conversation, recherche une personne et envoie-lui une demande d’amitié.','info')}><UserRoundPlus size={16}/> Nouveau</button></div>
    <div className="messenger card"><aside className={`conversation-list ${selected?'conversation-list-hidden':''}`}><div className="conversation-title"><b>Conversations</b><button className="icon-button" onClick={loadConversations}><RefreshCw size={16}/></button></div><button className="conversation-ai" onClick={()=>go('ai')}><span><Sparkles size={18}/></span><span><b>Pal AI</b><small>Ton assistant intelligent</small></span><ArrowRight size={15}/></button>{loading?<div className="loading-inline"><div className="spinner"/></div>:conversations.length===0?<div className="conversation-empty">Tes conversations apparaîtront ici.</div>:conversations.map((c,i)=>{const p=c.user||c.otherUser||c.participant||c;return <button key={p.uid||i} className={`conversation-item ${selected?.uid===p.uid?'selected':''}`} onClick={()=>setSelected(p)}><Avatar user={p} size="md"/><span className="conversation-meta"><b>{fullName(p)}</b><small>{c.lastMessage?.text||c.lastMessage||'Ouvrir la conversation'}</small></span>{c.unreadCount>0&&<i className="unread-dot"/>}</button>;})}</aside>
      <div className={`chat-panel ${!selected?'chat-panel-empty':''}`}>{selected?<><div className="chat-header"><button className="icon-button chat-back" onClick={()=>setSelected(null)}><ArrowLeft/></button><Avatar user={selected} size="sm" onClick={()=>openProfile(selected)}/><div><b>{fullName(selected)}</b><small>{usernameLabel(selected)}</small></div><button className="icon-button" onClick={()=>openProfile(selected)}><UserRound size={18}/></button></div><div className="chat-messages">{error&&<div className="inline-message">{error}</div>}{messages.length===0?<div className="chat-empty">Votre conversation commence ici.</div>:messages.map((m,i)=>{const mine=m.senderUid===user.uid;return <div className={`message-row ${mine?'mine':''}`} key={m.id||i}><div className="message-bubble">{m.imageData&&<img src={imageSource(m.imageData,m.imageMimeType)} alt="Pièce jointe"/>}{m.text&&<p>{m.text}</p>}<small>{dateLabel(m.createdAt)} {mine&&m.readAt&&<CheckCheck size={12}/>}</small></div></div>;})}<div ref={bottomRef}/></div><div className="chat-compose">{image&&<div className="attached-preview"><img src={imageSource(image.data,image.mime)} alt="Aperçu"/><button onClick={()=>setImage(null)}><X size={14}/></button></div>}<div className="chat-compose-row"><button className="icon-button" onClick={()=>fileRef.current?.click()} title="Ajouter une photo"><Camera size={19}/></button><input ref={fileRef} hidden type="file" accept="image/*" onChange={pick}/><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Écrire un message…" onKeyDown={e=>e.key==='Enter'&&!e.shiftKey&&(e.preventDefault(),send())}/><button className="send-button" disabled={sending||(!draft.trim()&&!image)} onClick={send}><Send size={18}/></button></div></div></>:<div className="select-chat"><div className="select-chat-icon"><MessageCircle size={28}/></div><h3>Tes messages, au même endroit</h3><p>Sélectionne une conversation pour reprendre le fil.</p></div>}</div>
    </div></section>;
}

function NotificationsView({notify,openProfile,go}) {
  const [items,setItems]=useState([]);const [loading,setLoading]=useState(true);
  const load=useCallback(async()=>{setLoading(true);try{const r=await socialApi.notifications();setItems(getArray(r,'notifications'));}catch(e){notify(e.message,'error');}finally{setLoading(false);}},[notify]);useEffect(()=>{load();},[load]);
  const mark=async(n)=>{if(n.read)return;try{await socialApi.readNotification(n.id);setItems(p=>p.map(x=>x.id===n.id?{...x,read:true}:x));}catch(e){notify(e.message,'error');}};
  const actor=n=>n.actor||n.user||{uid:n.actorUid,username:n.actorUsername,firstName:n.actorName};
  const label=n=>({like:'a aimé ta publication.',comment:'a commenté ta publication.',friend_request:'t’a envoyé une demande d’amitié.',friend_accepted:'a accepté ta demande d’amitié.',message:'t’a envoyé un message.',story:'a publié une story.'}[n.type]||'a interagi avec toi sur Pal.');
  return <section className="content-narrow"><PageHeading eyebrow="TON ACTIVITÉ" title="Notifications" subtitle="Ne manque rien de ce qui se passe dans ta communauté." action={<button className="icon-button" onClick={load}><RefreshCw size={18}/></button>}/>{loading?<div className="loading-inline"><div className="spinner"/>Chargement…</div>:items.length===0?<EmptyState icon={Bell} title="Tout est calme" text="Tes nouvelles interactions apparaîtront ici."/>:<div className="notification-list card">{items.map((n,i)=>{const a=actor(n);return <button key={n.id||i} className={`notification-item ${n.read?'':'unread'}`} onClick={()=>{mark(n);if(a.uid)openProfile(a);else if(n.type==='message')go('messages');}}><Avatar user={a} size="md"/><div className="notification-copy"><p><b>{fullName(a)}</b> {label(n)}</p><small>{dateLabel(n.createdAt)}</small></div>{!n.read&&<i className="unread-dot"/>}</button>;})}</div>}</section>;
}

function AiView({profile,notify}) {
  const [messages,setMessages]=useState([{role:'assistant',content:'Bonjour ! Je suis Pal AI. Comment puis-je t’aider aujourd’hui ?'}]);const [input,setInput]=useState('');const [loading,setLoading]=useState(true);const [sending,setSending]=useState(false);const bottom=useRef(null);
  useEffect(()=>{(async()=>{try{const r=await assistantApi.history();const d=r.data||r.result||r;const arr=getArray(d,'messages');if(arr.length)setMessages(arr.filter(x=>['user','assistant'].includes(x.role)).map(x=>({role:x.role,content:x.content})));}catch(e){/* history is optional */}finally{setLoading(false);}})();},[]);
  useEffect(()=>{bottom.current?.scrollIntoView({behavior:'smooth'});},[messages]);
  const send=async()=>{const value=input.trim();if(!value||sending)return;const next=[...messages,{role:'user',content:value}];setMessages(next);setInput('');setSending(true);try{const r=await assistantApi.send(value,profile?.language||'en',next.slice(-12));const d=r.data||r.result||r;const reply=d.reply||r.reply;if(!reply)throw new Error('Le serveur n’a retourné aucune réponse.');setMessages(p=>[...p,{role:'assistant',content:reply}]);}catch(e){notify(e.message,'error');setMessages(p=>[...p,{role:'assistant',content:'Je n’ai pas pu répondre pour le moment. Réessaie dans un instant.'}]);}finally{setSending(false);}};
  return <section className="ai-page"><div className="ai-heading"><div className="ai-mark"><Sparkles size={24}/></div><div><span className="eyebrow">L’ASSISTANT DE PAL</span><h1>Pal AI</h1><p>Un assistant intelligent, directement dans ton univers Pal.</p></div><span className="ai-status"><i/> En ligne</span></div><div className="ai-chat card"><div className="ai-chat-messages">{loading&&<div className="loading-inline"><div className="spinner"/>Chargement de l’historique…</div>}{messages.map((m,i)=><div key={i} className={`ai-message ${m.role==='user'?'ai-user':''}`}><div className="ai-message-avatar">{m.role==='user'?<UserRound size={16}/>:<Sparkles size={16}/>}</div><div className="ai-message-content"><small>{m.role==='user'?'Toi':'Pal AI'}</small><p>{m.content}</p></div></div>)}{sending&&<div className="ai-message"><div className="ai-message-avatar"><Sparkles size={16}/></div><div className="typing"><i/><i/><i/></div></div>}<div ref={bottom}/></div><div className="ai-input-wrap"><textarea rows="1" value={input} onChange={e=>setInput(e.target.value)} placeholder="Écris ton message à Pal AI…" onKeyDown={e=>e.key==='Enter'&&!e.shiftKey&&(e.preventDefault(),send())}/><button className="send-button" onClick={send} disabled={sending||!input.trim()}><Send size={18}/></button></div><div className="ai-disclaimer">Pal AI peut parfois se tromper. Vérifie les informations importantes.</div></div></section>;
}

function PublicProfileView({target,notify,openProfile,openChat,currentUser,go}) {
  const [data,setData]=useState(null);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
  useEffect(()=>{if(!target?.uid){setLoading(false);return;}let alive=true;(async()=>{setLoading(true);try{const r=await socialApi.profile(target.uid);if(alive)setData(r.profile||r);}catch(e){notify(e.message,'error');}finally{if(alive)setLoading(false);}})();return()=>{alive=false;};},[target?.uid,notify]);
  const p=data?.user||data?.profile||data||target||{};const posts=getArray(data,'posts');const relation=data?.relationship||target?.relationship||'none';
  const publicUrl=`${window.location.origin}/Pal.@${encodeURIComponent(p.username||target?.username||'')}`;
  const action=async()=>{setBusy(true);try{if(relation==='incoming_pending'){await socialApi.acceptFriend(target.uid);notify('Demande acceptée.','success');}else if(relation==='friends'){openChat(target);return;}else{await socialApi.requestFriend(target.uid);notify('Demande envoyée.','success');}setData(x=>({...x,relationship:relation==='incoming_pending'?'friends':'outgoing_pending'}));}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  if(loading)return <div className="loading-inline"><div className="spinner"/>Chargement du profil…</div>;
  const isSelf=target?.uid===currentUser.uid;
  return <section className="content-narrow"><button className="back-link" onClick={()=>go('search')}><ArrowLeft size={16}/> Retour</button><div className="profile-cover card"><div className="cover-glow"/><div className="profile-main"><Avatar user={p} size="xxl"/><div className="profile-main-info"><h1>{fullName(p)} {p.verified&&<span className="verified">✓</span>}</h1><span>{usernameLabel(p)}</span><small>Sur Pal depuis sa communauté</small></div>{!isSelf&&<div className="profile-actions">{relation==='friends'?<button className="btn btn-primary" onClick={()=>openChat(target)}><MessageCircle size={16}/> Message</button>:<button className="btn btn-primary" disabled={busy} onClick={action}>{relation==='incoming_pending'?'Accepter':relation==='outgoing_pending'?'Demande envoyée':'Ajouter en ami'}</button>}</div>}</div><div className="profile-stats"><div><b>{posts.length}</b><span>Publications visibles</span></div><div><b>{relation==='friends'?'Ami':'Pal'}</b><span>Connexion</span></div><button className="profile-share" onClick={()=>navigator.clipboard?.writeText(publicUrl).then(()=>notify('Lien du profil copié.','success')).catch(()=>notify(publicUrl,'info'))}><Copy size={14}/> Copier le lien Pal</button></div></div><div className="profile-posts"><div className="feed-section-title"><b>Publications</b></div>{posts.length?posts.map(post=><PostCard key={post.id} post={post} user={currentUser} notify={notify} openProfile={openProfile} refresh={()=>{}}/>):<EmptyState icon={Activity} title="Aucune publication" text="Les publications de ce profil apparaîtront ici si elles sont accessibles."/>}</div></section>;
}

function SettingsView({section,setSection,profile,setProfile,refreshProfile,notify,logout,go,onAvatarUpdated}) {
  const [form,setForm]=useState({firstName:'',lastName:'',username:'',birthDate:'',gender:'prefer_not_say'});const [busy,setBusy]=useState(false);const [photo,setPhoto]=useState(null);const [favorites,setFavorites]=useState([]);const [twoFactor,setTwoFactor]=useState(!!profile.twoFactorEnabled);const [secret,setSecret]=useState(null);const [codes,setCodes]=useState([]);const [password,setPassword]=useState('');const [code,setCode]=useState('');const [language,setLanguage]=useState(profile.language||'en');const avatarRef=useRef(null);
  useEffect(()=>{if(section==='profile'){(async()=>{try{const p=await refreshProfile();setForm({firstName:p.firstName||'',lastName:p.lastName||'',username:p.username||'',birthDate:p.birthDate||'',gender:p.gender||'prefer_not_say'});}catch(e){notify(e.message,'error');}})();}},[section,refreshProfile,notify]);
  useEffect(()=>{if(section==='favorites'){(async()=>{try{const r=await socialApi.favorites();setFavorites(getArray(r,'favorites'));}catch(e){notify(e.message,'error');}})();}},[section,notify]);
  const saveProfile=async(e)=>{e.preventDefault();setBusy(true);try{const r=await profileApi.update(form);setProfile(p=>({...p,...(r.profile||form)}));notify('Profil mis à jour.','success');setSection('main');}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  const uploadAvatar=async(e)=>{try{const f=await imageToBase64(e.target.files?.[0],900,.86);if(!f)return;setBusy(true);const r=await profileApi.avatar(f.data);setProfile(p=>({...p,...(r.profile||{}),photoURL:r.photoURL||r.profile?.photoURL||`data:${f.mime};base64,${f.data}`}));setPhoto(null);onAvatarUpdated?.();notify('Photo de profil mise à jour.','success');}catch(err){notify(err.message,'error');}finally{setBusy(false);e.target.value='';}};
  const setup2fa=async()=>{setBusy(true);try{const r=await securityApi.setup(password);setSecret({qrCode:r.qrCode,manualEntryKey:r.manualEntryKey});setCodes(r.recoveryCodes||[]);notify(r.message||'Configuration 2FA prête.','success');}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  const confirm2fa=async()=>{setBusy(true);try{const r=await securityApi.confirm(code);setTwoFactor(true);setProfile(p=>({...p,twoFactorEnabled:true}));setCodes(r.recoveryCodes||codes);setSecret(null);setCode('');notify(r.message||'Authentification à deux facteurs activée.','success');}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  const disable2fa=async()=>{setBusy(true);try{await securityApi.disable(password,code);setTwoFactor(false);setProfile(p=>({...p,twoFactorEnabled:false}));setPassword('');setCode('');notify('Authentification à deux facteurs désactivée.','success');}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  const saveLanguage=async()=>{setBusy(true);try{await profileApi.update({language});setProfile(p=>({...p,language}));notify('Langue enregistrée.','success');}catch(e){notify(e.message,'error');}finally{setBusy(false);}};
  const removeFavorite=async(id)=>{try{await socialApi.favorite(id);setFavorites(p=>p.filter(x=>x.id!==id));notify('Publication retirée des favoris.','success');}catch(e){notify(e.message,'error');}};
  const title={main:'Paramètres',profile:'Modifier le profil',photo:'Photo de profil',security:'Sécurité',favorites:'Favoris',language:'Langue'}[section]||'Paramètres';
  return <section className="settings-page"><div className="settings-header"><div><span className="eyebrow">TON COMPTE PAL</span><h1>{title}</h1><p>Gère ton profil et les préférences de ton compte.</p></div>{section!=='main'&&<button className="btn btn-secondary" onClick={()=>setSection('main')}><ArrowLeft size={16}/> Retour</button>}</div>
    {section==='main'&&<div className="settings-layout"><div className="settings-profile-card card"><Avatar user={profile} size="xxl"/><div><h2>{fullName(profile)}</h2><span>{usernameLabel(profile)}</span><p>Ton identité sur Pal Messenger.</p><button className="btn btn-secondary" onClick={()=>setSection('profile')}>Modifier le profil</button></div></div><div className="settings-grid">
      <SettingsTile icon={UserRound} title="Profil" desc="Tes informations personnelles" onClick={()=>setSection('profile')}/><SettingsTile icon={Camera} title="Photo de profil" desc="Mettre à jour ton avatar" onClick={()=>setSection('photo')}/><SettingsTile icon={ShieldCheck} title="Sécurité" desc="Authentification à deux facteurs" onClick={()=>setSection('security')}/><SettingsTile icon={Bookmark} title="Favoris" desc="Tes publications enregistrées" onClick={()=>setSection('favorites')}/><SettingsTile icon={Languages} title="Langue" desc="Choisir la langue de Pal" onClick={()=>setSection('language')}/></div><div className="settings-bottom card"><div><b>Déconnexion</b><p>Fermer ta session sur cet appareil.</p></div><button className="btn btn-danger" onClick={logout}><LogOut size={16}/> Se déconnecter</button></div></div>}
    {section==='profile'&&<form className="settings-form card" onSubmit={saveProfile}><div className="form-grid"><Field label="Prénom" value={form.firstName} onChange={v=>setForm(p=>({...p,firstName:v}))} required/><Field label="Nom" value={form.lastName} onChange={v=>setForm(p=>({...p,lastName:v}))} required/><Field label="Nom d’utilisateur" value={form.username} onChange={v=>setForm(p=>({...p,username:v}))} required/><Field label="Date de naissance" type="date" value={form.birthDate} onChange={v=>setForm(p=>({...p,birthDate:v}))}/><label className="field"><span>Genre</span><select value={form.gender} onChange={e=>setForm(p=>({...p,gender:e.target.value}))}><option value="">Non renseigné</option><option value="female">Femme</option><option value="male">Homme</option><option value="other">Autre</option><option value="prefer_not_say">Préfère ne pas répondre</option></select></label></div><div className="form-actions"><button className="btn btn-primary" disabled={busy}>{busy?'Enregistrement…':'Enregistrer les modifications'}</button></div></form>}
    {section==='photo'&&<div className="settings-form card avatar-edit"><Avatar user={profile} size="xxl"/><h3>Ta photo de profil</h3><p>Choisis une image qui te représente. Elle sera visible sur ton profil et dans tes interactions.</p><input ref={avatarRef} hidden type="file" accept="image/*" onChange={uploadAvatar}/><button className="btn btn-primary" disabled={busy} onClick={()=>avatarRef.current?.click()}><Camera size={17}/> {busy?'Mise à jour…':'Choisir une photo'}</button></div>}
    {section==='security'&&<div className="settings-form card"><div className="security-status"><ShieldCheck size={25}/><div><b>Authentification à deux facteurs</b><p>{twoFactor?'La protection supplémentaire est activée.':'Ajoute une protection supplémentaire à ton compte.'}</p></div><span className={`status-pill ${twoFactor?'status-on':''}`}>{twoFactor?'Activée':'Désactivée'}</span></div>{!twoFactor?<><Field label="Mot de passe actuel" type="password" value={password} onChange={setPassword} required/><button className="btn btn-primary" disabled={busy||!password} onClick={setup2fa}>Configurer la 2FA</button>{secret&&<div className="secret-box"><h3>Terminer la configuration</h3>{secret.qrCode&&<img className="qr-image" src={secret.qrCode.startsWith('data:')?secret.qrCode:`data:image/png;base64,${secret.qrCode}`} alt="QR code de configuration"/>}{secret.manualEntryKey&&<p>Clé de configuration : <code>{secret.manualEntryKey}</code></p>}<Field label="Code de vérification" value={code} onChange={setCode}/><button className="btn btn-primary" disabled={busy||!code} onClick={confirm2fa}>Confirmer et activer</button></div>}</>:<><Field label="Mot de passe actuel" type="password" value={password} onChange={setPassword}/><Field label="Code 2FA ou récupération" value={code} onChange={setCode}/><button className="btn btn-danger" disabled={busy||!password||!code} onClick={disable2fa}>Désactiver la 2FA</button></>}{codes.length>0&&<div className="recovery-codes"><b>Codes de récupération</b><p>Conserve ces codes en lieu sûr. Chacun ne peut être utilisé qu’une seule fois.</p><div>{codes.map((c,i)=><code key={i}>{c}</code>)}</div><div className="recovery-actions"><button className="btn btn-secondary" onClick={()=>navigator.clipboard?.writeText(codes.join('\n'))}><Copy size={15}/> Copier les codes</button><button className="btn btn-secondary" onClick={()=>{const blob=new Blob([JSON.stringify({recoveryCodes:codes},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='pal-recovery-codes.json';a.click();URL.revokeObjectURL(url);}}><ExternalLink size={15}/> Exporter JSON</button></div></div>}</div>}
    {section==='favorites'&&<div className="favorites-list">{favorites.length?favorites.map(p=><div className="favorite-item card" key={p.id}><div className="favorite-item-content"><b>{fullName(p.author||{})}</b><p>{p.text||'Publication avec photo'}</p>{p.photoData&&<img src={imageSource(p.photoData,p.photoMimeType)} alt="Publication"/>}</div><button className="icon-button danger-text" onClick={()=>removeFavorite(p.id)} title="Retirer des favoris"><Bookmark size={18} fill="currentColor"/></button></div>):<EmptyState icon={Bookmark} title="Aucun favori pour le moment" text="Enregistre les publications que tu souhaites retrouver facilement."/>}</div>}
    {section==='language'&&<div className="settings-form card"><label className="field"><span>Langue de l’interface</span><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option><option value="pt">Português</option><option value="ar">العربية</option><option value="zh">中文</option><option value="de">Deutsch</option><option value="sw">Kiswahili</option><option value="ja">日本語</option><option value="ru">Русский</option></select></label><p className="muted">Cette préférence est enregistrée dans ton profil Pal. Certaines traductions de l’interface peuvent encore être en cours de couverture.</p><button className="btn btn-primary" disabled={busy} onClick={saveLanguage}>Enregistrer la langue</button></div>}
  </section>;
}

function SettingsTile({icon:Icon,title,desc,onClick}) { return <button className="settings-tile card" onClick={onClick}><span className="settings-tile-icon"><Icon size={20}/></span><span><b>{title}</b><small>{desc}</small></span><ArrowRight size={17}/></button>; }

export default App;
