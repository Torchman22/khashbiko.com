/* ==========================================================================
   منطق صفحة تفاصيل المنتج
   ==========================================================================
   يقرأ معرّف المنتج من رابط الصفحة (?id=...)، يجيب بياناته من نفس ملف
   assets/js/products-data.js اللي بتستخدمه الصفحة الرئيسية، ويعرضها.
   السلة والهيدر مشتركين من assets/js/site-common.js (نفس نظام السلة
   المستخدم في كل الموقع، مفيش نظام سلة تاني هنا).
   ========================================================================== */

(function () {
  "use strict";

  var currentProduct = null;
  var currentQty = 1;
  var galleryImages = [];
  var galleryIndex = 0;

  // ------------------------------------------------------------------
  // أدوات مساعدة
  // ------------------------------------------------------------------
  function getUrlParam(name) {
    var params = new URLSearchParams(window.location.search);
    return params.get(name);
  }

  function computeRating(reviews) {
    if (!reviews || reviews.length === 0) return null;
    var sum = reviews.reduce(function (s, r) { return s + (Number(r.rating) || 0); }, 0);
    return { average: sum / reviews.length, count: reviews.length };
  }

  function starsHtml(average) {
    var full = Math.round(average || 0);
    var out = "";
    for (var i = 1; i <= 5; i++) out += i <= full ? "★" : "☆";
    return out;
  }

  // ------------------------------------------------------------------
  // معرض الصور
  // ------------------------------------------------------------------ 
  function renderGallery(product) {
  galleryImages = [product.image]
    .concat(product.images || [])
    .filter(Boolean);

  // إضافة الفيديو في نهاية الصور
  if (product.video) {
    galleryImages.push({
      type: "video",
      src: product.video
    });
  }

  setMainImage(0);
  renderThumbs();
}

function getYouTubeEmbedUrl(url) {
  if (!url || typeof url !== "string") return null;

  try {
    var parsed = new URL(url);
    var host = parsed.hostname.replace("www.", "").toLowerCase();

    // youtube.com/watch?v=VIDEO_ID
    if (host === "youtube.com" || host === "m.youtube.com") {
      var videoId = parsed.searchParams.get("v");

      // youtube.com/shorts/VIDEO_ID
      if (!videoId) {
        var shortsMatch = parsed.pathname.match(/^\/shorts\/([^/?]+)/);
        if (shortsMatch) {
          videoId = shortsMatch[1];
        }
      }

      if (videoId) {
        return "https://www.youtube.com/embed/" + videoId;
      }
    }

    // youtu.be/VIDEO_ID
    if (host === "youtu.be") {
      var id = parsed.pathname.split("/").filter(Boolean)[0];

      if (id) {
        return "https://www.youtube.com/embed/" + id;
      }
    }

    // إذا كان بالفعل embed
    if (host === "youtube.com" && parsed.pathname.indexOf("/embed/") === 0) {
      return url;
    }

  } catch (error) {
    return null;
  }

  return null;
}

 function setMainImage(index) {
  galleryIndex = index;
  updateMobileCount();

  var img = document.getElementById("pdMainImg");
  var video = document.getElementById("pdMainVideo");
  var youtube = document.getElementById("pdMainYoutube");
  var iconWrap = document.getElementById("pdMainIcon");

  var item = galleryImages[index];

  // إخفاء كل الوسائط أولًا
  img.hidden = true;
  video.hidden = true;
  youtube.hidden = true;
  iconWrap.hidden = true;

  // إيقاف الفيديو المحلي عند الانتقال لعنصر آخر
  video.pause();
  video.removeAttribute("src");
  video.load();

  // إزالة فيديو YouTube السابق
  youtube.src = "";

  // -----------------------------
  // فيديو
  // -----------------------------
  if (item && typeof item === "object" && item.type === "video") {

    var youtubeUrl = getYouTubeEmbedUrl(item.src);

    // YouTube
    if (youtubeUrl) {
      youtube.src = youtubeUrl;
      youtube.hidden = false;

    // فيديو محلي MP4 / WebM / إلخ
    } else {
      video.src = item.src;
      video.hidden = false;
      video.load();
    }

  // -----------------------------
  // صورة
  // -----------------------------
  } else {

    var src = item;

    if (src) {
      img.onload = function () {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !img.animate) return;
        img.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      };
      img.src = src;
      img.alt = currentProduct.name;
      img.hidden = false;

      img.onerror = function () {
        img.hidden = true;
        iconWrap.innerHTML = safeIcon(currentProduct.icon, 90);
        iconWrap.hidden = false;
      };

    } else {
      iconWrap.innerHTML = safeIcon(currentProduct.icon, 90);
      iconWrap.hidden = false;
    }
  }

  // العنصر النشط
  document.querySelectorAll(".pd-thumb").forEach(function (t, i) {
    t.classList.toggle("active", i === index);
  });
}                                                                                        

var thumbRailObserver = null;

function revealActiveThumb(index) {
  var viewport = document.getElementById("pdThumbViewport");
  var thumb = document.querySelector('.pd-thumb[data-index="' + index + '"]');
  if (!viewport || !thumb || !viewport.clientHeight) return;
  var viewRect = viewport.getBoundingClientRect();
  var thumbRect = thumb.getBoundingClientRect();
  if (thumbRect.top < viewRect.top) {
    viewport.scrollTop -= viewRect.top - thumbRect.top;
  } else if (thumbRect.bottom > viewRect.bottom) {
    viewport.scrollTop += thumbRect.bottom - viewRect.bottom;
  }
  
}

function renderThumbs() {
  var wrap = document.getElementById("pdThumbs");
  var rail = document.getElementById("pdThumbRail");
  var viewport = document.getElementById("pdThumbViewport");
  var gallery = rail.closest(".pd-gallery");
  var hasRail = galleryImages.length > 1;
  rail.hidden = !hasRail;
  document.getElementById("pdStageNav").hidden = !hasRail;
  gallery.classList.toggle("has-rail", hasRail);
  if (!hasRail) {
    wrap.innerHTML = "";
    return;
  }

  wrap.innerHTML = galleryImages.map(function (item, i) {
    var active = i === galleryIndex;
    if (item && typeof item === "object" && item.type === "video") {
      return '<button type="button" class="pd-thumb pd-video-thumb' + (active ? ' active' : '') +
        '" data-index="' + i + '" aria-label="عرض فيديو المنتج">' +
        '<span class="pd-video-thumb-inner"><span class="pd-video-play">▶</span>' +
        '<span class="pd-video-text">فيديو</span></span></button>';
    }
    var button = document.createElement("button");
    button.type = "button";
    button.className = "pd-thumb" + (active ? " active" : "");
    button.dataset.index = i;
    button.setAttribute("aria-label", "عرض الصورة " + (i + 1));
    var image = document.createElement("img");
    image.alt = "";
    image.src = item;
    button.appendChild(image);
    return button.outerHTML;
  }).join("");

  wrap.querySelectorAll(".pd-thumb").forEach(function (btn) {
    btn.addEventListener("pointerenter", function (event) {
      if (event.pointerType !== "mouse") return;
      var index = Number(btn.dataset.index);
      if (index !== galleryIndex && typeof galleryImages[index] === "string") setMainImage(index);
    });
    btn.addEventListener("click", function () {
      var index = Number(btn.dataset.index);
      setMainImage(index);
      revealActiveThumb(index);
    });
    var img = btn.querySelector("img");
    if (img) img.addEventListener("error", function () {
      btn.remove();
      
    });
  });

  requestAnimationFrame(function () { revealActiveThumb(galleryIndex); });
}
function updateMobileCount() {
  var count = document.getElementById("pdMobileCount");
  if (!count) return;
  count.hidden = galleryImages.length < 2;
  count.textContent = (galleryIndex + 1) + "/" + galleryImages.length;
}

function renderLightboxContent() {
  var item = galleryImages[galleryIndex];
  var img = document.getElementById("pdLightboxImg");
  var video = document.getElementById("pdLightboxVideo");
  var count = document.getElementById("pdLightboxCount");
  video.innerHTML = "";
  video.hidden = true;
  img.hidden = true;
  if (item && typeof item === "object" && item.type === "video") {
    var embed = getYouTubeEmbedUrl(item.src);
    var media = document.createElement(embed ? "iframe" : "video");
    media.src = embed || item.src;
    if (embed) {
      media.title = "فيديو المنتج";
      media.allowFullscreen = true;
    } else {
      media.controls = true;
      media.playsInline = true;
    }
    video.appendChild(media);
    video.hidden = false;
  } else if (item) {
    img.src = item;
    img.alt = currentProduct ? currentProduct.name : "";
    img.hidden = false;
  }
  count.textContent = (galleryIndex + 1) + "/" + galleryImages.length;
  count.hidden = !window.matchMedia("(max-width: 768px)").matches || galleryImages.length < 2;
}

function openLightbox() {
  var item = galleryImages[galleryIndex];
  var mobile = window.matchMedia("(max-width: 768px)").matches;
  if (!item || (!mobile && typeof item === "object")) return;
  renderLightboxContent();
  document.body.classList.add("modal-open");
  document.getElementById("closeLightbox").focus({ preventScroll: true });
  lockOrUnlockScroll();
}

function closeLightbox() {
  if (!document.body.classList.contains("modal-open")) return;
  document.getElementById("pdLightboxVideo").innerHTML = "";
  document.body.classList.remove("modal-open");
  lockOrUnlockScroll();
  var main = document.getElementById("pdMainImageBtn");
  if (main) main.focus({ preventScroll: true });
}

function initMobileGallery() {
  var main = document.getElementById("pdMainImageBtn");
  var box = document.getElementById("pdLightbox");
  var mobile = window.matchMedia("(max-width: 768px)");
  function enableSwipe(element, inLightbox) {
    var startX = 0, startY = 0, suppressClick = false;
    element.addEventListener("touchstart", function (event) {
      if (!mobile.matches || event.touches.length !== 1) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      suppressClick = false;
    }, { passive: true });
    element.addEventListener("touchend", function (event) {
      if (!mobile.matches || !event.changedTouches.length) return;
      var dx = event.changedTouches[0].clientX - startX;
      var dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      suppressClick = true;
      if (event.cancelable) event.preventDefault();
      moveGallery(dx < 0 ? 1 : -1);
      if (inLightbox) renderLightboxContent();
    }, { passive: false });
    element.addEventListener("click", function (event) {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
  enableSwipe(main, false);
  enableSwipe(box, true);
  box.addEventListener("click", function (event) {
    if (!mobile.matches) return;
    if (event.target === box || event.target.id === "pdLightboxImg") closeLightbox();
  });
  box.addEventListener("wheel", function (event) {
    if (!mobile.matches || Math.abs(event.deltaX) < 25) return;
    moveGallery(event.deltaX > 0 ? 1 : -1);
    renderLightboxContent();
  }, { passive: true });
  document.addEventListener("keydown", function (event) {
    if (!document.body.classList.contains("modal-open")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveGallery(event.key === "ArrowLeft" ? 1 : -1);
    renderLightboxContent();
  });
}
/*end */
  // ------------------------------------------------------------------
  // السعر والتوفر
  // ------------------------------------------------------------------
  function renderPriceRow(product) {
    var wrap = document.getElementById("pdPriceRow");
    var html = '<span class="pd-price">' + money(product.price) + "</span>";
    if (product.oldPrice) {
      var discount = Math.round((1 - product.price / product.oldPrice) * 100);
      html += '<span class="pd-price-old">' + money(product.oldPrice) + "</span>";
      if (discount > 0) html += '<span class="pd-discount">خصم ' + discount + "%</span>";
    }
    wrap.innerHTML = html;
  }

  function renderStock(product) {
    var el = document.getElementById("pdStock");
    el.innerHTML = product.inStock === false
      ? '<span class="badge badge-out">غير متوفر حاليًا</span>'
      : '<span class="pd-in-stock">' + safeIcon("check", 14) + " متوفر للطلب</span>";
  }

  // ------------------------------------------------------------------
  // المواصفات
  // ------------------------------------------------------------------
  function renderSpecs(product) {
    var section = document.getElementById("pdSpecsSection");
    var list = document.getElementById("pdSpecsList");
    if (!product.specs || product.specs.length === 0) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    list.innerHTML = product.specs.map(function (s) {
      return '<div class="pd-spec-row"><dt>' + s.label + "</dt><dd>" + s.value + "</dd></div>";
    }).join("");
  }

  // ------------------------------------------------------------------
  // التقييمات
  // ==========================================================================
  // التقييمات الرسمية بتيجي من product.reviews (اللي صاحب المتجر ضايفها
  // من لوحة التحكم بعد المراجعة). أي تقييم يبعته عميل من الفورم تحت
  // بيتحفظ محليًا في متصفحه هو بس (localStorage) وبيظهر له فورًا معلّم
  // بشارة "قيد المراجعة" — العميل التاني اللي بيفتح نفس المنتج من
  // جهاز/متصفح مختلف مش هيشوفه لحد ما صاحب المتجر يراجعه ويضيفه رسميًا.
  // ==========================================================================
  var LOCAL_REVIEWS_KEY = "khashbiko_local_reviews";

  function getLocalReviews(productId) {
    try {
      var raw = window.localStorage.getItem(LOCAL_REVIEWS_KEY);
      var all = raw ? JSON.parse(raw) : {};
      return Array.isArray(all[productId]) ? all[productId] : [];
    } catch (err) {
      return [];
    }
  }

  function saveLocalReview(productId, review) {
    try {
      var raw = window.localStorage.getItem(LOCAL_REVIEWS_KEY);
      var all = raw ? JSON.parse(raw) : {};
      if (!Array.isArray(all[productId])) all[productId] = [];
      all[productId].push(review);
      window.localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(all));
    } catch (err) {
      /* لو التخزين المحلي مش متاح (تصفح خاص مثلًا)، التقييم لسه بيتبعت بالإيميل لصاحب المتجر */
    }
  }

  function removeLocalReview(productId, index) {
    try {
      var raw = window.localStorage.getItem(LOCAL_REVIEWS_KEY);
      var all = raw ? JSON.parse(raw) : {};
      if (Array.isArray(all[productId])) {
        all[productId].splice(index, 1);
        window.localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(all));
      }
    } catch (err) { /* ignore */ }
  }

  // لو صاحب المتجر ضاف نفس التقييم رسميًا بعدين (نفس الاسم والتعليق)،
  // نتفادى إظهار نسخة "قيد المراجعة" مكررة بجانب النسخة الرسمية.
  function isDuplicateOfOfficial(localReview, officialReviews) {
    return officialReviews.some(function (r) {
      return r.name === localReview.name && r.comment === localReview.comment;
    });
  }

    function setupReviewPagination(body) {
    var list = body.querySelector(".pd-reviews-list");
    if (!list) return;
    var reviews = Array.prototype.slice.call(list.children);
    if (reviews.length <= 5) return;
    list.id = "pdReviewList";
    var extra = reviews.slice(5);
    extra.forEach(function (review) { review.hidden = true; });

    var preview = document.createElement("div");
    preview.className = "pd-review-preview";
    preview.setAttribute("aria-hidden", "true");
    preview.inert = true;
    var copy = extra[0].cloneNode(true);
    copy.querySelectorAll("button, a, input, textarea, [id]").forEach(function (el) {
      if (el.matches("button, a, input, textarea")) el.remove();
      else el.removeAttribute("id");
    });
    preview.appendChild(copy);

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "pd-reviews-toggle";
    toggle.textContent = "عرض المزيد";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", list.id);
    list.insertAdjacentElement("afterend", preview);
    preview.insertAdjacentElement("afterend", toggle);
    toggle.addEventListener("click", function () {
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      extra.forEach(function (review) { review.hidden = expanded; });
      preview.hidden = !expanded;
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.textContent = expanded ? "عرض المزيد" : "عرض أقل";
      if (expanded) list.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
function renderReviews(product) {
    var body = document.getElementById("pdReviewsBody");
    var ratingWrap = document.getElementById("pdRating");
    var officialReviews = product.reviews || [];
    var localReviews = getLocalReviews(product.id)
      .map(function (r, i) { return { review: r, localIndex: i }; })
      .filter(function (entry) { return !isDuplicateOfOfficial(entry.review, officialReviews); });

    if (officialReviews.length === 0 && localReviews.length === 0) {
      ratingWrap.hidden = false;
      document.getElementById("pdStars").textContent = starsHtml(0);
      document.getElementById("pdRatingCount").textContent = "(0 تقييم)";
      body.innerHTML =
        '<div class="pd-reviews-empty">' +
          "<p>لسه معندناش تقييمات على هذا المنتج.</p>" +
          '<p class="pd-reviews-empty-sub">كن أول من يشارك رأيه قريبًا.</p>' +
        "</div>";
      return;
    }

    var officialHtml = officialReviews.map(function (r) {
      return (
        '<div class="pd-review-item">' +
          '<div class="pd-review-head">' +
            '<span class="pd-review-name">' + (r.name || "عميل") + "</span>" +
            (r.date ? '<span class="pd-review-date">' + r.date + "</span>" : "") +
          "</div>" +
          '<span class="pd-review-stars">' + starsHtml(r.rating || 0) + "</span>" +
          '<p class="pd-review-comment">' + (r.comment || "") + "</p>" +
        "</div>"
      );
    }).join("");

    var localHtml = localReviews.map(function (entry) {
      var r = entry.review;
      return (
        '<div class="pd-review-item is-pending">' +
          '<div class="pd-review-head">' +
            '<span class="pd-review-name">' + (r.name || "عميل") + '<span class="pd-review-pending-badge">قيد المراجعة</span></span>' +
            (r.date ? '<span class="pd-review-date">' + r.date + "</span>" : "") +
          "</div>" +
          '<span class="pd-review-stars">' + starsHtml(r.rating || 0) + "</span>" +
          '<p class="pd-review-comment">' + (r.comment || "") + "</p>" +
          '<button type="button" class="pd-review-delete" data-index="' + entry.localIndex + '">حذف تقييمي</button>' +
        "</div>"
      );
    }).join("");

    if (officialReviews.length > 0) {
      var rating = computeRating(officialReviews);
      ratingWrap.hidden = false;
      document.getElementById("pdStars").textContent = starsHtml(rating.average);
      document.getElementById("pdRatingCount").textContent = "(" + rating.count + " تقييم)";

      body.innerHTML =
        '<div class="pd-reviews-summary">' +
          '<span class="pd-stars-lg">' + starsHtml(rating.average) + "</span>" +
          '<span class="pd-rating-avg">' + rating.average.toFixed(1) + "</span>" +
          '<span class="pd-rating-count">من ' + rating.count + " تقييم</span>" +
        "</div>" +
        '<div class="pd-reviews-list">' + localHtml + officialHtml + "</div>";
    } else {
      // مفيش تقييمات رسمية لسه، بس فيه تقييم/تقييمات محلية قيد المراجعة
      ratingWrap.hidden = false;
      document.getElementById("pdStars").textContent = starsHtml(0);
      document.getElementById("pdRatingCount").textContent = "(0 تقييم)";
      body.innerHTML =
        '<p class="pd-reviews-empty-sub" style="margin-bottom:16px;">تقييمك وصل لصاحب المتجر وهيظهر لباقي الزوار بعد المراجعة.</p>' +
        '<div class="pd-reviews-list">' + localHtml + "</div>";
    }

    setupReviewPagination(body);

    body.querySelectorAll(".pd-review-delete").forEach(function (btn) {
      btn.addEventListener("click", function () {
        removeLocalReview(product.id, parseInt(btn.dataset.index, 10));
        renderReviews(product);
      });
    });
  }

  // ------------------------------------------------------------------
  // فورم إضافة تقييم جديد
  // ------------------------------------------------------------------
  function initReviewForm(product) {
    var form = document.getElementById("reviewForm");
    if (!form) return;
    var note = document.getElementById("reviewFormNote");
    var starWrap = document.getElementById("starPicker");
    var starBtns = starWrap ? starWrap.querySelectorAll(".star-btn") : [];
    var selectedRating = 0;

    function paintStars(n) {
      starBtns.forEach(function (btn) {
        btn.classList.toggle("active", parseInt(btn.dataset.value, 10) <= n);
      });
    }

    starBtns.forEach(function (btn) {
      var value = parseInt(btn.dataset.value, 10);
      btn.addEventListener("click", function () {
        selectedRating = value;
        paintStars(selectedRating);
      });
      btn.addEventListener("mouseenter", function () { paintStars(value); });
    });
    if (starWrap) {
      starWrap.addEventListener("mouseleave", function () { paintStars(selectedRating); });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("revName").value.trim();
      var comment = document.getElementById("revComment").value.trim();

      if (!name || !comment || selectedRating === 0) {
        note.textContent = "من فضلك اكتب اسمك، اختر تقييمك بالنجوم، واكتب تعليقك.";
        return;
      }

      var reviewEntry = {
        name: name,
        rating: selectedRating,
        comment: comment,
        date: new Date().toISOString().slice(0, 10)
      };

      // 1) يتحفظ محليًا في متصفح العميل عشان يشوفه فورًا كل ما يفتح الصفحة
      saveLocalReview(product.id, reviewEntry);

      // 2) يتبعت لصاحب المتجر بالإيميل لمراجعته وإضافته رسميًا من لوحة التحكم
      var action = (typeof SITE_CONFIG !== "undefined" && SITE_CONFIG.reviewFormAction) || "";
      if (action) {
        var formData = new FormData();
        formData.append("product_id", product.id);
        formData.append("product_name", product.name);
        formData.append("name", name);
        formData.append("rating", String(selectedRating));
        formData.append("comment", comment);
        fetch(action, { method: "POST", headers: { Accept: "application/json" }, body: formData }).catch(function () {
          /* حتى لو فشل الإرسال، التقييم اتحفظ محليًا بالفعل وهيفضل ظاهر للعميل */
        });
      }

      form.reset();
      selectedRating = 0;
      paintStars(0);
      note.textContent = action
        ? "شكرًا لتقييمك! تقييمك ظاهر لك الآن، وهيتراجع قبل ما يظهر لباقي الزوار."
        : "شكرًا لتقييمك! تقييمك ظاهر لك الآن (وضع تجريبي — لتفعيل استقبال إشعار بالإيميل راجع دليل-لوحة-التحكم.txt).";
      showToast("تم استلام تقييمك");
      renderReviews(product);
    });
  }

  // ------------------------------------------------------------------
  // منتجات مشابهة
  // ------------------------------------------------------------------
  function relatedCardTemplate(product) {
    var priceHtml = product.oldPrice
      ? '<span class="price">' + money(product.price) + '</span> <span class="price-old">' + money(product.oldPrice) + "</span>"
      : '<span class="price">' + money(product.price) + "</span>";
    var badgeHtml = product.inStock === false
      ? '<span class="badge badge-out">غير متوفر</span>'
      : (product.badge ? '<span class="badge">' + product.badge + "</span>" : "");
    var href = "product.html?id=" + encodeURIComponent(product.id);

    return (
      '<article class="product-card' + (product.inStock === false ? " is-out" : "") + '">' +
        '<a href="' + href + '" class="product-thumb-link">' +
          '<div class="product-thumb">' +
            badgeHtml +
            (product.image ? '<img src="' + product.image + '" alt="' + product.name + '" loading="lazy" class="product-img">' : "") +
            '<div class="product-icon-fallback">' + safeIcon(product.icon, 56) + "</div>" +
          "</div>" +
        "</a>" +
        '<div class="product-info">' +
          '<div class="product-tags">' + productTagsHtml(product) + "</div>" +
          '<h3><a href="' + href + '" class="product-title-link">' + product.name + "</a></h3>" +
          '<p class="product-desc">' + (product.description || "") + "</p>" +
          '<div class="product-row">' +
            '<span class="price-wrap">' + priceHtml + "</span>" +
            '<button type="button" class="btn btn-small add-cart" data-id="' + product.id + '"' + (product.inStock === false ? " disabled" : "") + ">" +
              (product.inStock === false ? "غير متوفر" : "أضف للسلة") +
            "</button>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderRelated(product) {
    var section = document.getElementById("pdRelatedSection");
    var grid = document.getElementById("pdRelatedGrid");
    var all = typeof PRODUCTS !== "undefined" ? PRODUCTS : [];
    var related = all.filter(function (p) {
      return p.id !== product.id && (p.categories || []).some(function (c) {
        return (product.categories || []).indexOf(c) !== -1;
      });
    }).slice(0, 4);

    if (related.length === 0) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    grid.innerHTML = related.map(relatedCardTemplate).join("");

    grid.querySelectorAll(".product-img").forEach(function (img) {
      img.addEventListener("error", function () { this.style.display = "none"; });
    });
    grid.querySelectorAll(".add-cart").forEach(function (btn) {
      btn.addEventListener("click", function () { addToCart(btn.dataset.id, 1); });
    });
  }

  // ------------------------------------------------------------------
  // أدوات الشراء (الكمية، أضف للسلة، اشترِ الآن)
  // ------------------------------------------------------------------
  function updateQtyDisplay() {
    document.getElementById("pdQty").textContent = currentQty;
  }

  function initPurchaseControls(product) {
    currentQty = 1;
    updateQtyDisplay();

    var minusBtn = document.getElementById("pdQtyMinus");
    var plusBtn = document.getElementById("pdQtyPlus");
    minusBtn.addEventListener("click", function () {
      currentQty = Math.max(1, currentQty - 1);
      updateQtyDisplay();
    });
    plusBtn.addEventListener("click", function () {
      currentQty += 1;
      updateQtyDisplay();
    });

    var addBtn = document.getElementById("pdAddCart");
    var buyBtn = document.getElementById("pdBuyNow");
    var stickyBtn = document.getElementById("pdStickyAddCart");

    if (product.inStock === false) {
      [addBtn, buyBtn, stickyBtn].forEach(function (b) { b.setAttribute("disabled", "disabled"); });
      addBtn.textContent = "غير متوفر حاليًا";
      buyBtn.textContent = "غير متوفر حاليًا";
      stickyBtn.textContent = "غير متوفر حاليًا";
      return;
    }

    addBtn.addEventListener("click", function () { addToCart(product.id, currentQty); });
    stickyBtn.addEventListener("click", function () { addToCart(product.id, currentQty); });
    // "اشترِ الآن" بيستخدم نفس نظام السلة والتحقق عبر واتساب —
    // بيضيف المنتج للسلة الحالية ثم يفتح واتساب فورًا بنفس رسالة السلة.
    buyBtn.addEventListener("click", function () {
      startCheckout([{ id: product.id, qty: currentQty }]);
    });
  }

  // ------------------------------------------------------------------
  // تحميل المنتج وعرضه
  // ------------------------------------------------------------------
  function loadProduct() {
    var id = getUrlParam("id");
    var product = id ? findProduct(id) : null;

    document.getElementById("pdLoading").hidden = true;

    if (!product) {
      document.getElementById("pdNotFound").hidden = false;
      return;
    }

    currentProduct = product;

    document.getElementById("breadcrumb").hidden = false;
    document.getElementById("breadcrumbCurrent").textContent = product.name;
    document.title = product.name + " | خشبيكو";
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", (product.description || product.name) + " - خشبيكو");

    document.getElementById("pdTags").innerHTML = productTagsHtml(product);
    document.getElementById("pdName").textContent = product.name;
    document.getElementById("pdShortDesc").textContent = product.description || "";

    renderGallery(product);
    renderPriceRow(product);
    renderStock(product);
    renderSpecs(product);
    renderReviews(product);
    initReviewForm(product);
    renderRelated(product);
    initPurchaseControls(product);

    var stickyPrice = document.getElementById("pdStickyPrice");
    if (stickyPrice) stickyPrice.textContent = money(product.price);
    document.getElementById("pdStickyBar").hidden = false;

    document.getElementById("pdContent").hidden = false;
  }

  // ------------------------------------------------------------------
  // أحداث خاصة بالصفحة
  // ------------------------------------------------------------------
  function moveGallery(direction) {
    if (galleryImages.length < 2) return;
    var next = galleryIndex;
    for (var i = 0; i < galleryImages.length; i++) {
      next = (next + direction + galleryImages.length) % galleryImages.length;
      if (document.querySelector('.pd-thumb[data-index="' + next + '"]')) break;
    }
    setMainImage(next);
    revealActiveThumb(next);
  }

  function initPageEvents() {
    initMobileGallery();
    var prev = document.getElementById("pdStagePrev");
    var next = document.getElementById("pdStageNext");
    if (prev) prev.addEventListener("click", function () { moveGallery(1); });
    if (next) next.addEventListener("click", function () { moveGallery(-1); });
    var gallery = document.querySelector(".pd-gallery");
    if (gallery) gallery.addEventListener("keydown", function (event) {
      if (event.target.closest("video, iframe")) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        moveGallery(event.key === "ArrowRight" ? 1 : -1);
      }
    });
    var mainImageBtn = document.getElementById("pdMainImageBtn");
    if (mainImageBtn) mainImageBtn.addEventListener("click", openLightbox);

    var closeLightboxBtn = document.getElementById("closeLightbox");
    if (closeLightboxBtn) closeLightboxBtn.addEventListener("click", closeLightbox);
    var lightboxOverlay = document.getElementById("lightboxOverlay");
    if (lightboxOverlay) lightboxOverlay.addEventListener("click", closeLightbox);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLightbox();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initPageEvents();
    loadProduct();
  });
})();