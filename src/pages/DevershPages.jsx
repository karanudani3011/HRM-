import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { matrimonyApi, matrimonyToast } from '../lib/matrimonyApi';
import MatrimonyProfileForm from '../components/MatrimonyProfileForm';
import PaywallModal from '../components/PaywallModal';
import { supabase } from '../lib/supabase';
import './DevershPortal.css';
import './MatrimonyResponsive.css';

const photo = (url, name) => url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Doctor')}&background=0f172a&color=fff`;

function formatThreadTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatThreadPreview(last, currentUid) {
  if (!last || typeof last !== 'object' || !last.body) return 'No messages yet';
  const prefix = currentUid && last.sender_uid === currentUid ? 'You: ' : '';
  const text = `${prefix}${String(last.body)}`;
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

function CreditBadge({ credits }) {
  if (!credits) return null;
  const remaining = credits.remaining ?? 0;
  return (
    <span className={`mat-credit-badge ${remaining === 0 ? 'upgrade' : ''}`}>
      {remaining === 0 ? 'Upgrade' : `${remaining} free calls left`}
    </span>
  );
}

function useCallCredits(navigate) {
  const [credits, setCredits] = useState(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [profileName, setProfileName] = useState('');

  useEffect(() => {
    let active = true;
    matrimonyApi('call_credits').then((res) => { if (active) setCredits(res); }).catch(() => {});
    matrimonyApi('me').then((res) => { if (active && res?.profile?.full_name) setProfileName(res.profile.full_name); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const startVideoCall = useCallback(async (profileId) => {
    if (credits && (credits.remaining ?? 0) <= 0) {
      setPaywallOpen(true);
      return;
    }
    try {
      const call = await matrimonyApi('start_call', { profile_id: profileId });
      if (call?.credits) setCredits(call.credits);
      navigate(`/portal/deversh/call/${call.call_id}`, { state: call });
    } catch (error) {
      if (error.status === 402 || error.message === 'FREE_LIMIT_REACHED') {
        const latest = await matrimonyApi('call_credits').catch(() => null);
        if (latest) setCredits(latest);
        setPaywallOpen(true);
      } else {
        matrimonyToast(error.message);
      }
    }
  }, [credits, navigate]);

  const paywallElement = paywallOpen ? (
    <PaywallModal
      credits={credits}
      userEmail={auth?.currentUser?.email || ''}
      profileName={profileName}
      onClose={() => setPaywallOpen(false)}
      onCreditsUpdated={setCredits}
    />
  ) : null;

  return { credits, startVideoCall, paywallElement };
}

function StatusErrorState({ error, onRetry, navigate }) {
  if (!error) return null;
  if (error.status === 404) {
    return (
      <div className="mat-empty" role="alert">
        <p>Create your matrimony profile to continue</p>
        <p><button className="mat-button mat-button-primary" onClick={() => navigate('/portal/deversh/register')}>Create profile</button></p>
      </div>
    );
  }
  if (error.status === 403) {
    return <div className="mat-disabled" role="alert">Your profile is disabled by admin</div>;
  }
  return (
    <div className="mat-empty" role="alert">
      <p>{error.message}</p>
      {onRetry && <p><button className="mat-button" onClick={onRetry}>Try again</button></p>}
    </div>
  );
}

export function DevershRegistration() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const user = auth?.currentUser;
  useEffect(() => {
    if (!user) { navigate('/portal/login', { replace:true }); return; }
    matrimonyApi('me').then(({profile}) => { if (profile) navigate('/portal/deversh/me', {replace:true}); }).catch(error=>matrimonyToast(error.message)).finally(()=>setChecking(false));
  }, [navigate, user]);
  const uploadCertificate = async file => {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['pdf','jpg','jpeg','png'].includes(ext)) throw new Error('Certificate must be a PDF, JPG or PNG file.');
    const {path,token} = await matrimonyApi('upload_url',{ext});
    const {error} = await supabase.storage.from('matrimony-certificates').uploadToSignedUrl(path,token,file,{contentType:file.type,upsert:true});
    if (error) throw error;
    return path;
  };
  const submit = async profile => {
    if (!consent) throw new Error('Please accept the Privacy Policy before submitting.');
    setSubmitting(true);
    try { await matrimonyApi('save_my_profile',{profile}); matrimonyToast('Profile submitted. Verified badge in 4 hours.','success'); navigate('/portal/deversh/me',{replace:true}); }
    finally { setSubmitting(false); }
  };
  if (checking) return <div className="mat-page"><div className="mat-loading">Checking your profile…</div></div>;
  if (!user) return null;
  return <div className="mat-page"><main className="mat-shell"><header className="mat-page-heading"><span className="mat-eyebrow">DOCTOR MATRIMONIAL</span><h1>Create your profile</h1><p>Build a private profile for verified doctors and discover meaningful matches.</p></header>
    <MatrimonyProfileForm initialProfile={{email:user.email||''}} emailLocked userMode onSubmit={submit} busy={submitting} consent={consent} onConsentChange={setConsent} canSubmit={()=>!consent?'Accept the Privacy Policy before submitting.':''} submitLabel="Submit profile" uploadCertificate={uploadCertificate}/>
  </main></div>;
}

export function MyDevershProfile() {
  const navigate=useNavigate(); const [profile,setProfile]=useState(null); const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState(''); const [editing,setEditing]=useState(false); const [busy,setBusy]=useState(false); const [certUrl,setCertUrl]=useState('');
  const load=useCallback(async()=>{setLoading(true);setLoadError('');try{const result=await matrimonyApi('me'); if(!result.profile){navigate('/portal/deversh/register',{replace:true});return;} setProfile(result.profile);}catch(error){setLoadError(error.message);matrimonyToast(error.message);}finally{setLoading(false);}},[navigate]);
  useEffect(()=>{if(!auth?.currentUser){navigate('/portal/login',{replace:true});return;}const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer);},[load,navigate]);
  useEffect(()=>{if(profile?.certificate_url) matrimonyApi('cert_url',{path:profile.certificate_url}).then(res=>setCertUrl(res.url)).catch(()=>setCertUrl(''));},[profile?.certificate_url]);
  const save=async next=>{setBusy(true);try{const {profile:saved}=await matrimonyApi('save_my_profile',{profile:next});setProfile(saved);setEditing(false);matrimonyToast('Profile updated.','success');}catch(error){matrimonyToast(error.message);}finally{setBusy(false);}};
  const remove=async()=>{if(!window.confirm('Delete your matrimonial profile? This cannot be undone.'))return;try{await matrimonyApi('delete_my_profile');navigate('/portal/deversh/register',{replace:true});}catch(error){matrimonyToast(error.message);}};
  if(loading)return <div className="mat-page"><div className="mat-loading">Loading profile…</div></div>; if(loadError&&!profile)return <div className="mat-page"><div className="mat-empty" role="alert">{loadError}<p><button className="mat-button" onClick={load}>Try again</button></p></div></div>; if(!profile)return null;
  const disabled=profile.is_active===false;
  return <div className="mat-page"><main className="mat-shell">{disabled&&<div className="mat-disabled">Your profile is disabled by admin. Profile actions are unavailable.</div>}
    <div className="mat-profile-top"><img src={photo(profile.photo_url,profile.full_name)} alt=""/><div><span className="mat-eyebrow">MY DOCTOR MATRIMONIAL PROFILE</span><h1>{profile.full_name}</h1><p>{profile.education||'Doctor'} {profile.hospital_name&&`· ${profile.hospital_name}`}</p>{profile.is_verified&&<span className="mat-verified">✓ Verified</span>}</div><div className="mat-profile-actions"><button className="mat-button mat-button-primary" disabled={disabled} onClick={()=>setEditing(v=>!v)}>{editing?'Cancel':'Edit profile'}</button><button className="mat-button mat-button-danger" disabled={disabled} onClick={remove}>Delete profile</button><button className="mat-button" onClick={async()=>{await signOut(auth);navigate('/portal/login');}}>Logout</button></div></div>
    {editing&&!disabled?<MatrimonyProfileForm key={profile.id||'profile'} initialProfile={profile} onSubmit={save} busy={busy} emailLocked userMode submitLabel="Save changes"/>:<div className="mat-detail-grid">{[['Personal details',[['Email',profile.email],['Mobile',profile.mobile_number],['Date of birth',profile.dob],['Birth time',profile.time_of_birth],['Birth place',profile.place_of_birth],['Height',profile.height],['Weight',profile.weight],['Address',profile.address],['Caste',profile.caste]]],['Education & work',[['Education',profile.education],['Hospital / clinic',profile.hospital_name],['Job',profile.job],['Income',profile.income]]],['Family',[['Father',profile.father_details],['Mother',profile.mother_details],['Brother',profile.brother_details],['Sister',profile.sister_details]]]].map(([title,items])=><section className="mat-detail-card" key={title}><h2>{title}</h2>{items.map(([label,value])=><p key={label}><strong>{label}</strong><span>{value||'—'}</span></p>)}</section>)}<section className="mat-detail-card"><h2>Habits & preferences</h2><p><strong>Habits</strong><span>{profile.habits?.join(', ')||'—'}</span></p><p><strong>Astrologer match</strong><span>{profile.astrologer_match?'Yes':'No'}</span></p><p><strong>Partner expectations</strong><span>{profile.partner_expectations||'—'}</span></p>{certUrl&&<a className="mat-text-button" href={certUrl} target="_blank" rel="noreferrer">View certificate</a>}<label className="mat-check"><input type="checkbox" checked={!!profile.show_contact} disabled={disabled} onChange={async e=>{try{const {profile:saved}=await matrimonyApi('save_my_profile',{profile:{show_contact:e.target.checked}});setProfile(saved);}catch(error){matrimonyToast(error.message);}}}/> Show contact details to accepted connections</label></section></div>}
  </main></div>;
}

export function BrowseDeversh() {
  const navigate=useNavigate();const { credits, startVideoCall, paywallElement } = useCallCredits(navigate);const [filters,setFilters]=useState({search:'',education:'',caste:'',place:'',page:1});const [data,setData]=useState({rows:[],total:0,has_profile:true});const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState(null);
  const load=useCallback(async()=>{setLoading(true);setLoadError(null);try{setData(await matrimonyApi('browse',filters));}catch(error){setLoadError(error);matrimonyToast(error.message);}finally{setLoading(false);}},[filters]);
  useEffect(()=>{if(!auth?.currentUser){window.location.assign('/portal/login');return;}const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer);},[load]);
  const update=(key,value)=>setFilters(cur=>({...cur,[key]:value,page:1}));
  const noProfile = data.has_profile === false;
  return <div className="mat-page"><main className="mat-shell"><header className="mat-page-heading"><span className="mat-eyebrow">PRIVATE DOCTOR NETWORK</span><h1>Browse matches</h1><p>Only share personal contact details after a connection is accepted.</p></header>
    {noProfile && <div className="mat-notice">Create your profile to send requests. <button className="mat-text-button" onClick={()=>navigate('/portal/deversh/register')}>Create profile</button></div>}
    <div className="mat-filters"><input placeholder="Search doctors" value={filters.search} onChange={e=>update('search',e.target.value)}/><input placeholder="Education" value={filters.education} onChange={e=>update('education',e.target.value)}/><input placeholder="Caste" value={filters.caste} onChange={e=>update('caste',e.target.value)}/><input placeholder="Place" value={filters.place} onChange={e=>update('place',e.target.value)}/></div>
    {loading?<div className="mat-loading">Finding profiles…</div>:loadError?<StatusErrorState error={loadError} onRetry={load} navigate={navigate}/>:!data.rows?.length?<div className="mat-empty">No profiles found</div>:<div className="mat-cards">{data.rows.map(person=><article className="mat-person-card" key={person.id}><img src={photo(person.photo_url,person.full_name)} alt=""/><div className="mat-person-content"><h2>{person.full_name} {person.is_verified&&<span className="mat-verified">✓</span>}</h2><p>{[person.education,person.hospital_name,person.job,person.height,person.place_of_birth].filter(Boolean).join(' · ')}</p><p className="mat-muted">{person.caste} {person.habits?.length?`· ${person.habits.join(', ')}`:''}</p><div className="mat-person-actions">{!person.has_account?<button className="mat-button" disabled>Not on platform yet</button>:person.request_status==='none'?<button className="mat-button mat-button-primary" disabled={noProfile} onClick={()=>matrimonyApi('send_request',{profile_id:person.id}).then(()=>{matrimonyToast('Connection request sent.','success');load();}).catch(error=>matrimonyToast(error.message))}>Send Request</button>:person.request_status==='pending'?<button className="mat-button" disabled>Requested</button>:person.request_status==='accepted'?<><button className="mat-button mat-button-primary" onClick={()=>navigate(`/portal/deversh/messages?profile=${person.id}`)}>Chat</button><button className="mat-button" onClick={()=>startVideoCall(person.id)}>Video Call</button><CreditBadge credits={credits}/></>:<span className="mat-muted">Request {person.request_status}</span>}<button className="mat-button" onClick={()=>{const reason=window.prompt('Why are you reporting this profile?');if(reason)matrimonyApi('report',{profile_id:person.id,reason}).then(()=>matrimonyToast('Report received.','success')).catch(error=>matrimonyToast(error.message));}}>Report</button><button className="mat-button mat-button-danger" onClick={()=>{if(window.confirm('Block this profile?'))matrimonyApi('block',{profile_id:person.id}).then(load).catch(error=>matrimonyToast(error.message));}}>Block</button></div></div></article>)}</div>}
    <div className="mat-pagination"><button className="mat-button" disabled={filters.page<=1} onClick={()=>setFilters(c=>({...c,page:c.page-1}))}>Previous</button><span>Page {filters.page} · {data.total||0} profiles</span><button className="mat-button" disabled={filters.page*12>=(data.total||0)} onClick={()=>setFilters(c=>({...c,page:c.page+1}))}>Next</button></div>
  </main>{paywallElement}</div>;
}

export function DevershConnections(){
  const [rows,setRows]=useState([]);const [tab,setTab]=useState('received');const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState(null);const navigate=useNavigate();const { credits, startVideoCall, paywallElement } = useCallCredits(navigate);
  const refresh=useCallback(()=>{setLoading(true);setLoadError(null);return matrimonyApi('list_connections').then(res=>setRows(res.rows||[])).catch(e=>{setLoadError(e);matrimonyToast(e.message);}).finally(()=>setLoading(false));},[]);useEffect(()=>{const timer=window.setTimeout(()=>void refresh(),0);return()=>window.clearTimeout(timer);},[refresh]);
  const shown=rows.filter(row=>tab==='all'||row.direction===tab||row.status===tab);
  return <div className="mat-page"><main className="mat-shell"><header className="mat-page-heading"><h1>Connections</h1><p>Manage requests and accepted matches.</p></header><div className="mat-tabs">{['received','sent','accepted'].map(name=><button className={tab===name?'active':''} key={name} onClick={()=>setTab(name)}>{name[0].toUpperCase()+name.slice(1)}</button>)}</div>{loading?<div className="mat-loading">Loading connections…</div>:loadError?<StatusErrorState error={loadError} onRetry={refresh} navigate={navigate}/>:shown.length===0?<div className="mat-empty">No {tab} connections.</div>:<div className="mat-cards">{shown.map(row=><article className="mat-connection" key={row.id}><img src={photo(row.other?.photo_url,row.other?.full_name)} alt=""/><div><h2>{row.other?.full_name} {row.other?.is_verified&&<span className="mat-verified">✓ Verified</span>}</h2><p>{[row.other?.education,row.other?.hospital_name].filter(Boolean).join(' · ')}</p><div className="mat-person-actions">{row.status==='pending'&&row.direction==='received'&&<><button className="mat-button mat-button-primary" onClick={()=>matrimonyApi('respond_request',{id:row.id,status:'accepted'}).then(refresh).catch(e=>matrimonyToast(e.message))}>Accept</button><button className="mat-button mat-button-danger" onClick={()=>matrimonyApi('respond_request',{id:row.id,status:'rejected'}).then(refresh).catch(e=>matrimonyToast(e.message))}>Reject</button></>}{row.status==='accepted'&&<><button className="mat-button mat-button-primary" onClick={()=>navigate(`/portal/deversh/messages?profile=${row.other.profile_id}`)}>Chat</button><button className="mat-button" onClick={()=>startVideoCall(row.other.profile_id)}>Video Call</button><CreditBadge credits={credits}/></>}</div></div></article>)}</div>}</main>{paywallElement}</div>;
}

export function DevershMessages(){
  const navigate=useNavigate();
  const [searchParams]=useSearchParams();
  const queryProfile=searchParams.get('profile')||'';
  const { credits, startVideoCall, paywallElement } = useCallCredits(navigate);
  const [threads,setThreads]=useState([]);
  const [selected,setSelected]=useState(queryProfile);
  const [messages,setMessages]=useState([]);
  const [body,setBody]=useState('');
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(null);
  const [mobileShowThread,setMobileShowThread]=useState(Boolean(queryProfile));
  const listRef=useRef(null);
  const hiddenRef=useRef(document.hidden);
  const initialScrollDoneRef=useRef(false);

  const scrollToBottom=useCallback((smooth=false)=>{
    const el=listRef.current;
    if(el) el.scrollTo({top:el.scrollHeight,behavior:smooth?'smooth':'auto'});
  },[]);

  useEffect(()=>{
    const cb=()=>{ hiddenRef.current=document.hidden; };
    document.addEventListener('visibilitychange',cb);
    return ()=>document.removeEventListener('visibilitychange',cb);
  },[]);

  useEffect(()=>{
    let active=true;
    const loadThreads=()=>{
      if(hiddenRef.current) return;
      matrimonyApi('list_threads')
        .then(r=>{
          if(!active) return;
          const list=Array.isArray(r?.rows)?r.rows:[];
          setThreads(list);
          setLoadError(null);
          setLoading(false);
          if(!selected && !queryProfile && list[0]?.profile_id){
            setSelected(list[0].profile_id);
          }
        })
        .catch(e=>{
          if(!active) return;
          setLoadError(e);
          setLoading(false);
          matrimonyToast(e.message);
        });
    };
    loadThreads();
    const timer=window.setInterval(loadThreads,10000);
    return()=>{ active=false; window.clearInterval(timer); };
  },[selected,queryProfile]);

  const lastMessageAt=useRef(null);
  const safeThreads=Array.isArray(threads)?threads:[];
  const activeThread=safeThreads.find(t=>t?.profile_id===selected)||null;
  const notAccepted=!loading && Boolean(selected) && !activeThread;

  useEffect(()=>{
    if(!selected || notAccepted) return;
    let active=true;
    lastMessageAt.current=null;
    initialScrollDoneRef.current=false;
    const poll=()=>{
      if(hiddenRef.current) return;
      const after=lastMessageAt.current;
      matrimonyApi('get_messages',{profile_id:selected,...(after?{after}:{})})
        .then(r=>{
          if(!active) return;
          const incoming=Array.isArray(r?.rows)?r.rows:[];
          if(incoming.length===0) return;
          lastMessageAt.current=incoming.at(-1)?.created_at||lastMessageAt.current;
          const el=listRef.current;
          const nearBottom=el ? (el.scrollHeight - el.scrollTop - el.clientHeight < 120) : true;
          setMessages(cur=>{
            const base=Array.isArray(cur)?cur:[];
            const known=new Set(base.map(m=>m?.id));
            const added=incoming.filter(m=>m&&!known.has(m.id));
            if(added.length===0) return base;
            window.requestAnimationFrame(()=>{
              if(!initialScrollDoneRef.current){
                initialScrollDoneRef.current=true;
                scrollToBottom(false);
              }else if(nearBottom){
                scrollToBottom(true);
              }
            });
            return [...base,...added];
          });
        })
        .catch(e=>{ if(active) matrimonyToast(e.message); });
    };
    poll();
    const timer=window.setInterval(poll,3000);
    return()=>{ active=false; window.clearInterval(timer); };
  },[selected,notAccepted,scrollToBottom]);

  const send=async e=>{
    e.preventDefault();
    const text=body.trim();
    if(!text||text.length>2000||!selected) return;
    const optimistic={id:`local-${Date.now()}`,body:text,created_at:new Date().toISOString(),mine:true};
    setMessages(cur=>[...(Array.isArray(cur)?cur:[]),optimistic]);
    setBody('');
    window.requestAnimationFrame(()=>scrollToBottom(true));
    try{
      const result=await matrimonyApi('send_message',{profile_id:selected,body:text});
      if(result?.message){
        setMessages(cur=>(Array.isArray(cur)?cur:[]).map(item=>item?.id===optimistic.id?result.message:item));
        setThreads(cur=>(Array.isArray(cur)?cur:[]).map(t=>t?.profile_id===selected?{...t,last:{body:text,created_at:result.message.created_at||optimistic.created_at,sender_uid:auth?.currentUser?.uid||''}}:t));
      }else{
        setMessages(cur=>(Array.isArray(cur)?cur:[]).filter(item=>item?.id!==optimistic.id));
      }
    }catch(error){
      setMessages(cur=>(Array.isArray(cur)?cur:[]).filter(m=>m?.id!==optimistic.id));
      matrimonyToast(error.message);
    }
  };

  const safeMessages=Array.isArray(messages)?messages:[];

  return (
    <div className="mat-page">
      <main className="mat-shell">
        <header className="mat-page-heading">
          <h1>Messages</h1>
          <p>Conversations with accepted connections.</p>
        </header>
        {loadError ? (
          <StatusErrorState error={loadError} onRetry={()=>window.location.reload()} navigate={navigate}/>
        ) : (
          <div className={`mat-chat ${mobileShowThread ? 'mobile-thread-open' : ''}`}>
            <aside>
              {loading ? 'Loading…' : safeThreads.length===0 ? 'No conversations yet.' : safeThreads.map(t=>{
                const lastTime=formatThreadTime(t.last?.created_at);
                const preview=formatThreadPreview(t.last,auth?.currentUser?.uid);
                return (
                <button
                  type="button"
                  className={selected===t.profile_id?'active':''}
                  key={t.profile_id}
                  onClick={()=>{setMessages([]);lastMessageAt.current=null;setSelected(t.profile_id);setMobileShowThread(true);}}
                >
                  <img src={photo(t.photo_url,t.full_name)} alt=""/>
                  <span>
                    <strong>{String(t.full_name||'Doctor')}</strong>
                    <small>{preview}{lastTime ? ` · ${lastTime}` : ''}</small>
                  </span>
                  {Number(t.unread)>0&&<b>{Number(t.unread)}</b>}
                </button>
                );
              })}
            </aside>
            <section className="mat-chat-thread">
              {notAccepted ? (
                <div className="mat-empty">You can chat only after the request is accepted.</div>
              ) : selected ? (
                <>
                  <div className="mat-chat-header">
                    <div className="mat-chat-header-actions">
                      <button type="button" className="mat-button mat-chat-back" onClick={()=>setMobileShowThread(false)}>Back</button>
                      <strong>{activeThread?.full_name||'Conversation'}</strong>
                    </div>
                    <div className="mat-chat-header-actions">
                      <button type="button" className="mat-button" onClick={()=>startVideoCall(selected)}>Video Call</button>
                      <CreditBadge credits={credits}/>
                    </div>
                  </div>
                  <div className="mat-chat-messages" ref={listRef}>
                    {safeMessages.map(m=>(
                      <div key={m.id} className={`mat-message ${m.mine?'mine':''}`}>
                        <p>{m.body}</p>
                        <time>{m.created_at?new Date(m.created_at).toLocaleString():''}</time>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={send}>
                    <textarea value={body} maxLength={2000} rows="2" placeholder="Write a message…" onChange={e=>setBody(e.target.value)}/>
                    <span>{body.length}/2000</span>
                    <button className="mat-button mat-button-primary" disabled={!body.trim()}>Send</button>
                  </form>
                </>
              ) : (
                <div className="mat-empty">Choose a conversation to start messaging.</div>
              )}
            </section>
          </div>
        )}
      </main>
      {paywallElement}
    </div>
  );
}

export function DevershVideoCalls(){const[rows,setRows]=useState([]);const[loading,setLoading]=useState(true);const[loadError,setLoadError]=useState(null);const navigate=useNavigate();const { credits, startVideoCall, paywallElement } = useCallCredits(navigate);const load=useCallback(()=>{setLoading(true);setLoadError(null);return matrimonyApi('my_calls').then(r=>setRows(r.rows||[])).catch(e=>{setLoadError(e);matrimonyToast(e.message);}).finally(()=>setLoading(false));},[]);useEffect(()=>{const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer);},[load]);return <div className="mat-page"><main className="mat-shell"><header className="mat-page-heading"><h1>Video calls</h1><p>Your call history with matched doctors.</p></header>{credits&&<div className="mat-credits-summary"><div><strong>Video Call Credits</strong><br/><span>Used: {credits.calls_used ?? 0} / {credits.call_limit ?? 0} · Plan: {credits.plan || 'FREE'}</span></div><CreditBadge credits={credits}/></div>}{loading?<div className="mat-loading">Loading calls…</div>:loadError?<StatusErrorState error={loadError} onRetry={load} navigate={navigate}/>:rows.length===0?<div className="mat-empty">No calls yet.</div>:<div className="mat-cards">{rows.map(call=><article className="mat-call-row" key={call.id}><div><strong>{call.other_name}</strong><p>{new Date(call.started_at).toLocaleString()} · {call.status}</p></div>{call.other_profile_id&&<div className="mat-chat-header-actions"><button className="mat-button mat-button-primary" onClick={()=>startVideoCall(call.other_profile_id)}>Call back</button><CreditBadge credits={credits}/></div>}</article>)}</div>}</main>{paywallElement}</div>;}

export function DevershCall(){const {callId}=useParams();const location=useLocation();const navigate=useNavigate();const callRef=useRef(location.state||null);const [error,setError]=useState('');const mount=useRef(null);useEffect(()=>{let api=null;let cancelled=false;const start=async()=>{try{let data=callRef.current;if(!data?.jwt)data=await matrimonyApi('join_call',{call_id:callId});if(cancelled)return;const scriptSrc='https://8x8.vc/'+encodeURIComponent(data.appId)+'/external_api.js';await new Promise((resolve,reject)=>{if(window.JitsiMeetExternalAPI)return resolve();const existing=document.querySelector(`script[src="${scriptSrc}"]`);if(existing){existing.addEventListener('load',resolve,{once:true});return;}const script=document.createElement('script');script.src=scriptSrc;script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error('Video calling could not load. Check your connection.'));document.body.appendChild(script);});if(cancelled)return;api=new window.JitsiMeetExternalAPI('8x8.vc',{roomName:`${data.appId}/${data.room}`,jwt:data.jwt,parentNode:mount.current,width:'100%',height:'100%',configOverwrite:{prejoinPageEnabled:false}});api.addListener('readyToClose',async()=>{await matrimonyApi('update_call',{call_id:callId,status:'ended'}).catch(()=>{});navigate(-1);});api.addListener('cameraError',()=>setError('Camera access was blocked. Allow camera permission and try again.'));api.addListener('micError',()=>setError('Microphone access was blocked. Allow microphone permission and try again.'));}catch(e){setError(e.message);}};start();return()=>{cancelled=true;api?.dispose?.();};},[callId,navigate]);return <div className="mat-call-page"><div ref={mount} className="mat-call-frame"/>{error&&<div className="mat-call-error" role="alert">{error}<button onClick={()=>navigate(-1)}>Go back</button></div>}<button className="mat-call-close" onClick={async()=>{await matrimonyApi('update_call',{call_id:callId,status:'ended'}).catch(()=>{});navigate(-1);}}>End call</button></div>;}

export function IncomingDevershCall(){const navigate=useNavigate();const [call,setCall]=useState(null);const started=useRef(0);const hidden=useRef(document.hidden);useEffect(()=>{let alive=true;const visibility=()=>hidden.current=document.hidden;document.addEventListener('visibilitychange',visibility);const poll=async()=>{if(hidden.current)return;try{const result=await matrimonyApi('incoming_call');if(!alive)return;const incoming=result.call;if(incoming){if(started.current===0)started.current=Date.now();setCall(incoming);if(Date.now()-started.current>=30000){await matrimonyApi('update_call',{call_id:incoming.id,status:'missed'});started.current=0;setCall(null);}}else{started.current=0;setCall(null);}}catch(error){console.error('Incoming call check failed',error);}};poll();const timer=setInterval(poll,3000);return()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};},[]);if(!call)return null;return <div className="mat-call-overlay" role="dialog" aria-modal="true" aria-label="Incoming video call"><div><img src={photo(call.caller_photo,call.caller_name)} alt=""/><span>Incoming video call</span><h2>{call.caller_name}</h2><div><button className="mat-button mat-button-primary" onClick={async()=>{try{const data=await matrimonyApi('join_call',{call_id:call.id});navigate(`/portal/deversh/call/${call.id}`,{state:data});setCall(null);}catch(e){matrimonyToast(e.message);}}}>Accept</button><button className="mat-button mat-button-danger" onClick={()=>matrimonyApi('update_call',{call_id:call.id,status:'declined'}).then(()=>setCall(null)).catch(e=>matrimonyToast(e.message))}>Decline</button></div></div></div>;}

export function DevershToast(){return null;}
