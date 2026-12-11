(function () {
  "use strict";

  const translations = {
    gu: {
      app_title: "Digital Interest & Loan Management System",
      login: "લોગિન",
      signup: "સાઇનઅપ",
      logout: "લોગઆઉટ",
      dashboard: "ડેશબોર્ડ",
      history: "ઇતિહાસ",
      profile: "પ્રોફાઇલ",
      calculator: "કેલ્ક્યુલેટર",
      calculator_title: "વ્યાજ ગણતરી",
      shop_name: "દુકાનનું નામ",
      email: "ઇમેલ",
      password: "પાસવર્ડ",
      new_password: "નવો પાસવર્ડ",
      mobile: "મોબાઇલ",
      address: "સરનામું",
      create_account: "એકાઉન્ટ બનાવો",
      customer_name: "ગ્રાહકનું નામ",
      note: "નોંધ",
      principal: "મૂડી",
      rate: "માસિક વ્યાજ દર",
      start_date: "શરૂઆત તારીખ",
      end_date: "અંતિમ તારીખ",
      mode: "મોડ",
      simple: "Simple",
      compound: "Compound",
      calculate: "ગણતરી કરો",
      reset: "રીસેટ",
      result: "પરિણામ",
      receipt: "રસીદ",
      receipt_no: "રસીદ નંબર",
      date: "તારીખ",
      interest: "વ્યાજ",
      actions: "ક્રિયા",
      recent_calculations: "છેલ્લી 5 ગણતરી",
      save: "સાચવો",
    },
    hi: {
      app_title: "Digital Interest & Loan Management System",
      login: "लॉगिन",
      signup: "साइनअप",
      logout: "लॉगआउट",
      dashboard: "डैशबोर्ड",
      history: "इतिहास",
      profile: "प्रोफाइल",
      calculator: "कैलकुलेटर",
      calculator_title: "ब्याज कैलकुलेशन",
      shop_name: "दुकान नाम",
      email: "ईमेल",
      password: "पासवर्ड",
      new_password: "नया पासवर्ड",
      mobile: "मोबाइल",
      address: "पता",
      create_account: "अकाउंट बनाएं",
      customer_name: "ग्राहक नाम",
      note: "नोट",
      principal: "मूलधन",
      rate: "मासिक ब्याज दर",
      start_date: "शुरू तिथि",
      end_date: "अंत तिथि",
      mode: "मोड",
      simple: "Simple",
      compound: "Compound",
      calculate: "गणना करें",
      reset: "रीसेट",
      result: "परिणाम",
      receipt: "रसीद",
      receipt_no: "रसीद नंबर",
      date: "तिथि",
      interest: "ब्याज",
      actions: "क्रियाएं",
      recent_calculations: "हाल की 5 गणनाएं",
      save: "सेव करें",
    },
    en: {
      app_title: "Digital Interest & Loan Management System",
      login: "Login",
      signup: "Signup",
      logout: "Logout",
      dashboard: "Dashboard",
      history: "History",
      profile: "Profile",
      calculator: "Calculator",
      calculator_title: "Interest Calculator",
      shop_name: "Shop Name",
      email: "Email",
      password: "Password",
      new_password: "New Password",
      mobile: "Mobile",
      address: "Address",
      create_account: "Create Account",
      customer_name: "Customer Name",
      note: "Note",
      principal: "Principal",
      rate: "Monthly Interest Rate",
      start_date: "Start Date",
      end_date: "End Date",
      mode: "Mode",
      simple: "Simple",
      compound: "Compound",
      calculate: "Calculate",
      reset: "Reset",
      result: "Result",
      receipt: "Receipt",
      receipt_no: "Receipt No",
      date: "Date",
      interest: "Interest",
      actions: "Actions",
      recent_calculations: "Recent 5 Calculations",
      save: "Save",
    },
  };

  function getLanguage() {
    return localStorage.getItem("dilms_lang") || "gu";
  }

  function setLanguage(lang) {
    localStorage.setItem("dilms_lang", lang);
    applyLanguage();
  }

  function t(key) {
    const lang = getLanguage();
    return (translations[lang] && translations[lang][key]) || translations.en[key] || key;
  }

  function applyLanguage() {
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      node.textContent = t(key);
    });
    document.querySelectorAll(".lang-select").forEach((select) => {
      select.value = getLanguage();
    });
  }

  function initLanguageSelector() {
    document.querySelectorAll(".lang-select").forEach((select) => {
      select.value = getLanguage();
      select.addEventListener("change", (e) => setLanguage(e.target.value));
    });
    applyLanguage();
  }

  function isPositiveNumber(value) {
    return Number(value) >= 0 && Number.isFinite(Number(value));
  }

  function isValidDateRange(startDate, endDate) {
    return new Date(endDate).getTime() > new Date(startDate).getTime();
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isMobile(value) {
    return /^[0-9]{10,15}$/.test(String(value));
  }

  function formatMoney(value) {
    return Number(value || 0).toFixed(2);
  }

  window.Validation = {
    isPositiveNumber,
    isValidDateRange,
    isEmail,
    isMobile,
    formatMoney,
  };

  window.I18N = {
    t,
    getLanguage,
    setLanguage,
    applyLanguage,
    initLanguageSelector,
  };
})();