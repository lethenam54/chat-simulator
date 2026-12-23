/* ==========================================================================
   SCRIPT-PARSER.JS — Phân tích kịch bản hội thoại nhanh (42A)
   Cú pháp hỗ trợ: A:, B:, Tôi:, Tên thành viên:, [TIME], [UNREAD], [SYS]
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  function normalizeKey(str) {
    return String(str || '')
      .trim()
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function resolveSenderFromPrefix(rawPrefix, state) {
    var key = normalizeKey(rawPrefix);
    if (!key) return null;

    var participants = (state && Array.isArray(state.participants)) ? state.participants : [];
    var firstOther = participants[0] ? participants[0].id : 'other_1';

    if (key === 'a' || key === 'toi' || key === 'me' || key === 'ban' || key === 'minh') {
      return 'me';
    }
    if (key === 'b' || key === 'doi phuong' || key === 'other' || key === 'nguoi kia') {
      return firstOther;
    }

    // Ký tự đơn C, D, E... trong chế độ nhóm ánh xạ tới thành viên thứ 2, 3, 4...
    if (/^[c-z]$/.test(key)) {
      var idx = key.charCodeAt(0) - 98; // 'b' = 98 -> 0, 'c' = 99 -> 1
      if (participants[idx]) {
        return participants[idx].id;
      }
      return firstOther;
    }

    // Khớp theo tên thành viên trong participants
    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      var pNorm = normalizeKey(p.name);
      if (pNorm && (pNorm === key || pNorm.indexOf(key) !== -1 || key.indexOf(pNorm) !== -1)) {
        return p.id;
      }
    }

    // Khớp theo tên hiển thị trên Header (Chat 1-1)
    var headerName = state && state.header ? normalizeKey(state.header.name) : '';
    if (headerName && (headerName === key || headerName.indexOf(key) !== -1)) {
      return firstOther;
    }

    return null;
  }

  function parseScriptText(rawText, state) {
    var text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = text.split('\n');
    var result = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();
      if (!trimmed) continue;

      // 1. Mốc thời gian: [TIME] 23:04 12 THG 12
      var timeMatch = trimmed.match(/^\[(?:TIME|THOIGIAN|GIO)\]\s*(.+)$/i);
      if (timeMatch && timeMatch[1].trim()) {
        result.push({
          type: 'timestamp',
          text: timeMatch[1].trim()
        });
        continue;
      }

      // 2. Vạch Tin nhắn chưa đọc: [UNREAD] hoặc [UNREAD] Tin nhắn chưa đọc
      var unreadMatch = trimmed.match(/^\[(?:UNREAD|CHUADOC)\]\s*(.*)$/i);
      if (unreadMatch) {
        result.push({
          type: 'unread_divider',
          text: unreadMatch[1].trim() || 'Tin nhắn chưa đọc'
        });
        continue;
      }

      // 3. Thông báo hệ thống: [SYS] ...
      var sysMatch = trimmed.match(/^\[(?:SYS|SYSTEM|HETHONG)\]\s*(.+)$/i);
      if (sysMatch && sysMatch[1].trim()) {
        result.push({
          type: 'system_notice',
          text: sysMatch[1].trim(),
          actionText: '',
          showLockIcon: false
        });
        continue;
      }

      // 4. Bắt tiền tố "Tên: nội dung" — LOẠI TRỪ rõ http:, https:, mailto:, tel:, ftp:
      var isUrlOrScheme = /^(?:https?|mailto|tel|ftp):/i.test(trimmed);
      var prefixMatch = !isUrlOrScheme ? trimmed.match(/^([^:\n]{1,36}):\s*(.*)$/) : null;

      if (prefixMatch) {
        var candidatePrefix = prefixMatch[1].trim();
        var body = prefixMatch[2];
        var resolvedSender = resolveSenderFromPrefix(candidatePrefix, state);

        if (resolvedSender) {
          if (body.trim()) {
            result.push({
              type: 'text',
              senderId: resolvedSender,
              text: body.trim()
            });
          }
          continue;
        }
      }

      // 5. Dòng không khớp tiền tố -> nối xuống dòng vào tin text liền trước (hoặc tạo mới nếu là dòng đầu)
      var prev = result.length > 0 ? result[result.length - 1] : null;
      if (prev && prev.type === 'text') {
        prev.text = prev.text + '\n' + trimmed;
      } else {
        result.push({
          type: 'text',
          senderId: 'me',
          text: trimmed
        });
      }
    }

    return result;
  }

  function getSampleScript() {
    return [
      '[TIME] 23:04 12 THG 12',
      'B: Cậu ngủ chưa thế?',
      'B: Nhớ kiểm tra lại lịch hẹn sáng mai ở https://example.vn nhé',
      'A: Mình vẫn còn thức nè',
      'A: Để mình xem ngay rồi báo lại cậu nha 👍',
      '[UNREAD] Tin nhắn chưa đọc',
      'B: Ok cảm ơn cậu nhiều!'
    ].join('\n');
  }

  window.ChatSim.scriptParser = {
    parseScriptText: parseScriptText,
    getSampleScript: getSampleScript
  };
})();
