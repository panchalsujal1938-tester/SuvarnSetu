(function () {
  "use strict";

  function sumBy(items, key) {
    return items.reduce((sum, item) => sum + Number(item[key] || 0), 0);
  }

  /* Dashboard aggregation reads receipt/customer data per logged-in user
     from localStorage and computes totals for cards and monthly summary. */
  async function initDashboardPage() {
    await Auth.ready;
    const statsRoot = document.getElementById("dashboardStats");
    const recentBody = document.getElementById("recentBody");
    if (!statsRoot || !recentBody) return;

    const user = Auth.getCurrentUser();
    if (!user) return;
    const receipts = StorageDB.getReceipts(user.id);
    const customers = StorageDB.getCustomers(user.id);
    const now = new Date();

    const currentMonthReceipts = receipts.filter((r) => {
      const d = new Date(r.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });

    const loans=JSON.parse(localStorage.getItem("dilms_loans_"+user.id)||"[]");
    const cards = [
      ["Total Customers", customers.length],
      ["Total Receipts", receipts.length],
      ["Calculated Principal", Validation.formatMoney(sumBy(receipts, "principal"))],
      ["Calculated Interest", Validation.formatMoney(sumBy(receipts, "totalInterest"))],
      [
        "Current Month Summary",
        `${currentMonthReceipts.length} Receipts / ${Validation.formatMoney(sumBy(currentMonthReceipts, "totalInterest"))}`,
      ],
    ];

    const business=document.getElementById("businessDashboard"); if(business){const payments=loans.flatMap(l=>l.payments||[]); const active=loans.filter(l=>!l.closed);const metrics=[["Loan customers",new Set(loans.map(l=>l.customerId||l.name)).size],["Active loans",active.length],["Closed loans",loans.length-active.length],["Loan disbursements",Validation.formatMoney(sumBy(loans,"principal"))],["Payment received",Validation.formatMoney(sumBy(payments,"amount"))],["Interest received",Validation.formatMoney(sumBy(payments,"interest"))],["Outstanding principal",Validation.formatMoney(sumBy(loans,"principal")-sumBy(payments,"principal"))]];business.innerHTML=metrics.map(([label,value])=>`<div class="stat-card"><p>${label}</p><h3>${value}</h3></div>`).join("");}
    statsRoot.innerHTML = cards
      .map(
        ([label, value]) => `
      <div class="stat-card">
        <p>${label}</p>
        <h3>${value}</h3>
      </div>`
      )
      .join("");

    recentBody.innerHTML = receipts
      .slice(0, 5)
      .map(
        (r) => `
      <tr>
        <td>${r.receiptNo}</td>
        <td>${r.customerName}</td>
        <td>${Validation.formatMoney(r.principal)}</td>
        <td>${Validation.formatMoney(r.totalInterest)}</td>
        <td>${r.mode}</td>
      </tr>`
      )
      .join("") || `<tr><td colspan="5">No records found.</td></tr>`;
  }

  async function initHistoryPage() {
    await Auth.ready;
    const body = document.getElementById("historyBody");
    if (!body) return;
    const searchName = document.getElementById("searchName");
    const filterDate = document.getElementById("filterDate");
    const clearFilter = document.getElementById("clearFilter");
    const user = Auth.getCurrentUser();
    if (!user) return;

    function toLocalYMD(isoString) {
      const d = new Date(isoString);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    }

    let category='all';
    const table=body.closest('table'), list=document.createElement('div'), cats=document.createElement('div');cats.className='history-categories';const switches=document.createElement('div');switches.className='history-switches';const panel=table.parentElement, filters=document.querySelector('.history-filters');panel.before(cats);const title=document.createElement('div');title.className='history-panel-title';const count=document.createElement('small');const titleText=document.createElement('b');title.append(titleText,count);table.before(title,filters,switches,list);table.hidden=true;const foot=document.createElement('small');foot.className='history-foot';list.after(foot);const exportLink=document.createElement('a');exportLink.className='history-export';exportLink.href='loans.html#export';document.querySelector('.page-heading').append(exportLink);
    const tr=s=>window.L12?L12(s):s;
    function renderRows(){
      const loans=JSON.parse(localStorage.getItem('dilms_loans_'+user.id)||'[]');
      const entries=[...StorageDB.getReceipts(user.id).map(r=>({type:'calc',id:r.receiptNo,name:r.customerName,date:toLocalYMD(r.createdAt),amount:r.finalAmount,r})),...loans.flatMap(l=>[{type:'loan',id:l.receiptNo,name:l.name,date:l.date,amount:l.principal,l},...l.payments.map(p=>({type:'pay',id:p.receiptNo,name:l.name,date:p.date,amount:p.amount,l,p})),...(l.closed?[{type:'closed',id:l.closureNo,name:l.name,date:l.closed,amount:l.payments.reduce((n,p)=>n+Number(p.amount),0),l}]:[])])];
      const labels={all:'All records',calc:'Calculator records',loan:'Loan entries',pay:'Payments received',closed:'Closed loans'};
      titleText.textContent=tr('Transaction history');exportLink.textContent='↓ '+tr('Export records');cats.replaceChildren();switches.replaceChildren();for(const k of ['calc','pay','closed','loan']){let b=document.createElement('button');b.type='button';b.className=category===k?'selected':'';let n=document.createElement('strong');n.textContent=entries.filter(x=>x.type===k).length;let label=document.createElement('span');label.className='history-stat-label';label.textContent=tr(labels[k]);let icon=document.createElement('span');icon.className='history-stat-icon';icon.textContent=({calc:'▤',pay:'↙',closed:'✓',loan:'◇'})[k];label.append(icon);b.append(label,n);b.onclick=()=>{category=k;renderRows()};cats.append(b)}for(const k of ['all','calc','pay','closed','loan']){let b=document.createElement('button');b.type='button';b.textContent=tr(labels[k]);b.className=category===k?'selected':'';b.setAttribute('aria-pressed',String(category===k));b.onclick=()=>{category=k;renderRows()};switches.append(b)}
      list.replaceChildren();let head=document.createElement('div');head.className='history-table-head';for(const label of ['Customer / Receipt','Record type','Amount','Actions']){let el=document.createElement('span');el.textContent=tr(label);head.append(el)}list.append(head);let shown=0;const query=searchName.value.toLowerCase(),date=filterDate.value.split('/').reverse().join('-');
      for(const x of entries.filter(x=>(category==='all'||category===x.type)&&`${x.name} ${x.id}`.toLowerCase().includes(query)&&(!filterDate.value||String(x.date).includes(date))).sort((a,b)=>String(b.date).localeCompare(String(a.date)))){let row=document.createElement('div');row.className='history-entry';let info=document.createElement('div'),name=document.createElement('b'),meta=document.createElement('small');name.textContent=x.name;meta.textContent=`${x.id} · ${String(x.date).split('-').reverse().join('/')}`;info.append(name,meta);row.append(info);let tag=document.createElement('span');tag.className='history-type';tag.textContent=tr(labels[x.type]);row.append(tag);let amount=document.createElement('b');amount.textContent='₹'+Validation.formatMoney(x.amount);row.append(amount);let actions=document.createElement('div');actions.className='history-row-actions';row.append(actions);
      function show(print){if(x.r){Receipt.render(x.r,user,'receiptPreview');if(print)Receipt.printReceipt();}else{let n=document.createElement('article');n.className='official-receipt';let h=document.createElement('h2');h.className='shop-name';h.textContent=user.shopName;n.append(h);let title=document.createElement('h3');title.textContent=tr(x.type==='pay'?'Payment receipt':x.type==='closed'?'Loan closure receipt':'Loan receipt');n.append(title);let fields=[['Receipt Number',x.id],['Customer',x.name],['Loan',x.l.loanNo],['Date',String(x.date).split('-').reverse().join('/')],['Jewellery',x.l.item],['Weight',x.l.weight+' g']];if(x.p)fields.push(['Payment received',x.p.amount],['Interest paid',x.p.interest],['Principal repaid',x.p.principal],['Remaining principal',x.p.remaining]);else fields.push([x.type==='closed'?'Payment received':'Loan amount',x.amount]);for(let [k,v] of fields){let r=document.createElement('div');r.className='receipt-row';let a=document.createElement('span'),b=document.createElement('b');a.textContent=tr(k);b.textContent=v;r.append(a,b);n.append(r)}let f=document.createElement('p');f.textContent=tr('Owner Signature')+' __________________';n.append(f);document.getElementById('receiptPreview').replaceChildren(n);if(print)Receipt.printNode(n)}document.getElementById('historyReceiptSection').scrollIntoView({behavior:'smooth'});}
      for(let [label,fn] of [['View',()=>show(false)],['Print',()=>show(true)],...(x.r?[['Delete',()=>{if(confirm(tr('Delete this receipt?'))){StorageDB.deleteReceipt(user.id,x.id);renderRows()}}]]:[])]){let b=document.createElement('button');b.textContent=tr(label);b.onclick=fn;actions.append(b)}list.append(row);shown++}if(!shown){let empty=document.createElement('p');empty.textContent=tr('No records found.');list.append(empty)}count.textContent=shown+' '+tr('records');foot.textContent=shown+' / '+entries.length+' '+tr('records');
    }
    document.addEventListener('locale12change',renderRows);
    searchName.addEventListener("input", renderRows);
    filterDate.addEventListener("input",()=>{let v=filterDate.value.replace(/\D/g,"").slice(0,8);filterDate.value=[v.slice(0,2),v.slice(2,4),v.slice(4)].filter(Boolean).join("/");renderRows();});
    clearFilter.addEventListener("click", () => {
      category="all";searchName.value = "";
      filterDate.value = "";
      renderRows();
    });

    renderRows();
  }

  async function initProfilePage() {
    await Auth.ready;
    const form = document.getElementById("profileForm");
    if (!form) return;
    const user = Auth.getCurrentUser();
    if (!user) return;
    const message = document.getElementById("profileMessage");
    const editBtn = document.getElementById("profileEditBtn");
    const editableInputs = [
      document.getElementById("profileShopName"),
      document.getElementById("profileAddress"),
      document.getElementById("profileMobile"),
      document.getElementById("profilePassword"),
    ].filter(Boolean);

    let isEditing = false;

    function setEditing(next) {
      isEditing = next;
      editableInputs.forEach((el) => {
        el.disabled = !isEditing;
      });
      if (editBtn) editBtn.textContent = isEditing ? (window.L12?L12("Save"):"Save") : "Edit Profile";
    }

    document.getElementById("profileShopName").value = user.shopName || "";
    document.getElementById("profileEmail").value = user.email || "";
    document.getElementById("profileAddress").value = user.address || "";
    document.getElementById("profileMobile").value = user.mobile || "";

    // Default: read-only (disabled) until Edit is clicked.
    setEditing(true);

    if (editBtn) {
      editBtn.addEventListener("click", () => {
        message.textContent = "";
        message.classList.remove("success");
        if (!isEditing) {
          setEditing(true);
          const first = document.getElementById("profileShopName");
          if (first) first.focus();
          return;
        }
        // Save Changes: reuse existing submit logic.
        form.requestSubmit();
      });
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.classList.remove("success");
      const updates = {
        shopName: document.getElementById("profileShopName").value.trim(),
        address: document.getElementById("profileAddress").value.trim(),
        mobile: document.getElementById("profileMobile").value.trim(),
      };
      const password = document.getElementById("profilePassword").value;
      if (!Validation.isMobile(updates.mobile)) {
        message.textContent = "Invalid mobile number.";
        return;
      }
      if (password) {
        const sb=CloudSync.getClient();
        const {error}=await sb.auth.updateUser({password});
        if(error){message.textContent=error.message;return;}
      }

      const updated = { ...user, ...updates };
      delete updated.passwordHash;
      await CloudSync.saveProfile(updated);
      Auth.setCurrentUser(updated);
      message.textContent = "Profile updated successfully.";
      message.classList.add("success");
      form.reset();
      document.getElementById("profileShopName").value = updated.shopName;
      document.getElementById("profileEmail").value = updated.email;
      document.getElementById("profileAddress").value = updated.address;
      document.getElementById("profileMobile").value = updated.mobile;
      setEditing(true);
    });

    function downloadDeleteBackup() {
      try {
        const state = window.CloudSync?.stateFor ? CloudSync.stateFor(user.id) : {};
        const payload = {
          version: 14,
          exportedAt: new Date().toISOString(),
          owner: user.id,
          profile: { shopName: user.shopName || '', email: user.email || '', address: user.address || '', mobile: user.mobile || '' },
          ...state,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `suvarnsetu-backup-before-delete-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return true;
      } catch (error) {
        console.error(error);
        return false;
      }
    }

    function clearDeletedAccountLocalData(userId) {
      const exact = [
        `dilms_loans_${userId}`, `dilms_receipts_${userId}`, `dilms_customers_${userId}`,
        `dilms_counter_${userId}`, `dilms_last_auto_backup_${userId}`
      ];
      exact.forEach((key) => localStorage.removeItem(key));
      const prefix = `dilms_seq_${userId}_`;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) localStorage.removeItem(key);
      }
      try {
        const legacy = JSON.parse(localStorage.getItem('dilms_users') || '[]');
        if (Array.isArray(legacy)) {
          localStorage.setItem('dilms_users', JSON.stringify(legacy.filter((x) => x?.id !== userId && String(x?.email || '').toLowerCase() !== String(user.email || '').toLowerCase())));
        }
      } catch (_) {}
      localStorage.removeItem('dilms_last_cloud_sync');
    }

    function initDeleteAccount() {
      const openBtn = document.getElementById('deleteAccountBtn');
      const modal = document.getElementById('deleteAccountModal');
      if (!openBtn || !modal) return;
      const passwordStep = document.getElementById('deletePasswordStep');
      const finalStep = document.getElementById('deleteFinalStep');
      const passwordInput = document.getElementById('deleteAccountPassword');
      const message = document.getElementById('deleteAccountMessage');
      const finalMessage = document.getElementById('deleteFinalMessage');
      const continueBtn = document.getElementById('deleteContinueBtn');
      const finalBtn = document.getElementById('deleteFinalBtn');
      const backupBtn = document.getElementById('deleteBackupBtn');
      const backBtn = document.getElementById('deleteBackBtn');
      const passwordToggle = document.getElementById('deletePasswordToggle');
      const finalEmail = document.getElementById('deleteFinalEmail');
      let verifiedPassword = '';

      const setMsg = (el, text, ok=false) => { if (!el) return; el.textContent = text || ''; el.classList.toggle('success', !!ok); };
      const close = () => {
        modal.hidden = true; modal.setAttribute('aria-hidden','true');
        document.body.classList.remove('account-delete-open');
        if (passwordInput) { passwordInput.value = ''; passwordInput.type = 'password'; }
        if (passwordToggle) passwordToggle.textContent = 'Show';
        if (passwordStep) passwordStep.hidden = false;
        if (finalStep) finalStep.hidden = true;
        verifiedPassword = ''; setMsg(message,''); setMsg(finalMessage,'');
      };
      const open = () => {
        modal.hidden = false; modal.setAttribute('aria-hidden','false');
        document.body.classList.add('account-delete-open');
        if (finalEmail) finalEmail.textContent = user.email || '';
        setTimeout(() => passwordInput?.focus(), 30);
      };

      openBtn.addEventListener('click', open);
      modal.querySelectorAll('[data-delete-close]').forEach((el) => el.addEventListener('click', close));
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !modal.hidden) close(); });

      passwordToggle?.addEventListener('click', () => {
        if (!passwordInput) return;
        passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordToggle.textContent = passwordInput.type === 'password' ? 'Show' : 'Hide';
      });

      backupBtn?.addEventListener('click', async () => {
        backupBtn.disabled = true; setMsg(message, 'Preparing backup...');
        try { if (window.CloudSync) await CloudSync.backup('pre-account-delete'); } catch (_) {}
        const ok = downloadDeleteBackup();
        setMsg(message, ok ? 'Backup downloaded. You can continue when ready.' : 'Could not download backup.', ok);
        backupBtn.disabled = false;
      });

      continueBtn?.addEventListener('click', async () => {
        const password = passwordInput?.value || '';
        if (password.length < 6) { setMsg(message, 'Enter your current password.'); return; }
        continueBtn.disabled = true; setMsg(message, 'Checking password...');
        try {
          const sb = CloudSync.getClient();
          const { error } = await sb.auth.signInWithPassword({ email: user.email, password });
          if (error) throw error;
          verifiedPassword = password;
          setMsg(message, '');
          passwordStep.hidden = true; finalStep.hidden = false;
        } catch (_) {
          verifiedPassword = ''; setMsg(message, 'Incorrect password.');
        } finally { continueBtn.disabled = false; }
      });

      backBtn?.addEventListener('click', () => {
        finalStep.hidden = true; passwordStep.hidden = false; setMsg(finalMessage,'');
        setTimeout(() => passwordInput?.focus(), 30);
      });

      finalBtn?.addEventListener('click', async () => {
        if (!verifiedPassword) { finalStep.hidden = true; passwordStep.hidden = false; setMsg(message,'Re-enter your password.'); return; }
        finalBtn.disabled = true; setMsg(finalMessage, 'Deleting account permanently...');
        sessionStorage.setItem('suvarnsetu_self_delete', '1');
        try {
          const sb = CloudSync.getClient();
          const { data, error } = await sb.functions.invoke('delete-account', { body: { password: verifiedPassword } });
          if (error) {
            let detail = error.message || 'Could not delete account.';
            try {
              if (error.context && typeof error.context.json === 'function') {
                const body = await error.context.json();
                detail = body?.error || detail;
              }
            } catch (_) {}
            throw new Error(detail);
          }
          if (!data?.ok) throw new Error(data?.error || 'Could not delete account.');
          clearDeletedAccountLocalData(user.id);
          Auth.clearCurrentUser();
          try { await sb.auth.signOut({ scope: 'local' }); } catch (_) {}
          sessionStorage.removeItem('suvarnsetu_self_delete');
          sessionStorage.setItem('suvarnsetu_auth_notice', 'self_deleted');
          location.replace('login.html?account=self-deleted');
        } catch (error) {
          sessionStorage.removeItem('suvarnsetu_self_delete');
          setMsg(finalMessage, error?.message || 'Could not delete account.');
          finalBtn.disabled = false;
        }
      });
    }

    initDeleteAccount();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initDashboardPage();
    initHistoryPage();
    initProfilePage();
  });
})();