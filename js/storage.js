(function () {
  "use strict";

  const PREFIX = "dilms";
  const USERS_KEY = `${PREFIX}_users`;

  function parseJSON(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function getUsers() {
    return parseJSON(localStorage.getItem(USERS_KEY), []);
  }

  function setUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    if(window.CloudSync) CloudSync.schedule("users");
  }

  function createUser(data) {
    const users = getUsers();
    users.push(data);
    setUsers(users);
    return data;
  }

  function updateUser(userId, updates) {
    const users = getUsers();
    const index = users.findIndex((u) => u.id === userId);
    if (index === -1) return null;
    users[index] = { ...users[index], ...updates };
    setUsers(users);
    return users[index];
  }

  function getUserByEmail(email) {
    const users = getUsers();
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  function receiptsKey(userId) {
    return `${PREFIX}_receipts_${userId}`;
  }

  function customersKey(userId) {
    return `${PREFIX}_customers_${userId}`;
  }

  function counterKey(userId) {
    return `${PREFIX}_counter_${userId}`;
  }

  function getReceipts(userId) {
    return parseJSON(localStorage.getItem(receiptsKey(userId)), []);
  }

  function nextId(userId, prefix, existing=[]) {
    const key=`dilms_seq_${userId}_${prefix}`;
    const max=existing.reduce((m,v)=>{const x=String(v||'');return x.startsWith(prefix+'-') && /^\d{6,}$/.test(x.slice(prefix.length+1)) ? Math.max(m,Number(x.slice(prefix.length+1))) : m},0);
    const n=Math.max(max,Number(localStorage.getItem(key))||0)+1;
    localStorage.setItem(key,String(n));if(window.CloudSync) CloudSync.schedule("sequence");return prefix+'-'+String(n).padStart(6,'0');
  }
  function saveReceipt(userId, receipt) {
    const receipts = getReceipts(userId);
    const match=receipts.find(r=>r.customerId && r.customerName===receipt.customerName && r.customerMobile===receipt.customerMobile);
    receipt.customerId=match?.customerId || nextId(userId,'CAL-C',receipts.map(r=>r.customerId));
    receipts.unshift(receipt);
    localStorage.setItem(receiptsKey(userId), JSON.stringify(receipts));
    if(window.CloudSync) CloudSync.schedule("receipt-save");
    return receipt;
  }

  function deleteReceipt(userId, receiptNo) {
    const receipts = getReceipts(userId).filter((r) => r.receiptNo !== receiptNo);
    localStorage.setItem(receiptsKey(userId), JSON.stringify(receipts));
    if(window.CloudSync) CloudSync.schedule("receipt-delete");
  }

  function getReceiptByNo(userId, receiptNo) {
    const receipts = getReceipts(userId);
    return receipts.find((r) => r.receiptNo === receiptNo) || null;
  }

  function getCustomers(userId) {
    return parseJSON(localStorage.getItem(customersKey(userId)), []);
  }

  function saveCustomer(userId, customer) {
    const customers = getCustomers(userId);
    const exists = customers.findIndex(
      (c) =>
        c.mobile === customer.mobile ||
        (c.name.toLowerCase() === customer.name.toLowerCase() && c.address === customer.address)
    );
    if (exists >= 0) {
      customers[exists] = { ...customers[exists], ...customer };
    } else {
      customers.push(customer);
    }
    localStorage.setItem(customersKey(userId), JSON.stringify(customers));
    if(window.CloudSync) CloudSync.schedule("customer-save");
  }

  function nextReceiptNumber(userId, dateValue) {
    const date = new Date(dateValue || Date.now());
    const year = date.getFullYear();
    const key = counterKey(userId);
    const counter = parseJSON(localStorage.getItem(key), { year, seq: 0 });
    if (counter.year !== year) {
      counter.year = year;
      counter.seq = 0;
    }
    counter.seq += 1;
    localStorage.setItem(key, JSON.stringify(counter));
    if(window.CloudSync) CloudSync.schedule("counter");
    return `CAL-R-${year}-${String(counter.seq).padStart(6, "0")}`;
  }

  window.StorageDB = {
    nextId,
    getUsers,
    createUser,
    updateUser,
    getUserByEmail,
    getReceipts,
    saveReceipt,
    deleteReceipt,
    getReceiptByNo,
    getCustomers,
    saveCustomer,
    nextReceiptNumber,
  };
})();