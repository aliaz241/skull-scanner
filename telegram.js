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

    // Build the capture control group for a given mode.
    // getCanvas() must return a canvas that already holds the composited
    // video + overlay for the active mode (called at grab time).
    mountControls: function (containerId, getCanvas, caption) {
      var host = document.getElementById(containerId);
      if (!host) { host = document.body; }
      var group = document.createElement("div");
      group.className = "hk-cap-group";

      var photoBtn = document.createElement("button");
      photoBtn.className = "hk-btn hk-cap";
      photoBtn.textContent = "📷 عکس";

      var recBtn = document.createElement("button");
      recBtn.className = "hk-btn hk-cap";
      recBtn.textContent = "⏺ ضبط";

      var recorder = null, chunks = [];

      photoBtn.addEventListener("click", function () {
        try {
          var c = getCanvas();
          if (!c) { toast("فریم در دسترس نیست", false); return; }
          c.toBlob(function (b) {
            if (b) preview(b, false, caption);
            else toast("گرفتن عکس ناموفق بود", false);
          }, "image/jpeg", 0.9);
        } catch (e) { toast("گرفتن عکس ناموفق بود", false); }
      });

      recBtn.addEventListener("click", function () {
        if (recorder && recorder.state === "recording") {
          recorder.stop();
          return;
        }
        try {
          var c = getCanvas();
          if (!c || !c.captureStream) { toast("ضبط پشتیبانی نمی‌شود", false); return; }
          var stream = c.captureStream(24);
          chunks = [];
          recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
          recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
          recorder.onstop = function () {
            recBtn.textContent = "⏺ ضبط";
            recBtn.classList.remove("hk-rec-on");
            var blob = new Blob(chunks, { type: "video/webm" });
            if (blob.size) preview(blob, true, caption);
          };
          recorder.start();
          recBtn.textContent = "⏹ توقف";
          recBtn.classList.add("hk-rec-on");
        } catch (e) { toast("ضبط ناموفق بود", false); }
      });

      group.appendChild(photoBtn);
      group.appendChild(recBtn);
      host.appendChild(group);
      return group;
    }
  };
})();
