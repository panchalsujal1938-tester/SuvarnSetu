(function () {
  "use strict";
  const SESSION_KEY = "dilms_current_user";
  let readyResolve;
  const ready = new Promise(r=>readyResolve=r);
  let pendingSignup = null;
  let resendTimer = null;
  let accountDeleteChannel = null;
  let accountHeartbeat = null;
  let forcedLogoutStarted = false;

  function isDeletedUserError(error) {
    const code = String(error?.code || '').toLowerCase();
    const message = String(error?.message || '').toLowerCase();
    return code === 'user_not_found' || message.includes('user from sub claim in jwt does not exist');
  }

  function clearSupabaseBrowserSession() {
    try {
      const ref = new URL(window.SUPABASE_CONFIG?.url || '').hostname.split('.')[0];
      if (ref) localStorage.removeItem(`sb-${ref}-auth-token`);
    } catch (_) {}
  }

  function clearDeletedUserLocalData(user) {
    if (!user?.id) return;
    const id = user.id;
    [
      `dilms_loans_${id}`, `dilms_receipts_${id}`, `dilms_customers_${id}`,
      `dilms_counter_${id}`, `dilms_last_auto_backup_${id}`
    ].forEach((key) => localStorage.removeItem(key));
    const seqPrefix = `dilms_seq_${id}_`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith(seqPrefix)) localStorage.removeItem(key);
    }
    try {
      const legacy = JSON.parse(localStorage.getItem('dilms_users') || '[]');
      if (Array.isArray(legacy)) {
        localStorage.setItem('dilms_users', JSON.stringify(legacy.filter((x) => x?.id !== id && String(x?.email || '').toLowerCase() !== String(user.email || '').toLowerCase())));
      }
    } catch (_) {}
    localStorage.removeItem('dilms_last_cloud_sync');
  }

  async function forceAccountDeletedLogout() {
    if (forcedLogoutStarted) return;
    forcedLogoutStarted = true;
    if (accountHeartbeat) { clearInterval(accountHeartbeat); accountHeartbeat = null; }
    const sb = CloudSync.getClient();
    const deletedUser = getCurrentUser();
    try { if (sb && accountDeleteChannel) await sb.removeChannel(accountDeleteChannel); } catch (_) {}
    try { if (sb) await sb.auth.signOut({ scope: 'local' }); } catch (_) {}
    clearDeletedUserLocalData(deletedUser);
    clearCurrentUser();
    clearSupabaseBrowserSession();
    const selfDeleted = sessionStorage.getItem('suvarnsetu_self_delete') === '1';
    sessionStorage.removeItem('suvarnsetu_self_delete');
    sessionStorage.setItem('suvarnsetu_auth_notice', selfDeleted ? 'self_deleted' : 'account_deleted');
    window.location.replace(selfDeleted ? 'login.html?account=self-deleted' : 'login.html?account=deleted');
  }

  async function validateUserLiveness() {
    if (forcedLogoutStarted) return;
    const sb = CloudSync.getClient();
    if (!sb || !getCurrentUser()) return;
    try {
      const { data, error } = await sb.auth.getUser();
      if (isDeletedUserError(error) || (!error && !data?.user)) {
        await forceAccountDeletedLogout();
      }
    } catch (error) {
      if (isDeletedUserError(error)) await forceAccountDeletedLogout();
    }
  }

  async function startAccountDeletionWatcher(userId) {
    if (!userId || forcedLogoutStarted) return;
    const sb = CloudSync.getClient();
    if (!sb) return;
    try {
      await sb.realtime.setAuth();
      accountDeleteChannel = sb
        .channel(`suvarnsetu-account-${userId}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'account_events', filter: `user_id=eq.${userId}` },
          (payload) => {
            if (payload?.new?.event_type === 'ACCOUNT_DELETED') forceAccountDeletedLogout();
          }
        )
        .subscribe();
    } catch (error) {
      console.warn('Account deletion realtime watcher unavailable; heartbeat fallback active.', error);
    }

    const checkNow = () => validateUserLiveness();
    accountHeartbeat = setInterval(checkNow, 3000);
    window.addEventListener('focus', checkNow);
    window.addEventListener('online', checkNow);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNow(); });
  }

  function getCurrentUser() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  function setCurrentUser(user) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    document.dispatchEvent(new Event("businesschange"));
  }
  function clearCurrentUser() { sessionStorage.removeItem(SESSION_KEY); }

  // Visual navigation can render immediately from the cached session marker in HTML,
  // but page data waits for Supabase session validation + cloud hydration before Auth.ready resolves.
  const cachedUserAtLoad = getCurrentUser();

  async function bootstrapSession(){
    try{
      const sb=CloudSync.getClient();
      if(!sb) throw new Error('Supabase failed to load. Check internet connection.');
      const {data:{session},error}=await sb.auth.getSession();
      if(error) throw error;
      if(!session?.user){ clearCurrentUser(); return null; }

      // getSession() reads the browser token. getUser() asks the Auth server and
      // detects an account that was deleted from Supabase while its JWT is still unexpired.
      const {data:{user:liveUser},error:userError}=await sb.auth.getUser();
      if(isDeletedUserError(userError) || (!userError && !liveUser)){
        await forceAccountDeletedLogout();
        return null;
      }
      if(userError) throw userError;

      const profile=await CloudSync.getProfile(liveUser);
      setCurrentUser(profile);
      await CloudSync.loadCloudState(liveUser.id, liveUser.email);
      return profile;
    }catch(error){
      if(isDeletedUserError(error)){
        await forceAccountDeletedLogout();
        return null;
      }
      console.error('Session bootstrap failed',error);
      return getCurrentUser();
    }
  }

  async function protectPage() {
    const required = document.body.getAttribute("data-protected") === "true";
    if (!required) return;
    await ready;
    if (!getCurrentUser()) { window.location.replace("login.html"); return false; }
    return true;
  }

  function initLogoutButtons() {
    document.querySelectorAll(".js-logout").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if(btn.disabled)return; btn.disabled=true; btn.classList.add("leave");
        try{await CloudSync.syncNow('logout'); await CloudSync.getClient()?.auth.signOut();}catch(e){console.error(e)}
        clearCurrentUser(); setTimeout(()=>location.replace("login.html"),300);
      });
    });
  }

  function initTheme() {
    const key = "dilms_theme", toggle = document.getElementById("themeToggle");
    if (!toggle) return;
    const savedTheme = localStorage.getItem(key) || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
    toggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(key, next);
    });
  }

  async function disableLocalServiceWorkerCache() {
    // SuvarnSetu V14 intentionally does not use a service worker for local hosting.
    // This prevents an older localhost build from serving a stale Offline page.
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("interest-app-")).map((k) => caches.delete(k)));
      }
    } catch (_) {}
  }

  function handoffToDashboard() {
    // Hide the auth UI immediately after Supabase confirms authentication.
    // The dashboard document is prefetched by login.html, so this handoff is normally imperceptible.
    document.documentElement.classList.add("auth-handoff");
    window.location.replace("dashboard.html");
  }

  function initAuthPage() {
    const authSection = document.getElementById("authSection");
    if (!authSection) return;
    const loginForm = document.getElementById("loginForm"), signupForm = document.getElementById("signupForm"), otpForm = document.getElementById("otpForm");
    const showLogin = document.getElementById("showLogin"), showSignup = document.getElementById("showSignup"), authMessage = document.getElementById("authMessage");
    const otpCode = document.getElementById("otpCode"), otpEmailLabel = document.getElementById("otpEmailLabel"), resendOtpBtn = document.getElementById("resendOtpBtn"), changeSignupBtn = document.getElementById("changeSignupBtn");
    const setMessage=(m,ok=false)=>{authMessage.textContent=m;authMessage.classList.toggle('success',ok)};
    const authNotice = sessionStorage.getItem('suvarnsetu_auth_notice');
    const accountQuery = new URLSearchParams(location.search).get('account');
    if(authNotice === 'self_deleted' || accountQuery === 'self-deleted'){
      sessionStorage.removeItem('suvarnsetu_auth_notice');
      setMessage('Your account has been permanently deleted.', true);
      try{ history.replaceState(null, '', 'login.html'); }catch(_){}
    }else if(authNotice === 'account_deleted' || accountQuery === 'deleted'){
      sessionStorage.removeItem('suvarnsetu_auth_notice');
      setMessage('Your account has been deleted. Please contact the administrator if this was unexpected.');
      try{ history.replaceState(null, '', 'login.html'); }catch(_){}
    }
    function swap(isLogin) {
      loginForm.classList.toggle("hidden", !isLogin); signupForm.classList.toggle("hidden", isLogin); if(otpForm) otpForm.classList.add("hidden");
      showLogin.classList.toggle("active", isLogin); showSignup.classList.toggle("active", !isLogin); setMessage("");
    }
    function showOtpStep(email){
      loginForm.classList.add('hidden'); signupForm.classList.add('hidden'); otpForm.classList.remove('hidden');
      showLogin.classList.remove('active'); showSignup.classList.add('active');
      otpEmailLabel.textContent=`Enter the verification code sent to ${email}. Check Spam/Promotions too.`; otpCode.value=''; setTimeout(()=>otpCode.focus(),30);
    }
    function startResendCountdown(seconds=60){
      if(resendTimer) clearInterval(resendTimer); let left=seconds; resendOtpBtn.disabled=true; resendOtpBtn.textContent=`Resend code in ${left}s`;
      resendTimer=setInterval(()=>{left-=1;if(left<=0){clearInterval(resendTimer);resendTimer=null;resendOtpBtn.disabled=false;resendOtpBtn.textContent='Resend OTP';}else resendOtpBtn.textContent=`Resend code in ${left}s`;},1000);
    }
    showLogin.addEventListener("click", () => swap(true)); showSignup.addEventListener("click", () => swap(false));
    document.querySelectorAll(".toggle-pass").forEach((btn) => btn.addEventListener("click", () => {
      const input = document.getElementById(btn.getAttribute("data-target")); if(!input)return;
      input.type=input.type==='text'?'password':'text';
    }));

    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const userData={shopName:document.getElementById('signupShopName').value.trim(),email:document.getElementById('signupEmail').value.trim(),password:document.getElementById('signupPassword').value,address:document.getElementById('signupAddress').value.trim(),mobile:document.getElementById('signupMobile').value.trim()};
      if(!Validation.isEmail(userData.email)||!Validation.isMobile(userData.mobile)) return setMessage('Enter valid email/mobile.');
      if(userData.password.length<6) return setMessage('Password must be at least 6 characters.');
      const btn=signupForm.querySelector('button[type=submit]'); btn.disabled=true; setMessage('Sending verification OTP...');
      try{
        const sb=CloudSync.getClient();
        const {data,error}=await sb.auth.signUp({email:userData.email,password:userData.password,options:{data:{shopName:userData.shopName,address:userData.address,mobile:userData.mobile}}});
        if(error) throw error;
        if(data.session && data.user){
          const profile={id:data.user.id,email:data.user.email,shopName:userData.shopName,address:userData.address,mobile:userData.mobile,createdAt:data.user.created_at};
          setCurrentUser(profile);
          handoffToDashboard();
          return;
        }
        pendingSignup=userData; showOtpStep(userData.email); startResendCountdown(60); setMessage('OTP sent. Enter the complete code from the latest email.',true);
      }catch(e){setMessage(e.message||'Signup failed.');}finally{btn.disabled=false;}
    });

    otpForm.addEventListener('submit', async (event)=>{
      event.preventDefault(); if(!pendingSignup) return setMessage('Signup session expired. Please enter your details again.');
      const token=otpCode.value.replace(/\D/g,'').slice(0,10); if(token.length<6||token.length>10) return setMessage('Enter the complete OTP code from the email.');
      const btn=document.getElementById('verifyOtpBtn'); btn.disabled=true; setMessage('Verifying OTP...');
      try{
        const sb=CloudSync.getClient();
        const {data,error}=await sb.auth.verifyOtp({email:pendingSignup.email,token,type:'email'}); if(error) throw error;
        if(!data?.user) throw new Error('OTP verified but user session was not created.');
        const profile={id:data.user.id,email:data.user.email,shopName:pendingSignup.shopName,address:pendingSignup.address,mobile:pendingSignup.mobile,createdAt:data.user.created_at};
        setCurrentUser(profile);
        pendingSignup=null;
        handoffToDashboard();
      }catch(e){setMessage(e.message||'OTP verification failed.');}finally{btn.disabled=false;}
    });

    otpCode.addEventListener('input',()=>{otpCode.value=otpCode.value.replace(/\D/g,'').slice(0,10);});
    resendOtpBtn.addEventListener('click',async()=>{
      if(!pendingSignup||resendOtpBtn.disabled)return; resendOtpBtn.disabled=true; setMessage('Sending a new OTP...');
      try{const {error}=await CloudSync.getClient().auth.resend({type:'signup',email:pendingSignup.email}); if(error) throw error; startResendCountdown(60); setMessage('New OTP sent. Use only the code from the latest email; older codes are invalid.',true);}catch(e){resendOtpBtn.disabled=false; resendOtpBtn.textContent='Resend OTP'; setMessage(e.message||'Could not resend OTP.');}
    });
    changeSignupBtn.addEventListener('click',()=>{if(resendTimer){clearInterval(resendTimer);resendTimer=null;} otpForm.classList.add('hidden'); signupForm.classList.remove('hidden'); setMessage('');});

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault(); const email=document.getElementById('loginEmail').value.trim(),password=document.getElementById('loginPassword').value;
      const btn=loginForm.querySelector('button[type=submit]'); btn.disabled=true; setMessage('Signing in securely...');
      try{
        const sb=CloudSync.getClient(); const {data,error}=await sb.auth.signInWithPassword({email,password}); if(error)throw error;
        const md=data.user?.user_metadata||{};
        const profile={id:data.user.id,email:data.user.email,shopName:md.shopName||'',address:md.address||'',mobile:md.mobile||'',createdAt:data.user.created_at};
        setCurrentUser(profile);
        handoffToDashboard();
      }catch(e){setMessage(e.message||'Login failed.');}finally{btn.disabled=false;}
    });

    // login.html is now a dedicated auth page; protected app pages do not share this DOM.
    // Signed-in users are redirected before initAuthPage() runs.
  }

  function finishAuthBoot(){
    const boot=document.getElementById('authBootOverlay');
    document.documentElement.classList.remove('auth-booting');
    if(boot) boot.remove();
  }

  document.addEventListener("DOMContentLoaded", async () => {
    let revealPage = true;
    initTheme(); if (window.I18N) I18N.initLanguageSelector();
    try{
      await disableLocalServiceWorkerCache();
      await bootstrapSession();
      readyResolve();

      const isLoginPage = document.body.getAttribute("data-page") === "login";
      const currentUser = getCurrentUser();

      // Authentication lives on its own page. A signed-in user should never see it
      // during normal app navigation, even for a single frame.
      if(isLoginPage && currentUser){
        revealPage = false;
        location.replace("dashboard.html");
        return;
      }

      const allowed = await protectPage();
      if(allowed === false){
        revealPage = false;
        return;
      }

      if(!isLoginPage && currentUser){
        startAccountDeletionWatcher(currentUser.id);
      }

      initLogoutButtons();
      initAuthPage();
    }catch(error){
      console.error('Auth boot failed',error);
      try{ readyResolve(); }catch(_){}
      const required = document.body.getAttribute("data-protected") === "true";
      if(required && !getCurrentUser()){
        revealPage = false;
        location.replace("login.html");
      }
    }finally{
      if(revealPage) finishAuthBoot();
    }
  });

  window.Auth = {getCurrentUser,setCurrentUser,clearCurrentUser,protectPage,validateUserLiveness,forceAccountDeletedLogout,ready};
})();