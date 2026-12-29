/* Customer profiles and orders sent to the approved Formspree endpoint. */
(function () {
  "use strict";
  var profileKey = "khashbiko_customer_profile";
  var ordersKey = "khashbiko_customer_drafts";
  var dialog, checkoutState, busy = false;
  var formEndpoint = "https://formspree.io/f/xoeqodak";
  function sendToStore(payload) {
    return fetch(formEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (response) {
      if (!response.ok) throw new Error("تعذّر إرسال البيانات إلى المتجر. حاول مجددًا.");
    }).catch(function () {
      throw new Error("تعذّر تأكيد الإرسال. تحقق من اتصالك قبل المحاولة مجددًا.");
    });
  }
  function customerPayload(data) {
    var payload = {
      "الاسم الثلاثي": data.fullName,
      "رقم الهاتف": data.phone,
      "العنوان": data.address,
      "البريد الإلكتروني": data.email || "غير متوفر"
    };
    if (data.email) {
      payload.email = data.email;
      payload._replyto = data.email;
    }
    return payload;
  }
  function setBusy(form, value) {
    busy = value;
    form.querySelectorAll("button").forEach(function (button) { button.disabled = value; });
    var close = byId("customerClose");
    if (close) close.disabled = value;
  }
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function byId(id) { return document.getElementById(id); }
  function frame(title, content) {
    dialog.innerHTML = '<header class="customer-dialog-head"><h2>' + title +
      '</h2><button type="button" id="customerClose" aria-label="إغلاق">×</button></header>' + content;
    byId("customerClose").onclick = function () { if (!busy) dialog.close(); };
    if (!dialog.open) dialog.showModal();
  }
  function fields() {
    return '<label>الاسم الثلاثي<input name="fullName" autocomplete="name" required></label>' +
      '<label>رقم الهاتف<input name="phone" type="tel" autocomplete="tel" required></label>' +
      '<label>العنوان بالتفصيل<textarea name="address" rows="3" autocomplete="street-address" required placeholder="المحافظة، المدينة، الشارع، المبنى والشقة"></textarea></label>' +
      '<label>البريد الإلكتروني (اختياري)<input name="email" type="email" autocomplete="email"></label>';
  }
  function fill(form, data) {
    ["fullName", "phone", "address", "email"].forEach(function (key) {
      form.elements[key].value = data[key] || "";
    });
  }
  function values(form) {
    var data = {};
    ["fullName", "phone", "address", "email"].forEach(function (key) {
      data[key] = form.elements[key].value.trim();
    });
    return data;
  }
  function validate(data) {
    if (data.fullName.split(/\s+/).filter(Boolean).length < 3) return "اكتب الاسم الثلاثي كاملًا.";
    var digits = data.phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return "اكتب رقم هاتف صحيحًا.";
    if (data.address.length < 8) return "اكتب عنوانًا أكثر تفصيلًا.";
    return "";
  }
  function error(message) { byId("customerError").textContent = message; }
  function account() {
    var data = read(profileKey, {});
    frame(data.fullName ? "حسابي" : "إنشاء حساب محلي",
      '<form id="customerForm">' + fields() +
    //'<p class="customer-note">تُرسل بيانات الحساب إلى المتجر عبر Formspree وتُحفظ في هذا المتصفح لتعبئتها عند الطلب.</p>' +
      '<button class="btn btn-primary" type="submit">حفظ البيانات وإرسالها</button>' +
      '<p id="customerError" role="alert"></p></form><div id="customerHistory"></div>' +
      '<button type="button" class="btn btn-ghost" id="customerForget">حذف الحساب والسجل المحلي</button>');
    var form = byId("customerForm");
    fill(form, data);
    var history = read(ordersKey, []);
    var container = byId("customerHistory");
    if (Array.isArray(history) && history.length) {
      var heading = document.createElement("h3");
      heading.textContent = "سجل الطلبات المحلي";
      container.appendChild(heading);
      history.forEach(function (order) {
        var row = document.createElement("p");
        row.className = "customer-summary";
        row.textContent = order.id + "\n" + order.date + "\n" + order.items + "\n" + order.total + "\n" + (order.status || "مسودة محلية");
        container.appendChild(row);
      });
    }
    form.onsubmit = function (event) {
      event.preventDefault();
      if (busy) return;
      var updated = values(form), message = validate(updated);
      if (message) return error(message);
      var payload = customerPayload(updated);
      payload._subject = "تسجيل أو تحديث حساب عميل | خشبيكو";
      payload["نوع الطلب"] = "حساب عميل";
      error("");
      setBusy(form, true);
      sendToStore(payload).then(function () {
        var stored = save(profileKey, updated);
        dialog.close();
        showToast(stored ? "تم إرسال الحساب وحفظه محليًا" : "تم إرسال الحساب وتعذّر حفظه في المتصفح");
      }).catch(function (e) { error(e.message); })
        .finally(function () { setBusy(form, false); });
    };
    byId("customerForget").onclick = function () {
      if (!confirm("حذف الحساب ومسودات الطلبات من هذا المتصفح؟")) return;
      try { localStorage.removeItem(profileKey); localStorage.removeItem(ordersKey); }
      catch (e) { return error("تعذّر حذف البيانات."); }
      account();
    };
  }
  function summary(items) {
    return items.map(function (p) { return p.name + " × " + p.qty + " = " + money(p.price * p.qty); }).join("\n");
  }
  function startCheckout(lines) {
    var items = (lines || cart).map(function (line) {
      var p = findProduct(line.id);
      if (!p || p.inStock === false || !Number.isFinite(Number(line.qty)) || line.qty < 1) return null;
      return { id: p.id, name: p.name, price: Number(p.price), qty: Math.floor(line.qty) };
    }).filter(Boolean);
    if (!items.length) return showToast("لا توجد منتجات متاحة للطلب");
    if (typeof closeCart === "function") closeCart();
    checkoutState = { items: items, fromCart: !lines, data: read(profileKey, {}) };
    details();
  }
  window.startCheckout = startCheckout;
  function details() {
    frame("بيانات التوصيل",
      '<form id="customerForm">' + fields() +
      '<label class="customer-choice"><input type="checkbox" name="remember" checked> حفظ البيانات للطلبات القادمة</label>' +
      '<button class="btn btn-primary" type="submit">التالي: وسيلة الدفع</button><p id="customerError" role="alert"></p></form>');
    var form = byId("customerForm");
    fill(form, checkoutState.data);
    form.elements.remember.checked = checkoutState.remember !== false;
    form.onsubmit = function (event) {
      event.preventDefault();
      var data = values(form), message = validate(data);
      if (message) return error(message);
      checkoutState.data = data;
      checkoutState.remember = form.elements.remember.checked;
      payment();
    };
  }
  function payment() {
    frame("مراجعة الطلب والدفع",
      '<p class="customer-summary" id="customerSummary"></p>' +
      '<form id="paymentForm"><label class="customer-choice"><input type="radio" name="payment" value="الدفع عند الاستلام" checked> الدفع عند الاستلام</label>' +
      '<p class="customer-note">عند الإرسال تُرسل بيانات التوصيل والطلب إلى المتجر عبر Formspree لتأكيده.</p>' +
      '<button type="submit" class="btn btn-primary">إرسال الطلب</button>' +
      '<button type="button" class="btn btn-ghost" id="customerBack">تعديل البيانات</button><p id="customerError" role="alert"></p></form>');
    var total = checkoutState.items.reduce(function (sum, p) { return sum + p.price * p.qty; }, 0);
    var data = checkoutState.data;
    byId("customerSummary").textContent = summary(checkoutState.items) + "\nالإجمالي: " + money(total) +
      "\nالاسم: " + data.fullName + "\nالهاتف: " + data.phone + "\nالعنوان: " + data.address +
      "\nالبريد: " + (data.email || "غير متوفر");
    byId("customerBack").onclick = details;
    byId("paymentForm").onsubmit = function (event) {
      event.preventDefault();
      if (busy) return;
      var form = this;
      var state = checkoutState;
      if (!state.orderId) state.orderId = "KB-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      var order = { id: state.orderId, date: new Date().toLocaleString("ar-EG"),
        items: summary(state.items), total: money(total), payment: form.elements.payment.value,
        customer: state.remember ? data : undefined, status: "بانتظار تأكيد المتجر" };
      var payload = customerPayload(data);
      payload._subject = "طلب جديد " + order.id + " | خشبيكو";
      payload["نوع الطلب"] = "طلب شراء";
      payload["رقم الطلب"] = order.id;
      payload["التاريخ"] = order.date;
      payload["المنتجات"] = order.items;
      payload["الإجمالي"] = order.total;
      payload["وسيلة الدفع"] = order.payment;
      payload["الحالة"] = order.status;
      error("");
      setBusy(form, true);
      sendToStore(payload).then(function () {
        var history = read(ordersKey, []);
        if (!Array.isArray(history)) history = [];
        history.unshift(order);
        var stored = save(ordersKey, history);
        if (state.remember) save(profileKey, data);
        if (state.fromCart) {
          state.items.forEach(function (ordered) {
            var line = cart.find(function (item) { return item.id === ordered.id; });
            if (line) line.qty -= ordered.qty;
          });
          cart = cart.filter(function (line) { return line.qty > 0; });
          saveCart();
          renderCart();
        }
        frame("تم إرسال طلبك", '<p class="customer-summary" id="draftResult"></p>' +
          '<p>طلبك بانتظار تأكيد المتجر.</p><button type="button" class="btn btn-primary" id="draftDone">تم</button>');
        byId("draftResult").textContent = order.id + "\n" + order.payment + "\n" + order.total;
        byId("draftDone").onclick = function () { if (!busy) dialog.close(); };
        checkoutState = null;
        if (!stored) showToast("تم الإرسال، وتعذّر حفظ السجل المحلي");
      }).catch(function (e) { error(e.message); })
        .finally(function () { setBusy(form, false); });
    };
  }  function requestCancellation(order) {
    if (busy) return;
    frame("طلب إلغاء الشراء",
      '<p class="customer-summary" id="cancelOrderSummary"></p>' +
      '<form id="cancelOrderForm">' + fields() +
      '<label>سبب الإلغاء (اختياري)<textarea name="reason" rows="3"></textarea></label>' +
      '<p class="customer-note">سيُرسل طلب الإلغاء وبياناتك إلى المتجر للمراجعة عبر Formspree.</p>' +
      '<button type="submit" class="btn btn-primary">إرسال طلب الإلغاء</button>' +
      '<button type="button" class="btn btn-ghost" id="cancelBack">رجوع</button>' +
      '<p id="customerError" role="alert"></p></form>');
    byId("cancelOrderSummary").textContent = order.id + "\n" + order.items + "\nالإجمالي: " + order.total;
    var form = byId("cancelOrderForm");
    fill(form, order.customer || {});
    byId("cancelBack").onclick = function () { if (!busy) dialog.close(); };
    form.onsubmit = function (event) {
      event.preventDefault();
      if (busy) return;
      var data = values(form), message = validate(data);
      if (message) return error(message);
      var payload = customerPayload(data);
      payload._subject = "طلب إلغاء " + order.id + " | خشبيكو";
      payload["نوع الطلب"] = "طلب إلغاء شراء";
      payload["رقم الطلب"] = order.id;
      payload["المنتجات"] = order.items;
      payload["الإجمالي"] = order.total;
      payload["وسيلة الدفع"] = order.payment || "غير محددة";
      payload["سبب الإلغاء"] = form.elements.reason.value.trim() || "لم يُذكر";
      payload["الحالة"] = "طلب إلغاء بانتظار تأكيد المتجر";
      error("");
      setBusy(form, true);
      sendToStore(payload).then(function () {
        var history = read(ordersKey, []);
        if (!Array.isArray(history)) history = [];
        var entry = history.find(function (item) { return item && item.id === order.id; });
        if (entry) {
          entry.status = "طلب إلغاء بانتظار تأكيد المتجر";
          entry.cancellationRequestedAt = new Date().toLocaleString("ar-EG");
        }
        var stored = save(ordersKey, history);
        renderCustomerOrders();
        frame("تم إرسال طلب الإلغاء",
          '<p>أُرسل طلب الإلغاء للمتجر، وهو بانتظار التأكيد.</p>' +
          '<button type="button" class="btn btn-primary" id="cancelDone">تم</button>');
        byId("cancelDone").onclick = function () { if (!busy) dialog.close(); };
        if (!stored) showToast("تم إرسال طلب الإلغاء وتعذّر تحديث السجل المحلي");
      }).catch(function (e) { error(e.message); })
        .finally(function () { setBusy(form, false); });
    };
  }

  function renderCustomerOrders() {
    var list = byId("cartOrderList"), count = byId("cartOrderCount");
    if (!list || !count) return;
    var history = read(ordersKey, []);
    var current = Array.isArray(history) ? history.filter(function (order) {
      return order && (order.status === "بانتظار تأكيد المتجر" ||
        order.status === "طلب إلغاء بانتظار تأكيد المتجر");
    }) : [];
    count.textContent = current.length;
    list.innerHTML = "";
    if (!current.length) {
      var empty = document.createElement("p");
      empty.textContent = "لا توجد طلبات حالية محفوظة في هذا المتصفح.";
      list.appendChild(empty);
      return;
    }
    current.forEach(function (order) {
      var card = document.createElement("details");
      card.className = "cart-order-card";
      var title = document.createElement("summary");
      title.textContent = order.id + " · " + order.status;
      card.appendChild(title);
      var info = document.createElement("p");
      info.textContent = order.date + "\n" + order.items + "\nالإجمالي: " + order.total +
        "\nالدفع: " + (order.payment || "غير محدد");
      card.appendChild(info);
      if (order.status === "بانتظار تأكيد المتجر") {
        var cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "btn btn-ghost cart-cancel-order";
        cancel.textContent = "طلب إلغاء الشراء";
        cancel.onclick = function () { requestCancellation(order); };
        card.appendChild(cancel);
      } else {
        var note = document.createElement("p");
        note.textContent = "أُرسل طلب الإلغاء بانتظار تأكيد المتجر.";
        card.appendChild(note);
      }
      list.appendChild(card);
    });
  }
  window.renderCustomerOrders = renderCustomerOrders;
  window.addEventListener("storage", function (event) {
    if (event.key === ordersKey || event.key === null) renderCustomerOrders();
  });
  document.addEventListener("DOMContentLoaded", function () {
    dialog = document.createElement("dialog");
    dialog.className = "customer-dialog";
    dialog.setAttribute("aria-label", "حساب العميل وإتمام الطلب");
    document.body.appendChild(dialog);
    dialog.addEventListener("cancel", function (event) { if (busy) event.preventDefault(); });
    byId("customerAccountBtn").addEventListener("click", account);
  });
})();