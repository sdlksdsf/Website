/* Tribal Restaurant — owner reservations dashboard */
(function () {
  "use strict";

  var CFG = window.TRIBAL_CONFIG || {};
  var KEY = CFG.SUPABASE_PUBLISHABLE_KEY;
  var URL_BASE = CFG.SUPABASE_URL;

  var gate = document.getElementById("gate");
  var dash = document.getElementById("dash");
  var gateForm = document.getElementById("gateForm");
  var pinInput = document.getElementById("pinInput");
  var gateErr = document.getElementById("gateErr");
  var listEl = document.getElementById("list");
  var loadErr = document.getElementById("loadErr");
  var updatedEl = document.getElementById("updated");
  var refreshBtn = document.getElementById("refreshBtn");

  var pin = sessionStorage.getItem("tribal_pin") || "";
  var rows = [];
  var filter = "today";

  /* ---------- helpers ---------- */

  function rpc(fn, body) {
    return fetch(URL_BASE + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: KEY,
        Authorization: "Bearer " + KEY
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var msg = (data && data.message) || "HTTP " + res.status;
          var e = new Error(msg);
          e.status = res.status;
          throw e;
        }
        return data;
      });
    });
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseISO(s) {
    var p = String(s).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function fmtDate(iso) {
    var d = parseISO(iso);
    return { day: d.getDate(), mon: MONTHS[d.getMonth()], dow: DAYS[d.getDay()] };
  }

  function fmtTime(t) {
    var p = String(t).split(":");
    var h = parseInt(p[0], 10);
    var m = p[1] || "00";
    var ap = h >= 12 ? "PM" : "AM";
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ":" + m + " " + ap;
  }

  function telHref(phone) {
    var d = String(phone).replace(/\D/g, "");
    if (d.indexOf("0092") === 0) d = d.slice(4);
    else if (d.indexOf("92") === 0 && d.length === 12) { /* already +92... */ }
    else if (d.charAt(0) === "0") d = "92" + d.slice(1);
    return "+" + d;
  }

  function ago(isoTs) {
    var diff = Math.floor((Date.now() - new Date(isoTs).getTime()) / 60000);
    if (diff < 1) return "just now";
    if (diff < 60) return diff + " min ago";
    var h = Math.floor(diff / 60);
    if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
    var d = Math.floor(h / 24);
    if (d < 30) return d + (d === 1 ? " day ago" : " days ago");
    return "";
  }

  /* ---------- data ---------- */

  function load() {
    loadErr.classList.remove("show");
    refreshBtn.classList.add("spinning");
    return rpc("reservations_view", { p: pin })
      .then(function (data) {
        rows = data || [];
        render();
        updatedEl.textContent = "Updated " + new Date().toLocaleTimeString();
      })
      .catch(function (err) {
        refreshBtn.classList.remove("spinning");
        if (String(err.message).indexOf("invalid pin") !== -1) {
          lock();
          return;
        }
        loadErr.textContent = "Couldn't load bookings (" + err.message + "). Pull refresh to retry.";
        loadErr.classList.add("show");
      })
      .then(function () { refreshBtn.classList.remove("spinning"); });
  }

  function setStatus(id, status) {
    return rpc("reservations_set_status", { p_id: id, p_status: status, p: pin })
      .then(load)
      .catch(function (err) {
        alert("Couldn't update: " + err.message);
      });
  }

  /* ---------- render ---------- */

  function counts() {
    var t = todayISO();
    var c = { today: 0, upcoming: 0, all: rows.length, neu: 0 };
    rows.forEach(function (r) {
      if (r.visit_date === t) c.today++;
      if (r.visit_date >= t) {
        c.upcoming++;
        if (r.status === "new") c.neu++;
      }
    });
    return c;
  }

  function render() {
    var t = todayISO();
    var c = counts();

    document.getElementById("statToday").textContent = c.today;
    document.getElementById("statUpcoming").textContent = c.upcoming;
    document.getElementById("statNew").textContent = c.neu;
    document.getElementById("cntToday").textContent = "(" + c.today + ")";
    document.getElementById("cntUpcoming").textContent = "(" + c.upcoming + ")";
    document.getElementById("cntAll").textContent = "(" + c.all + ")";

    var visible = rows.filter(function (r) {
      if (filter === "today") return r.visit_date === t;
      if (filter === "upcoming") return r.visit_date >= t;
      return true;
    });

    if (!visible.length) {
      var msg = filter === "today"
        ? ["No bookings for today.", "Walk-ins are always welcome — requests will show up here as they come in."]
        : filter === "upcoming"
        ? ["Nothing upcoming.", "New reservation requests will appear here automatically."]
        : ["No reservations yet.", "Send someone to the website's Reserve section to test it."];
      listEl.innerHTML = '<div class="empty"><b>' + msg[0] + "</b>" + msg[1] + "</div>";
      return;
    }

    var html = visible.map(function (r) {
      var d = fmtDate(r.visit_date);
      var notes = r.notes ? '<div class="res-notes"><b>Note:</b> ' + esc(r.notes) + "</div>" : "";
      var actions = "";
      if (r.status === "new") {
        actions =
          '<button class="mini-btn primary" data-act="confirmed" data-id="' + r.id + '">Confirm</button>' +
          '<button class="mini-btn danger" data-act="cancelled" data-id="' + r.id + '">Cancel</button>';
      } else if (r.status === "confirmed") {
        actions =
          '<button class="mini-btn" data-act="completed" data-id="' + r.id + '">Mark done</button>' +
          '<button class="mini-btn danger" data-act="cancelled" data-id="' + r.id + '">Cancel</button>';
      }
      var a = ago(r.created_at);
      return (
        '<article class="res ' + (r.status === "new" ? "is-new " : "") + (r.status === "cancelled" ? "is-cancelled" : "") + '">' +
          '<div class="date-chip"><b>' + d.day + "</b><span>" + d.mon + "</span><em>" + d.dow + "</em></div>" +
          '<div class="res-main">' +
            '<div class="res-line1">' +
              '<span class="res-time">' + fmtTime(r.visit_time) + "</span>" +
              '<span class="res-name">' + esc(r.name) + "</span>" +
              '<span class="res-guests">' + r.guests + (r.guests === 1 ? " guest" : " guests") + "</span>" +
            "</div>" +
            '<a class="res-phone" href="tel:' + telHref(r.phone) + '">' + esc(r.phone) + "</a>" +
            notes +
            (a ? '<div class="res-ago">Requested ' + a + "</div>" : "") +
          "</div>" +
          '<div class="res-side">' +
            '<span class="status ' + r.status + '">' + r.status + "</span>" +
            (actions ? '<div class="res-actions">' + actions + "</div>" : "") +
          "</div>" +
        "</article>"
      );
    }).join("");

    listEl.innerHTML = html;
  }

  /* ---------- events ---------- */

  listEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");
    var id = btn.getAttribute("data-id");
    if (act === "cancelled" && !confirm("Cancel this reservation?")) return;
    btn.disabled = true;
    setStatus(id, act);
  });

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (x) { x.classList.remove("active"); });
      tab.classList.add("active");
      filter = tab.getAttribute("data-filter");
      render();
    });
  });

  refreshBtn.addEventListener("click", load);

  document.getElementById("lockBtn").addEventListener("click", lock);

  function lock() {
    sessionStorage.removeItem("tribal_pin");
    pin = "";
    dash.classList.remove("show");
    gate.style.display = "grid";
    pinInput.value = "";
    pinInput.focus();
  }

  gateForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var val = pinInput.value.trim();
    if (!val) return;
    gateErr.classList.remove("show");
    pin = val;
    rpc("reservations_view", { p: pin })
      .then(function (data) {
        rows = data || [];
        sessionStorage.setItem("tribal_pin", pin);
        gate.style.display = "none";
        dash.classList.add("show");
        render();
        updatedEl.textContent = "Updated " + new Date().toLocaleTimeString();
      })
      .catch(function (err) {
        pin = "";
        gateErr.textContent = String(err.message).indexOf("invalid pin") !== -1
          ? "Wrong PIN — try again."
          : "Couldn't reach the server — check the connection.";
        gateErr.classList.add("show");
        pinInput.value = "";
        pinInput.focus();
      });
  });

  /* ---------- CSV export ---------- */

  document.getElementById("csvBtn").addEventListener("click", function () {
    if (!rows.length) return;
    var head = ["Date", "Time", "Name", "Phone", "Guests", "Status", "Notes"];
    var lines = [head.join(",")];
    rows.forEach(function (r) {
      var cells = [r.visit_date, r.visit_time, r.name, r.phone, r.guests, r.status, r.notes || ""];
      lines.push(cells.map(function (v) {
        return '"' + String(v).replace(/"/g, '""') + '"';
      }).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tribal-reservations-" + todayISO() + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });

  /* ---------- auto refresh every 60s while open ---------- */
  setInterval(function () {
    if (dash.classList.contains("show")) load();
  }, 60000);

  /* ---------- boot ---------- */
  if (pin) {
    rpc("reservations_view", { p: pin })
      .then(function (data) {
        rows = data || [];
        gate.style.display = "none";
        dash.classList.add("show");
        render();
        updatedEl.textContent = "Updated " + new Date().toLocaleTimeString();
      })
      .catch(function () { lock(); });
  } else {
    pinInput.focus();
  }
})();
