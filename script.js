/* Tribal Restaurant — site behaviour */
(function () {
  "use strict";

  var CFG = window.TRIBAL_CONFIG || {};

  /* ---------- Header state ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("navToggle");
  var mainNav = document.getElementById("mainNav");
  navToggle.addEventListener("click", function () {
    var open = mainNav.classList.toggle("open");
    document.body.classList.toggle("nav-open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  mainNav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      mainNav.classList.remove("open");
      document.body.classList.remove("nav-open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });

  function closeNav() {
    mainNav.classList.remove("open");
    document.body.classList.remove("nav-open");
    navToggle.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", function (e) {
    if (!mainNav.classList.contains("open")) return;
    if (!mainNav.contains(e.target) && !navToggle.contains(e.target)) closeNav();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mainNav.classList.contains("open")) closeNav();
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 1080 && mainNav.classList.contains("open")) closeNav();
  });

  /* ---------- Map: tap to enable interaction (stops scroll-trapping) ---------- */
  var mapFrame = document.getElementById("mapFrame");
  var mapVeil = document.getElementById("mapVeil");
  if (mapVeil && mapFrame) {
    mapVeil.addEventListener("click", function () { mapFrame.classList.add("map-live"); });
  }

  /* ---------- Scroll reveal ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Open / closed badge (Asia/Karachi) ---------- */
  var badge = document.getElementById("openBadge");
  function updateBadge() {
    if (!badge) return;
    var now;
    try {
      var parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        weekday: "short"
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      now = { h: parseInt(map.hour, 10), m: parseInt(map.minute, 10), day: map.weekday };
    } catch (e) {
      var d = new Date();
      now = { h: d.getHours(), m: d.getMinutes(), day: "" };
    }
    var mins = now.h * 60 + now.m;
    var open = mins >= 600 && mins <= 1230; /* 10:00 – 20:30 */
    badge.classList.toggle("closed", !open);
    var span = badge.querySelector("span");
    if (open) {
      span.textContent = "Open now · until 8:30 PM today";
    } else if (mins < 600) {
      span.textContent = "Closed · opens at 10:00 AM today";
    } else {
      span.textContent = "Closed · opens at 10:00 AM tomorrow";
    }
  }
  updateBadge();
  setInterval(updateBadge, 60000);

  /* ---------- Lightbox (gallery + menu card) ---------- */
  var lightbox = document.getElementById("lightbox");
  var lbImg = document.getElementById("lbImg");
  var lbCaption = document.getElementById("lbCaption");
  var lbClose = document.getElementById("lbClose");

  function openLightbox(src, alt, caption) {
    lbImg.src = src;
    lbImg.alt = alt || "";
    lbCaption.textContent = caption || "";
    lightbox.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    lightbox.classList.remove("open");
    document.body.style.overflow = "";
  }

  document.querySelectorAll(".gallery-grid figure").forEach(function (fig) {
    fig.addEventListener("click", function () {
      var img = fig.querySelector("img");
      openLightbox(img.src, img.alt, fig.getAttribute("data-caption") || "");
    });
  });

  var openMenuCard = document.getElementById("openMenuCard");
  if (openMenuCard) {
    openMenuCard.addEventListener("click", function () {
      openLightbox("assets/menu-card.jpg", "Tribal Restaurant menu card", "The menu card as listed by the restaurant");
    });
  }

  lbClose.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", function (e) {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && lightbox.classList.contains("open")) closeLightbox();
  });

  /* ---------- Reservation form ---------- */
  var form = document.getElementById("bookingForm");
  var formWrap = document.getElementById("reserveForm");
  var formError = document.getElementById("formError");
  var formSuccess = document.getElementById("formSuccess");
  var submitBtn = document.getElementById("submitBtn");
  var dateInput = document.getElementById("bkDate");
  var timeSelect = document.getElementById("bkTime");

  /* Time slots: 10:00 – 20:00, every 30 min */
  (function fillTimes() {
    for (var h = 10; h <= 20; h++) {
      ["00", "30"].forEach(function (m) {
        if (h === 20 && m === "30") return;
        var label = (h > 12 ? h - 12 : h) + ":" + m + " " + (h >= 12 ? "PM" : "AM");
        var opt = document.createElement("option");
        opt.value = (h < 10 ? "0" : "") + h + ":" + m;
        opt.textContent = label;
        timeSelect.appendChild(opt);
      });
    }
  })();

  /* Date: today onwards */
  (function setDateBounds() {
    var today = new Date();
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var iso = today.getFullYear() + "-" + pad(today.getMonth() + 1) + "-" + pad(today.getDate());
    dateInput.min = iso;
    dateInput.value = iso;
  })();

  function showError(msg) {
    formError.textContent = msg;
    formError.classList.add("show");
  }
  function clearError() {
    formError.classList.remove("show");
  }

  function validate() {
    var name = document.getElementById("bkName");
    var phone = document.getElementById("bkPhone");
    [name, phone, dateInput, timeSelect].forEach(function (el) { el.classList.remove("invalid"); });

    if (name.value.trim().length < 2) {
      name.classList.add("invalid");
      showError("Please tell us your name.");
      name.focus();
      return false;
    }
    var digits = phone.value.replace(/\D/g, "");
    if (digits.length < 7) {
      phone.classList.add("invalid");
      showError("Please enter a phone number we can call you back on.");
      phone.focus();
      return false;
    }
    if (!dateInput.value) {
      dateInput.classList.add("invalid");
      showError("Please pick a date.");
      return false;
    }
    if (!timeSelect.value) {
      timeSelect.classList.add("invalid");
      showError("Please pick a time.");
      return false;
    }
    clearError();
    return true;
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate()) return;

      var name = document.getElementById("bkName").value.trim();
      var phone = document.getElementById("bkPhone").value.trim();
      var guests = parseInt(document.getElementById("bkGuests").value, 10);
      var occasion = document.getElementById("bkOccasion").value;
      var notes = document.getElementById("bkNotes").value.trim();
      var fullNotes = [occasion ? "Occasion: " + occasion : "", notes].filter(Boolean).join(" · ");

      var payload = {
        name: name,
        phone: phone,
        guests: guests,
        visit_date: dateInput.value,
        visit_time: timeSelect.value,
        notes: fullNotes || null
      };

      formWrap.classList.add("sending");
      submitBtn.disabled = true;

      fetch(CFG.SUPABASE_URL + "/rest/v1/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: CFG.SUPABASE_PUBLISHABLE_KEY,
          Authorization: "Bearer " + CFG.SUPABASE_PUBLISHABLE_KEY,
          Prefer: "return=minimal"
        },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error("request failed (" + res.status + ")");
          document.getElementById("successPhone").textContent = phone;
          document.getElementById("successRef").textContent =
            "Ref " + dateInput.value + " · " + timeSelect.value + " · " + guests +
            (guests === 1 ? " guest" : " guests");
          form.style.display = "none";
          formSuccess.classList.add("show");
          formWrap.classList.remove("sending");
        })
        .catch(function (err) {
          console.error(err);
          formWrap.classList.remove("sending");
          submitBtn.disabled = false;
          showError(
            "We couldn't send that just now — please call 0334 330 5555 and we'll book it over the phone."
          );
        });
    });
  }

  var againBtn = document.getElementById("againBtn");
  if (againBtn) {
    againBtn.addEventListener("click", function () {
      formSuccess.classList.remove("show");
      form.style.display = "";
      form.reset();
      submitBtn.disabled = false;
      clearError();
      setDateBounds();
    });
  }

  /* ---------- Footer year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
})();
