/* ==========================================================================
   EXPORT.JS — Xuất ảnh PNG/JPG siêu nét 1x/2x/3x, 2 chế độ chụp & Copy Clipboard
   Tương thích tuyệt đối file:// với font Base64 (window.CHATSIM_FONT_EMBED_CSS)
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  var MAX_CANVAS_EDGE = 14000;
  var isExportBusy = false;
  var fontsLoadPromise = null;

  /**
   * Lazy-load libs/fonts_embed.js ở lần đầu bấm Xuất ảnh / Copy Clipboard (tương thích file://).
   * Dùng chung 1 Promise để tránh chèn trùng thẻ <script>; reset về null nếu lỗi để cho phép thử lại.
   */
  function ensureFontsEmbedded() {
    if (typeof window.CHATSIM_FONT_EMBED_CSS === 'string' && window.CHATSIM_FONT_EMBED_CSS.length > 0) {
      return Promise.resolve(window.CHATSIM_FONT_EMBED_CSS);
    }
    if (fontsLoadPromise) {
      return fontsLoadPromise;
    }

    fontsLoadPromise = new Promise(function (resolve) {
      var script = document.createElement('script');
      script.src = 'libs/fonts_embed.js';
      script.async = true;
      script.onload = function () {
        var css = typeof window.CHATSIM_FONT_EMBED_CSS === 'string' ? window.CHATSIM_FONT_EMBED_CSS : '';
        if (!css) {
          fontsLoadPromise = null;
        }
        resolve(css);
      };
      script.onerror = function () {
        fontsLoadPromise = null;
        if (script.parentNode) {
          script.parentNode.removeChild(script);
        }
        console.warn('[ChatSim] Không thể nạp libs/fonts_embed.js, tiếp tục xuất ảnh với font dự phòng.');
        resolve('');
      };
      document.head.appendChild(script);
    });

    return fontsLoadPromise;
  }

  /**
   * Chờ toàn bộ thẻ <img> bên trong vùng chụp hoàn tất tải (complete) và giải mã (decode).
   * Mọi lỗi giải mã được nuốt an toàn để ảnh hỏng không làm treo quá trình xuất ảnh.
   */
  function waitForImagesReady(rootEl) {
    if (!rootEl) return Promise.resolve();
    var imgs = rootEl.querySelectorAll('img');
    if (!imgs || imgs.length === 0) return Promise.resolve();

    var tasks = [];
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        tasks.push(
          new Promise(function (resolve) {
            var done = false;
            function finish() {
              if (done) return;
              done = true;
              if (typeof img.decode === 'function') {
                img.decode().catch(function () {}).then(resolve);
              } else {
                resolve();
              }
            }

            if (img.complete) {
              finish();
              return;
            }

            var timer = setTimeout(finish, 4000);
            function onDone() {
              clearTimeout(timer);
              img.removeEventListener('load', onDone);
              img.removeEventListener('error', onDone);
              finish();
            }
            img.addEventListener('load', onDone);
            img.addEventListener('error', onDone);
          })
        );
      })(imgs[i]);
    }

    return Promise.all(tasks);
  }

  function showToast(msg) {
    if (window.ChatSim && window.ChatSim.controls && window.ChatSim.controls.showToast) {
      window.ChatSim.controls.showToast(msg);
    }
  }

  function setLoadingVisible(visible, text) {
    var overlay = document.getElementById('export-loading-overlay');
    if (!overlay) return;
    var labelEl = document.getElementById('export-loading-text');
    if (labelEl && text) {
      labelEl.textContent = text;
    }
    overlay.classList.toggle('is-hidden', !visible);
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(resolve);
      });
    });
  }

  function buildSafeFilename(state, ext) {
    var rawName = state && state.header && state.header.name ? state.header.name : 'Chat_Simulator';
    var cleanName = String(rawName)
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Chat_Simulator';

    var osLabel = state && state.device && state.device.os === 'android' ? 'Android' : 'iOS';
    var rawTime = state && state.statusBar && state.statusBar.time ? state.statusBar.time : '00-00';
    var cleanTime = String(rawTime).trim().replace(/[^0-9]+/g, '-').replace(/^-+|-+$/g, '') || '00-00';
    var safeExt = ext === 'jpg' ? 'jpg' : 'png';

    return cleanName + '_' + osLabel + '_' + cleanTime + '.' + safeExt;
  }

  function resolveJpegBackground(state, screenEl) {
    if (screenEl) {
      var bgVar = getComputedStyle(screenEl).getPropertyValue('--phone-bg').trim();
      if (bgVar) return bgVar;
    }
    return state && state.theme && state.theme.mode === 'dark' ? '#000000' : '#FFFFFF';
  }

  /**
   * Chụp ảnh màn hình điện thoại theo 2 chế độ:
   * - mode === 'current': giữ đúng scrollTop hiện tại (dịch translateY khối tin nhắn bên trong để không mất vị trí cuộn qua SVG foreignObject).
   * - mode === 'full': tạm mở full chiều cao trọn bộ hội thoại, đồng bộ gradient, tự hạ pixelRatio nếu vượt giới hạn canvas.
   */
  function capturePhone(mode, opts) {
    if (isExportBusy) {
      return Promise.reject(new Error('Đang xử lý xuất ảnh trước đó, vui lòng chờ giây lát.'));
    }

    if (!window.htmlToImage || typeof window.htmlToImage.toPng !== 'function') {
      showToast('Không tìm thấy thư viện libs/html-to-image.js. Vui lòng kiểm tra thư mục libs/.');
      return Promise.reject(new Error('Missing window.htmlToImage'));
    }

    var store = window.ChatSim.store;
    var renderApi = window.ChatSim.render;
    var themesApi = window.ChatSim.themes;
    var state = store.get();
    var ui = store.getUI();

    var format = (opts && opts.format) || ui.exportFormat || 'png';
    var requestedRatio = Number((opts && opts.pixelRatio) || ui.exportScale || 2);
    if ([1, 2, 3].indexOf(requestedRatio) === -1) requestedRatio = 2;
    var returnBlob = Boolean(opts && opts.returnBlob);
    var isFullMode = mode === 'full';

    var screen = document.getElementById('phone-screen');
    var shell = document.getElementById('phone-device-shell');
    var zoomBox = document.getElementById('phone-zoom-box');
    var chatEl = document.getElementById('chat-messages');
    var innerEl = document.getElementById('chat-messages-inner');

    if (!screen || !chatEl) {
      return Promise.reject(new Error('Không tìm thấy khung điện thoại để chụp.'));
    }

    isExportBusy = true;
    setLoadingVisible(true, isFullMode ? 'Đang xuất ảnh trọn bộ...' : 'Đang xuất ảnh...');

    // 1. Lưu trạng thái ban đầu để khôi phục nguyên vẹn
    var prevSelectedId = ui.selectedMessageId;
    var prevScrollTop = chatEl.scrollTop;
    var prevChatOverflow = chatEl.style.overflow;
    var prevInnerTransform = innerEl ? innerEl.style.transform : '';
    var prevScreenHeight = screen.style.height;
    var prevScreenMinHeight = screen.style.minHeight;
    var prevWasAuto = screen.classList.contains('is-auto-height');
    var prevShellTransform = shell ? shell.style.transform : '';
    var prevZoomBoxW = zoomBox ? zoomBox.style.width : '';
    var prevZoomBoxH = zoomBox ? zoomBox.style.height : '';

    var useMockup = Boolean(state.device && state.device.showMockup && shell);
    var targetNode = useMockup ? shell : screen;

    // 2. Bỏ chọn highlight và gắn class .is-exporting
    if (prevSelectedId) {
      store.clearSelection();
    }
    screen.classList.add('is-exporting');
    if (shell) shell.classList.add('is-exporting');

    // Sau khi clearSelection() có thể vừa re-render chatEl -> lấy lại ref mới nhất
    chatEl = document.getElementById('chat-messages') || chatEl;
    innerEl = document.getElementById('chat-messages-inner') || innerEl;

    // 3. Tạm đưa tỷ lệ scale về 1:1 trước khi đo kích thước & tính Gradient
    if (shell) {
      shell.style.transform = 'none';
    }
    if (zoomBox) {
      zoomBox.style.width = '';
      zoomBox.style.height = '';
    }

    // 4. Chuẩn bị khung theo chế độ chụp
    var baseH = (state.device && state.device.height) || 844;
    if (isFullMode) {
      screen.classList.add('is-auto-height');
      screen.style.height = 'auto';
      screen.style.minHeight = baseH + 'px';
      chatEl.style.overflow = 'visible';
      chatEl.scrollTop = 0;
      if (innerEl) {
        innerEl.style.transform = '';
      }
    } else {
      // Giữ nguyên khung hiện tại & dịch nội dung tin nhắn lên đúng prevScrollTop
      screen.classList.remove('is-auto-height');
      screen.style.height = baseH + 'px';
      screen.style.minHeight = '';
      chatEl.style.overflow = 'hidden';
      chatEl.scrollTop = 0;
      if (innerEl && prevScrollTop > 0) {
        innerEl.style.transform = 'translateY(' + (-prevScrollTop) + 'px)';
      }
    }

    if (renderApi && typeof renderApi.syncTopChromeHeight === 'function') {
      renderApi.syncTopChromeHeight();
    }

    return Promise.all([
      ensureFontsEmbedded(),
      waitForImagesReady(targetNode),
      nextFrame()
    ])
      .then(function () {
        // 5. Đồng bộ tọa độ Screen-space Gradient ở tỷ lệ 1:1
        if (themesApi && typeof themesApi.updateGradientBubbles === 'function') {
          themesApi.updateGradientBubbles();
        }
        return nextFrame();
      })
      .then(function () {
        var targetW = targetNode.offsetWidth || ((state.device && state.device.width) || 390);
        var targetH = targetNode.offsetHeight || baseH;

        // Tự hạ pixelRatio an toàn nếu ảnh trọn bộ quá dài vượt giới hạn canvas trình duyệt
        var safeRatio = requestedRatio;
        var maxEdge = Math.max(targetW, targetH);
        if (maxEdge * safeRatio > MAX_CANVAS_EDGE) {
          var lowered = Math.max(1, Math.floor((MAX_CANVAS_EDGE / maxEdge) * 10) / 10);
          safeRatio = lowered < 1 ? 1 : lowered;
          showToast('Hội thoại rất dài — đã tự hạ độ nét xuống ' + safeRatio + 'x để tránh lỗi bộ nhớ ảnh.');
        }

        var fontCss = typeof window.CHATSIM_FONT_EMBED_CSS === 'string'
          ? window.CHATSIM_FONT_EMBED_CSS
          : '';

        var captureOpts = {
          cacheBust: false,
          pixelRatio: safeRatio,
          width: targetW,
          height: targetH,
          fontEmbedCSS: fontCss,
          skipFonts: !fontCss,
          style: {
            transform: 'none',
            margin: '0'
          }
        };

        if (!returnBlob && format === 'jpg') {
          captureOpts.quality = 0.92;
          captureOpts.backgroundColor = resolveJpegBackground(state, screen);
        }

        if (returnBlob) {
          return window.htmlToImage.toBlob(targetNode, captureOpts).then(function (blob) {
            return {
              blob: blob,
              width: Math.round(targetW * safeRatio),
              height: Math.round(targetH * safeRatio),
              pixelRatio: safeRatio
            };
          });
        }

        var fn = format === 'jpg' ? window.htmlToImage.toJpeg : window.htmlToImage.toPng;
        return fn(targetNode, captureOpts).then(function (dataUrl) {
          return {
            dataUrl: dataUrl,
            width: Math.round(targetW * safeRatio),
            height: Math.round(targetH * safeRatio),
            pixelRatio: safeRatio,
            format: format
          };
        });
      })
      .then(
        function (result) {
          restoreAfterExport();
          return result;
        },
        function (err) {
          restoreAfterExport();
          throw err;
        }
      );

    function restoreAfterExport() {
      screen.classList.remove('is-exporting');
      if (shell) shell.classList.remove('is-exporting');

      screen.classList.toggle('is-auto-height', prevWasAuto);
      screen.style.height = prevScreenHeight;
      screen.style.minHeight = prevScreenMinHeight;

      if (shell) shell.style.transform = prevShellTransform;
      if (zoomBox) {
        zoomBox.style.width = prevZoomBoxW;
        zoomBox.style.height = prevZoomBoxH;
      }

      if (innerEl) {
        innerEl.style.transform = prevInnerTransform;
      }
      if (chatEl) {
        chatEl.style.overflow = prevChatOverflow;
        chatEl.scrollTop = prevScrollTop;
      }

      if (renderApi && typeof renderApi.applyPreviewZoom === 'function') {
        renderApi.applyPreviewZoom(store.get());
      }
      if (renderApi && typeof renderApi.syncScrollSliderFromChat === 'function') {
        renderApi.syncScrollSliderFromChat();
      }
      if (themesApi && typeof themesApi.updateGradientBubbles === 'function') {
        requestAnimationFrame(function () {
          themesApi.updateGradientBubbles();
        });
      }

      setLoadingVisible(false);
      isExportBusy = false;
    }
  }

  function downloadImage(mode) {
    var store = window.ChatSim.store;
    var state = store.get();
    var ui = store.getUI();
    var format = ui.exportFormat === 'jpg' ? 'jpg' : 'png';

    return capturePhone(mode || 'current', {
      format: format,
      pixelRatio: ui.exportScale || 2,
      returnBlob: false
    })
      .then(function (res) {
        var fileName = buildSafeFilename(state, format);
        var link = document.createElement('a');
        link.href = res.dataUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('Đã xuất ' + fileName + ' (' + res.width + '×' + res.height + 'px)');
        return res;
      })
      .catch(function (err) {
        console.error('[ChatSim] Lỗi xuất ảnh:', err);
        showToast('Không thể xuất ảnh. Hãy kiểm tra lại ảnh ngoài (nếu có) hoặc thử lại.');
        return null;
      });
  }

  function copyImageToClipboard(mode) {
    var ui = window.ChatSim.store.getUI();

    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof window.ClipboardItem === 'undefined') {
      showToast('Trình duyệt đang chặn Copy ảnh trực tiếp (thường gặp trên file://). Hãy bấm "Chụp khung hiện tại" để tải PNG.');
      return Promise.resolve(false);
    }

    return capturePhone(mode || 'current', {
      format: 'png',
      pixelRatio: ui.exportScale || 2,
      returnBlob: true
    })
      .then(function (res) {
        if (!res || !res.blob) {
          throw new Error('Blob ảnh bị trống.');
        }
        var item = new window.ClipboardItem({ 'image/png': res.blob });
        return navigator.clipboard.write([item]).then(function () {
          showToast('Đã copy ảnh PNG (' + res.width + '×' + res.height + 'px) vào Clipboard!');
          return true;
        });
      })
      .catch(function (err) {
        console.warn('[ChatSim] Clipboard bị từ chối hoặc lỗi:', err);
        var isFileProto = window.location && window.location.protocol === 'file:';
        if (isFileProto) {
          showToast('Trình duyệt chặn Copy Clipboard khi mở thẳng file:// — hãy bấm Tải ảnh PNG hoặc mở qua máy chủ cục bộ.');
        } else {
          showToast('Không thể copy vào Clipboard (trình duyệt chưa cấp quyền). Hãy bấm Tải ảnh PNG.');
        }
        return false;
      });
  }

  window.ChatSim.exporter = {
    capturePhone: capturePhone,
    downloadImage: downloadImage,
    copyImageToClipboard: copyImageToClipboard,
    buildSafeFilename: buildSafeFilename
  };
})();
