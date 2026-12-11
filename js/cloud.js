(function(){
  'use strict';
  let client=null, syncTimer=null, syncing=false;
  const getClient=()=>{
    if(client) return client;
    if(!window.supabase?.createClient || !window.SUPABASE_CONFIG) return null;
    client=window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.publishableKey, {
      auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}
    });
    return client;
  };
  const parse=(raw,fallback)=>{try{return raw?JSON.parse(raw):fallback}catch{return fallback}};
  const stateFor=(userId)=>{
    const sequences={};
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const prefix=`dilms_seq_${userId}_`;
      if(k&&k.startsWith(prefix)) sequences[k.slice(prefix.length)]=Number(localStorage.getItem(k))||0;
    }
    return {
      loans:parse(localStorage.getItem(`dilms_loans_${userId}`),[]),
      receipts:parse(localStorage.getItem(`dilms_receipts_${userId}`),[]),
      customers:parse(localStorage.getItem(`dilms_customers_${userId}`),[]),
      counter:parse(localStorage.getItem(`dilms_counter_${userId}`),null),
      sequences
    };
  };
  const hydrate=(userId,data)=>{
    data=data||{};
    localStorage.setItem(`dilms_loans_${userId}`,JSON.stringify(data.loans||[]));
    localStorage.setItem(`dilms_receipts_${userId}`,JSON.stringify(data.receipts||[]));
    localStorage.setItem(`dilms_customers_${userId}`,JSON.stringify(data.customers||[]));
    if(data.counter) localStorage.setItem(`dilms_counter_${userId}`,JSON.stringify(data.counter));
    for(const [prefix,n] of Object.entries(data.sequences||{})) localStorage.setItem(`dilms_seq_${userId}_${prefix}`,String(n));
  };
  function legacyStateFor(email,newUserId){
    const users=parse(localStorage.getItem('dilms_users'),[]);
    const old=users.find(u=>String(u.email||'').toLowerCase()===String(email||'').toLowerCase() && u.id!==newUserId);
    if(!old) return null;
    const oldState=stateFor(old.id);
    const hasData=(oldState.loans?.length||oldState.receipts?.length||oldState.customers?.length||Object.keys(oldState.sequences||{}).length||oldState.counter);
    return hasData?{oldUser:old,state:oldState}:null;
  }
  async function loadCloudState(userId,email){
    const sb=getClient(); if(!sb) throw new Error('Supabase client unavailable.');
    const {data,error}=await sb.from('app_state').select('data').eq('user_id',userId).maybeSingle();
    if(error) throw error;
    if(data?.data){hydrate(userId,data.data); return true;}
    const legacy=legacyStateFor(email,userId);
    const local=legacy?.state||stateFor(userId);
    hydrate(userId,local);
    const {error:insertError}=await sb.from('app_state').insert({user_id:userId,data:local,schema_version:14});
    if(insertError) throw insertError;
    return false;
  }
  async function syncNow(reason='automatic'){
    if(syncing) return;
    const sb=getClient(); if(!sb) return;
    const {data:{user}}=await sb.auth.getUser(); if(!user) return;
    syncing=true;
    try{
      const state=stateFor(user.id);
      const {error}=await sb.from('app_state').upsert({user_id:user.id,data:state,schema_version:14,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error) throw error;
      localStorage.setItem('dilms_last_cloud_sync',new Date().toISOString());
      const lastBackup=Number(localStorage.getItem(`dilms_last_auto_backup_${user.id}`)||0);
      if(Date.now()-lastBackup>86400000){
        const {error:backupError}=await sb.from('app_backups').insert({user_id:user.id,data:state,reason:'daily-auto'});
        if(!backupError)localStorage.setItem(`dilms_last_auto_backup_${user.id}`,String(Date.now()));
      }
      document.dispatchEvent(new CustomEvent('cloudsync',{detail:{ok:true,reason}}));
    }catch(error){
      console.error('Cloud sync failed',error);
      document.dispatchEvent(new CustomEvent('cloudsync',{detail:{ok:false,error:error.message}}));
    }finally{syncing=false;}
  }
  function schedule(reason='change'){
    clearTimeout(syncTimer); syncTimer=setTimeout(()=>syncNow(reason),500);
  }
  async function backup(reason='automatic'){
    const sb=getClient(); if(!sb) return false;
    const {data:{user}}=await sb.auth.getUser(); if(!user) return false;
    const {error}=await sb.from('app_backups').insert({user_id:user.id,data:stateFor(user.id),reason});
    if(error) throw error;
    return true;
  }
  async function saveProfile(profile){
    const sb=getClient(); if(!sb) throw new Error('Supabase client unavailable.');
    const {data:{user}}=await sb.auth.getUser(); if(!user) throw new Error('Not signed in.');
    const row={user_id:user.id,shop_name:profile.shopName||'',address:profile.address||'',mobile:profile.mobile||'',updated_at:new Date().toISOString()};
    const {error}=await sb.from('profiles').upsert(row,{onConflict:'user_id'}); if(error) throw error;
  }
  async function getProfile(user){
    const sb=getClient(); if(!sb) throw new Error('Supabase client unavailable.');
    const {data,error}=await sb.from('profiles').select('*').eq('user_id',user.id).maybeSingle();
    if(error) throw error;
    if(data) return {id:user.id,email:user.email,shopName:data.shop_name,address:data.address,mobile:data.mobile,createdAt:data.created_at};
    const md=user.user_metadata||{};
    const profile={id:user.id,email:user.email,shopName:md.shopName||'',address:md.address||'',mobile:md.mobile||'',createdAt:user.created_at};
    await saveProfile(profile); return profile;
  }
  window.CloudSync={getClient,loadCloudState,syncNow,schedule,backup,saveProfile,getProfile,stateFor,hydrate,legacyStateFor};
})();