(function () {
  "use strict";
  var key = "khashbiko_favorites";
  var heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.4-5.4 8.4-8.8 11-3.4-2.6-8.8-6.6-8.8-11a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3z"/></svg>';
  var share = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10H4v11h16V10h-3M12 15V3m-4 4 4-4 4 4"/></svg>';
  function read() {
    try { var a = JSON.parse(localStorage.getItem(key)); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function write(a) {
    try { localStorage.setItem(key, JSON.stringify(a)); return true; }
    catch (e) { if (typeof showToast === "function") showToast("تعذّر حفظ المفضلة في المتصفح"); return false; }
  }
  function update() {
    var ids = read(), btn = document.getElementById("productFavoriteBtn");
    if (btn) {
      var active = ids.indexOf(btn.dataset.id) !== -1;
      btn.classList.toggle("is-favorite", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.setAttribute("aria-label", active ? "إزالة من المفضلة" : "إضافة إلى المفضلة");
    }
    var count = document.getElementById("favoritesCount");
    if (count) { count.textContent = ids.length; count.hidden = !ids.length; }
  }
  function toggle(id) {
    var ids = read(), i = ids.indexOf(id);
    if (i < 0) ids.push(id); else ids.splice(i, 1);
    if (write(ids)) update();
  }
  function productUrl(id) {
    var url = new URL("product.html", location.href);
    url.searchParams.set("id", id);
    return url.href;
  }
  function openFavorites() {
    var dialog = document.getElementById("favoritesDialog");
    var list = document.getElementById("favoritesList");
    list.innerHTML = "";
    var ids = read();
    if (!ids.length) {
      var empty = document.createElement("p"); empty.textContent = "لم تضف منتجات للمفضلة بعد."; list.appendChild(empty);
    }
    ids.forEach(function (id) {
      var p = typeof findProduct === "function" ? findProduct(id) : null;
      if (!p) return;
      var row = document.createElement("div"); row.className = "favorites-item";
      var link = document.createElement("a"); link.href = productUrl(id);
      if (p.image) { var img = document.createElement("img"); img.src = p.image; img.alt = ""; link.appendChild(img); }
      var name = document.createElement("span"); name.textContent = p.name; link.appendChild(name);
      var remove = document.createElement("button"); remove.type = "button"; remove.textContent = "إزالة";
      remove.onclick = function () { toggle(id); openFavorites(); };
      row.appendChild(link); row.appendChild(remove); list.appendChild(row);
    });
    if (!dialog.open) dialog.showModal();
  }
  function init() {
    var actions = document.querySelector(".header-actions");
    if (actions) {
      var header = document.createElement("button"); header.type = "button"; header.className = "favorites-header-btn";
      header.setAttribute("aria-label", "قائمة المفضلة");
      header.innerHTML = heart + '<span id="favoritesCount" class="favorites-header-count" hidden></span>';
      header.onclick = openFavorites; actions.prepend(header);
      var dialog = document.createElement("dialog"); dialog.id = "favoritesDialog"; dialog.className = "favorites-dialog";
      dialog.innerHTML = '<div class="favorites-dialog-head"><h2>المفضلة</h2><button type="button" id="closeFavorites">×</button></div><div id="favoritesList"></div>';
      document.body.appendChild(dialog);
      document.getElementById("closeFavorites").setAttribute("aria-label", "إغلاق");
      document.getElementById("closeFavorites").onclick = function () { dialog.close(); };
    }
    var gallery = document.querySelector(".pd-gallery");
    var id = new URLSearchParams(location.search).get("id");
    var p = gallery && id && typeof findProduct === "function" ? findProduct(id) : null;
    if (p) {
      var tools = document.createElement("div"); tools.className = "product-tools";
      var fav = document.createElement("button"); fav.type = "button"; fav.className = "product-tool-btn";
      fav.id = "productFavoriteBtn"; fav.dataset.id = id; fav.innerHTML = heart;
      fav.onclick = function () { toggle(id); };
      tools.appendChild(fav);
      var wrap = document.createElement("div"); wrap.className = "share-wrap";
      var shareBtn = document.createElement("button"); shareBtn.type = "button"; shareBtn.className = "product-tool-btn";
      shareBtn.setAttribute("aria-label", "مشاركة المنتج"); shareBtn.setAttribute("aria-expanded", "false"); shareBtn.innerHTML = share;
      var menu = document.createElement("div"); menu.className = "product-share-menu"; menu.hidden = true;
      var url = productUrl(id);
      function closeMenu() { menu.hidden = true; shareBtn.setAttribute("aria-expanded", "false"); }
      function link(label, href) {
        var a = document.createElement("a"); a.textContent = label; a.href = href;
        if (href.indexOf("https:") === 0) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.onclick = closeMenu; menu.appendChild(a);
      }
      link("البريد الإلكتروني", "mailto:?subject=" + encodeURIComponent(p.name) + "&body=" + encodeURIComponent(url));
      if (/^https?:/.test(url)) {
        link("Pinterest", "https://www.pinterest.com/pin/create/button/?url=" + encodeURIComponent(url));
        link("Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url));
        link("X", "https://twitter.com/intent/tweet?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(p.name));
      }
      var copy = document.createElement("button"); copy.type = "button"; copy.textContent = "نسخ الرابط";
      copy.onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { if (typeof showToast === "function") showToast("تم نسخ الرابط"); })
            .catch(function () { window.prompt("انسخ الرابط", url); });
        } else window.prompt("انسخ الرابط", url);
        closeMenu();
      };
      menu.appendChild(copy);
      shareBtn.onclick = function () { menu.hidden = !menu.hidden; shareBtn.setAttribute("aria-expanded", String(!menu.hidden)); };
      document.addEventListener("click", function (event) { if (!wrap.contains(event.target)) closeMenu(); });
      document.addEventListener("keydown", function (event) { if (event.key === "Escape") closeMenu(); });
      wrap.appendChild(shareBtn); wrap.appendChild(menu); tools.appendChild(wrap); gallery.appendChild(tools);
      var sold = document.getElementById("pdSoldCount"), divider = document.getElementById("pdSalesDivider");
      if (sold && p.soldCount != null && p.soldCount !== "" && Number.isFinite(Number(p.soldCount)) && Number(p.soldCount) >= 0) {
        sold.textContent = Math.floor(Number(p.soldCount)) + " نسخة مباعة";
        sold.hidden = false; if (divider) divider.hidden = false;
      }
    }
    update();
  }
  document.addEventListener("DOMContentLoaded", init);
  window.addEventListener("storage", function (event) { if (event.key === key || event.key === null) update(); });
})();