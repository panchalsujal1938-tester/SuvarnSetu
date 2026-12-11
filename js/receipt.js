(function () {
  "use strict";

  function valueRow(label, value, highlightClass) {
    return `
      <div class="receipt-row">
        <div class="receipt-label">${window.L12?L12(label):label}</div>
        <div class="receipt-value ${highlightClass || ""}">${value}</div>
      </div>
    `;
  }

  /* Receipt generation logic: render a printable receipt directly from
     localStorage-backed calculation data. */
  function render(receipt, user, targetId) {
    const target = document.getElementById(targetId || "receiptPreview");
    if (!target || !receipt || !user) return;
    const compoundRow =
      receipt.mode === "compound"
        ? valueRow("Compound Interest", Validation.formatMoney(receipt.compoundInterest || 0))
        : "";

    target.innerHTML = `
      <article class="receipt official-receipt">
        <div class="receipt-top">
          <div class="receipt-monogram">S</div><h2 class="official-title">${window.L12?L12("INTEREST CALCULATION STATEMENT"):"INTEREST CALCULATION STATEMENT"}</h2>
          <div class="shop-block">
            <div class="shop-name">${user.shopName || "-"}</div>
            <div>${user.address || "-"}</div>
            <div>${user.mobile || "-"}</div>
            <div>${user.email || "-"}</div>
          </div>
        </div>
        <div class="receipt-section">
          <h4>Customer Details</h4>
          ${valueRow("Receipt Number", receipt.receiptNo, "highlight-id")}${valueRow("Customer ID", receipt.customerId || "Legacy record")}
          ${valueRow("Customer Name", receipt.customerName || "-")}
          ${valueRow("Mobile", receipt.customerMobile || "-")}
          
          
        </div>
        <div class="receipt-divider"></div>
        <div class="receipt-section">
          <h4>Loan Details</h4>
          ${valueRow("Principal", Validation.formatMoney(receipt.principal))}
          ${valueRow("Rate", `${receipt.rate}%`)}
          ${valueRow("Start Date", receipt.startDate || "-")}
          ${valueRow("End Date", receipt.endDate || "-")}
          ${valueRow("Mode", receipt.mode)}
        </div>
        <div class="receipt-divider"></div>
        <div class="receipt-section">
          <h4>Calculation Details</h4>
          ${valueRow("Full Months", receipt.fullMonths)}
          ${valueRow("Extra Days", receipt.extraDays)}
          ${valueRow("Monthly Interest", Validation.formatMoney(receipt.monthlyInterest))}
          ${valueRow("Base Interest", Validation.formatMoney(receipt.baseInterest))}
          ${compoundRow}
          ${valueRow("Interest Amount", Validation.formatMoney(receipt.totalInterest), "highlight-interest")}
          ${valueRow("Final Amount", Validation.formatMoney(receipt.finalAmount), "highlight-final")}
        </div>
        <div class="receipt-signature">
          <div><span>Stamp Area</span></div>
          <div><span>Owner Signature</span></div>
          <div><span>Customer Signature</span></div>
        </div>
        <div class="no-print receipt-actions">
          <button type="button" class="primary" id="printReceiptBtn">Print</button>
        </div>
      </article>
    `;

    const printBtn = document.getElementById("printReceiptBtn");
    if (printBtn) {
      printBtn.addEventListener("click", () => printReceipt(target));
    }
  }

  function printReceipt(previewRoot) {
    const root = previewRoot || document.getElementById("receiptPreview");
    if (!root) return;
    const receiptEl = root.querySelector(".official-receipt");
    if (!receiptEl) return;

    printNode(receiptEl);
  }
  function printNode(node) {
    const frame=document.createElement('iframe'); frame.style.cssText='position:fixed;width:1px;height:1px;left:-100px;bottom:0'; document.body.append(frame);
    const d=frame.contentDocument; d.open(); d.write('<html><head><meta charset="utf-8"><style>@page{size:A5 portrait;margin:9mm}body{font:12px Arial,sans-serif;color:#0f1604}.official-receipt{border:1px solid #b8c6a5;padding:12px}.receipt-top{text-align:center}.shop-name{font-size:22px;font-weight:bold}.receipt-row{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:5px}.receipt-section h4{color:#425b22;margin:10px 0 3px}.highlight-final{font-size:20px;font-weight:bold;background:#edf4e2;padding:5px}.receipt-monogram{font:italic 30px Georgia;color:#425b22}.receipt-top{border-bottom:2px solid #425b22;padding-bottom:10px}.official-title{font-size:13px}.receipt-value{text-align:right}.receipt-signature{display:flex;justify-content:space-between;margin-top:35px}.no-print,button{display:none}</style></head><body></body></html>');d.close();const copy=node.cloneNode(true);if(window.L12)copy.querySelectorAll("h2,h3,h4,.receipt-label,.receipt-signature span").forEach(el=>el.textContent=L12(el.textContent.trim()));d.body.append(copy);frame.contentWindow.focus();frame.contentWindow.print();
    setTimeout(()=>frame.remove(),60000);
  }

  window.Receipt = { render, printReceipt, printNode };
})();