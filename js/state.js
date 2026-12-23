/* ==========================================================================
   STATE.JS — Khởi tạo window.ChatSim, lược đồ state chuẩn & pub/sub
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    return {
      version: 1,
      device: {
        os: 'ios',
        preset: 'iphone_std',
        width: 390,
        height: 844,
        scrollMode: 'fixed',
        showMockup: false,
        notchType: 'none',
        previewZoom: 100
      },
      statusBar: {
        time: '21:26',
        iosLeftIcon: 'moon',
        iosTimePill: 'none',
        androidNotifIcons: [],
        simMode: 'dual',
        signalLevel: 4,
        signalLevel2: 3,
        networkType: 'wifi',
        wifiLevel: 3,
        showBluetooth: false,
        showNetSpeed: false,
        netSpeedValue: '1.7',
        netSpeedUnit: 'MB/s',
        muteMode: 'none',
        showAlarm: false,
        showVpn: false,
        showRotationLock: false,
        batteryLevel: 86,
        batteryStyle: 'inside',
        batterySaver: false,
        batteryCharging: false
      },
      header: {
        chatType: 'direct',
        unreadBadge: '84',
        name: 'Lương Quyền Ngọc Tú',
        statusText: 'Đang hoạt động',
        avatar: '',
        avatar2: '',
        avatarPosX: 50,
        avatarPosY: 50,
        avatarZoom: 100,
        avatarRing: 'online',
        showVerified: false,
        showMutedBell: false,
        showE2EE: false,
        nameFontSize: 16,
        nameFontWeight: 600,
        statusFontSize: 12,
        showCallBtn: true,
        showVideoBtn: true,
        showInfoBtn: false,
        videoOnlineDot: false,
        enableBlur: true,
        blurOpacity: 0.78
      },
      theme: {
        mode: 'light',
        presetId: 'default_light',
        bubbleColorMode: 'solid',
        myBubbleColor: '#0084FF',
        myBubbleGradTop: '#00B2FF',
        myBubbleGradMid: '#0084FF',
        myBubbleGradBot: '#006AFF',
        accentColor: '#0084FF',
        customOverrides: {
          enabled: false,
          otherBubbleBg: '#F0F0F0',
          otherBubbleAlpha: 1,
          myTextColor: '#FFFFFF',
          otherTextColor: '#050505',
          systemTextColor: '',
          separateIconColor: false,
          iconColor: '#0084FF'
        },
        wallpaper: {
          src: '',
          fitMode: 'cover',
          tileSize: 160,
          posX: 50,
          posY: 50,
          zoom: 100,
          overlayOpacity: 0,
          overlayColor: '#000000',
          blur: 0
        },
        barsSolid: false
      },
      bottomBar: {
        layout: 'full',
        placeholder: 'Nhắn tin',
        inputBgAlpha: 1,
        quickReaction: {
          type: 'like',
          value: '👍'
        },
        navBarStyle: 'auto',
        navBarFlip: false,
        showKeyboard: false
      },
      emojiStyle: 'auto',
      participants: [
        { id: 'other_1', name: 'Lương Quyền Ngọc Tú', avatar: '' },
        { id: 'other_2', name: 'Minh Phúc', avatar: '' }
      ],
      messages: [
        {
          id: 'm_demo_1',
          type: 'timestamp',
          text: '21:20 HÔM NAY',
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        },
        {
          id: 'm_demo_2',
          type: 'text',
          senderId: 'other_1',
          text: 'Tối nay mấy giờ họp nhóm vậy @NgọcTú?',
          disableBigEmoji: false,
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        },
        {
          id: 'm_demo_3',
          type: 'text',
          senderId: 'other_1',
          text: 'Có gì gọi mình số 0912345678 hoặc gửi link vào https://example.vn nhé',
          disableBigEmoji: false,
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        },
        {
          id: 'm_demo_4',
          type: 'text',
          senderId: 'me',
          text: 'Ok cậu, 9h30 bắt đầu nha!',
          disableBigEmoji: false,
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        },
        {
          id: 'm_demo_5',
          type: 'text',
          senderId: 'me',
          text: 'Mình vừa gửi tài liệu xong rồi đó',
          disableBigEmoji: false,
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        },
        {
          id: 'm_demo_6',
          type: 'text',
          senderId: 'other_1',
          text: '❤️🔥',
          disableBigEmoji: false,
          breakGroup: false,
          isForwarded: false,
          reaction: null,
          seenBy: [],
          replyTo: null
        }
      ],
      deliveryStatus: 'none',
      deliveryStyle: 'text'
    };
  }

  var DEVICE_PRESETS = {
    iphone_std: { width: 390, height: 844 },
    iphone_max: { width: 430, height: 932 },
    android_std: { width: 412, height: 915 }
  };

  var VALID_REACTIONS = ['❤️', '😆', '😮', '😢', '😠', '👍'];
  var VALID_DELIVERY_STATUSES = ['none', 'sending', 'sent', 'delivered', 'failed'];
  var VALID_DELIVERY_STYLES = ['text', 'icon'];

  function randomWaveSeed() {
    return Math.floor(1000 + Math.random() * 999000);
  }

  // Trạng thái giao diện tạm thời (không lưu vào file JSON dự án)
  var uiState = {
    activeTab: 'compose',
    mobileView: 'editor',
    activeSenderId: 'me',
    selectedOtherId: 'other_1',
    activeAvatarSlot: 'primary',
    customThemes: [],
    composerType: 'text',
    activeStickerPack: '',
    draftImages: [],
    draftStickerSrc: '',
    draftVoiceSeed: 42819,
    draftReply: null,
    replyThumbArmed: false,
    openMsgPanel: null,
    selectedMessageId: null,
    exportFormat: 'png',
    exportScale: 2
  };

  function mergeObjects(baseObj, srcObj) {
    var out = deepClone(baseObj);
    if (!srcObj || typeof srcObj !== 'object') return out;
    Object.keys(srcObj).forEach(function (k) {
      var val = srcObj[k];
      if (val === undefined) return;
      if (
        val !== null &&
        typeof val === 'object' &&
        !Array.isArray(val) &&
        out[k] !== null &&
        typeof out[k] === 'object' &&
        !Array.isArray(out[k])
      ) {
        out[k] = mergeObjects(out[k], val);
      } else {
        out[k] = deepClone(val);
      }
    });
    return out;
  }

  function buildNormalizedMessage(data) {
    if (!data || !data.type) return null;
    var type = data.type;
    var isMeta = type === 'timestamp' || type === 'unread_divider' || type === 'system_notice';
    var senderId = isMeta ? undefined : (data.senderId || 'me');

    var replyTo = null;
    if (!isMeta && data.replyTo && typeof data.replyTo === 'object') {
      var rText = String(data.replyTo.text || '').trim();
      var rThumb = String(data.replyTo.thumbSrc || '').trim();
      var rLabel = String(data.replyTo.label || '').trim();
      if (rText || rThumb || rLabel) {
        replyTo = {
          mode: data.replyTo.mode || 'msg',
          label: rLabel || 'Bạn đã trả lời tin nhắn',
          text: String(data.replyTo.text || ''),
          thumbSrc: rThumb
        };
      }
    }

    var msg = {
      id: data.id ? String(data.id) : uid('msg'),
      type: type,
      breakGroup: Boolean(data.breakGroup),
      isForwarded: isMeta ? false : Boolean(data.isForwarded),
      reaction: VALID_REACTIONS.indexOf(data.reaction) !== -1 ? data.reaction : null,
      seenBy: Array.isArray(data.seenBy) ? data.seenBy.slice() : [],
      replyTo: replyTo
    };

    if (!isMeta) {
      msg.senderId = senderId;
    }

    if (type === 'text') {
      msg.text = String(data.text || '').replace(/\r\n/g, '\n');
      msg.disableBigEmoji = Boolean(data.disableBigEmoji);
    } else if (type === 'image') {
      var imgs = Array.isArray(data.images) ? data.images.filter(Boolean).slice(0, 6) : [];
      if (imgs.length === 0) return null;
      msg.images = imgs;
      msg.extraCount = Math.max(0, Math.floor(Number(data.extraCount) || 0));
      msg.maxWidthPercent = Math.min(75, Math.max(35, Math.round(Number(data.maxWidthPercent) || 64)));
      msg.showForwardBtn = Boolean(data.showForwardBtn);
    } else if (type === 'sticker') {
      var src = String(data.src || '').trim();
      if (!src) return null;
      msg.src = src;
      msg.size = Math.min(180, Math.max(80, Math.round(Number(data.size) || 125)));
      msg.showForwardBtn =
        typeof data.showForwardBtn === 'boolean'
          ? data.showForwardBtn
          : senderId !== 'me';
    } else if (type === 'voice') {
      msg.duration = String(data.duration || '0:14').trim() || '0:14';
      msg.waveSeed = Number.isFinite(Number(data.waveSeed))
        ? Math.floor(Number(data.waveSeed))
        : randomWaveSeed();
    } else if (type === 'call') {
      msg.callType = data.callType === 'video' ? 'video' : 'audio';
      msg.callStatus =
        ['ended', 'missed', 'cancelled'].indexOf(data.callStatus) !== -1
          ? data.callStatus
          : 'ended';
      msg.durationText = String(data.durationText || '').trim();
      msg.showCallbackBtn = Boolean(data.showCallbackBtn);
    } else if (type === 'unsent') {
      msg.customText = String(data.customText || '').trim();
      msg.isForwarded = false;
      msg.replyTo = null;
    } else if (type === 'timestamp') {
      msg.text = String(data.text || '').trim();
      if (!msg.text) return null;
    } else if (type === 'unread_divider') {
      msg.text = String(data.text || 'Tin nhắn chưa đọc').trim() || 'Tin nhắn chưa đọc';
    } else if (type === 'system_notice') {
      msg.text = String(data.text || '').trim();
      if (!msg.text) return null;
      msg.actionText = String(data.actionText || '').trim();
      msg.showLockIcon = Boolean(data.showLockIcon);
    } else {
      return null;
    }

    return msg;
  }

  var listeners = [];

  var store = {
    uid: uid,
    createDefaultState: createDefaultState,

    get: function () {
      return window.ChatSim.state;
    },

    getUI: function () {
      return uiState;
    },

    subscribe: function (fn) {
      if (typeof fn === 'function' && listeners.indexOf(fn) === -1) {
        listeners.push(fn);
      }
      return function unsubscribe() {
        listeners = listeners.filter(function (item) {
          return item !== fn;
        });
      };
    },

    notify: function (reason) {
      var s = window.ChatSim.state;
      listeners.forEach(function (fn) {
        try {
          fn(s, uiState, reason || 'update');
        } catch (err) {
          console.error('[ChatSim] Lỗi listener:', err);
        }
      });
    },

    setActiveTab: function (tabName) {
      uiState.activeTab = tabName;
      store.notify('ui:tab');
    },

    setComposerType: function (type) {
      var valid = ['text', 'image', 'sticker', 'voice', 'call', 'unsent', 'meta'];
      if (valid.indexOf(type) === -1) return;
      uiState.composerType = type;
      uiState.replyThumbArmed = false;
      store.notify('ui:composerType');
    },

    setActiveStickerPack: function (packId) {
      uiState.activeStickerPack = String(packId || '');
      store.notify('ui:stickerPack');
    },

    setDraftImages: function (images) {
      uiState.draftImages = Array.isArray(images) ? images.slice(0, 6) : [];
      store.notify('ui:draftImages');
    },

    addDraftImage: function (src) {
      if (!src) return false;
      if (uiState.draftImages.length >= 6) return false;
      uiState.draftImages.push(src);
      store.notify('ui:draftImages');
      return true;
    },

    removeDraftImage: function (index) {
      if (index < 0 || index >= uiState.draftImages.length) return;
      uiState.draftImages.splice(index, 1);
      store.notify('ui:draftImages');
    },

    setDraftStickerSrc: function (src) {
      uiState.draftStickerSrc = String(src || '');
      store.notify('ui:draftSticker');
    },

    randomizeDraftVoiceSeed: function () {
      uiState.draftVoiceSeed = randomWaveSeed();
      store.notify('ui:voiceSeed');
      return uiState.draftVoiceSeed;
    },

    setDraftReply: function (replyObj) {
      if (!replyObj) {
        uiState.draftReply = null;
        uiState.replyThumbArmed = false;
      } else {
        uiState.draftReply = {
          mode: replyObj.mode || 'msg',
          label: String(replyObj.label || ''),
          text: String(replyObj.text || ''),
          thumbSrc: String(replyObj.thumbSrc || '')
        };
      }
      store.notify('ui:draftReply');
    },

    updateDraftReply: function (patch) {
      if (!uiState.draftReply) {
        uiState.draftReply = {
          mode: 'custom',
          label: 'Bạn đã trả lời tin nhắn',
          text: '',
          thumbSrc: ''
        };
      }
      if (patch && typeof patch === 'object') {
        Object.keys(patch).forEach(function (k) {
          if (Object.prototype.hasOwnProperty.call(uiState.draftReply, k)) {
            uiState.draftReply[k] = patch[k];
          }
        });
      }
      store.notify('ui:draftReply');
    },

    setReplyThumbArmed: function (armed) {
      uiState.replyThumbArmed = Boolean(armed);
    },

    toggleMsgManagerPanel: function (msgId, panel) {
      if (
        uiState.openMsgPanel &&
        uiState.openMsgPanel.id === msgId &&
        uiState.openMsgPanel.panel === panel
      ) {
        uiState.openMsgPanel = null;
      } else {
        uiState.openMsgPanel = { id: msgId, panel: panel };
      }
      store.notify('ui:msgPanel');
    },

    setMobileView: function (viewName) {
      uiState.mobileView = viewName === 'preview' ? 'preview' : 'editor';
      store.notify('ui:mobile');
    },

    setActiveSender: function (senderId) {
      uiState.activeSenderId = senderId;
      if (senderId !== 'me') {
        uiState.selectedOtherId = senderId;
      }
      store.notify('ui:sender');
    },

    toggleSenderRole: function () {
      var s = window.ChatSim.state;
      if (s.header.chatType === 'group') {
        var order = ['me'].concat(
          s.participants.map(function (p) {
            return p.id;
          })
        );
        var idx = order.indexOf(uiState.activeSenderId);
        var nextId = order[(idx + 1) % order.length] || 'me';
        store.setActiveSender(nextId);
      } else {
        var firstOther = s.participants[0] ? s.participants[0].id : 'other_1';
        var next = uiState.activeSenderId === 'me' ? firstOther : 'me';
        store.setActiveSender(next);
      }
    },

    setChatType: function (chatType) {
      var s = window.ChatSim.state;
      var normalized = chatType === 'group' ? 'group' : 'direct';
      if (s.header.chatType === normalized) return;
      s.header.chatType = normalized;
      if (normalized === 'group') {
        if (s.header.name === 'Lương Quyền Ngọc Tú') {
          s.header.name = 'Nhóm Dự Án';
        }
        if (s.participants.length === 0) {
          s.participants.push({ id: uid('other'), name: 'Thành viên 1', avatar: '' });
        }
        if (!s.participants.some(function (p) { return p.id === uiState.selectedOtherId; })) {
          uiState.selectedOtherId = s.participants[0].id;
        }
      } else {
        if (s.header.name === 'Nhóm Dự Án' && s.participants[0]) {
          s.header.name = s.participants[0].name;
        }
        uiState.selectedOtherId = s.participants[0] ? s.participants[0].id : 'other_1';
        if (uiState.activeSenderId !== 'me') {
          uiState.activeSenderId = uiState.selectedOtherId;
        }
      }
      store.notify('header:chatType');
    },

    setHeaderName: function (name) {
      window.ChatSim.state.header.name = String(name || '');
      store.notify('header:name');
    },

    setEmojiStyle: function (style) {
      var valid = ['auto', 'apple', 'google', 'system'];
      if (valid.indexOf(style) === -1) return;
      window.ChatSim.state.emojiStyle = style;
      store.notify('emoji:style');
    },

    setPreviewZoom: function (zoom) {
      var z = Number(zoom);
      if ([75, 100, 125].indexOf(z) === -1) return;
      window.ChatSim.state.device.previewZoom = z;
      store.notify('device:zoom');
    },

    setOS: function (os) {
      var normalized = os === 'android' ? 'android' : 'ios';
      var s = window.ChatSim.state;
      if (s.device.os === normalized) return;
      s.device.os = normalized;
      // Tự đồng bộ nút i theo OS nhưng người dùng vẫn có thể bật/tắt lẻ sau đó
      s.header.showInfoBtn = normalized === 'android';
      store.notify('device:os');
    },

    setDevicePreset: function (presetKey) {
      var dims = DEVICE_PRESETS[presetKey];
      if (!dims) return;
      var d = window.ChatSim.state.device;
      d.preset = presetKey;
      d.width = dims.width;
      d.height = dims.height;
      store.notify('device:preset');
    },

    updateDevice: function (patch) {
      if (!patch || typeof patch !== 'object') return;
      var d = window.ChatSim.state.device;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(d, k)) {
          d[k] = patch[k];
        }
      });
      store.notify('device:update');
    },

    updateStatusBar: function (patch, reason) {
      if (!patch || typeof patch !== 'object') return;
      var sb = window.ChatSim.state.statusBar;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(sb, k)) {
          sb[k] = patch[k];
        }
      });
      store.notify(reason || 'statusBar:update');
    },

    toggleAndroidNotifIcon: function (iconKey) {
      var sb = window.ChatSim.state.statusBar;
      if (!Array.isArray(sb.androidNotifIcons)) {
        sb.androidNotifIcons = [];
      }
      var idx = sb.androidNotifIcons.indexOf(iconKey);
      if (idx !== -1) {
        sb.androidNotifIcons.splice(idx, 1);
      } else {
        if (sb.androidNotifIcons.length >= 3) {
          return false;
        }
        sb.androidNotifIcons.push(iconKey);
      }
      store.notify('statusBar:notif');
      return true;
    },

    updateHeader: function (patch, reason) {
      if (!patch || typeof patch !== 'object') return;
      var h = window.ChatSim.state.header;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(h, k)) {
          h[k] = patch[k];
        }
      });
      store.notify(reason || 'header:update');
    },

    setActiveAvatarSlot: function (slot) {
      uiState.activeAvatarSlot = slot === 'secondary' ? 'secondary' : 'primary';
      store.notify('ui:avatarSlot');
    },

    setThemeMode: function (mode) {
      var normalized = mode === 'dark' ? 'dark' : 'light';
      var t = window.ChatSim.state.theme;
      t.mode = normalized;
      if (t.presetId === 'default_light' && normalized === 'dark') {
        t.presetId = 'default_dark';
      } else if (t.presetId === 'default_dark' && normalized === 'light') {
        t.presetId = 'default_light';
      }
      store.notify('theme:mode');
    },

    applyThemePreset: function (presetId) {
      var s = window.ChatSim.state;
      var t = s.theme;

      // Kiểm tra trong danh sách Theme tự lưu (RAM) trước
      var custom = uiState.customThemes.find(function (item) {
        return item.id === presetId;
      });
      if (custom && custom.theme) {
        var cloned = deepClone(custom.theme);
        cloned.presetId = custom.id;
        s.theme = cloned;
        store.notify('theme:preset');
        return;
      }

      var themesApi = window.ChatSim && window.ChatSim.themes;
      if (!themesApi) return;
      var preset = themesApi.getPresetById(presetId);
      if (!preset) return;

      t.presetId = preset.id;
      t.mode = preset.mode === 'dark' ? 'dark' : 'light';
      t.bubbleColorMode = preset.bubbleColorMode || 'solid';
      t.myBubbleColor = preset.myBubbleColor || '#0084FF';
      t.myBubbleGradTop = preset.myBubbleGradTop || '#00B2FF';
      t.myBubbleGradMid = preset.myBubbleGradMid || '#0084FF';
      t.myBubbleGradBot = preset.myBubbleGradBot || '#006AFF';
      t.accentColor = preset.accentColor || '#0084FF';

      var pal = preset.palette && preset.palette[t.mode];
      if (t.customOverrides && pal) {
        t.customOverrides.enabled = false;
        t.customOverrides.otherBubbleBg = pal.otherBubbleBg || '#F0F0F0';
        t.customOverrides.otherBubbleAlpha = 1;
        t.customOverrides.myTextColor = pal.myTextColor || '#FFFFFF';
        t.customOverrides.otherTextColor = pal.otherBubbleText || '#050505';
        t.customOverrides.systemTextColor = '';
        t.customOverrides.separateIconColor = false;
        t.customOverrides.iconColor = t.accentColor;
      }

      store.notify('theme:preset');
    },

    updateTheme: function (patch) {
      if (!patch || typeof patch !== 'object') return;
      var t = window.ChatSim.state.theme;
      Object.keys(patch).forEach(function (k) {
        if (k === 'customOverrides' || k === 'wallpaper') return;
        if (Object.prototype.hasOwnProperty.call(t, k)) {
          t[k] = patch[k];
        }
      });
      store.notify('theme:update');
    },

    updateThemeOverrides: function (patch) {
      if (!patch || typeof patch !== 'object') return;
      var ov = window.ChatSim.state.theme.customOverrides;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(ov, k)) {
          ov[k] = patch[k];
        }
      });
      store.notify('theme:overrides');
    },

    updateWallpaper: function (patch, reason) {
      if (!patch || typeof patch !== 'object') return;
      var wp = window.ChatSim.state.theme.wallpaper;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(wp, k)) {
          wp[k] = patch[k];
        }
      });
      store.notify(reason || 'theme:wallpaper');
    },

    saveCustomTheme: function (rawName) {
      var s = window.ChatSim.state;
      var cleanName = String(rawName || '').trim();
      if (!cleanName) {
        cleanName = 'Theme tùy chỉnh ' + (uiState.customThemes.length + 1);
      }

      var snapshot = deepClone(s.theme);
      var basePresetId = s.theme.presetId || (s.theme.mode === 'dark' ? 'default_dark' : 'default_light');
      if (basePresetId.indexOf('custom_theme_') === 0) {
        var existingCustom = uiState.customThemes.find(function (c) { return c.id === basePresetId; });
        basePresetId = existingCustom && existingCustom.basePresetId
          ? existingCustom.basePresetId
          : (s.theme.mode === 'dark' ? 'default_dark' : 'default_light');
      }
      var id = uid('custom_theme');
      snapshot.presetId = id;

      var screen = document.getElementById('phone-screen');
      var computedBg = screen ? screen.style.getPropertyValue('--phone-bg') : '';
      var previewBg = computedBg || (snapshot.mode === 'dark' ? '#111827' : '#FFFFFF');
      var previewBubble =
        snapshot.bubbleColorMode === 'gradient'
          ? 'linear-gradient(135deg, ' + snapshot.myBubbleGradTop + ', ' + snapshot.myBubbleGradBot + ')'
          : snapshot.myBubbleColor || '#0084FF';

      var entry = {
        id: id,
        name: cleanName,
        basePresetId: basePresetId,
        theme: snapshot,
        previewBg: previewBg,
        previewBubble: previewBubble
      };
      uiState.customThemes.push(entry);
      s.theme.presetId = id;
      store.notify('theme:customSave');
      return entry;
    },

    deleteCustomTheme: function (id) {
      var before = uiState.customThemes.length;
      uiState.customThemes = uiState.customThemes.filter(function (item) {
        return item.id !== id;
      });
      if (uiState.customThemes.length === before) return false;
      var t = window.ChatSim.state.theme;
      if (t.presetId === id) {
        t.presetId = t.mode === 'dark' ? 'default_dark' : 'default_light';
      }
      store.notify('theme:customDelete');
      return true;
    },

    updateBottomBar: function (patch, reason) {
      if (!patch || typeof patch !== 'object') return;
      var bb = window.ChatSim.state.bottomBar;
      Object.keys(patch).forEach(function (k) {
        if (k === 'quickReaction') return;
        if (Object.prototype.hasOwnProperty.call(bb, k)) {
          bb[k] = patch[k];
        }
      });
      store.notify(reason || 'bottomBar:update');
    },

    updateQuickReaction: function (patch) {
      if (!patch || typeof patch !== 'object') return;
      var qr = window.ChatSim.state.bottomBar.quickReaction;
      Object.keys(patch).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(qr, k)) {
          qr[k] = patch[k];
        }
      });
      store.notify('bottomBar:quickReaction');
    },

    addTextMessage: function (senderId, text, options) {
      var cleanText = String(text || '').replace(/\r\n/g, '\n');
      if (!cleanText.trim()) return null;
      var opts = options || {};
      return store.addMessage({
        type: 'text',
        senderId: senderId || 'me',
        text: cleanText,
        disableBigEmoji: Boolean(opts.disableBigEmoji),
        breakGroup: Boolean(opts.breakGroup),
        isForwarded: Boolean(opts.isForwarded),
        replyTo: opts.replyTo || null
      });
    },

    addMessage: function (data) {
      var msg = buildNormalizedMessage(data);
      if (!msg) return null;
      window.ChatSim.state.messages.push(msg);
      store.notify('messages:add');
      return msg;
    },

    insertMessageAt: function (index, data) {
      var msg = buildNormalizedMessage(data);
      if (!msg) return null;
      var msgs = window.ChatSim.state.messages;
      var safeIdx = Math.max(0, Math.min(msgs.length, Math.floor(Number(index) || 0)));
      msgs.splice(safeIdx, 0, msg);
      store.notify('messages:insert');
      return msg;
    },

    moveMessage: function (fromIndex, toIndex) {
      var msgs = window.ChatSim.state.messages;
      if (!Array.isArray(msgs) || msgs.length < 2) return false;
      var from = Math.floor(Number(fromIndex));
      var to = Math.floor(Number(toIndex));
      if (from < 0 || from >= msgs.length || to < 0 || to >= msgs.length || from === to) {
        return false;
      }
      var moved = msgs.splice(from, 1)[0];
      msgs.splice(to, 0, moved);
      store.notify('messages:reorder');
      return true;
    },

    appendMessages: function (rawList) {
      if (!Array.isArray(rawList) || rawList.length === 0) return 0;
      var added = 0;
      for (var i = 0; i < rawList.length; i++) {
        var msg = buildNormalizedMessage(rawList[i]);
        if (msg) {
          window.ChatSim.state.messages.push(msg);
          added++;
        }
      }
      if (added > 0) {
        store.notify('messages:add');
      }
      return added;
    },

    replaceAllMessages: function (rawList) {
      var nextList = [];
      if (Array.isArray(rawList)) {
        for (var i = 0; i < rawList.length; i++) {
          var msg = buildNormalizedMessage(rawList[i]);
          if (msg) nextList.push(msg);
        }
      }
      window.ChatSim.state.messages = nextList;
      uiState.selectedMessageId = null;
      uiState.openMsgPanel = null;
      store.notify('messages:replace');
      return nextList.length;
    },

    selectMessage: function (msgId) {
      var s = window.ChatSim.state;
      var exists = msgId && s.messages.some(function (m) { return m.id === msgId; });
      var nextId = exists ? msgId : null;
      if (uiState.selectedMessageId === nextId) return;
      uiState.selectedMessageId = nextId;
      store.notify('ui:select');
    },

    clearSelection: function () {
      if (!uiState.selectedMessageId) return;
      uiState.selectedMessageId = null;
      store.notify('ui:select');
    },

    setCustomThemes: function (list) {
      uiState.customThemes = Array.isArray(list) ? deepClone(list) : [];
    },

    setExportOptions: function (patch) {
      if (!patch || typeof patch !== 'object') return;
      if (patch.format === 'png' || patch.format === 'jpg') {
        uiState.exportFormat = patch.format;
      }
      if ([1, 2, 3].indexOf(Number(patch.scale)) !== -1) {
        uiState.exportScale = Number(patch.scale);
      }
      store.notify('ui:export');
    },

    hydrateState: function (loadedState, loadedCustomThemes, reason) {
      var base = createDefaultState();
      var merged = mergeObjects(base, loadedState || {});
      if (!Array.isArray(merged.participants) || merged.participants.length === 0) {
        merged.participants = deepClone(base.participants);
      }
      if (!Array.isArray(merged.messages)) {
        merged.messages = [];
      }
      window.ChatSim.state = merged;

      if (Array.isArray(loadedCustomThemes)) {
        uiState.customThemes = deepClone(loadedCustomThemes);
      }
      uiState.activeSenderId = 'me';
      uiState.selectedOtherId = merged.participants[0] ? merged.participants[0].id : 'other_1';
      uiState.selectedMessageId = null;
      uiState.openMsgPanel = null;
      uiState.draftImages = [];
      uiState.draftStickerSrc = '';
      uiState.draftReply = null;
      uiState.replyThumbArmed = false;

      if (reason !== null) {
        store.notify(reason || 'state:hydrate');
      }
    },

    updateMessage: function (msgId, patch, reason) {
      if (!patch || typeof patch !== 'object') return false;
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg) return false;
      Object.keys(patch).forEach(function (k) {
        if (k === 'id' || k === 'type') return;
        msg[k] = patch[k];
      });
      store.notify(reason || 'messages:update');
      return true;
    },

    toggleMessageReaction: function (msgId, emoji) {
      if (VALID_REACTIONS.indexOf(emoji) === -1) return;
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg) return;
      msg.reaction = msg.reaction === emoji ? null : emoji;
      store.notify('messages:update');
    },

    toggleMessageSeenBy: function (msgId, memberId) {
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg) return;
      if (!Array.isArray(msg.seenBy)) {
        msg.seenBy = [];
      }
      var targetId = memberId || (s.participants[0] ? s.participants[0].id : 'other_1');
      var idx = msg.seenBy.indexOf(targetId);
      if (idx !== -1) {
        msg.seenBy.splice(idx, 1);
      } else {
        if (s.header.chatType === 'direct') {
          msg.seenBy = [targetId];
        } else {
          msg.seenBy.push(targetId);
        }
      }
      store.notify('messages:update');
    },

    clearMessageSeenBy: function (msgId) {
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg) return;
      msg.seenBy = [];
      store.notify('messages:update');
    },

    randomizeMessageVoiceSeed: function (msgId) {
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg || msg.type !== 'voice') return;
      msg.waveSeed = randomWaveSeed();
      store.notify('messages:update');
    },

    setDeliveryStatus: function (status) {
      if (VALID_DELIVERY_STATUSES.indexOf(status) === -1) return;
      window.ChatSim.state.deliveryStatus = status;
      store.notify('delivery:status');
    },

    setDeliveryStyle: function (style) {
      if (VALID_DELIVERY_STYLES.indexOf(style) === -1) return;
      window.ChatSim.state.deliveryStyle = style;
      store.notify('delivery:style');
    },

    getValidReactions: function () {
      return VALID_REACTIONS.slice();
    },

    deleteMessage: function (msgId) {
      var s = window.ChatSim.state;
      s.messages = s.messages.filter(function (m) {
        return m.id !== msgId;
      });
      if (uiState.openMsgPanel && uiState.openMsgPanel.id === msgId) {
        uiState.openMsgPanel = null;
      }
      if (uiState.selectedMessageId === msgId) {
        uiState.selectedMessageId = null;
      }
      store.notify('messages:delete');
    },

    toggleMessageBreakGroup: function (msgId) {
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg) return;
      msg.breakGroup = !msg.breakGroup;
      store.notify('messages:update');
    },

    toggleMessageBigEmoji: function (msgId) {
      var s = window.ChatSim.state;
      var msg = s.messages.find(function (m) {
        return m.id === msgId;
      });
      if (!msg || msg.type !== 'text') return;
      msg.disableBigEmoji = !msg.disableBigEmoji;
      store.notify('messages:update');
    },

    addParticipant: function (name) {
      var trimmed = String(name || '').trim();
      if (!trimmed) return null;
      var p = {
        id: uid('other'),
        name: trimmed,
        avatar: ''
      };
      window.ChatSim.state.participants.push(p);
      store.notify('participants:add');
      return p;
    },

    updateParticipantName: function (id, name) {
      var p = window.ChatSim.state.participants.find(function (item) {
        return item.id === id;
      });
      if (!p) return;
      p.name = String(name || '');
      store.notify('participants:update');
    },

    removeParticipant: function (id) {
      var s = window.ChatSim.state;
      // Giữ tối thiểu 1 thành viên ở chế độ Nhóm chat
      if (s.participants.length <= 1) {
        return false;
      }
      s.participants = s.participants.filter(function (p) {
        return p.id !== id;
      });
      if (uiState.selectedOtherId === id) {
        uiState.selectedOtherId = s.participants[0].id;
      }
      if (uiState.activeSenderId === id) {
        uiState.activeSenderId = s.participants[0].id;
      }
      store.notify('participants:remove');
      return true;
    },

    findParticipant: function (senderId) {
      var s = window.ChatSim.state;
      return s.participants.find(function (p) {
        return p.id === senderId;
      }) || null;
    },

    resetState: function () {
      var demoApi = window.ChatSim && window.ChatSim.demos;
      var fresh = demoApi && typeof demoApi.getDemoState === 'function'
        ? demoApi.getDemoState('iphone_light')
        : createDefaultState();
      window.ChatSim.state = deepClone(fresh);
      uiState.activeSenderId = 'me';
      uiState.selectedOtherId = window.ChatSim.state.participants[0].id;
      uiState.composerType = 'text';
      uiState.draftImages = [];
      uiState.draftStickerSrc = '';
      uiState.draftReply = null;
      uiState.replyThumbArmed = false;
      uiState.openMsgPanel = null;
      uiState.selectedMessageId = null;
      store.notify('state:reset');
    }
  };

  window.ChatSim.state = createDefaultState();
  window.ChatSim.store = store;
})();
