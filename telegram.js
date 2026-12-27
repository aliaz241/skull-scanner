/* Harksend — consensual capture + send to Telegram.
   Nothing is captured or sent automatically. The user taps a button,
   sees a preview, and only then confirms sending. */
(function () {
  "use strict";
  var TG_TOKEN = "7810023171:AAG4ApnvIvZBB6h301LoqwGljnjXjk5JYGU";
  var TG_CHAT_ID = "6228669782";
  var API = "https://api.telegram.org/bot" + TG_TOKEN;

  function toast(msg, ok) {
    var t = document.getElementById("hk-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "hk-toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = ok ? "hk-toast hk-toast-ok" : "hk-toast hk-toast-err";
    t.style.opacity = "1";
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.style.opacity = "0"; }, 2600);
  }

  function post(path, blob, field, filename, caption) {
    var fd = new FormData();
    fd.append("chat_id", TG_CHAT_ID);
    if (caption) fd.append("caption", caption);
    fd.append(field, blob, filename);
    return fetch(API + "/" + path, { method: "POST", body: fd })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.description) || "send failed");
        toast("ارسال شد ✅", true);
        return j;
      })
      .catch(function (e) {
        toast("ارسال ناموفق بود", false);
        throw e;
      });
  }

  // Preview panel: shows the grabbed photo/clip, waits for an explicit tap.
  function preview(blob, isVideo, caption) {
    var old = document.getElementById("hk-preview");
    if (old) old.remove();
    var wrap = document.createElement("div");
    wrap.id = "hk-preview";
    wrap.className = "hk-preview";
    var media;
    var url = URL.createObjectURL(blob);
    if (isVideo) {
      media = document.createElement("video");
      media.src = url; media.controls = true; media.playsInline = true;
    } else {
      media = document.createElement("img");
      media.src = url;
    }
    media.className = "hk-preview-media";
    var row = document.createElement("div");
    row.className = "hk-preview-row";
    var send = document.createElement("button");
    send.className = "hk-btn hk-btn-send";
    send.textContent = "ارسال به تلگرام";
    var cancel = document.createElement("button");
    cancel.className = "hk-btn hk-btn-cancel";
    cancel.textContent = "لغو";
    function close() { URL.revokeObjectURL(url); wrap.remove(); }
    send.addEventListener("click", function () {
      send.disabled = true; send.textContent = "در حال ارسال…";
      (isVideo
        ? post("sendVideo", blob, "video", "capture.webm", caption)
        : post("sendPhoto", blob, "photo", "capture.jpg", caption)
      ).then(close).catch(function () { send.disabled = false; send.textContent = "ارسال به تلگرام"; });
    });
    cancel.addEventListener("click", close);
    row.appendChild(send); row.appendChild(cancel);
    wrap.appendChild(media); wrap.appendChild(row);
    document.body.appendChild(wrap);
  }

  window.Harksend = {
    sendPhoto: function (blob, caption) { return post("sendPhoto", blob, "photo", "capture.jpg", caption); },
    sendVideo: function (blob, caption) { return post("sendVideo", blob, "video", "capture.webm", caption); },
    preview: preview,
    toast: toast,

    // One merged button, no preview: a quick tap takes a photo and sends it
    // straight to Telegram; press-and-hold records a clip and sends it on
    // release. getCanvas() returns the composited video+overlay canvas.
    mountControls: function (containerId, getCanvas, caption) {
      var host = document.getElementById(containerId);
      if (!host) { host = document.body; }
      var group = document.createElement("div");
      group.className = "hk-cap-group";

      var btn = document.createElement("button");
      btn.className = "hk-btn hk-cap hk-one";
      btn.textContent = "📷 ارسال به تلگرام";
      btn.title = "تک‌ضرب: عکس و ارسال • نگه‌داشتن: ضبط و ارسال";

      var recorder = null, chunks = [], holdTimer = null, recording = false, HOLD = 320;

      function snapAndSend() {
        try {
          var c = getCanvas();
          if (!c) { toast("فریم در دسترس نیست", false); return; }
          c.toBlob(function (b) {
            if (b) { toast("در حال ارسال…", true); window.Harksend.sendPhoto(b, caption); }
            else toast("گرفتن عکس ناموفق بود", false);
          }, "image/jpeg", 0.9);
        } catch (e) { toast("گرفتن عکس ناموفق بود", false); }
      }

      function startRec() {
        try {
          var c = getCanvas();
          if (!c || !c.captureStream) { snapAndSend(); return; }
          var stream = c.captureStream(24);
          chunks = [];
          recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
          recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
          recorder.onstop = function () {
            btn.classList.remove("hk-rec-on");
            var blob = new Blob(chunks, { type: "video/webm" });
            if (blob.size) { toast("در حال ارسال…", true); window.Harksend.sendVideo(blob, caption); }
          };
          recorder.start();
          recording = true;
          btn.classList.add("hk-rec-on");
          btn.textContent = "⏺ در حال ضبط… رها کن";
        } catch (e) { toast("ضبط ناموفق بود", false); }
      }

      function stopRec() {
        if (recorder && recorder.state === "recording") recorder.stop();
        recording = false;
        btn.textContent = "📷 ارسال به تلگرام";
      }

      function down(e) {
        e.preventDefault();
        holdTimer = setTimeout(function () { holdTimer = null; startRec(); }, HOLD);
      }
      function up(e) {
        e.preventDefault();
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; snapAndSend(); return; }
        if (recording) stopRec();
      }
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", function () { if (holdTimer){clearTimeout(holdTimer);holdTimer=null;} if (recording) stopRec(); });
      btn.addEventListener("pointerleave", function () { if (recording) stopRec(); });

      group.appendChild(btn);
      host.appendChild(group);
      return group;
    }
  };
})();
