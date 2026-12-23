/* ==========================================================================
   THEMES.JS — 7 Theme Presets, áp dụng biến màu, Ảnh nền & Screen-space Gradient
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  // 7 Theme Presets chuẩn Mục 4 Pha 3 (mỗi preset hỗ trợ cả nền Sáng & Tối)
  var THEME_PRESETS = [
    {
      id: 'default_light',
      name: 'Mặc định Sáng',
      mode: 'light',
      previewBg: '#FFFFFF',
      previewBubble: '#0084FF',
      bubbleColorMode: 'solid',
      myBubbleColor: '#0084FF',
      myBubbleGradTop: '#00B2FF',
      myBubbleGradMid: '#0084FF',
      myBubbleGradBot: '#006AFF',
      accentColor: '#0084FF',
      palette: {
        light: {
          bg: '#FFFFFF',
          surface: '#FFFFFF',
          text: '#050505',
          textSecondary: '#65676B',
          otherBubbleBg: '#F0F0F0',
          otherBubbleText: '#050505',
          myTextColor: '#FFFFFF',
          inputPillHex: '#F0F2F5',
          border: 'rgba(0, 0, 0, 0.06)'
        },
        dark: {
          bg: '#000000',
          surface: '#000000',
          text: '#F5F5F5',
          textSecondary: '#A8A8B3',
          otherBubbleBg: '#303030',
          otherBubbleText: '#F5F5F5',
          myTextColor: '#FFFFFF',
          inputPillHex: '#262628',
          border: 'rgba(255, 255, 255, 0.09)'
        }
      }
    },
    {
      id: 'default_dark',
      name: 'Mặc định Tối',
      mode: 'dark',
      previewBg: '#000000',
      previewBubble: '#0084FF',
      bubbleColorMode: 'solid',
      myBubbleColor: '#0084FF',
      myBubbleGradTop: '#00B2FF',
      myBubbleGradMid: '#0084FF',
      myBubbleGradBot: '#006AFF',
      accentColor: '#0084FF',
      palette: {
        light: {
          bg: '#FFFFFF',
          surface: '#FFFFFF',
          text: '#050505',
          textSecondary: '#65676B',
          otherBubbleBg: '#F0F0F0',
          otherBubbleText: '#050505',
          myTextColor: '#FFFFFF',
          inputPillHex: '#F0F2F5',
          border: 'rgba(0, 0, 0, 0.06)'
        },
        dark: {
          bg: '#000000',
          surface: '#000000',
          text: '#F5F5F5',
          textSecondary: '#A8A8B3',
          otherBubbleBg: '#303030',
          otherBubbleText: '#F5F5F5',
          myTextColor: '#FFFFFF',
          inputPillHex: '#262628',
          border: 'rgba(255, 255, 255, 0.09)'
        }
      }
    },
    {
      id: 'love_pink_purple',
      name: 'Tình yêu (Hồng - Tím)',
      mode: 'light',
      previewBg: '#FFF0F6',
      previewBubble: 'linear-gradient(135deg, #FF5DA2, #7B42F6)',
      bubbleColorMode: 'gradient',
      myBubbleColor: '#E1306C',
      myBubbleGradTop: '#FF5DA2',
      myBubbleGradMid: '#C04DF2',
      myBubbleGradBot: '#7B42F6',
      accentColor: '#E1306C',
      palette: {
        light: {
          bg: '#FFF0F6',
          surface: '#FFF4F8',
          text: '#2B1020',
          textSecondary: '#86536C',
          otherBubbleBg: '#FDE2EE',
          otherBubbleText: '#2B1020',
          myTextColor: '#FFFFFF',
          inputPillHex: '#F9D6E6',
          border: 'rgba(225, 48, 108, 0.12)'
        },
        dark: {
          bg: '#1B0E17',
          surface: '#241320',
          text: '#FCEBF3',
          textSecondary: '#C49BB2',
          otherBubbleBg: '#3A2033',
          otherBubbleText: '#FCEBF3',
          myTextColor: '#FFFFFF',
          inputPillHex: '#331B2C',
          border: 'rgba(255, 93, 162, 0.16)'
        }
      }
    },
    {
      id: 'cat_orange_cream',
      name: 'Mèo Cam Kem',
      mode: 'light',
      previewBg: '#FFF9E8',
      previewBubble: 'linear-gradient(135deg, #D97706, #B45309)',
      bubbleColorMode: 'gradient',
      myBubbleColor: '#D97706',
      myBubbleGradTop: '#F59E0B',
      myBubbleGradMid: '#D97706',
      myBubbleGradBot: '#B45309',
      accentColor: '#D97706',
      palette: {
        light: {
          bg: '#FFF9E8',
          surface: '#FFFBEF',
          text: '#3A2510',
          textSecondary: '#8A6743',
          otherBubbleBg: '#FFFFFF',
          otherBubbleText: '#3A2510',
          myTextColor: '#FFFFFF',
          inputPillHex: '#F5E7C6',
          border: 'rgba(180, 83, 9, 0.12)'
        },
        dark: {
          bg: '#21180E',
          surface: '#2B1F12',
          text: '#FFF6E5',
          textSecondary: '#CBB28D',
          otherBubbleBg: '#3B2C1B',
          otherBubbleText: '#FFF6E5',
          myTextColor: '#FFFFFF',
          inputPillHex: '#352717',
          border: 'rgba(245, 158, 11, 0.18)'
        }
      }
    },
    {
      id: 'milk_tea_brown',
      name: 'Trà Sữa Nâu',
      mode: 'dark',
      previewBg: '#7C4A2D',
      previewBubble: '#C86D2D',
      bubbleColorMode: 'solid',
      myBubbleColor: '#C86D2D',
      myBubbleGradTop: '#E28743',
      myBubbleGradMid: '#C86D2D',
      myBubbleGradBot: '#A8551E',
      accentColor: '#F59E0B',
      palette: {
        light: {
          bg: '#F7ECE1',
          surface: '#FAF2EA',
          text: '#3B2214',
          textSecondary: '#7E5A44',
          otherBubbleBg: '#EAD5C2',
          otherBubbleText: '#3B2214',
          myTextColor: '#FFFFFF',
          inputPillHex: '#E5CEBA',
          border: 'rgba(124, 74, 45, 0.14)'
        },
        dark: {
          bg: '#7C4A2D',
          surface: '#6A3E24',
          text: '#FFFFFF',
          textSecondary: 'rgba(255, 255, 255, 0.80)',
          otherBubbleBg: '#472A18',
          otherBubbleText: '#FFFFFF',
          myTextColor: '#FFFFFF',
          inputPillHex: '#59341E',
          border: 'rgba(255, 255, 255, 0.14)'
        }
      }
    },
    {
      id: 'cosmic_purple',
      name: 'Tím Vũ Trụ',
      mode: 'dark',
      previewBg: '#120C1F',
      previewBubble: 'linear-gradient(135deg, #6D28D9, #2563EB)',
      bubbleColorMode: 'gradient',
      myBubbleColor: '#6D28D9',
      myBubbleGradTop: '#6D28D9',
      myBubbleGradMid: '#4F46E5',
      myBubbleGradBot: '#2563EB',
      accentColor: '#8B5CF6',
      palette: {
        light: {
          bg: '#F3EEFF',
          surface: '#F7F4FF',
          text: '#1E1338',
          textSecondary: '#65568E',
          otherBubbleBg: '#E4DAFF',
          otherBubbleText: '#1E1338',
          myTextColor: '#FFFFFF',
          inputPillHex: '#DFD4FC',
          border: 'rgba(109, 40, 217, 0.14)'
        },
        dark: {
          bg: '#120C1F',
          surface: '#171028',
          text: '#F3EEFF',
          textSecondary: '#A89AC9',
          otherBubbleBg: '#261C3D',
          otherBubbleText: '#F3EEFF',
          myTextColor: '#FFFFFF',
          inputPillHex: '#231A38',
          border: 'rgba(139, 92, 246, 0.18)'
        }
      }
    },
    {
      id: 'forest_green',
      name: 'Xanh Rừng',
      mode: 'dark',
      previewBg: '#0F241B',
      previewBubble: '#15803D',
      bubbleColorMode: 'solid',
      myBubbleColor: '#15803D',
      myBubbleGradTop: '#22C55E',
      myBubbleGradMid: '#15803D',
      myBubbleGradBot: '#166534',
      accentColor: '#22C55E',
      palette: {
        light: {
          bg: '#ECFDF5',
          surface: '#F2FEF8',
          text: '#0F2A1E',
          textSecondary: '#4B7462',
          otherBubbleBg: '#D1FAE5',
          otherBubbleText: '#0F2A1E',
          myTextColor: '#FFFFFF',
          inputPillHex: '#C7F2DD',
          border: 'rgba(21, 128, 61, 0.14)'
        },
        dark: {
          bg: '#0F241B',
          surface: '#122B20',
          text: '#ECFDF5',
          textSecondary: '#98BBA9',
          otherBubbleBg: '#1D3A2D',
          otherBubbleText: '#ECFDF5',
          myTextColor: '#FFFFFF',
          inputPillHex: '#1B362A',
          border: 'rgba(34, 197, 94, 0.16)'
        }
      }
    }
  ];

  function clampNum(val, min, max, fallback) {
    var n = Number(val);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function hexToRgbTuple(hex, fallbackTuple) {
    var raw = String(hex || '').trim();
    var m = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return fallbackTuple || '255, 255, 255';
    var h = m[1];
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    return r + ', ' + g + ', ' + b;
  }

  function hexToRgba(hex, alpha, fallbackRgba) {
    var a = clampNum(alpha, 0, 1, 1);
    var raw = String(hex || '').trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
      return 'rgba(' + hexToRgbTuple(raw) + ', ' + a + ')';
    }
    return fallbackRgba || raw || 'rgba(240, 240, 240, 1)';
  }

  function getPresetById(presetId) {
    for (var i = 0; i < THEME_PRESETS.length; i++) {
      if (THEME_PRESETS[i].id === presetId) return THEME_PRESETS[i];
    }
    return THEME_PRESETS[0];
  }

  function getPresets() {
    return THEME_PRESETS;
  }

  function resolvePalette(theme) {
    var mode = theme && theme.mode === 'dark' ? 'dark' : 'light';
    var lookupId = theme && theme.presetId;
    if (lookupId && lookupId.indexOf('custom_theme_') === 0 && window.ChatSim && window.ChatSim.store) {
      var ui = window.ChatSim.store.getUI();
      var found = ui && Array.isArray(ui.customThemes)
        ? ui.customThemes.find(function (c) { return c.id === lookupId; })
        : null;
      if (found && found.basePresetId) {
        lookupId = found.basePresetId;
      }
    }
    var preset = getPresetById(lookupId);
    var pal = preset && preset.palette ? preset.palette[mode] : null;
    if (pal) return pal;
    return THEME_PRESETS[0].palette[mode];
  }

  /**
   * Áp dụng toàn bộ hệ biến màu, lớp ảnh nền, lớp phủ, Full-bleed / barsSolid lên #phone-screen
   */
  function applyTheme(state, screenEl) {
    var screen = screenEl || document.getElementById('phone-screen');
    if (!screen || !state || !state.theme) return;

    var t = state.theme;
    var bb = state.bottomBar || {};
    var ov = t.customOverrides || {};
    var wp = t.wallpaper || {};
    var mode = t.mode === 'dark' ? 'dark' : 'light';
    var isDark = mode === 'dark';
    var pal = resolvePalette(t);

    var hasWallpaper = Boolean(wp.src && String(wp.src).trim());
    var isColoredTheme = t.presetId && t.presetId !== 'default_light' && t.presetId !== 'default_dark';

    screen.setAttribute('data-theme', mode);
    screen.classList.toggle('bars-solid', Boolean(t.barsSolid));
    screen.classList.toggle('has-wallpaper', hasWallpaper);
    screen.classList.toggle('has-colored-theme', Boolean(isColoredTheme));

    // Màu nền, bề mặt, chữ cơ bản theo preset + mode
    var phoneBg = pal.bg;
    var surfaceSolid = pal.surface;
    var surfaceRgb = hexToRgbTuple(surfaceSolid, isDark ? '0, 0, 0' : '255, 255, 255');
    var accentColor = t.accentColor || '#0084FF';
    var iconColor = ov.enabled && ov.separateIconColor && ov.iconColor ? ov.iconColor : accentColor;

    var myBubbleBg = t.myBubbleColor || accentColor;
    var myTextColor = ov.enabled && ov.myTextColor ? ov.myTextColor : (pal.myTextColor || '#FFFFFF');

    var otherBubbleBg = pal.otherBubbleBg;
    if (ov.enabled) {
      otherBubbleBg = hexToRgba(
        ov.otherBubbleBg || pal.otherBubbleBg,
        clampNum(ov.otherBubbleAlpha, 0.1, 1, 1),
        pal.otherBubbleBg
      );
    }

    var otherTextColor = ov.enabled && ov.otherTextColor ? ov.otherTextColor : pal.otherBubbleText;
    var systemTextColor =
      ov.enabled && ov.systemTextColor && String(ov.systemTextColor).trim()
        ? String(ov.systemTextColor).trim()
        : pal.textSecondary;

    var inputPillRgb = hexToRgbTuple(pal.inputPillHex, isDark ? '38, 38, 40' : '240, 242, 245');
    var inputBgAlpha = clampNum(bb.inputBgAlpha, 0.2, 1, 1);

    // Gán biến CSS chuẩn hóa trên #phone-screen
    screen.style.setProperty('--phone-bg', phoneBg);
    screen.style.setProperty('--phone-surface', surfaceSolid);
    screen.style.setProperty('--phone-surface-solid', surfaceSolid);
    screen.style.setProperty('--phone-surface-rgb', surfaceRgb);
    screen.style.setProperty('--phone-border', pal.border);
    screen.style.setProperty('--phone-text', pal.text);
    screen.style.setProperty('--phone-text-secondary', pal.textSecondary);
    screen.style.setProperty('--system-text-color', systemTextColor);

    screen.style.setProperty('--accent-color', accentColor);
    screen.style.setProperty('--phone-accent', accentColor);
    screen.style.setProperty('--icon-color', iconColor);

    screen.style.setProperty('--bubble-me-bg', myBubbleBg);
    screen.style.setProperty('--bubble-me-text', myTextColor);
    screen.style.setProperty('--bubble-other-bg', otherBubbleBg);
    screen.style.setProperty('--bubble-other-text', otherTextColor);

    screen.style.setProperty('--input-pill-rgb', inputPillRgb);
    screen.style.setProperty('--input-bg-alpha', String(inputBgAlpha));
    screen.style.setProperty('--input-pill-bg', 'rgba(' + inputPillRgb + ', ' + inputBgAlpha + ')');
    screen.style.setProperty('--home-indicator-color', isDark ? '#FFFFFF' : '#000000');

    // Cập nhật lớp Ảnh nền (.chat-wallpaper) và Lớp phủ (.chat-wallpaper-overlay)
    applyWallpaper(state, screen);
  }

  /**
   * Cập nhật nhanh riêng lớp ảnh nền & lớp phủ (dùng khi kéo slider để không vẽ lại toàn bộ khung chat).
   * Giữ nguyên cơ chế mở rộng mép chống hở viền trắng khi blur > 0.
   */
  function applyWallpaper(state, screenEl) {
    var screen = screenEl || document.getElementById('phone-screen');
    if (!screen || !state || !state.theme) return;

    var wp = state.theme.wallpaper || {};
    var hasWallpaper = Boolean(wp.src && String(wp.src).trim());
    screen.classList.toggle('has-wallpaper', hasWallpaper);

    var wpEl = screen.querySelector('.chat-wallpaper');
    var ovEl = screen.querySelector('.chat-wallpaper-overlay');

    if (wpEl) {
      if (hasWallpaper) {
        var safeUrl = String(wp.src).replace(/"/g, '\\"');
        var fitMode = wp.fitMode || 'cover';
        var blurPx = clampNum(wp.blur, 0, 10, 0);

        wpEl.style.display = 'block';
        wpEl.style.backgroundImage = 'url("' + safeUrl + '")';

        if (fitMode === 'tile') {
          var tileSize = clampNum(wp.tileSize, 40, 400, 160);
          wpEl.style.backgroundRepeat = 'repeat';
          wpEl.style.backgroundSize = tileSize + 'px auto';
          wpEl.style.backgroundPosition = 'top left';
        } else if (fitMode === 'free') {
          var posX = clampNum(wp.posX, 0, 100, 50);
          var posY = clampNum(wp.posY, 0, 100, 50);
          var zoom = clampNum(wp.zoom, 50, 250, 100);
          wpEl.style.backgroundRepeat = 'no-repeat';
          wpEl.style.backgroundSize = zoom + '% auto';
          wpEl.style.backgroundPosition = posX + '% ' + posY + '%';
        } else {
          wpEl.style.backgroundRepeat = 'no-repeat';
          wpEl.style.backgroundSize = 'cover';
          wpEl.style.backgroundPosition = 'center center';
        }

        if (blurPx > 0) {
          wpEl.style.filter = 'blur(' + blurPx + 'px)';
          wpEl.style.inset = '-' + Math.ceil(blurPx * 2 + 4) + 'px';
        } else {
          wpEl.style.filter = 'none';
          wpEl.style.inset = '0px';
        }
      } else {
        wpEl.style.display = 'none';
        wpEl.style.backgroundImage = 'none';
        wpEl.style.filter = 'none';
        wpEl.style.inset = '0px';
      }
    }

    if (ovEl) {
      var overlayOpacity = clampNum(wp.overlayOpacity, 0, 0.8, 0);
      if (overlayOpacity > 0) {
        ovEl.style.display = 'block';
        ovEl.style.backgroundColor = wp.overlayColor || '#000000';
        ovEl.style.opacity = String(overlayOpacity);
      } else {
        ovEl.style.display = 'none';
        ovEl.style.opacity = '0';
      }
    }
  }

  /**
   * Cập nhật nhanh độ đục ô nhập tin nhắn đáy (--input-bg-alpha / --input-pill-bg).
   */
  function applyInputBgAlpha(state, screenEl) {
    var screen = screenEl || document.getElementById('phone-screen');
    if (!screen || !state || !state.theme) return;
    var t = state.theme;
    var bb = state.bottomBar || {};
    var isDark = t.mode === 'dark';
    var pal = resolvePalette(t);
    var inputPillRgb = hexToRgbTuple(pal.inputPillHex, isDark ? '38, 38, 40' : '240, 242, 245');
    var inputBgAlpha = clampNum(bb.inputBgAlpha, 0.2, 1, 1);

    screen.style.setProperty('--input-pill-rgb', inputPillRgb);
    screen.style.setProperty('--input-bg-alpha', String(inputBgAlpha));
    screen.style.setProperty('--input-pill-bg', 'rgba(' + inputPillRgb + ', ' + inputBgAlpha + ')');
  }

  var hadGradientApplied = false;

  /**
   * Thuật toán Screen-space Gradient chuẩn xuất PNG (KHÔNG dùng background-attachment: fixed).
   * Thoát sớm khi không dùng gradient và tách riêng vòng Đọc / Ghi để tránh layout thrashing.
   */
  function updateGradientBubbles() {
    var screen = document.getElementById('phone-screen');
    if (!screen || !window.ChatSim || !window.ChatSim.state) return;

    var t = window.ChatSim.state.theme || {};
    if (t.bubbleColorMode !== 'gradient') {
      if (!hadGradientApplied) return;
      var oldBubbles = screen.querySelectorAll('.is-gradient-bubble');
      for (var i = 0; i < oldBubbles.length; i++) {
        var b = oldBubbles[i];
        b.classList.remove('is-gradient-bubble');
        b.style.backgroundImage = '';
        b.style.backgroundSize = '';
        b.style.backgroundPosition = '';
        b.style.backgroundRepeat = '';
      }
      hadGradientApplied = false;
      return;
    }

    var bubbles = screen.querySelectorAll('.msg-row.is-me .msg-bubble:not(.msg-emoji-only):not(.msg-unsent)');
    if (!bubbles || bubbles.length === 0) {
      hadGradientApplied = false;
      return;
    }

    // Vòng ĐỌC: gom toàn bộ getBoundingClientRect() trước khi ghi style
    var screenRect = screen.getBoundingClientRect();
    var screenOffsetH = screen.offsetHeight || 844;
    var scale = screenOffsetH > 0 && screenRect.height > 0 ? screenRect.height / screenOffsetH : 1;
    if (!scale || !isFinite(scale) || scale <= 0) {
      scale = 1;
    }

    var count = bubbles.length;
    var offsets = new Array(count);
    for (var r = 0; r < count; r++) {
      offsets[r] = (bubbles[r].getBoundingClientRect().top - screenRect.top) / scale;
    }

    // Vòng GHI: áp dụng style hàng loạt sau khi đã đo xong
    var topColor = t.myBubbleGradTop || '#00B2FF';
    var midColor = t.myBubbleGradMid || '#0084FF';
    var botColor = t.myBubbleGradBot || '#006AFF';
    var gradientCss =
      'linear-gradient(180deg, ' + topColor + ' 0%, ' + midColor + ' 50%, ' + botColor + ' 100%)';
    var bgSizeCss = '100% ' + screenOffsetH + 'px';

    for (var w = 0; w < count; w++) {
      var el = bubbles[w];
      el.classList.add('is-gradient-bubble');
      el.style.backgroundImage = gradientCss;
      el.style.backgroundSize = bgSizeCss;
      el.style.backgroundPosition = '0px ' + (-offsets[w]).toFixed(2) + 'px';
      el.style.backgroundRepeat = 'no-repeat';
    }
    hadGradientApplied = true;
  }

  window.ChatSim.themes = {
    getPresets: getPresets,
    getPresetById: getPresetById,
    applyTheme: applyTheme,
    applyWallpaper: applyWallpaper,
    applyInputBgAlpha: applyInputBgAlpha,
    updateGradientBubbles: updateGradientBubbles,
    hexToRgbTuple: hexToRgbTuple,
    hexToRgba: hexToRgba
  };
})();
