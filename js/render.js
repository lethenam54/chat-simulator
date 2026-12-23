/* ==========================================================================
   RENDER.JS — Kết xuất khung điện thoại, Status Bar, Header, gom nhóm & Zoom
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  var BREAK_TYPES = {
    timestamp: true,
    unread_divider: true,
    system_notice: true,
    sticker: true
  };

  var AVATAR_PALETTE = [
    'linear-gradient(135deg, #60a5fa, #2563eb)',
    'linear-gradient(135deg, #f472b6, #db2777)',
    'linear-gradient(135deg, #34d399, #059669)',
    'linear-gradient(135deg, #fbbf24, #d97706)',
    'linear-gradient(135deg, #a78bfa, #7c3aed)',
    'linear-gradient(135deg, #fb7185, #e11d48)'
  ];

  function clampNum(val, min, max, fallback) {
    var n = Number(val);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function getInitials(name) {
    var clean = String(name || '').trim();
    if (!clean) return '?';
    var parts = clean.split(/\s+/);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getAvatarBg(seed) {
    var str = String(seed || 'default');
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  }

  function buildAvatarTransformStyle(h) {
    var posX = clampNum(h.avatarPosX, 0, 100, 50);
    var posY = clampNum(h.avatarPosY, 0, 100, 50);
    var zoom = clampNum(h.avatarZoom, 100, 200, 100);
    return (
      'object-position:' + posX + '% ' + posY + '%;' +
      'transform-origin:' + posX + '% ' + posY + '%;' +
      'transform:scale(' + (zoom / 100).toFixed(3) + ');'
    );
  }

  function isBreakType(msg) {
    return !msg || Boolean(BREAK_TYPES[msg.type]);
  }

  function isBigEmojiMsg(msg) {
    if (!msg || msg.type !== 'text' || msg.disableBigEmoji) return false;
    var emojiApi = window.ChatSim && window.ChatSim.emoji;
    return Boolean(emojiApi && emojiApi.countPureEmojis(msg.text) > 0);
  }

  function isBubbleCornerType(msg) {
    if (!msg) return false;
    if (msg.type === 'text') return !isBigEmojiMsg(msg);
    return msg.type === 'voice' || msg.type === 'call' || msg.type === 'unsent';
  }

  /**
   * Sinh dải thanh sóng âm cố định (26 thanh) từ waveSeed (PRNG Mulberry32)
   * Đảm bảo render lại nhiều lần không bao giờ bị nhảy sóng.
   */
  function generateVoiceBars(seed, count) {
    var a = (Math.floor(Number(seed)) || 42819) >>> 0;
    var n = count || 26;
    var bars = [];
    for (var i = 0; i < n; i++) {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      var r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      var env = 0.45 + 0.55 * Math.sin(((i + 0.5) / n) * Math.PI);
      var hPct = Math.round(22 + (r * 0.78 + 0.22) * env * 78);
      bars.push(Math.min(100, Math.max(20, hPct)));
    }
    return bars;
  }

  /**
   * Tính toán 2 lớp gom nhóm chuẩn Messenger:
   * - Lượt người gửi (isTurnStart / isTurnEnd): tên đầu lượt & 1 avatar ở tin cuối lượt.
   * - Bo góc bong bóng (pos): timestamp, unread_divider, system_notice, sticker luôn ngắt cả cụm lẫn lượt;
   *   tin ảnh và Emoji phóng to tự ngắt bo góc với bong bóng có khung kề nó.
   * breakGroup === true ngắt cả lượt người gửi lẫn bo góc.
   */
  function computeGroups(messages) {
    var result = [];
    for (var i = 0; i < messages.length; i++) {
      var cur = messages[i];
      if (isBreakType(cur)) {
        result.push({
          msg: cur,
          pos: 'single',
          isTurnStart: true,
          isTurnEnd: true
        });
        continue;
      }

      var prev = i > 0 ? messages[i - 1] : null;
      var next = i < messages.length - 1 ? messages[i + 1] : null;

      var turnWithPrev =
        prev &&
        !isBreakType(prev) &&
        prev.senderId === cur.senderId &&
        !cur.breakGroup;

      var turnWithNext =
        next &&
        !isBreakType(next) &&
        next.senderId === cur.senderId &&
        !next.breakGroup;

      var curCorner = isBubbleCornerType(cur);
      var bubbleWithPrev = turnWithPrev && curCorner && isBubbleCornerType(prev);
      var bubbleWithNext = turnWithNext && curCorner && isBubbleCornerType(next);

      var pos = 'single';
      if (bubbleWithPrev && bubbleWithNext) {
        pos = 'middle';
      } else if (!bubbleWithPrev && bubbleWithNext) {
        pos = 'first';
      } else if (bubbleWithPrev && !bubbleWithNext) {
        pos = 'last';
      }

      result.push({
        msg: cur,
        pos: pos,
        isTurnStart: !turnWithPrev,
        isTurnEnd: !turnWithNext
      });
    }
    return result;
  }

  function resolveSenderProfile(state, senderId) {
    if (senderId === 'me') {
      return { name: 'Tôi', avatar: '', bg: AVATAR_PALETTE[0], isFallback: false };
    }

    if (state.header.chatType === 'direct') {
      return {
        name: state.header.name || 'Đối phương',
        avatar: state.header.avatar || '',
        bg: AVATAR_PALETTE[0],
        isFallback: false
      };
    }

    var found = state.participants.find(function (p) {
      return p.id === senderId;
    });

    if (found) {
      return {
        name: found.name || 'Thành viên',
        avatar: found.avatar || '',
        bg: getAvatarBg(found.id),
        isFallback: false
      };
    }

    // Dự phòng an toàn cho tin cũ nếu thành viên đã bị xóa
    return {
      name: 'Thành viên cũ',
      avatar: '',
      bg: 'linear-gradient(135deg, #94a3b8, #64748b)',
      isFallback: true
    };
  }

  /* ========================================================================
     BỘ ICON SVG STATUS BAR (iOS & Android)
     ======================================================================== */

  function renderIosLeftIconSvg(iconType) {
    if (iconType === 'moon') {
      return (
        '<span class="ios-left-icon" aria-hidden="true">' +
          '<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="currentColor">' +
            '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>' +
          '</svg>' +
        '</span>'
      );
    }
    if (iconType === 'gps') {
      return (
        '<span class="ios-left-icon" aria-hidden="true">' +
          '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">' +
            '<path d="M21 3 3 10.6l7.3 2.4 2.4 7.3L21 3z"/>' +
          '</svg>' +
        '</span>'
      );
    }
    if (iconType === 'work') {
      return (
        '<span class="ios-left-icon" aria-hidden="true">' +
          '<svg width="12" height="11" viewBox="0 0 24 22" fill="currentColor">' +
            '<path d="M9 2a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3V4a2 2 0 0 0-2-2H9zm0 2h6v2H9V4z"/>' +
          '</svg>' +
        '</span>'
      );
    }
    return '';
  }

  function renderAndroidNotifIconsSvg(icons) {
    if (!Array.isArray(icons) || icons.length === 0) return '';
    var map = {
      msg: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4a2 2 0 0 0-2 2v12l4-3h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/></svg>',
      alarm: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.4 1.5M5.2 4.5 3 6.8M18.8 4.5 21 6.8"/></svg>',
      app: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22a2.2 2.2 0 0 0 2.2-2.2h-4.4A2.2 2.2 0 0 0 12 22zm6.5-6V11a6.5 6.5 0 0 0-5-6.3V4a1.5 1.5 0 0 0-3 0v.7A6.5 6.5 0 0 0 5.5 11v5l-1.8 1.8v.9h16.6v-.9L18.5 16z"/></svg>',
      mail: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4.2-8 5-8-5V6.5l8 5 8-5v1.7z"/></svg>',
      music: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.6A3.5 3.5 0 1 0 14 17V7h5V3h-7z"/></svg>'
    };
    var out = '';
    var maxCount = Math.min(icons.length, 3);
    for (var i = 0; i < maxCount; i++) {
      var svg = map[icons[i]];
      if (svg) out += svg;
    }
    return out ? '<span class="android-notif-icons" aria-hidden="true">' + out + '</span>' : '';
  }

  function renderSignalSvg(simMode, lvl1, lvl2) {
    var l1 = clampNum(lvl1, 0, 4, 4);
    var l2 = clampNum(lvl2, 0, 4, 3);

    if (simMode === 'dual') {
      // 2 SIM kiểu iOS: 4 cột phía trên + 4 chấm nhỏ phía dưới
      var bars = [
        { x: 0.4, y: 5.5, h: 3.3 },
        { x: 4.5, y: 4.0, h: 4.8 },
        { x: 8.6, y: 2.2, h: 6.6 },
        { x: 12.7, y: 0.4, h: 8.4 }
      ];
      var svg = '<svg width="16.5" height="12" viewBox="0 0 16.5 12" fill="currentColor" aria-hidden="true">';
      for (var i = 0; i < 4; i++) {
        var bOp = i < l1 ? '1' : '0.26';
        var dOp = i < l2 ? '1' : '0.26';
        svg += '<rect x="' + bars[i].x + '" y="' + bars[i].y + '" width="2.9" height="' + bars[i].h + '" rx="0.8" opacity="' + bOp + '"></rect>';
        svg += '<circle cx="' + (bars[i].x + 1.45) + '" cy="10.8" r="1.05" opacity="' + dOp + '"></circle>';
      }
      svg += '</svg>';
      return svg;
    }

    // 1 SIM: 4 cột tăng dần
    var singleBars = [
      { x: 0.4, y: 7.2, h: 4.3 },
      { x: 4.5, y: 5.2, h: 6.3 },
      { x: 8.6, y: 2.8, h: 8.7 },
      { x: 12.7, y: 0.5, h: 11.0 }
    ];
    var out = '<svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true">';
    for (var j = 0; j < 4; j++) {
      var op = j < l1 ? '1' : '0.26';
      out += '<rect x="' + singleBars[j].x + '" y="' + singleBars[j].y + '" width="2.9" height="' + singleBars[j].h + '" rx="0.85" opacity="' + op + '"></rect>';
    }
    out += '</svg>';
    return out;
  }

  function renderWifiSvg(level) {
    var lv = clampNum(level, 1, 3, 3);
    var op3 = lv >= 3 ? '1' : '0.25';
    var op2 = lv >= 2 ? '1' : '0.25';
    var op1 = lv >= 1 ? '1' : '0.25';
    return (
      '<svg width="15.5" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true">' +
        '<path d="M1.3 4.2a9.8 9.8 0 0 1 13.4 0" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" opacity="' + op3 + '"/>' +
        '<path d="M3.8 6.8a6.2 6.2 0 0 1 8.4 0" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" opacity="' + op2 + '"/>' +
        '<circle cx="8" cy="10.1" r="1.45" fill="currentColor" opacity="' + op1 + '"/>' +
      '</svg>'
    );
  }

  function renderNetworkIndicatorHtml(sb) {
    var type = sb.networkType || 'wifi';
    if (type === 'airplane') {
      return (
        '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>' +
        '</svg>'
      );
    }
    if (type === 'wifi') {
      return renderWifiSvg(sb.wifiLevel);
    }
    if (type === '5g' || type === '4g' || type === 'lte' || type === '3g') {
      return '<span class="status-net-label">' + type.toUpperCase() + '</span>';
    }
    return '';
  }

  function renderMuteIconSvg(muteMode) {
    if (muteMode === 'silent') {
      return (
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M13.73 21a2 2 0 0 1-3.46 0M18.63 13A17.89 17.89 0 0 1 18 8a6 6 0 0 0-9.33-5"/>' +
          '<path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/>' +
          '<line x1="2" y1="2" x2="22" y2="22"/>' +
        '</svg>'
      );
    }
    if (muteMode === 'vibrate') {
      return (
        '<svg width="13.5" height="12" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect x="7.5" y="3" width="9" height="16" rx="2"/>' +
          '<path d="M4.2 7v8M1.5 9v4M19.8 7v8M22.5 9v4"/>' +
        '</svg>'
      );
    }
    if (muteMode === 'dnd_box') {
      return (
        '<svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
          '<rect x="2.5" y="2.5" width="15" height="15" rx="3.2"/>' +
          '<path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6"/>' +
        '</svg>'
      );
    }
    return '';
  }

  function renderBatteryHtml(sb) {
    var pct = Math.round(clampNum(sb.batteryLevel, 1, 100, 86));
    var styleMode = sb.batteryStyle || 'inside';
    var stateClasses = 'status-battery';

    // Ưu tiên màu: Đang sạc (Xanh lá) > Tiết kiệm pin (Vàng) > Pin yếu <= 20% (Đỏ)
    if (sb.batteryCharging) {
      stateClasses += ' is-charging';
    } else if (sb.batterySaver) {
      stateClasses += ' is-saver';
    } else if (pct <= 20) {
      stateClasses += ' is-low';
    }

    var boltHtml = sb.batteryCharging
      ? '<svg class="bat-bolt-icon" width="8.5" height="12" viewBox="0 0 12 18" fill="currentColor" aria-hidden="true">' +
          '<path d="M7.2 0.5 0.8 10.2h4.4L4.2 17.5 11.2 7.6H6.7L7.2 0.5z"/>' +
        '</svg>'
      : '';

    if (styleMode === 'inside') {
      return (
        '<span class="' + stateClasses + '" style="--bat-pct:' + pct + '%">' +
          '<span class="bat-icon-wrap">' +
            '<span class="bat-inside-body">' +
              '<span class="bat-inside-fill"></span>' +
              '<span class="bat-inside-text is-unfilled">' + pct + '</span>' +
              '<span class="bat-inside-text is-filled">' + pct + '</span>' +
            '</span>' +
            '<span class="status-battery-cap" aria-hidden="true"></span>' +
          '</span>' +
          boltHtml +
        '</span>'
      );
    }

    var outsidePct = styleMode === 'outside'
      ? '<span class="bat-pct-outside">' + pct + '%</span>'
      : '';

    return (
      '<span class="' + stateClasses + '" style="--bat-pct:' + pct + '%">' +
        outsidePct +
        '<span class="bat-icon-wrap">' +
          '<span class="bat-classic-body">' +
            '<span class="bat-classic-track"><span class="bat-classic-fill"></span></span>' +
          '</span>' +
          '<span class="status-battery-cap" aria-hidden="true"></span>' +
        '</span>' +
        boltHtml +
      '</span>'
    );
  }

  function renderStatusBarHtml(state, esc) {
    var sb = state.statusBar;
    var isIos = state.device.os !== 'android';
    var timeText = esc(sb.time || '21:26');

    // Cụm trái theo hệ điều hành
    var leftHtml = '';
    if (isIos) {
      var pill = sb.iosTimePill || 'none';
      if (pill === 'green' || pill === 'red') {
        leftHtml += '<span class="ios-time-pill pill-' + pill + '">' + timeText + '</span>';
      } else {
        leftHtml += '<span class="status-time-text">' + timeText + '</span>';
      }
      leftHtml += renderIosLeftIconSvg(sb.iosLeftIcon);
    } else {
      leftHtml += '<span class="status-time-text">' + timeText + '</span>';
      leftHtml += renderAndroidNotifIconsSvg(sb.androidNotifIcons);
    }

    // Cụm phải: Tiện ích + Sóng + Mạng + Pin
    var rightHtml = '';

    if (sb.showNetSpeed) {
      var speedVal = esc(String(sb.netSpeedValue || '0.0').trim() || '0.0');
      var speedUnit = sb.netSpeedUnit === 'KB/s' ? 'KB/s' : 'MB/s';
      rightHtml +=
        '<span class="status-net-speed" aria-hidden="true">' +
          '<span>' + speedVal + '</span>' +
          '<span>' + speedUnit + '</span>' +
        '</span>';
    }

    if (sb.showRotationLock) {
      rightHtml +=
        '<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M21 12a9 9 0 1 1-2.64-6.36"/>' +
          '<polyline points="21 3 21 9 15 9"/>' +
          '<rect x="9.2" y="11" width="5.6" height="4.8" rx="1"/>' +
          '<path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11"/>' +
        '</svg>';
    }

    if (sb.showVpn) {
      rightHtml += '<span class="status-vpn-tag">VPN</span>';
    }

    if (sb.showAlarm) {
      rightHtml +=
        '<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">' +
          '<circle cx="12" cy="13" r="7.5"/>' +
          '<path d="M12 9.5V13l2.4 1.6M5 4.2 2.8 6.4M19 4.2l2.2 2.2"/>' +
        '</svg>';
    }

    if (sb.muteMode && sb.muteMode !== 'none') {
      rightHtml += renderMuteIconSvg(sb.muteMode);
    }

    if (sb.showBluetooth) {
      rightHtml +=
        '<svg width="10" height="12" viewBox="0 0 16 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M4 6l8 8-4 4V2l4 4-8 8"/>' +
        '</svg>';
    }

    if (sb.networkType === 'airplane') {
      rightHtml += renderNetworkIndicatorHtml(sb);
    } else {
      rightHtml += renderSignalSvg(sb.simMode || 'dual', sb.signalLevel, sb.signalLevel2);
      rightHtml += renderNetworkIndicatorHtml(sb);
    }

    rightHtml += renderBatteryHtml(sb);

    return (
      '<div class="phone-status-bar">' +
        '<div class="status-left">' + leftHtml + '</div>' +
        '<div class="status-right">' + rightHtml + '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     HEADER ĐẦY ĐỦ (iOS & Android)
     ======================================================================== */

  function renderHeaderAvatarHtml(state, esc) {
    var h = state.header;
    var imgStyle = buildAvatarTransformStyle(h);
    var dot = h.avatarRing === 'online' ? '<span class="online-dot"></span>' : '';

    if (h.chatType === 'group') {
      var p1 = state.participants[0] || { name: 'A', avatar: '' };
      var p2 = state.participants[1] || { name: 'B', avatar: '' };
      var srcFront = h.avatar || p1.avatar || '';
      var srcBack = h.avatar2 || p2.avatar || '';

      var backInner = srcBack
        ? '<img class="avatar-clip-img" decoding="async" src="' + esc(srcBack) + '" style="' + imgStyle + '" alt="">'
        : '<span class="avatar-initials">' + esc(getInitials(p2.name)) + '</span>';

      var frontInner = srcFront
        ? '<img class="avatar-clip-img" decoding="async" src="' + esc(srcFront) + '" style="' + imgStyle + '" alt="">'
        : '<span class="avatar-initials">' + esc(getInitials(p1.name)) + '</span>';

      return (
        '<div class="header-avatar-group">' +
          '<div class="grp-av-slot grp-av-back"><div class="avatar-clip">' + backInner + '</div></div>' +
          '<div class="grp-av-slot grp-av-front"><div class="avatar-clip">' + frontInner + '</div></div>' +
          dot +
        '</div>'
      );
    }

    var wrapClass = 'header-avatar-wrap' + (h.avatarRing === 'story' ? ' has-story-ring' : '');
    var avatarInner = h.avatar
      ? '<img class="avatar-clip-img" decoding="async" src="' + esc(h.avatar) + '" style="' + imgStyle + '" alt="">'
      : '<span class="avatar-initials">' + esc(getInitials(h.name)) + '</span>';

    return (
      '<div class="' + wrapClass + '">' +
        '<div class="avatar-clip">' + avatarInner + '</div>' +
        dot +
      '</div>'
    );
  }

  function renderHeaderHtml(state, esc) {
    var h = state.header;
    var isIos = state.device.os !== 'android';

    // Nút Back: iOS (< nét dày bo đầu tròn + viên thuốc số chưa đọc) / Android (←)
    var backSvg = isIos
      ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<polyline points="15 18 9 12 15 6"></polyline>' +
        '</svg>'
      : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<line x1="19" y1="12" x2="5" y2="12"></line>' +
          '<polyline points="12 19 5 12 12 5"></polyline>' +
        '</svg>';

    var trimmedBadge = String(h.unreadBadge == null ? '' : h.unreadBadge).trim();
    var badgeHtml =
      isIos && trimmedBadge !== '' && trimmedBadge !== '0'
        ? '<span class="header-unread-badge">' + esc(trimmedBadge) + '</span>'
        : '';

    var nameSize = clampNum(h.nameFontSize, 14, 20, 16);
    var nameWeight = [500, 600, 700].indexOf(Number(h.nameFontWeight)) !== -1 ? Number(h.nameFontWeight) : 600;
    var statusSize = clampNum(h.statusFontSize, 10, 14, 12);

    var verifiedHtml = h.showVerified
      ? '<span class="header-badge-verified" aria-hidden="true">' +
          '<svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">' +
            '<path fill-rule="evenodd" clip-rule="evenodd" d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm3.8 6.8-4.4 4.7a.9.9 0 0 1-1.3.03L6.2 11.2a.9.9 0 1 1 1.24-1.3l1.28 1.22 3.76-4.02a.9.9 0 1 1 1.32 1.2z"/>' +
          '</svg>' +
        '</span>'
      : '';

    var mutedHtml = h.showMutedBell
      ? '<span class="header-badge-muted" aria-hidden="true">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M13.73 21a2 2 0 0 1-3.46 0M18.63 13A17.89 17.89 0 0 1 18 8a6 6 0 0 0-9.33-5"/>' +
            '<path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/>' +
            '<line x1="2" y1="2" x2="22" y2="22"/>' +
          '</svg>' +
        '</span>'
      : '';

    var trimmedStatus = String(h.statusText || '').trim();
    var statusLine = trimmedStatus
      ? '<div class="header-status" style="font-size:' + statusSize + 'px">' + esc(trimmedStatus) + '</div>'
      : '';

    var e2eeLine = h.showE2EE
      ? '<div class="header-e2ee">' +
          '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
            '<path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-3a2 2 0 1 1 4 0v3h-4V7z"/>' +
          '</svg>' +
          '<span>Được mã hóa đầu cuối</span>' +
        '</div>'
      : '';

    // Cụm nút phải: Gọi, Video (bo góc mềm, ống kính hình thang bo nhẹ tách khe mảnh), nút i (vòng tròn đặc chữ i rỗng)
    var actionsHtml = '';

    if (h.showCallBtn) {
      actionsHtml +=
        '<span class="header-action-item" aria-hidden="true">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">' +
            '<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.24.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/>' +
          '</svg>' +
        '</span>';
    }

    if (h.showVideoBtn) {
      var videoDot = h.videoOnlineDot ? '<span class="video-online-dot"></span>' : '';
      actionsHtml +=
        '<span class="header-action-item" aria-hidden="true">' +
          '<svg width="23" height="20" viewBox="0 0 26 20" fill="currentColor">' +
            '<rect x="1.5" y="3" width="15" height="14" rx="3.8"></rect>' +
            '<path d="M18.4 7.75c0-.62.36-1.18.92-1.44l3.55-1.66c.96-.45 2.08.25 2.08 1.32v8.06c0 1.07-1.12 1.77-2.08 1.32l-3.55-1.66a1.58 1.58 0 0 1-.92-1.44v-4.5z"/>' +
          '</svg>' +
          videoDot +
        '</span>';
    }

    if (h.showInfoBtn) {
      actionsHtml +=
        '<button type="button" class="header-action-item header-info-btn" data-open-tab="header" title="Chỉnh sửa Header (Tab 3)" aria-label="Mở cài đặt Header">' +
          '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
            '<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4.4a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7zm-1.15 4.55a1.15 1.15 0 0 1 2.3 0v5.7a1.15 1.15 0 0 1-2.3 0v-5.7z"/>' +
          '</svg>' +
        '</button>';
    }

    return (
      '<header class="phone-header">' +
        '<div class="header-left">' +
          '<div class="header-back">' + backSvg + badgeHtml + '</div>' +
          renderHeaderAvatarHtml(state, esc) +
          '<div class="header-info">' +
            '<div class="header-name-row">' +
              '<div class="header-name" style="font-size:' + nameSize + 'px;font-weight:' + nameWeight + '">' + esc(h.name || 'Hội thoại') + '</div>' +
              verifiedHtml +
              mutedHtml +
            '</div>' +
            statusLine +
            e2eeLine +
          '</div>' +
        '</div>' +
        (actionsHtml ? '<div class="header-actions">' + actionsHtml + '</div>' : '') +
      '</header>'
    );
  }

  /* ========================================================================
     LUỒNG TIN NHẮN ĐẦY ĐỦ PHA 4 (9 LOẠI TIN, REPLY, REACTION, ĐÃ XEM & GIAO HÀNG)
     ======================================================================== */

  function renderForwardArrowBtnHtml() {
    return (
      '<span class="msg-forward-btn" aria-hidden="true">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">' +
          '<path d="M14 5v4.06C8.61 9.57 4.74 13.48 3.5 19c2.44-3.16 5.95-4.7 10.5-4.7V18.5l7-6.75L14 5z"/>' +
        '</svg>' +
      '</span>'
    );
  }

  function renderForwardedLabelHtml() {
    return (
      '<div class="msg-forwarded-label">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path d="M14 5v4.06C8.61 9.57 4.74 13.48 3.5 19c2.44-3.16 5.95-4.7 10.5-4.7V18.5l7-6.75L14 5z"/>' +
        '</svg>' +
        '<span>Đã chuyển tiếp</span>' +
      '</div>'
    );
  }

  function renderReplyQuoteHtml(replyTo, state, esc) {
    if (!replyTo || typeof replyTo !== 'object') return '';
    var emojiApi = window.ChatSim.emoji;
    var label = String(replyTo.label || '').trim() || 'Đã trả lời tin nhắn';
    var text = String(replyTo.text || '').trim();
    var thumbSrc = String(replyTo.thumbSrc || '').trim();
    var isStory = replyTo.mode === 'story';
    if (!text && !thumbSrc && !label) return '';

    var labelHtml =
      '<div class="msg-reply-label">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/>' +
        '</svg>' +
        '<span>' + esc(label) + '</span>' +
      '</div>';

    var quoteBody = '';
    if (thumbSrc) {
      var thumbClass = isStory ? 'msg-reply-thumb is-story' : 'msg-reply-thumb';
      quoteBody += '<img class="' + thumbClass + '" decoding="async" src="' + esc(thumbSrc) + '" alt="">';
    }
    if (text) {
      var formattedQuote = emojiApi.formatMessageHtml(text, state.emojiStyle, state.device.os);
      quoteBody += '<div class="msg-reply-text">' + formattedQuote + '</div>';
    }

    var quoteWrapClass = 'msg-reply-quote' + (thumbSrc && !text ? ' is-thumb-only' : '') + (isStory ? ' is-story-quote' : '');

    return (
      '<div class="msg-reply-wrap">' +
        labelHtml +
        (quoteBody ? '<div class="' + quoteWrapClass + '">' + quoteBody + '</div>' : '') +
      '</div>'
    );
  }

  function renderImageContentHtml(msg, esc) {
    var imgs = Array.isArray(msg.images) ? msg.images.filter(Boolean).slice(0, 6) : [];
    var count = imgs.length;
    if (count === 0) {
      return '<div class="msg-bubble">[Chưa có ảnh]</div>';
    }
    var extraCount = Math.max(0, Math.floor(Number(msg.extraCount) || 0));

    if (count === 1) {
      var singleOverlay = extraCount > 0
        ? '<span class="msg-img-extra-overlay">+' + extraCount + '</span>'
        : '';
      return (
        '<div class="msg-media-single">' +
          '<img class="msg-single-img" decoding="async" src="' + esc(imgs[0]) + '" alt="">' +
          singleOverlay +
        '</div>'
      );
    }

    var tilesHtml = '';
    for (var i = 0; i < count; i++) {
      var isLast = i === count - 1;
      var overlay = isLast && extraCount > 0
        ? '<span class="msg-img-extra-overlay">+' + extraCount + '</span>'
        : '';
      tilesHtml +=
        '<div class="msg-album-tile">' +
          '<img decoding="async" src="' + esc(imgs[i]) + '" alt="">' +
          overlay +
        '</div>';
    }

    return '<div class="msg-album-grid count-' + count + '">' + tilesHtml + '</div>';
  }

  function renderStickerContentHtml(msg, esc) {
    var size = clampNum(msg.size, 80, 180, 125);
    return (
      '<div class="msg-sticker-wrap">' +
        '<img class="msg-sticker-img" decoding="async" src="' + esc(msg.src) + '" style="width:' + size + 'px;max-height:' + size + 'px" alt="Sticker">' +
      '</div>'
    );
  }

  function renderVoiceContentHtml(msg, esc) {
    var bars = generateVoiceBars(msg.waveSeed, 26);
    var barsHtml = '';
    for (var i = 0; i < bars.length; i++) {
      barsHtml += '<span class="voice-bar" style="height:' + bars[i] + '%"></span>';
    }
    var dur = esc(msg.duration || '0:14');
    return (
      '<div class="msg-bubble msg-voice">' +
        '<span class="voice-play-btn" aria-hidden="true">' +
          '<svg width="11" height="12" viewBox="0 0 12 14" fill="currentColor">' +
            '<path d="M1.5 1.4c0-.78.85-1.25 1.51-.84l8.1 5.04c.62.39.62 1.29 0 1.68l-8.1 5.04c-.66.41-1.51-.06-1.51-.84V1.4z"/>' +
          '</svg>' +
        '</span>' +
        '<span class="voice-waveform" aria-hidden="true">' + barsHtml + '</span>' +
        '<span class="voice-duration">' + dur + '</span>' +
      '</div>'
    );
  }

  function renderCallContentHtml(msg, esc) {
    var isVideo = msg.callType === 'video';
    var status = msg.callStatus || 'ended';
    var isMissed = status === 'missed';
    var isCancelled = status === 'cancelled';

    var title = '';
    if (isMissed) {
      title = isVideo ? 'Cuộc gọi video nhỡ' : 'Cuộc gọi thoại nhỡ';
    } else if (isCancelled) {
      title = isVideo ? 'Cuộc gọi video đã hủy' : 'Cuộc gọi đã hủy';
    } else {
      title = isVideo ? 'Cuộc gọi video' : 'Cuộc gọi thoại';
    }

    var subText = String(msg.durationText || '').trim();
    if (!subText) {
      subText = isMissed || isCancelled ? 'Nhấn để gọi lại' : 'Đã kết thúc';
    }

    var iconSvg = isVideo
      ? '<svg width="17" height="17" viewBox="0 0 26 20" fill="currentColor" aria-hidden="true">' +
          '<rect x="1.5" y="3" width="15" height="14" rx="3.4"></rect>' +
          '<path d="M18.4 7.75c0-.62.36-1.18.92-1.44l3.55-1.66c.96-.45 2.08.25 2.08 1.32v8.06c0 1.07-1.12 1.77-2.08 1.32l-3.55-1.66a1.58 1.58 0 0 1-.92-1.44v-4.5z"/>' +
        '</svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
          '<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.24.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/>' +
        '</svg>';

    var badgeClass = 'call-icon-circle' + (isMissed ? ' is-missed' : '');
    var callbackHtml = msg.showCallbackBtn
      ? '<div class="call-callback-btn">GỌI LẠI</div>'
      : '';

    return (
      '<div class="msg-bubble msg-call' + (isMissed ? ' is-missed-call' : '') + '">' +
        '<div class="call-top-row">' +
          '<span class="' + badgeClass + '">' + iconSvg + '</span>' +
          '<div class="call-meta">' +
            '<div class="call-title">' + esc(title) + '</div>' +
            '<div class="call-sub">' + esc(subText) + '</div>' +
          '</div>' +
        '</div>' +
        callbackHtml +
      '</div>'
    );
  }

  function renderReactionPillHtml(reaction, state) {
    if (!reaction) return '';
    var emojiHtml = window.ChatSim.emoji.formatMessageHtml(
      reaction,
      state.emojiStyle,
      state.device.os
    );
    return '<span class="msg-reaction-pill" aria-hidden="true">' + emojiHtml + '</span>';
  }

  function renderSeenByRowHtml(msg, state, esc, directAvatarStyle) {
    if (!Array.isArray(msg.seenBy) || msg.seenBy.length === 0) return '';
    var isGroup = state.header.chatType === 'group';
    var seenIds = [];
    for (var i = 0; i < msg.seenBy.length; i++) {
      var id = msg.seenBy[i];
      if (id && seenIds.indexOf(id) === -1) {
        seenIds.push(id);
      }
    }
    if (seenIds.length === 0) return '';

    var itemsHtml = '';
    if (!isGroup) {
      var h = state.header;
      var inner = h.avatar
        ? '<img class="avatar-clip-img" decoding="async" src="' + esc(h.avatar) + '" style="' + directAvatarStyle + '" alt="">'
        : '<span class="seen-initials">' + esc(getInitials(h.name)) + '</span>';
      itemsHtml = '<span class="msg-seen-avatar" title="Đã xem">' + inner + '</span>';
    } else {
      for (var j = 0; j < seenIds.length; j++) {
        var prof = resolveSenderProfile(state, seenIds[j]);
        var gInner = prof.avatar
          ? '<img class="avatar-clip-img" decoding="async" src="' + esc(prof.avatar) + '" alt="">'
          : '<span class="seen-initials">' + esc(prof.isFallback ? '?' : getInitials(prof.name)) + '</span>';
        itemsHtml +=
          '<span class="msg-seen-avatar" style="background:' + prof.bg + '" title="' + esc(prof.name) + ' đã xem">' +
            gInner +
          '</span>';
      }
    }

    return '<div class="msg-seen-row">' + itemsHtml + '</div>';
  }

  function renderDeliveryStatusHtml(state) {
    var status = state.deliveryStatus || 'none';
    if (status === 'none') return '';
    var style = state.deliveryStyle === 'icon' ? 'icon' : 'text';
    var isFailed = status === 'failed';

    if (style === 'icon') {
      var iconSvg = '';
      if (status === 'sending') {
        iconSvg =
          '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
            '<circle cx="8" cy="8" r="6"/>' +
          '</svg>';
      } else if (status === 'sent') {
        iconSvg =
          '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="8" cy="8" r="6.2"/>' +
            '<polyline points="5.2 8.2 7.1 10.1 10.9 6.2"/>' +
          '</svg>';
      } else if (status === 'delivered') {
        iconSvg =
          '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
            '<path fill-rule="evenodd" clip-rule="evenodd" d="M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2zm3.42 5.18a.75.75 0 0 0-1.08-1.04L7.1 8.68 5.66 7.26a.75.75 0 1 0-1.05 1.07l1.98 1.95a.75.75 0 0 0 1.07-.01l3.76-3.89z"/>' +
          '</svg>';
      } else if (isFailed) {
        iconSvg =
          '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
            '<path fill-rule="evenodd" clip-rule="evenodd" d="M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2zm0 3.1a.85.85 0 0 1 .85.85v3.2a.85.85 0 1 1-1.7 0v-3.2A.85.85 0 0 1 8 4.3zm0 7.45a.95.95 0 1 1 0-1.9.95.95 0 0 1 0 1.9z"/>' +
          '</svg>';
      }
      return (
        '<div class="msg-delivery-row is-icon-mode' + (isFailed ? ' is-failed' : '') + '">' +
          '<span class="delivery-icon-badge">' + iconSvg + '</span>' +
          (isFailed ? '<span class="delivery-failed-label">Không thể gửi</span>' : '') +
        '</div>'
      );
    }

    var textMap = {
      sending: 'Đang gửi...',
      sent: 'Đã gửi',
      delivered: 'Đã chuyển',
      failed: 'Không thể gửi'
    };
    var label = textMap[status] || '';
    if (!label) return '';

    return (
      '<div class="msg-delivery-row' + (isFailed ? ' is-failed' : '') + '">' +
        '<span>' + label + '</span>' +
      '</div>'
    );
  }

  function renderMessagesHtml(state, uiState) {
    var emojiApi = window.ChatSim.emoji;
    var esc = emojiApi.escapeHtml;
    var messages = state.messages || [];
    var selectedId = uiState && uiState.selectedMessageId ? uiState.selectedMessageId : null;

    if (messages.length === 0) {
      return '<div class="chat-empty-state">Chưa có tin nhắn nào.<br>Hãy nhập nội dung ở cột bên trái để bắt đầu.</div>';
    }

    var grouped = computeGroups(messages);
    var isGroupChat = state.header.chatType === 'group';
    var directAvatarStyle = buildAvatarTransformStyle(state.header);

    // Tìm tin nhắn cuối cùng của "me" để gắn trạng thái giao hàng (nếu chưa có seenBy tại chính tin đó)
    var lastMeIndex = -1;
    for (var k = messages.length - 1; k >= 0; k--) {
      var mk = messages[k];
      if (
        mk &&
        mk.type !== 'timestamp' &&
        mk.type !== 'unread_divider' &&
        mk.type !== 'system_notice' &&
        mk.senderId === 'me'
      ) {
        lastMeIndex = k;
        break;
      }
    }

    var html = '';

    for (var i = 0; i < grouped.length; i++) {
      var item = grouped[i];
      var msg = item.msg;
      var pos = item.pos;

      var selectedClass = selectedId && msg.id === selectedId ? ' is-selected' : '';

      // 1. Mốc thời gian
      if (msg.type === 'timestamp') {
        html += '<div class="msg-timestamp' + selectedClass + '" data-msg-id="' + esc(msg.id) + '">' + esc(msg.text) + '</div>';
        continue;
      }

      // 2. Vạch Tin nhắn chưa đọc (2 đường kẻ 2 bên)
      if (msg.type === 'unread_divider') {
        html +=
          '<div class="msg-unread-divider' + selectedClass + '" data-msg-id="' + esc(msg.id) + '">' +
            '<span class="unread-line" aria-hidden="true"></span>' +
            '<span class="unread-text">' + esc(msg.text || 'Tin nhắn chưa đọc') + '</span>' +
            '<span class="unread-line" aria-hidden="true"></span>' +
          '</div>';
        continue;
      }

      // 3. Thông báo hệ thống (+ icon ổ khóa E2EE + chữ nổi màu accent)
      if (msg.type === 'system_notice') {
        var lockSvg = msg.showLockIcon
          ? '<svg class="sys-lock-icon" width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
              '<path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-3a2 2 0 1 1 4 0v3h-4V7z"/>' +
            '</svg>'
          : '';
        var actionSpan = msg.actionText
          ? ' <span class="sys-action-text">' + esc(msg.actionText) + '</span>'
          : '';
        html +=
          '<div class="msg-system-notice' + selectedClass + '" data-msg-id="' + esc(msg.id) + '">' +
            lockSvg +
            '<span>' + esc(msg.text) + '</span>' +
            actionSpan +
          '</div>';
        continue;
      }

      // 4. Các tin nhắn hội thoại (text, image, sticker, voice, call, unsent)
      var isMe = msg.senderId === 'me';
      var sideClass = isMe ? 'is-me' : 'is-other';
      var startClass = item.isTurnStart ? 'is-group-start' : '';
      var hasReactionClass = msg.reaction ? ' has-reaction' : '';
      var profile = resolveSenderProfile(state, msg.senderId);

      // Thứ tự dọc chuẩn: Tên thành viên (Nhóm) -> ↪ Đã chuyển tiếp -> replyTo -> Bong bóng chính
      var senderNameHtml = '';
      if (isGroupChat && !isMe && item.isTurnStart) {
        senderNameHtml = '<div class="msg-sender-name">' + esc(profile.name) + '</div>';
      }

      var forwardedHtml =
        msg.isForwarded && msg.type !== 'unsent'
          ? renderForwardedLabelHtml()
          : '';

      // Slot avatar 28px bên trái cho đối phương (kể cả cuối sticker đối phương)
      var avatarSlotHtml = '';
      if (!isMe) {
        if (item.isTurnEnd) {
          var avInner = profile.avatar
            ? '<div class="msg-avatar"><img class="avatar-clip-img" decoding="async" src="' + esc(profile.avatar) + '"' + (!isGroupChat ? ' style="' + directAvatarStyle + '"' : '') + ' alt=""></div>'
            : '<div class="msg-avatar" style="background:' + profile.bg + '">' + esc(getInitials(profile.name)) + '</div>';
          avatarSlotHtml = '<div class="msg-avatar-slot">' + avInner + '</div>';
        } else {
          avatarSlotHtml = '<div class="msg-avatar-slot" aria-hidden="true"></div>';
        }
      }

      var rowExtraClass = '';
      var mainRowExtraClass = '';
      var mainAnchorExtraClass = '';
      var mainAnchorStyle = '';
      var mainBodyHtml = '';
      var showForwardBtn = false;

      if (msg.type === 'text') {
        var rawPureEmojiCount = emojiApi.countPureEmojis(msg.text);
        var pureEmojiCount = msg.disableBigEmoji ? 0 : rawPureEmojiCount;
        var bubbleClasses = 'msg-bubble';
        if (pureEmojiCount === 1) {
          bubbleClasses += ' msg-emoji-only emoji-count-1';
          rowExtraClass = ' is-emoji-row';
          mainRowExtraClass = ' is-emoji-main';
        } else if (pureEmojiCount >= 2 && pureEmojiCount <= 3) {
          bubbleClasses += ' msg-emoji-only emoji-count-multi';
          rowExtraClass = ' is-emoji-row';
          mainRowExtraClass = ' is-emoji-main';
        } else if (rawPureEmojiCount > 0 && msg.disableBigEmoji) {
          bubbleClasses += ' msg-bubble-emoji-framed';
        }
        var formattedContent = emojiApi.formatMessageHtml(
          msg.text,
          state.emojiStyle,
          state.device.os
        );
        mainBodyHtml = '<div class="' + bubbleClasses + '">' + formattedContent + '</div>';
      } else if (msg.type === 'image') {
        var widthPct = clampNum(msg.maxWidthPercent, 35, 75, 64);
        rowExtraClass = ' is-media-row';
        mainRowExtraClass = ' is-media-main';
        mainAnchorExtraClass = ' is-media-anchor';
        mainAnchorStyle = ' style="width:' + widthPct + '%"';
        showForwardBtn = Boolean(msg.showForwardBtn);
        mainBodyHtml = renderImageContentHtml(msg, esc);
      } else if (msg.type === 'sticker') {
        rowExtraClass = ' is-sticker-row';
        mainRowExtraClass = ' is-sticker-main';
        showForwardBtn = Boolean(msg.showForwardBtn);
        mainBodyHtml = renderStickerContentHtml(msg, esc);
      } else if (msg.type === 'voice') {
        mainBodyHtml = renderVoiceContentHtml(msg, esc);
      } else if (msg.type === 'call') {
        mainBodyHtml = renderCallContentHtml(msg, esc);
      } else if (msg.type === 'unsent') {
        var unsentText = String(msg.customText || '').trim();
        if (!unsentText) {
          unsentText = isMe
            ? 'Bạn đã thu hồi một tin nhắn'
            : (profile.name + ' đã thu hồi một tin nhắn');
        }
        mainBodyHtml = '<div class="msg-bubble msg-unsent">' + esc(unsentText) + '</div>';
      } else {
        mainBodyHtml = '<div class="msg-bubble">[' + esc(msg.type) + ']</div>';
      }

      var replyHtml = msg.type !== 'unsent' ? renderReplyQuoteHtml(msg.replyTo, state, esc) : '';
      var reactionHtml = renderReactionPillHtml(msg.reaction, state);
      var forwardBtnHtml = showForwardBtn ? renderForwardArrowBtnHtml() : '';

      var anchorHtml =
        '<div class="msg-main-anchor' + mainAnchorExtraClass + '"' + mainAnchorStyle + '>' +
          mainBodyHtml +
          reactionHtml +
        '</div>';

      var mainRowInner = isMe
        ? (forwardBtnHtml + anchorHtml)
        : (anchorHtml + forwardBtnHtml);

      var seenByHtml = renderSeenByRowHtml(msg, state, esc, directAvatarStyle);
      var hasSeenHere = Array.isArray(msg.seenBy) && msg.seenBy.length > 0;
      var deliveryHtml =
        i === lastMeIndex && !hasSeenHere
          ? renderDeliveryStatusHtml(state)
          : '';

      html +=
        '<div class="msg-row ' + sideClass + ' pos-' + pos + ' ' + startClass + rowExtraClass + hasReactionClass + selectedClass + '" data-msg-id="' + esc(msg.id) + '" data-msg-type="' + esc(msg.type) + '">' +
          senderNameHtml +
          forwardedHtml +
          '<div class="msg-line">' +
            avatarSlotHtml +
            '<div class="msg-content-col">' +
              replyHtml +
              '<div class="msg-main-row' + mainRowExtraClass + '">' +
                mainRowInner +
              '</div>' +
            '</div>' +
          '</div>' +
          seenByHtml +
          deliveryHtml +
        '</div>';
    }

    return html;
  }

  /* ========================================================================
     THANH ĐÁY (FULL / COMPACT), NÚT CẢM XÚC NHANH, BÀN PHÍM ẢO & ĐIỀU HƯỚNG
     ======================================================================== */

  function renderMessengerSmileySvg(size) {
    var s = size || 21;
    // Mặt tròn tô ĐẶC theo --icon-color / --accent-color, khoét 2 mắt & miệng cười + góc gập sticker kiểu Messenger
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10c1.05 0 2.06-.16 3.01-.46.29-.09.56-.25.78-.47l5.28-5.28c.22-.22.38-.49.47-.78.3-.95.46-1.96.46-3.01 0-5.52-4.48-10-10-10zM8.75 9a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9zm6.5 0a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9zm-6.77 5.02a.88.88 0 0 1 1.24.08c.66.74 1.42 1.1 2.28 1.1.86 0 1.62-.36 2.28-1.1a.88.88 0 1 1 1.32 1.16c-.98 1.1-2.16 1.69-3.6 1.69s-2.62-.59-3.6-1.69a.88.88 0 0 1 .08-1.24z"/>' +
        '<path d="M15.4 21.15v-3.55c0-1.22.98-2.2 2.2-2.2h3.55c-.22.45-.5.86-.86 1.22l-3.67 3.67c-.36.36-.77.64-1.22.86z" opacity="0.42"/>' +
      '</svg>'
    );
  }

  function renderMessengerLikeSvg() {
    // Ngón cái bo cong mềm tô đặc có khe mảnh tách cổ tay chuẩn Messenger
    return (
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<rect x="2.1" y="10.3" width="4.4" height="10.5" rx="2.1"/>' +
        '<path d="M8.35 10.65c0-.48.17-.94.48-1.3l3.15-3.8c.52-.62.85-1.39.96-2.2l.1-.72c.1-.75.79-1.26 1.54-1.12 1.44.27 2.41 1.64 2.16 3.09l-.48 2.75h3.38c1.56 0 2.72 1.44 2.38 2.96l-1.3 5.82c-.37 1.64-1.82 2.81-3.5 2.81H10.6c-1.24 0-2.25-1.01-2.25-2.25v-6.04z"/>' +
      '</svg>'
    );
  }

  function renderPlusCircleSvg(size) {
    var s = size || 22;
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.15 5.2a1.15 1.15 0 1 1 2.3 0v3.65h3.65a1.15 1.15 0 1 1 0 2.3h-3.65v3.65a1.15 1.15 0 1 1-2.3 0v-3.65H7.2a1.15 1.15 0 1 1 0-2.3h3.65V7.2z"/>' +
      '</svg>'
    );
  }

  function renderCameraSolidSvg() {
    return (
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path fill-rule="evenodd" clip-rule="evenodd" d="M9.1 4.2c.38-.57 1.02-.92 1.7-.92h2.4c.68 0 1.32.35 1.7.92l.95 1.43h2.65c1.66 0 3 1.34 3 3v8.45c0 1.66-1.34 3-3 3H5.5c-1.66 0-3-1.34-3-3V8.63c0-1.66 1.34-3 3-3h2.65l.95-1.43zM12 8.9a3.95 3.95 0 1 0 0 7.9 3.95 3.95 0 0 0 0-7.9zm0 1.85a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2z"/>' +
      '</svg>'
    );
  }

  function renderGallerySolidSvg() {
    return (
      '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path fill-rule="evenodd" clip-rule="evenodd" d="M5.4 3.4h13.2a2.9 2.9 0 0 1 2.9 2.9v11.4a2.9 2.9 0 0 1-2.9 2.9H5.4a2.9 2.9 0 0 1-2.9-2.9V6.3a2.9 2.9 0 0 1 2.9-2.9zm2.9 4.25a1.85 1.85 0 1 0 0 3.7 1.85 1.85 0 0 0 0-3.7zm-2.3 9.75h12l-3.65-4.85a.9.9 0 0 0-1.45.02l-2.1 2.8-1.45-1.7a.85.85 0 0 0-1.33.03L6 17.4z"/>' +
      '</svg>'
    );
  }

  function renderMicSolidSvg(size) {
    var s = size || 21;
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<rect x="8.6" y="2.6" width="6.8" height="11.2" rx="3.4"/>' +
        '<path d="M5.5 11.4a1 1 0 0 1 2 0 4.5 4.5 0 0 0 9 0 1 1 0 1 1 2 0 6.5 6.5 0 0 1-5.5 6.42v2.08h2.2a1 1 0 1 1 0 2H8.8a1 1 0 1 1 0-2H11v-2.08A6.5 6.5 0 0 1 5.5 11.4z"/>' +
      '</svg>'
    );
  }

  function renderQuickReactionHtml(state, esc) {
    var qr = (state.bottomBar && state.bottomBar.quickReaction) || { type: 'like', value: '👍' };
    var type = qr.type || 'like';

    if (type === 'image' && qr.value && String(qr.value).trim()) {
      return (
        '<span class="bottom-quick-btn is-image" aria-hidden="true">' +
          '<img class="bottom-quick-img" decoding="async" src="' + esc(qr.value) + '" alt="">' +
        '</span>'
      );
    }

    if (type === 'emoji') {
      var rawEmoji = String(qr.value || '❤️').trim() || '❤️';
      var emojiHtml = window.ChatSim.emoji.formatMessageHtml(
        rawEmoji,
        state.emojiStyle,
        state.device.os
      );
      return '<span class="bottom-quick-btn is-emoji" aria-hidden="true">' + emojiHtml + '</span>';
    }

    return '<span class="bottom-quick-btn is-like" aria-hidden="true">' + renderMessengerLikeSvg() + '</span>';
  }

  function resolveNavBarStyle(state) {
    var style = (state.bottomBar && state.bottomBar.navBarStyle) || 'auto';
    if (style === 'auto') {
      return state.device.os === 'android' ? 'android_samsung' : 'ios_home';
    }
    return style;
  }

  function renderBottomInputBarHtml(state, esc, navStyle) {
    var bb = state.bottomBar || {};
    var layout = bb.layout === 'compact' ? 'compact' : 'full';
    var placeholder = esc(bb.placeholder != null && bb.placeholder !== '' ? bb.placeholder : 'Nhắn tin');
    var noNavClass = navStyle === 'hidden' && !bb.showKeyboard ? ' is-no-nav' : '';
    var quickHtml = renderQuickReactionHtml(state, esc);

    if (layout === 'compact') {
      return (
        '<footer class="phone-bottom-bar layout-compact' + noNavClass + '">' +
          '<div class="bottom-input-pill">' +
            '<span class="bottom-pill-icon" aria-hidden="true">' + renderPlusCircleSvg(22) + '</span>' +
            '<span class="bottom-input-placeholder">' + placeholder + '</span>' +
            '<span class="bottom-pill-right-icons" aria-hidden="true">' +
              '<span class="bottom-pill-icon">' + renderMicSolidSvg(19) + '</span>' +
              '<span class="bottom-pill-icon">' + renderMessengerSmileySvg(21) + '</span>' +
            '</span>' +
          '</div>' +
          quickHtml +
        '</footer>'
      );
    }

    return (
      '<footer class="phone-bottom-bar layout-full' + noNavClass + '">' +
        '<div class="bottom-left-tools" aria-hidden="true">' +
          '<span class="bottom-icon-btn">' + renderPlusCircleSvg(22) + '</span>' +
          '<span class="bottom-icon-btn">' + renderCameraSolidSvg() + '</span>' +
          '<span class="bottom-icon-btn">' + renderGallerySolidSvg() + '</span>' +
          '<span class="bottom-icon-btn">' + renderMicSolidSvg(21) + '</span>' +
        '</div>' +
        '<div class="bottom-input-pill">' +
          '<span class="bottom-input-placeholder">' + placeholder + '</span>' +
          '<span class="bottom-pill-icon" aria-hidden="true">' + renderMessengerSmileySvg(21) + '</span>' +
        '</div>' +
        quickHtml +
      '</footer>'
    );
  }

  function renderVirtualKeyboardHtml(state) {
    if (!state.bottomBar || !state.bottomBar.showKeyboard) return '';
    var isAndroid = state.device.os === 'android';

    var shiftSvg =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 4l8 8h-5v7H9v-7H4l8-8z"/>' +
      '</svg>';
    var backspaceSvg =
      '<svg width="18" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M21 5H9l-7 7 7 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/>' +
        '<line x1="17" y1="9" x2="11" y2="15"/><line x1="11" y1="9" x2="17" y2="15"/>' +
      '</svg>';

    if (isAndroid) {
      var row1 = [
        ['q', '1'], ['w', '2'], ['e', '3'], ['r', '4'], ['t', '5'],
        ['y', '6'], ['u', '7'], ['i', '8'], ['o', '9'], ['p', '0']
      ];
      var row2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
      var row3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

      var r1Html = row1.map(function (pair) {
        return '<span class="kb-key">' + pair[0] + '<span class="kb-key-num">' + pair[1] + '</span></span>';
      }).join('');
      var r2Html = row2.map(function (k) {
        return '<span class="kb-key">' + k + '</span>';
      }).join('');
      var r3Html = row3.map(function (k) {
        return '<span class="kb-key">' + k + '</span>';
      }).join('');

      var enterSvg =
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
          '<polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>' +
        '</svg>';
      var smileyOutline =
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">' +
          '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.2c.9 1.2 2 1.8 3.5 1.8s2.6-.6 3.5-1.8" stroke-linecap="round"/>' +
          '<circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/>' +
        '</svg>';

      return (
        '<div class="virtual-keyboard kb-android" aria-hidden="true">' +
          '<div class="kb-android-strip"><span>Mình</span><span>Đang</span><span>Ok nha</span></div>' +
          '<div class="kb-row kb-row-1">' + r1Html + '</div>' +
          '<div class="kb-row kb-row-2">' + r2Html + '</div>' +
          '<div class="kb-row kb-row-3">' +
            '<span class="kb-key is-fn is-shift">' + shiftSvg + '</span>' +
            r3Html +
            '<span class="kb-key is-fn is-backspace">' + backspaceSvg + '</span>' +
          '</div>' +
          '<div class="kb-row kb-row-4">' +
            '<span class="kb-key is-fn is-123">?123</span>' +
            '<span class="kb-key is-fn is-comma">,</span>' +
            '<span class="kb-key is-fn is-emoji">' + smileyOutline + '</span>' +
            '<span class="kb-key is-space">Tiếng Việt</span>' +
            '<span class="kb-key is-fn is-dot">.</span>' +
            '<span class="kb-key is-enter">' + enterSvg + '</span>' +
          '</div>' +
        '</div>'
      );
    }

    // Bàn phím iOS 4 hàng QWERTY chuẩn
    var iosR1 = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'];
    var iosR2 = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'];
    var iosR3 = ['Z', 'X', 'C', 'V', 'B', 'N', 'M'];
    var globeSvg =
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">' +
        '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><line x1="3" y1="12" x2="21" y2="12"/>' +
      '</svg>';
    var micOutline =
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
        '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>' +
      '</svg>';

    return (
      '<div class="virtual-keyboard kb-ios" aria-hidden="true">' +
        '<div class="kb-row kb-row-1">' + iosR1.map(function (k) { return '<span class="kb-key">' + k + '</span>'; }).join('') + '</div>' +
        '<div class="kb-row kb-row-2">' + iosR2.map(function (k) { return '<span class="kb-key">' + k + '</span>'; }).join('') + '</div>' +
        '<div class="kb-row kb-row-3">' +
          '<span class="kb-key is-fn is-shift">' + shiftSvg + '</span>' +
          iosR3.map(function (k) { return '<span class="kb-key">' + k + '</span>'; }).join('') +
          '<span class="kb-key is-fn is-backspace">' + backspaceSvg + '</span>' +
        '</div>' +
        '<div class="kb-row kb-row-4">' +
          '<span class="kb-key is-fn is-123">123</span>' +
          '<span class="kb-key is-fn is-globe"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.2c.9 1.2 2 1.8 3.5 1.8s2.6-.6 3.5-1.8" stroke-linecap="round"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg></span>' +
          '<span class="kb-key is-space">dấu cách</span>' +
          '<span class="kb-key is-fn is-return">nhập</span>' +
        '</div>' +
        '<div class="kb-ios-footer-bar">' +
          '<span>' + globeSvg + '</span>' +
          '<span>' + micOutline + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderNavBarHtml(state, navStyle) {
    if (navStyle === 'hidden') return '';
    var flipClass = state.bottomBar && state.bottomBar.navBarFlip ? ' is-flipped' : '';

    if (navStyle === 'ios_home') {
      return (
        '<div class="phone-nav-bar nav-ios-home" aria-hidden="true">' +
          '<span class="nav-home-pill"></span>' +
        '</div>'
      );
    }

    if (navStyle === 'android_gesture') {
      return (
        '<div class="phone-nav-bar nav-android-gesture" aria-hidden="true">' +
          '<span class="nav-gesture-pill"></span>' +
        '</div>'
      );
    }

    if (navStyle === 'android_samsung') {
      return (
        '<div class="phone-nav-bar nav-android-3btn nav-samsung' + flipClass + '" aria-hidden="true">' +
          '<span class="nav-3btn-item">' +
            '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
              '<line x1="5" y1="4" x2="5" y2="16"/><line x1="10" y1="4" x2="10" y2="16"/><line x1="15" y1="4" x2="15" y2="16"/>' +
            '</svg>' +
          '</span>' +
          '<span class="nav-3btn-item">' +
            '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">' +
              '<rect x="3.5" y="3.5" width="13" height="13" rx="4"/>' +
            '</svg>' +
          '</span>' +
          '<span class="nav-3btn-item">' +
            '<svg class="nav-back-icon" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
              '<polyline points="12.5 4.5 7 10 12.5 15.5"/>' +
            '</svg>' +
          '</span>' +
        '</div>'
      );
    }

    // android_pixel: ◁ ○ □
    return (
      '<div class="phone-nav-bar nav-android-3btn nav-pixel' + flipClass + '" aria-hidden="true">' +
        '<span class="nav-3btn-item">' +
          '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">' +
            '<polygon points="14,4 5,10 14,16"/>' +
          '</svg>' +
        '</span>' +
        '<span class="nav-3btn-item">' +
          '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">' +
            '<circle cx="10" cy="10" r="6"/>' +
          '</svg>' +
        '</span>' +
        '<span class="nav-3btn-item">' +
          '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">' +
            '<rect x="4" y="4" width="12" height="12" rx="2"/>' +
          '</svg>' +
        '</span>' +
      '</div>'
    );
  }

  function renderBottomChromeHtml(state, esc) {
    var navStyle = resolveNavBarStyle(state);
    return (
      renderBottomInputBarHtml(state, esc, navStyle) +
      renderVirtualKeyboardHtml(state) +
      renderNavBarHtml(state, navStyle)
    );
  }

  /* ========================================================================
     KHUNG TẦNG CỐ ĐỊNH, THU PHÓNG ZOOM, VỎ MOCKUP & ĐỒNG BỘ GRADIENT/CUỘN
     ======================================================================== */

  var resizeListenerBound = false;
  var postLayoutRafId = 0;

  function schedulePostLayoutSync() {
    if (postLayoutRafId) {
      cancelAnimationFrame(postLayoutRafId);
    }
    postLayoutRafId = requestAnimationFrame(function () {
      postLayoutRafId = 0;
      syncScrollSliderFromChat();
      if (window.ChatSim && window.ChatSim.themes) {
        window.ChatSim.themes.updateGradientBubbles();
      }
    });
  }

  function ensureScreenStructure(screen) {
    var chatEl = screen.querySelector('#chat-messages');
    var innerEl = screen.querySelector('#chat-messages-inner');
    if (chatEl && innerEl) {
      return {
        notchEl: screen.querySelector('#phone-notch-overlay'),
        topChromeEl: screen.querySelector('#phone-top-chrome'),
        chatEl: chatEl,
        chatInnerEl: innerEl,
        bottomChromeEl: screen.querySelector('#phone-bottom-chrome')
      };
    }

    screen.innerHTML =
      '<div class="chat-wallpaper" id="chat-wallpaper" aria-hidden="true"></div>' +
      '<div class="chat-wallpaper-overlay" id="chat-wallpaper-overlay" aria-hidden="true"></div>' +
      '<div class="phone-notch-overlay notch-none" id="phone-notch-overlay" aria-hidden="true"></div>' +
      '<div class="top-chrome" id="phone-top-chrome"></div>' +
      '<div class="chat-messages chat-scroll-area" id="chat-messages">' +
        '<div class="chat-messages-inner" id="chat-messages-inner"></div>' +
      '</div>' +
      '<div class="bottom-chrome" id="phone-bottom-chrome"></div>';

    var newChatEl = screen.querySelector('#chat-messages');
    if (newChatEl && !newChatEl.dataset.scrollBound) {
      newChatEl.dataset.scrollBound = '1';
      // Gắn listener scroll đúng 1 lần duy nhất cho .chat-scroll-area (gom rAF chống vẽ dư)
      newChatEl.addEventListener('scroll', function () {
        scheduleScrollSync();
      }, { passive: true });
    }

    return {
      notchEl: screen.querySelector('#phone-notch-overlay'),
      topChromeEl: screen.querySelector('#phone-top-chrome'),
      chatEl: newChatEl,
      chatInnerEl: screen.querySelector('#chat-messages-inner'),
      bottomChromeEl: screen.querySelector('#phone-bottom-chrome')
    };
  }

  function ensureResizeListener() {
    if (resizeListenerBound) return;
    resizeListenerBound = true;
    window.addEventListener('resize', function () {
      if (window.ChatSim && window.ChatSim.state) {
        applyPreviewZoom(window.ChatSim.state);
      }
    });
  }

  function syncTopChromeHeight() {
    var screen = document.getElementById('phone-screen');
    var topChrome = document.getElementById('phone-top-chrome');
    if (!screen || !topChrome) return;
    var measured = topChrome.offsetHeight;
    if (measured > 0) {
      screen.style.setProperty('--top-chrome-h', measured + 'px');
    }
  }

  function applyPreviewZoom(state) {
    var stage = document.getElementById('phone-stage');
    var zoomBox = document.getElementById('phone-zoom-box');
    var shell = document.getElementById('phone-device-shell');
    var screen = document.getElementById('phone-screen');
    if (!zoomBox || !screen) return;

    ensureResizeListener();

    var d = state.device;
    var w = d.width || 390;
    var h = d.height || 844;
    var isAutoHeight = d.scrollMode === 'auto';
    var hasMockup = Boolean(d.showMockup);

    if (shell) {
      shell.classList.toggle('has-mockup', hasMockup);
    }

    screen.classList.toggle('is-auto-height', isAutoHeight);
    screen.style.width = w + 'px';
    if (isAutoHeight) {
      screen.style.height = 'auto';
      screen.style.minHeight = h + 'px';
    } else {
      screen.style.height = h + 'px';
      screen.style.minHeight = '';
    }

    // Đo lại chiều cao Header trước khi tính chiều cao thật ở chế độ Giãn dài
    syncTopChromeHeight();

    var pad = hasMockup ? 22 : 0;
    var hwExtraW = hasMockup ? 6 : 0;
    var actualScreenH = isAutoHeight ? Math.max(h, screen.offsetHeight) : h;
    var totalW = w + pad;
    var totalH = actualScreenH + pad;

    var zoomSetting = d.previewZoom || 100;
    var scale = zoomSetting / 100;
    var isFit75 = zoomSetting === 75 && !isAutoHeight && window.innerWidth > 900 && stage;

    if (isFit75) {
      var availH = stage.clientHeight - 24;
      var availW = stage.clientWidth - 32;
      if (availH > 0 && availW > 0) {
        scale = Math.min(scale, availH / totalH, availW / (totalW + hwExtraW));
      }
    }

    if (stage) {
      stage.classList.toggle('is-fit-view', Boolean(isFit75));
    }

    var targetEl = shell || screen;
    targetEl.style.transform = 'scale(' + scale + ')';
    zoomBox.style.width = Math.ceil(totalW * scale) + 'px';
    zoomBox.style.height = Math.ceil(totalH * scale) + 'px';

    schedulePostLayoutSync();
  }

  function syncScrollSliderFromChat() {
    var chatEl = document.getElementById('chat-messages');
    var slider = document.getElementById('chat-scroll-slider');
    if (!chatEl || !slider) return;
    var isAutoHeight =
      window.ChatSim &&
      window.ChatSim.state &&
      window.ChatSim.state.device.scrollMode === 'auto';

    var maxScroll = isAutoHeight ? 0 : (chatEl.scrollHeight - chatEl.clientHeight);
    if (maxScroll <= 0) {
      slider.value = '100';
      slider.disabled = true;
    } else {
      slider.disabled = false;
      slider.value = String(Math.round((chatEl.scrollTop / maxScroll) * 100));
    }
  }

  var scrollSyncRafId = 0;

  function scheduleScrollSync() {
    if (scrollSyncRafId) return;
    scrollSyncRafId = requestAnimationFrame(function () {
      scrollSyncRafId = 0;
      syncScrollSliderFromChat();
      if (window.ChatSim && window.ChatSim.themes) {
        window.ChatSim.themes.updateGradientBubbles();
      }
    });
  }

  function scrollChatToRatio(percent) {
    var chatEl = document.getElementById('chat-messages');
    if (!chatEl) return;
    var maxScroll = chatEl.scrollHeight - chatEl.clientHeight;
    if (maxScroll <= 0) return;
    chatEl.scrollTop = Math.round((Number(percent) / 100) * maxScroll);
    scheduleScrollSync();
  }

  /**
   * Các nhánh cập nhật nhanh (không ghi đè innerHTML toàn bộ #chat-messages khi kéo thanh trượt)
   */
  function updateHeaderBlurOpacityFast(state, screen) {
    var blurAlpha = clampNum(state.header.blurOpacity, 0.3, 1, 0.78);
    screen.style.setProperty('--header-blur-alpha', String(blurAlpha));
  }

  function updateBatteryFast(state, screen) {
    var sb = state.statusBar || {};
    var batEl = screen.querySelector('#phone-top-chrome .status-battery');
    if (!batEl) return false;

    var pct = Math.round(clampNum(sb.batteryLevel, 1, 100, 86));
    batEl.style.setProperty('--bat-pct', pct + '%');

    // Đồng bộ 2 lớp chữ clip-path (chế độ trong pin) và nhãn ngoài pin (nếu có)
    var insideTexts = batEl.querySelectorAll('.bat-inside-text');
    for (var i = 0; i < insideTexts.length; i++) {
      insideTexts[i].textContent = String(pct);
    }
    var outEl = batEl.querySelector('.bat-pct-outside');
    if (outEl) {
      outEl.textContent = pct + '%';
    }

    // Đồng bộ ưu tiên màu: Đang sạc > Tiết kiệm pin > Pin yếu <= 20%
    var isCharging = Boolean(sb.batteryCharging);
    var isSaver = !isCharging && Boolean(sb.batterySaver);
    var isLow = !isCharging && !isSaver && pct <= 20;
    batEl.classList.toggle('is-charging', isCharging);
    batEl.classList.toggle('is-saver', isSaver);
    batEl.classList.toggle('is-low', isLow);
    return true;
  }

  function updateAvatarCropFast(state, screen) {
    var h = state.header || {};
    var posX = clampNum(h.avatarPosX, 0, 100, 50);
    var posY = clampNum(h.avatarPosY, 0, 100, 50);
    var zoom = clampNum(h.avatarZoom, 100, 200, 100);
    var posStr = posX + '% ' + posY + '%';
    var scaleStr = 'scale(' + (zoom / 100).toFixed(3) + ')';

    function applyToImgs(nodeList) {
      for (var i = 0; i < nodeList.length; i++) {
        var img = nodeList[i];
        img.style.objectPosition = posStr;
        img.style.transformOrigin = posStr;
        img.style.transform = scaleStr;
      }
    }

    // Luôn cập nhật avatar trên Header
    applyToImgs(screen.querySelectorAll('#phone-top-chrome img.avatar-clip-img'));

    // Chỉ cập nhật avatar 28px & seenBy 15px trong khung chat khi ở chế độ Chat 1-1
    if (h.chatType !== 'group') {
      applyToImgs(screen.querySelectorAll('#chat-messages-inner .msg-avatar img.avatar-clip-img, #chat-messages-inner .msg-seen-avatar img.avatar-clip-img'));
    }
  }

  function renderAll(state, uiState, reason) {
    var screen = document.getElementById('phone-screen');
    if (!screen) return;

    var hadChatBefore = Boolean(screen.querySelector('#chat-messages-inner'));

    // Nhánh cập nhật nhanh cho các thanh trượt liên tục & Zoom xem trước
    if (hadChatBefore) {
      if (reason === 'device:zoom') {
        applyPreviewZoom(state);
        return;
      }
      if (reason === 'theme:wallpaperLive') {
        if (window.ChatSim && window.ChatSim.themes && window.ChatSim.themes.applyWallpaper) {
          window.ChatSim.themes.applyWallpaper(state, screen);
        }
        return;
      }
      if (reason === 'header:blurOpacity') {
        updateHeaderBlurOpacityFast(state, screen);
        return;
      }
      if (reason === 'bottomBar:inputAlpha') {
        if (window.ChatSim && window.ChatSim.themes && window.ChatSim.themes.applyInputBgAlpha) {
          window.ChatSim.themes.applyInputBgAlpha(state, screen);
        }
        return;
      }
      if (reason === 'header:avatarCrop') {
        updateAvatarCropFast(state, screen);
        return;
      }
      if (reason === 'statusBar:batteryLevel') {
        if (updateBatteryFast(state, screen)) {
          return;
        }
      }
    }
    var parts = ensureScreenStructure(screen);
    var chatEl = parts.chatEl;
    var chatInnerEl = parts.chatInnerEl;
    var prevScrollTop = hadChatBefore && chatEl ? chatEl.scrollTop : null;
    var shouldScrollBottom =
      !hadChatBefore ||
      reason === 'messages:add' ||
      reason === 'messages:replace' ||
      reason === 'state:reset' ||
      reason === 'state:demo' ||
      reason === 'state:hydrate' ||
      reason === 'init';

    var esc = window.ChatSim.emoji.escapeHtml;
    var os = state.device.os === 'android' ? 'android' : 'ios';
    var notch = state.device.notchType || 'none';
    var enableIosBlur = os === 'ios' && Boolean(state.header.enableBlur);
    var blurAlpha = clampNum(state.header.blurOpacity, 0.3, 1, 0.78);

    screen.setAttribute('data-os', os);
    screen.setAttribute('data-theme', state.theme.mode || 'light');
    screen.setAttribute('data-notch', notch);
    screen.classList.toggle('has-ios-blur', enableIosBlur);
    screen.style.setProperty('--header-blur-alpha', String(blurAlpha));

    if (parts.notchEl) {
      parts.notchEl.className = 'phone-notch-overlay notch-' + notch;
    }
    if (parts.topChromeEl) {
      parts.topChromeEl.innerHTML =
        renderStatusBarHtml(state, esc) + renderHeaderHtml(state, esc);
    }
    if (chatInnerEl) {
      chatInnerEl.innerHTML = renderMessagesHtml(state, uiState);
    }
    if (parts.bottomChromeEl) {
      parts.bottomChromeEl.innerHTML = renderBottomChromeHtml(state, esc);
    }

    // Áp dụng Theme, Ảnh nền, Lớp phủ & Custom Overrides
    if (window.ChatSim && window.ChatSim.themes) {
      window.ChatSim.themes.applyTheme(state, screen);
    }

    applyPreviewZoom(state);

    if (chatEl && state.device.scrollMode !== 'auto') {
      if (shouldScrollBottom) {
        chatEl.scrollTop = chatEl.scrollHeight;
      } else if (prevScrollTop !== null) {
        chatEl.scrollTop = prevScrollTop;
      }
    }

    schedulePostLayoutSync();
  }

  window.ChatSim.render = {
    computeGroups: computeGroups,
    generateVoiceBars: generateVoiceBars,
    resolveSenderProfile: resolveSenderProfile,
    renderAll: renderAll,
    applyPreviewZoom: applyPreviewZoom,
    scrollChatToRatio: scrollChatToRatio,
    syncScrollSliderFromChat: syncScrollSliderFromChat,
    syncTopChromeHeight: syncTopChromeHeight,
    schedulePostLayoutSync: schedulePostLayoutSync
  };
})();
