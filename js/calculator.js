(function () {
  "use strict";

  function diffInMonthsAndDays(start, end) {
    const utc = d => Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
    const anchor = n => { const y=start.getFullYear(), m=start.getMonth()+n; return Date.UTC(y,m,Math.min(start.getDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate())); };
    const target=utc(end); let months=(end.getFullYear()-start.getFullYear())*12+end.getMonth()-start.getMonth();
    if(anchor(months)>target) months--;
    const days=(target-anchor(months))/86400000;
    const remaining=days===0?0:(anchor(months+1)-target)/86400000;
    const rounded=days>0 && remaining<=15;
    return {fullMonths:months+(rounded?1:0),extraDays:rounded?0:days,actualMonths:months,actualDays:days,remaining,rounded};
  }
  /* Interest calculation logic kept as defined in the requirement:
     monthly interest = P*R/100, extra-day interest using /30 day basis. */
  function calculateInterest(input) {
    const principal = Number(input.principal);
    const rate = Number(input.rate);
    const monthlyInterest = (principal * rate) / 100;
    const duration = diffInMonthsAndDays(input.startDateObj, input.endDateObj);
    const {fullMonths,extraDays}=duration;
    const extraDaysInterest = (monthlyInterest / 30) * extraDays;
    const baseInterest = monthlyInterest * fullMonths + extraDaysInterest;

    if (input.mode === "simple") {
      const totalInterest = baseInterest;
      return {
        ...duration,
        fullMonths,
        extraDays,
        monthlyInterest,
        baseInterest,
        compoundInterest: 0,
        totalInterest,
        finalAmount: principal + totalInterest,
      };
    }

    let runningPrincipal = principal;
    let compoundInterest = 0;
    for (let i = 0; i < fullMonths; i += 1) {
      const monthInt = (runningPrincipal * rate) / 100;
      compoundInterest += monthInt;
      runningPrincipal += monthInt;
    }
    const dailyOnCurrent = ((runningPrincipal * rate) / 100) / 30;
    const compoundExtraDays = dailyOnCurrent * extraDays;
    const totalInterest = compoundInterest + compoundExtraDays;

    return {
      ...duration,
      fullMonths,
      extraDays,
      monthlyInterest,
      baseInterest,
      compoundInterest: totalInterest,
      totalInterest,
      finalAmount: principal + totalInterest,
    };
  }

  function renderResult(result, mode) {
    const container = document.getElementById("resultGrid");
    if (!container) return;
    const items = [
      ["Actual Duration", `${result.actualMonths} months, ${result.actualDays} days`],
      ["Days to Due Date", result.remaining],
      ["15-day Rule", result.rounded ? "Applied" : "Not applied"],
      ["Chargeable Months", result.fullMonths],
      ["Extra Days", result.extraDays],
      ["Monthly Interest", Validation.formatMoney(result.monthlyInterest)],
      ["Base Interest", Validation.formatMoney(result.baseInterest)],
      [mode === "compound" ? "Compound Interest" : "Interest", Validation.formatMoney(result.totalInterest)],
      ["Final Amount", Validation.formatMoney(result.finalAmount)],
    ];
    container.innerHTML = items
      .map(([label, value]) => `<div class="result-item"><strong>${label}</strong><span>${value}</span></div>`)
      .join("");
  }

  async function initCalculator() {
    await Auth.ready;
    const form = document.getElementById("calculatorForm");
    if (!form) return;

    const startField=document.getElementById("startDate"), endField=document.getElementById("endDate");
    const calcMessage=document.getElementById("calcMessage");
    for(const field of [startField,endField]) field.addEventListener("input",()=>{const n=field.value.replace(/\D/g,"").slice(0,8); field.value=[n.slice(0,2),n.slice(2,4),n.slice(4)].filter(Boolean).join("/");});
    function parse(field){const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(field.value); if(!match)return {isValid:false,date:new Date(NaN)}; const [,d,m,y]=match; const date=new Date(+y,+m-1,+d); return {date,isValid:+y>=1900 && date.getFullYear()===+y && date.getMonth()===+m-1 && date.getDate()===+d,iso:`${y}-${m}-${d}`};}
    form.addEventListener("reset",()=>{document.getElementById("resultGrid").textContent="Enter loan details to see your calculation.";document.getElementById("receiptPreview").textContent="";calcMessage.textContent="";});
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      calcMessage.textContent = "";

      const user = Auth.getCurrentUser();
      if (!user) {
        calcMessage.textContent = "Please login first.";
        return;
      }

      const input = {
        customerName: document.getElementById("customerName").value.trim(),
        customerMobile: document.getElementById("customerMobile").value.trim(),
        customerAddress: "",
        note: "",
        principal: document.getElementById("principal").value,
        rate: document.getElementById("rate").value,
        mode: document.getElementById("mode").value,
      };

      const start = parse(startField);
      const end = parse(endField);
      input.startDateObj = start.date;
      input.endDateObj = end.date;
      input.startDate = start.iso;
      input.endDate = end.iso;

      if (
        !Validation.isPositiveNumber(input.principal) ||
        !Validation.isPositiveNumber(input.rate) ||
        !start.isValid ||
        !end.isValid ||
        !(input.endDateObj.getTime() > input.startDateObj.getTime())
      ) {
        calcMessage.textContent = "Invalid input. Check dates and values.";
        return;
      }
      if (!Validation.isMobile(input.customerMobile)) {
        calcMessage.textContent = "Invalid mobile number.";
        return;
      }

      const result = calculateInterest(input);
      renderResult(result, input.mode);

      const receipt = {
        receiptNo: StorageDB.nextReceiptNumber(user.id, input.endDate),
        customerName: input.customerName,
        customerMobile: input.customerMobile,
        customerAddress: input.customerAddress,
        note: input.note,
        principal: Number(input.principal),
        rate: Number(input.rate),
        startDate: input.startDate,
        endDate: input.endDate,
        mode: input.mode,
        actualMonths:result.actualMonths, actualDays:result.actualDays, remaining:result.remaining, rounded:result.rounded,
        fullMonths: result.fullMonths,
        extraDays: result.extraDays,
        monthlyInterest: result.monthlyInterest,
        baseInterest: result.baseInterest,
        compoundInterest: result.compoundInterest,
        totalInterest: result.totalInterest,
        finalAmount: result.finalAmount,
        createdAt: new Date().toISOString(),
      };

      StorageDB.saveReceipt(user.id, receipt);
      StorageDB.saveCustomer(user.id, {
        name: input.customerName,
        mobile: input.customerMobile,
        address: input.customerAddress,
      });
      Receipt.render(receipt, user, "receiptPreview");
      calcMessage.textContent = "Calculation saved and receipt generated.";
    });
  }

  document.addEventListener("DOMContentLoaded", initCalculator);
  window.Calculator = { calculateInterest };
})();

