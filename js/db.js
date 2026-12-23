/* ==========================================================================
   DB.JS — Lưu trữ IndexedDB (debounce 800ms), Nén ảnh Canvas & Xuất/Nhập JSON
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  var DB_NAME = 'ChatSimulatorDB';
  var DB_VERSION = 1;
  var STORE_STATE = 'appState';
  var STORE_THEMES = 'customThemes';
  var LS_STATE_KEY = 'chatsim_fallback_state_v1';
  var LS_THEMES_KEY = 'chatsim_fallback_themes_v1';

  var dbInstance = null;
  var dbUnavailable = false;
  var saveTimer = null;
  var pendingState = null;
  var SAVE_DEBOUNCE_MS = 800;

  function openDB() {
    if (dbUnavailable) {
      return Promise.resolve(null);
    }
    if (dbInstance) {
      return Promise.resolve(dbInstance);
    }
    if (typeof window.indexedDB === 'undefined') {
      dbUnavailable = true;
      return Promise.resolve(null);
    }

    return new Promise(function (resolve) {
      try {
        var req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_STATE)) {
            db.createObjectStore(STORE_STATE);
          }
          if (!db.objectStoreNames.contains(STORE_THEMES)) {
            db.createObjectStore(STORE_THEMES);
          }
        };
        req.onsuccess = function (ev) {
          dbInstance = ev.target.result;
          dbInstance.onversionchange = function () {
            if (dbInstance) {
              dbInstance.close();
              dbInstance = null;
            }
          };
          resolve(dbInstance);
        };
        req.onerror = function () {
          dbUnavailable = true;
          resolve(null);
        };
        req.onblocked = function () {
          dbUnavailable = true;
          resolve(null);
        };
      } catch (err) {
        dbUnavailable = true;
        resolve(null);
      }
    });
  }

  function idbGet(storeName, key) {
    return openDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(storeName, 'readonly');
          var st = tx.objectStore(storeName);
          var req = st.get(key);
          req.onsuccess = function () {
            resolve(req.result !== undefined ? req.result : null);
          };
          req.onerror = function () {
            resolve(null);
          };
        } catch (err) {
          resolve(null);
        }
      });
    });
  }

  function idbPut(storeName, key, value) {
    return openDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(storeName, 'readwrite');
          var st = tx.objectStore(storeName);
          st.put(value, key);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            resolve(false);
          };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  function idbDelete(storeName, key) {
    return openDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(storeName, 'readwrite');
          var st = tx.objectStore(storeName);
          st.delete(key);
          tx.oncomplete = function () {
            resolve(true);
          };
          tx.onerror = function () {
            resolve(false);
          };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  function safeLsGet(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function safeLsSet(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (err) {
      return false;
    }
  }

  function safeLsRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  function loadAll() {
    return Promise.all([
      idbGet(STORE_STATE, 'current'),
      idbGet(STORE_THEMES, 'list')
    ]).then(function (results) {
      var savedState = results[0];
      var savedThemes = results[1];

      if (!savedState && dbUnavailable) {
        savedState = safeLsGet(LS_STATE_KEY);
      }
      if (!Array.isArray(savedThemes) && dbUnavailable) {
        var lsThemes = safeLsGet(LS_THEMES_KEY);
        savedThemes = Array.isArray(lsThemes) ? lsThemes : [];
      }

      return {
        state: savedState && typeof savedState === 'object' ? savedState : null,
        customThemes: Array.isArray(savedThemes) ? savedThemes : []
      };
    });
  }

  function saveStateNow(state) {
    if (!state || typeof state !== 'object') return Promise.resolve(false);
    var snapshot;
    try {
      snapshot = JSON.parse(JSON.stringify(state));
    } catch (err) {
      return Promise.resolve(false);
    }
    return idbPut(STORE_STATE, 'current', snapshot).then(function (ok) {
      if (!ok) {
        return safeLsSet(LS_STATE_KEY, snapshot);
      }
      return true;
    });
  }

  function scheduleSaveState(state) {
    pendingState = state;
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(function () {
      saveTimer = null;
      var toSave = pendingState;
      pendingState = null;
      if (toSave) {
        saveStateNow(toSave);
      }
    }, SAVE_DEBOUNCE_MS);
  }

  function flushPendingSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (pendingState) {
      var toSave = pendingState;
      pendingState = null;
      saveStateNow(toSave);
    }
  }

  // Tự động ghi ngay bản lưu đang chờ khi ẩn tab hoặc rời trang để không mất thao tác cuối
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        flushPendingSave();
      }
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushPendingSave);
    window.addEventListener('beforeunload', flushPendingSave);
  }

  function saveCustomThemes(list) {
    var safeList = Array.isArray(list) ? JSON.parse(JSON.stringify(list)) : [];
    return idbPut(STORE_THEMES, 'list', safeList).then(function (ok) {
      if (!ok) {
        return safeLsSet(LS_THEMES_KEY, safeList);
      }
      return true;
    });
  }

  function clearSavedState() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    pendingState = null;
    safeLsRemove(LS_STATE_KEY);
    return idbDelete(STORE_STATE, 'current');
  }

  function clearAllStorage() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    pendingState = null;
    safeLsRemove(LS_STATE_KEY);
    safeLsRemove(LS_THEMES_KEY);
    return Promise.all([
      idbDelete(STORE_STATE, 'current'),
      idbDelete(STORE_THEMES, 'list')
    ]);
  }

  /**
   * Nén & thu nhỏ ảnh bằng Canvas (45B):
   * - Kiểm tra cả MIME type lẫn đuôi file dự phòng trường hợp file.type rỗng.
   * - KHÔNG nén .gif động (trả về nguyên bản).
   * - Giữ kênh alpha (image/png) cho .png, .webp, .svg hoặc khi keepAlpha === true.
   * - Ảnh .jpg nén image/jpeg chất lượng 0.85, thu theo maxDim (300px avatar / 1200px ảnh tin & nền).
   */
  function compressImage(file, maxDim, keepAlpha) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('Không tìm thấy tệp hình ảnh.'));
        return;
      }

      var fileName = String(file.name || '');
      var mimeType = String(file.type || '').toLowerCase();
      var isImageExt = /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(fileName);
      if (mimeType && mimeType.indexOf('image/') !== 0 && !isImageExt) {
        reject(new Error('Tệp được chọn không phải hình ảnh hợp lệ.'));
        return;
      }
      if (!mimeType && !isImageExt) {
        reject(new Error('Tệp được chọn không phải hình ảnh hợp lệ.'));
        return;
      }

      var isGif = mimeType === 'image/gif' || /\.gif$/i.test(fileName);
      var hasAlphaFormat =
        Boolean(keepAlpha) ||
        mimeType === 'image/png' ||
        mimeType === 'image/webp' ||
        mimeType === 'image/svg+xml' ||
        /\.(png|webp|svg)$/i.test(fileName);

      var limit = Number(maxDim) > 0 ? Math.round(Number(maxDim)) : 1200;
      var reader = new FileReader();

      reader.onerror = function () {
        reject(new Error('Không thể đọc tệp hình ảnh.'));
      };

      reader.onload = function (ev) {
        var dataUrl = ev.target && ev.target.result ? String(ev.target.result) : '';
        if (!dataUrl) {
          reject(new Error('Dữ liệu hình ảnh bị trống.'));
          return;
        }

        // Tuyệt đối giữ nguyên ảnh GIF động (không đưa qua canvas)
        if (isGif) {
          if (/^data:(?:application\/octet-stream)?;base64,/i.test(dataUrl)) {
            dataUrl = dataUrl.replace(/^data:[^;]*;base64,/i, 'data:image/gif;base64,');
          }
          resolve(dataUrl);
          return;
        }

        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) {
            resolve(dataUrl);
            return;
          }

          var needsResize = w > limit || h > limit;

          // Nếu là PNG/WebP/SVG giữ alpha và kích thước đã nằm trong giới hạn -> giữ nguyên dataUrl gọn nhẹ
          if (hasAlphaFormat && !needsResize) {
            resolve(dataUrl);
            return;
          }

          var ratio = needsResize ? Math.min(limit / w, limit / h) : 1;
          var outW = Math.max(1, Math.round(w * ratio));
          var outH = Math.max(1, Math.round(h * ratio));

          var canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          var ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          if (!hasAlphaFormat) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, outW, outH);
          }
          ctx.drawImage(img, 0, 0, outW, outH);

          try {
            var outputUrl = hasAlphaFormat
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.85);
            resolve(outputUrl);
          } catch (err) {
            resolve(dataUrl);
          }
        };

        img.onerror = function () {
          resolve(dataUrl);
        };

        img.src = dataUrl;
      };

      reader.readAsDataURL(file);
    });
  }

  function sanitizeFilenamePart(str) {
    return String(str || 'ChatSim')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'ChatSim';
  }

  function exportProjectJson(state, customThemes) {
    var payload = {
      app: 'ChatSimulator',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: state,
      customThemes: Array.isArray(customThemes) ? customThemes : []
    };
    var jsonText = JSON.stringify(payload, null, 2);
    var blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);

    var namePart = sanitizeFilenamePart(state && state.header ? state.header.name : 'Du_An');
    var now = new Date();
    var datePart =
      now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');
    var fileName = 'ChatSim_' + namePart + '_' + datePart + '.json';

    var link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);

    return fileName;
  }

  function validateProjectJson(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      return { ok: false, error: 'Tệp JSON rỗng hoặc không đọc được.' };
    }

    var parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      return { ok: false, error: 'Tệp không đúng định dạng JSON hợp lệ.' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Cấu trúc tệp JSON không hợp lệ (cần đối tượng dự án).' };
    }

    // Hỗ trợ cả định dạng bọc { state, customThemes } lẫn định dạng state trực tiếp
    var candidateState =
      parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
    var candidateThemes = Array.isArray(parsed.customThemes) ? parsed.customThemes : null;

    var requiredSections = ['device', 'statusBar', 'header', 'theme', 'bottomBar'];
    for (var i = 0; i < requiredSections.length; i++) {
      var key = requiredSections[i];
      if (!candidateState[key] || typeof candidateState[key] !== 'object') {
        return {
          ok: false,
          error: 'Tệp JSON thiếu mục dữ liệu bắt buộc: "' + key + '".'
        };
      }
    }

    if (!Array.isArray(candidateState.messages)) {
      return { ok: false, error: 'Tệp JSON thiếu danh sách tin nhắn (messages).' };
    }

    var validTypes = [
      'text', 'image', 'sticker', 'voice', 'call',
      'unsent', 'timestamp', 'unread_divider', 'system_notice'
    ];
    for (var j = 0; j < candidateState.messages.length; j++) {
      var m = candidateState.messages[j];
      if (!m || typeof m !== 'object' || validTypes.indexOf(m.type) === -1) {
        return {
          ok: false,
          error: 'Tin nhắn thứ ' + (j + 1) + ' trong tệp JSON không đúng định dạng.'
        };
      }
    }

    return {
      ok: true,
      state: candidateState,
      customThemes: candidateThemes
    };
  }

  window.ChatSim.db = {
    loadAll: loadAll,
    saveStateNow: saveStateNow,
    scheduleSaveState: scheduleSaveState,
    flushPendingSave: flushPendingSave,
    saveCustomThemes: saveCustomThemes,
    clearSavedState: clearSavedState,
    clearAllStorage: clearAllStorage,
    compressImage: compressImage,
    exportProjectJson: exportProjectJson,
    validateProjectJson: validateProjectJson
  };
})();
