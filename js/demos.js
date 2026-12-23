/* ==========================================================================
   DEMOS.JS — 3 Kịch bản mẫu khởi đầu chuẩn Pha 5 (45B)
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeSvgTileWallpaper() {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">' +
        '<rect width="140" height="140" fill="#FFF7EA"/>' +
        '<g fill="#E6B87A" opacity="0.28">' +
          '<circle cx="28" cy="24" r="6"/>' +
          '<circle cx="20" cy="17" r="3"/>' +
          '<circle cx="28" cy="14" r="3"/>' +
          '<circle cx="36" cy="17" r="3"/>' +
          '<circle cx="102" cy="94" r="6"/>' +
          '<circle cx="94" cy="87" r="3"/>' +
          '<circle cx="102" cy="84" r="3"/>' +
          '<circle cx="110" cy="87" r="3"/>' +
        '</g>' +
        '<g fill="none" stroke="#D99B52" stroke-width="1.8" opacity="0.28" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M94 26h18l-2 22a3 3 0 0 1-3 2.7H99a3 3 0 0 1-3-2.7l-2-22z"/>' +
          '<path d="M91 26h24"/>' +
          '<path d="M106 16l-3 10"/>' +
          '<circle cx="100" cy="43" r="1.4" fill="#D99B52"/>' +
          '<circle cx="105" cy="44" r="1.4" fill="#D99B52"/>' +
          '<circle cx="103" cy="39" r="1.4" fill="#D99B52"/>' +
        '</g>' +
        '<g fill="none" stroke="#D99B52" stroke-width="1.8" opacity="0.26" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M24 98c0-6 5-10 11-10s11 4 11 10v6H24v-6z"/>' +
          '<path d="M26 90l-2-6 6 3M44 90l2-6-6 3"/>' +
          '<circle cx="31" cy="96" r="1.2" fill="#D99B52"/>' +
          '<circle cx="39" cy="96" r="1.2" fill="#D99B52"/>' +
        '</g>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  var DEMO_LIST = [
    {
      id: 'iphone_light',
      title: '1. iPhone Sáng chuẩn',
      badge: 'iOS · Sáng',
      description: '2 SIM, pin 86%, mặt trăng, kính mờ iOS, hội thoại gom nhóm + mốc thời gian + avatar Đã xem.'
    },
    {
      id: 'android_dark',
      title: '2. Android Tối chuẩn',
      badge: 'Android · Tối',
      description: 'Tốc độ mạng 1.7 MB/s, Bluetooth, pin 64%, nút i, Reply ghi chú + Reaction ❤️.'
    },
    {
      id: 'milk_tea_cat',
      title: '3. Theme Trà Sữa / Mèo',
      badge: 'Gradient · Họa tiết',
      description: 'Nền họa tiết ấm, bong bóng Gradient dọc, vạch Tin nhắn chưa đọc & trạng thái Đã gửi.'
    }
  ];

  function buildDemoIphoneLight() {
    var base = window.ChatSim.store.createDefaultState();
    base.device.os = 'ios';
    base.device.preset = 'iphone_std';
    base.device.width = 390;
    base.device.height = 844;
    base.device.scrollMode = 'fixed';
    base.device.showMockup = false;
    base.device.notchType = 'none';

    base.statusBar.time = '21:26';
    base.statusBar.iosLeftIcon = 'moon';
    base.statusBar.iosTimePill = 'none';
    base.statusBar.simMode = 'dual';
    base.statusBar.signalLevel = 4;
    base.statusBar.signalLevel2 = 3;
    base.statusBar.networkType = 'wifi';
    base.statusBar.wifiLevel = 3;
    base.statusBar.showBluetooth = false;
    base.statusBar.showNetSpeed = false;
    base.statusBar.batteryLevel = 86;
    base.statusBar.batteryStyle = 'inside';
    base.statusBar.batterySaver = false;
    base.statusBar.batteryCharging = false;

    base.header.chatType = 'direct';
    base.header.unreadBadge = '84';
    base.header.name = 'Lương Quyền Ngọc Tú';
    base.header.statusText = 'Đang hoạt động';
    base.header.avatarRing = 'online';
    base.header.showCallBtn = true;
    base.header.showVideoBtn = true;
    base.header.showInfoBtn = false;
    base.header.enableBlur = true;
    base.header.blurOpacity = 0.78;

    base.theme.mode = 'light';
    base.theme.presetId = 'default_light';
    base.theme.bubbleColorMode = 'solid';
    base.theme.myBubbleColor = '#0084FF';
    base.theme.accentColor = '#0084FF';

    base.bottomBar.layout = 'full';
    base.bottomBar.placeholder = 'Nhắn tin';
    base.bottomBar.quickReaction = { type: 'like', value: '👍' };
    base.bottomBar.navBarStyle = 'auto';
    base.bottomBar.showKeyboard = false;

    base.participants = [
      { id: 'other_1', name: 'Lương Quyền Ngọc Tú', avatar: '' },
      { id: 'other_2', name: 'Minh Phúc', avatar: '' }
    ];

    base.messages = [
      {
        id: 'm_ios_1',
        type: 'timestamp',
        text: '20:45 HÔM NAY',
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_2',
        type: 'text',
        senderId: 'other_1',
        text: 'Tối nay cậu rảnh không, xem lại slide giúp mình một xíu nhé?',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_3',
        type: 'text',
        senderId: 'other_1',
        text: 'Mình mới cập nhật phần biểu đồ ở trang 6 với trang 7 rồi á',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_4',
        type: 'text',
        senderId: 'me',
        text: 'Ok cậu, để mình mở máy kiểm tra ngay đây',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_5',
        type: 'text',
        senderId: 'me',
        text: 'Gửi lại mình đường link bản mới nhất nha',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_6',
        type: 'timestamp',
        text: '21:20 HÔM NAY',
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_7',
        type: 'text',
        senderId: 'other_1',
        text: 'Link ở đây nè: https://example.vn/slide-v3',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_8',
        type: 'text',
        senderId: 'other_1',
        text: 'Có gì cần chỉnh thì gọi mình số 0912345678 hoặc nhắn @NgọcTú nhé!',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: '👍',
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_9',
        type: 'text',
        senderId: 'me',
        text: 'Mình xem xong rồi, bố cục gọn đẹp lắm luôn!',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_ios_10',
        type: 'text',
        senderId: 'me',
        text: 'Chốt bản này để sáng mai thuyết trình nha ✨',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: ['other_1'],
        replyTo: null
      }
    ];

    base.deliveryStatus = 'none';
    base.deliveryStyle = 'text';
    return base;
  }

  function buildDemoAndroidDark() {
    var base = window.ChatSim.store.createDefaultState();
    base.device.os = 'android';
    base.device.preset = 'android_std';
    base.device.width = 412;
    base.device.height = 915;
    base.device.scrollMode = 'fixed';
    base.device.showMockup = false;
    base.device.notchType = 'punch_hole';

    base.statusBar.time = '22:18';
    base.statusBar.androidNotifIcons = ['msg', 'app'];
    base.statusBar.simMode = 'single';
    base.statusBar.signalLevel = 4;
    base.statusBar.networkType = 'wifi';
    base.statusBar.wifiLevel = 3;
    base.statusBar.showBluetooth = true;
    base.statusBar.showNetSpeed = true;
    base.statusBar.netSpeedValue = '1.7';
    base.statusBar.netSpeedUnit = 'MB/s';
    base.statusBar.batteryLevel = 64;
    base.statusBar.batteryStyle = 'inside';
    base.statusBar.batterySaver = false;
    base.statusBar.batteryCharging = false;

    base.header.chatType = 'direct';
    base.header.unreadBadge = '';
    base.header.name = 'Minh Phúc';
    base.header.statusText = 'Đang hoạt động';
    base.header.avatarRing = 'online';
    base.header.showCallBtn = true;
    base.header.showVideoBtn = true;
    base.header.showInfoBtn = true;
    base.header.enableBlur = false;

    base.theme.mode = 'dark';
    base.theme.presetId = 'default_dark';
    base.theme.bubbleColorMode = 'solid';
    base.theme.myBubbleColor = '#0084FF';
    base.theme.accentColor = '#0084FF';

    base.bottomBar.layout = 'full';
    base.bottomBar.placeholder = 'Nhắn tin';
    base.bottomBar.quickReaction = { type: 'like', value: '👍' };
    base.bottomBar.navBarStyle = 'android_samsung';
    base.bottomBar.showKeyboard = false;

    base.participants = [
      { id: 'other_1', name: 'Minh Phúc', avatar: '' },
      { id: 'other_2', name: 'Thảo Vy', avatar: '' }
    ];

    base.messages = [
      {
        id: 'm_and_1',
        type: 'timestamp',
        text: 'TH 6 LÚC 22:10',
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_and_2',
        type: 'text',
        senderId: 'me',
        text: 'Quán bún bò góc đường cũ mở tới mấy giờ vậy ông?',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: '❤️',
        seenBy: [],
        replyTo: {
          mode: 'note',
          label: 'Bạn đã trả lời ghi chú của họ',
          text: 'Tối nay thèm bún bò quá có ai đi ăn khuya không 🍜',
          thumbSrc: ''
        }
      },
      {
        id: 'm_and_3',
        type: 'text',
        senderId: 'other_1',
        text: 'Mở tới tận 11h30 đêm luôn á, nước dùng hôm nay đậm đà lắm',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_and_4',
        type: 'text',
        senderId: 'other_1',
        text: 'Chờ 10 phút mình chạy qua đón nha!',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: '❤️',
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_and_5',
        type: 'text',
        senderId: 'me',
        text: 'Quá tuyệt vời, mình xuống cổng đợi sẵn đây',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: ['other_1'],
        replyTo: null
      }
    ];

    base.deliveryStatus = 'none';
    base.deliveryStyle = 'text';
    return base;
  }

  function buildDemoMilkTeaCat() {
    var base = window.ChatSim.store.createDefaultState();
    base.device.os = 'ios';
    base.device.preset = 'iphone_std';
    base.device.width = 390;
    base.device.height = 844;
    base.device.scrollMode = 'fixed';
    base.device.showMockup = false;
    base.device.notchType = 'island';

    base.statusBar.time = '15:40';
    base.statusBar.iosLeftIcon = 'none';
    base.statusBar.simMode = 'single';
    base.statusBar.signalLevel = 4;
    base.statusBar.networkType = '5g';
    base.statusBar.batteryLevel = 78;
    base.statusBar.batteryStyle = 'inside';

    base.header.chatType = 'direct';
    base.header.unreadBadge = '12';
    base.header.name = 'Bé Mèo Trà Sữa';
    base.header.statusText = 'Hoạt động 2 phút trước';
    base.header.avatarRing = 'story';
    base.header.showCallBtn = true;
    base.header.showVideoBtn = true;
    base.header.showInfoBtn = false;
    base.header.enableBlur = true;
    base.header.blurOpacity = 0.72;

    base.theme.mode = 'light';
    base.theme.presetId = 'cat_orange_cream';
    base.theme.bubbleColorMode = 'gradient';
    base.theme.myBubbleColor = '#D97706';
    base.theme.myBubbleGradTop = '#F59E0B';
    base.theme.myBubbleGradMid = '#D97706';
    base.theme.myBubbleGradBot = '#B45309';
    base.theme.accentColor = '#D97706';
    base.theme.wallpaper = {
      src: makeSvgTileWallpaper(),
      fitMode: 'tile',
      tileSize: 140,
      posX: 50,
      posY: 50,
      zoom: 100,
      overlayOpacity: 0.08,
      overlayColor: '#FFF7ED',
      blur: 0
    };
    base.theme.barsSolid = false;

    base.bottomBar.layout = 'compact';
    base.bottomBar.placeholder = 'Nhắn tin';
    base.bottomBar.inputBgAlpha = 0.88;
    base.bottomBar.quickReaction = { type: 'emoji', value: '🧋' };
    base.bottomBar.navBarStyle = 'ios_home';
    base.bottomBar.showKeyboard = false;

    base.participants = [
      { id: 'other_1', name: 'Bé Mèo Trà Sữa', avatar: '' },
      { id: 'other_2', name: 'Hoàng Nam', avatar: '' }
    ];

    base.messages = [
      {
        id: 'm_tea_1',
        type: 'timestamp',
        text: '15:30 22 THG 12',
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_tea_2',
        type: 'text',
        senderId: 'other_1',
        text: 'Chiều nay đặt trà sữa trân châu đường đen ít đá nha 🧋',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: '😆',
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_tea_3',
        type: 'text',
        senderId: 'me',
        text: 'Mình đặt sẵn 2 ly size L rồi nè!',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_tea_4',
        type: 'text',
        senderId: 'me',
        text: 'Thêm kem trứng nướng nữa cho béo ngậy luôn',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: ['other_1'],
        replyTo: null
      },
      {
        id: 'm_tea_5',
        type: 'unread_divider',
        text: 'Tin nhắn chưa đọc',
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_tea_6',
        type: 'text',
        senderId: 'me',
        text: 'Anh shipper báo 5 phút nữa tới cổng công ty đó cậu ơi',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      },
      {
        id: 'm_tea_7',
        type: 'text',
        senderId: 'me',
        text: 'Xuống sảnh lấy chung với mình nha 🐱',
        disableBigEmoji: false,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      }
    ];

    base.deliveryStatus = 'sent';
    base.deliveryStyle = 'text';
    return base;
  }

  function getDemoList() {
    return clone(DEMO_LIST);
  }

  function getDemoState(demoId) {
    if (demoId === 'android_dark') return buildDemoAndroidDark();
    if (demoId === 'milk_tea_cat') return buildDemoMilkTeaCat();
    return buildDemoIphoneLight();
  }

  window.ChatSim.demos = {
    getDemoList: getDemoList,
    getDemoState: getDemoState
  };
})();
