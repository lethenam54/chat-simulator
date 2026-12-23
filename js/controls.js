/* ==========================================================================
   CONTROLS.JS — Bảng điều khiển 5 tab, thanh soạn nhanh, nhóm chat & phím tắt
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  function showToast(message) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    container.appendChild(el);
    requestAnimationFrame(function () {
      el.classList.add('is-visible');
    });
    setTimeout(function () {
      el.classList.remove('is-visible');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }, 2200);
  }

  function getSenderLabel(state, senderId) {
    if (senderId === 'me') return 'Tôi';
    if (state.header.chatType === 'direct') {
      return state.header.name || 'Đối phương';
    }
    var p = state.participants.find(function (item) {
      return item.id === senderId;
    });
    return p ? (p.name || 'Thành viên') : 'Thành viên cũ';
  }

  function renderParticipantsEditor(state) {
    var listEl = document.getElementById('participants-list');
    var countEl = document.getElementById('group-member-count');
    if (!listEl) return;

    var participants = state.participants || [];
    if (countEl) {
      countEl.textContent = participants.length + ' thành viên';
    }

    var esc = window.ChatSim.emoji.escapeHtml;
    var canDelete = participants.length > 1;
    var html = '';

    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      var initials = (p.name || '?').trim().slice(0, 1).toUpperCase() || '?';
      html +=
        '<div class="participant-row" data-participant-id="' + esc(p.id) + '">' +
          '<span class="participant-dot">' + esc(initials) + '</span>' +
          '<input type="text" class="text-input participant-name-input" data-edit-member-id="' + esc(p.id) + '" value="' + esc(p.name) + '" placeholder="Tên thành viên">' +
          '<button type="button" class="btn-icon-del" data-del-member-id="' + esc(p.id) + '" title="' + (canDelete ? 'Xóa thành viên' : 'Cần giữ tối thiểu 1 thành viên') + '"' + (canDelete ? '' : ' disabled') + '>✕</button>' +
        '</div>';
    }

    listEl.innerHTML = html;
  }

  function renderGroupSenderChips(state, uiState) {
    var chipsEl = document.getElementById('group-sender-chips');
    if (!chipsEl) return;

    var isGroup = state.header.chatType === 'group';
    chipsEl.classList.toggle('is-hidden', !isGroup);
    if (!isGroup) return;

    var esc = window.ChatSim.emoji.escapeHtml;
    var html =
      '<button type="button" class="sender-chip is-me' + (uiState.activeSenderId === 'me' ? ' is-active' : '') + '" data-pick-sender="me">Tôi</button>';

    state.participants.forEach(function (p) {
      var active = uiState.activeSenderId === p.id ? ' is-active' : '';
      html +=
        '<button type="button" class="sender-chip' + active + '" data-pick-sender="' + esc(p.id) + '">' +
          esc(p.name || 'Thành viên') +
        '</button>';
    });

    chipsEl.innerHTML = html;
  }

  function getMessageSummaryText(state, m) {
    if (!m) return '';
    if (m.type === 'text') return m.text || '';
    if (m.type === 'image') {
      var n = Array.isArray(m.images) ? m.images.length : 0;
      var ex = m.extraCount > 0 ? (' (+' + m.extraCount + ')') : '';
      return '[Ảnh ×' + n + ex + ']';
    }
    if (m.type === 'sticker') return '[Sticker ' + (m.size || 125) + 'px]';
    if (m.type === 'voice') return '[Tin thoại ' + (m.duration || '0:14') + ']';
    if (m.type === 'call') {
      var kind = m.callType === 'video' ? 'video' : 'thoại';
      var st = m.callStatus === 'missed' ? 'nhỡ' : (m.callStatus === 'cancelled' ? 'đã hủy' : (m.durationText || 'đã kết thúc'));
      return '[Cuộc gọi ' + kind + ' · ' + st + ']';
    }
    if (m.type === 'unsent') {
      return m.customText || '[Tin nhắn đã thu hồi]';
    }
    if (m.type === 'timestamp') return m.text || '[Mốc thời gian]';
    if (m.type === 'unread_divider') return '— ' + (m.text || 'Tin nhắn chưa đọc') + ' —';
    if (m.type === 'system_notice') {
      return (m.showLockIcon ? '🔒 ' : '') + (m.text || '[Thông báo hệ thống]');
    }
    return '[' + m.type + ']';
  }

  function renderMessageManager(state, uiState) {
    var listEl = document.getElementById('message-manager-list');
    var countEl = document.getElementById('message-count-label');
    if (!listEl) return;

    var msgs = state.messages || [];
    if (countEl) {
      countEl.textContent = msgs.length + ' tin nhắn';
    }

    if (msgs.length === 0) {
      listEl.innerHTML = '<div class="msg-mgr-empty">Chưa có tin nhắn nào trong đoạn chat.</div>';
      return;
    }

    var esc = window.ChatSim.emoji.escapeHtml;
    var emojiApi = window.ChatSim.emoji;
    var validReactions = window.ChatSim.store.getValidReactions();
    var isGroup = state.header.chatType === 'group';
    var openPanel = uiState && uiState.openMsgPanel ? uiState.openMsgPanel : null;
    var html = '';

    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var isMeta = m.type === 'timestamp' || m.type === 'unread_divider' || m.type === 'system_notice';
      var isMe = m.senderId === 'me';
      var senderLabel =
        m.type === 'timestamp'
          ? 'Mốc thời gian'
          : m.type === 'unread_divider'
            ? 'Vạch chưa đọc'
            : m.type === 'system_notice'
              ? 'Hệ thống'
              : getSenderLabel(state, m.senderId);
      var itemClass = isMeta ? 'is-meta' : (isMe ? 'is-me' : 'is-other');
      var pureEmoji = m.type === 'text' ? emojiApi.countPureEmojis(m.text) : 0;
      var seenArr = Array.isArray(m.seenBy) ? m.seenBy : [];
      var hasSeen = seenArr.length > 0;
      var panelOpenHere = openPanel && openPanel.id === m.id ? openPanel.panel : null;

      var tagsHtml = '';
      if (m.replyTo) tagsHtml += '<span class="msg-mgr-tag is-blue">Reply</span>';
      if (m.isForwarded) tagsHtml += '<span class="msg-mgr-tag is-purple">Chuyển tiếp</span>';
      if (m.reaction) tagsHtml += '<span class="msg-mgr-tag">' + esc(m.reaction) + '</span>';
      if (hasSeen) {
        tagsHtml += '<span class="msg-mgr-tag is-green">Đã xem' + (isGroup ? ' (' + seenArr.length + ')' : '') + '</span>';
      }
      if (m.breakGroup && !isMeta && m.type !== 'sticker') {
        tagsHtml += '<span class="msg-mgr-tag">Tách cụm</span>';
      }

      var actionsHtml = '';
      if (!isMeta) {
        if (m.type !== 'unsent') {
          actionsHtml += '<button type="button" class="mgr-mini-btn" data-reply-msg="' + esc(m.id) + '" title="Trả lời tin nhắn này">Trả lời</button>';
        }
        actionsHtml +=
          '<button type="button" class="mgr-mini-btn' + (m.reaction || panelOpenHere === 'react' ? ' is-active' : '') + '" data-open-mgr-panel="react" data-msg-id="' + esc(m.id) + '" title="Thả cảm xúc (tối đa 1 trong 6 icon)">' +
            (m.reaction ? esc(m.reaction) : 'Cảm xúc') +
          '</button>';

        if (isGroup) {
          actionsHtml +=
            '<button type="button" class="mgr-mini-btn' + (hasSeen || panelOpenHere === 'seen' ? ' is-seen-active' : '') + '" data-open-mgr-panel="seen" data-msg-id="' + esc(m.id) + '" title="Chọn thành viên đã xem tại tin này">Đã xem' + (hasSeen ? ' (' + seenArr.length + ')' : '') + '</button>';
        } else {
          actionsHtml +=
            '<button type="button" class="mgr-mini-btn' + (hasSeen ? ' is-seen-active' : '') + '" data-toggle-seen-direct="' + esc(m.id) + '" title="Bật/tắt Avatar Đã xem tại tin này">Đã xem</button>';
        }

        actionsHtml +=
          '<button type="button" class="mgr-mini-btn' + (panelOpenHere === 'more' ? ' is-active' : '') + '" data-open-mgr-panel="more" data-msg-id="' + esc(m.id) + '" title="Tùy chọn thêm (Tách cụm, Chuyển tiếp, Sóng âm...)">Khác</button>';
      }

      actionsHtml += '<button type="button" class="mgr-mini-btn is-danger" data-del-msg="' + esc(m.id) + '" title="Xóa tin nhắn">Xóa</button>';

      // Drawer mở rộng ngay bên dưới hàng khi bấm Cảm xúc / Đã xem (Nhóm) / Khác
      var drawerHtml = '';
      if (!isMeta && panelOpenHere === 'react') {
        var reactBtns = validReactions.map(function (em) {
          return (
            '<button type="button" class="mgr-react-btn' + (m.reaction === em ? ' is-active' : '') + '" data-set-react="' + esc(em) + '" data-msg-id="' + esc(m.id) + '" title="Bấm lại để gỡ">' +
              esc(em) +
            '</button>'
          );
        }).join('');
        drawerHtml =
          '<div class="msg-mgr-drawer">' +
            '<span class="field-note">Chọn 1 cảm xúc:</span>' +
            reactBtns +
          '</div>';
      } else if (!isMeta && panelOpenHere === 'seen' && isGroup) {
        var memberChips = state.participants.map(function (p) {
          var active = seenArr.indexOf(p.id) !== -1;
          return (
            '<button type="button" class="chip-btn' + (active ? ' is-active' : '') + '" data-toggle-seen-member="' + esc(p.id) + '" data-msg-id="' + esc(m.id) + '">' +
              esc(p.name || 'Thành viên') +
            '</button>'
          );
        }).join('');
        drawerHtml =
          '<div class="msg-mgr-drawer">' +
            '<span class="field-note">Avatar đã xem:</span>' +
            memberChips +
            (hasSeen ? '<button type="button" class="mgr-mini-btn is-danger" data-clear-seen="' + esc(m.id) + '">Bỏ hết</button>' : '') +
          '</div>';
      } else if (!isMeta && panelOpenHere === 'more') {
        var moreBtns = '';
        if (m.type !== 'sticker') {
          moreBtns += '<button type="button" class="mgr-mini-btn' + (m.breakGroup ? ' is-active' : '') + '" data-toggle-break="' + esc(m.id) + '">Tách cụm</button>';
        }
        if (m.type !== 'unsent') {
          moreBtns += '<button type="button" class="mgr-mini-btn' + (m.isForwarded ? ' is-active' : '') + '" data-toggle-forwarded="' + esc(m.id) + '">Nhãn Đã chuyển tiếp</button>';
        }
        if (m.type === 'image' || m.type === 'sticker') {
          moreBtns += '<button type="button" class="mgr-mini-btn' + (m.showForwardBtn ? ' is-active' : '') + '" data-toggle-forward-btn="' + esc(m.id) + '">Nút Chuyển tiếp (↪)</button>';
        }
        if (m.type === 'voice') {
          moreBtns += '<button type="button" class="mgr-mini-btn" data-reroll-msg-voice="' + esc(m.id) + '">Đổi sóng âm</button>';
        }
        if (pureEmoji > 0) {
          moreBtns += '<button type="button" class="mgr-mini-btn' + (!m.disableBigEmoji ? ' is-active' : '') + '" data-toggle-big-emoji="' + esc(m.id) + '">Emoji to</button>';
        }
        drawerHtml = '<div class="msg-mgr-drawer">' + moreBtns + '</div>';
      }

      var selectedItemClass = uiState && uiState.selectedMessageId === m.id ? ' is-selected-item' : '';
      var isFirst = i === 0;
      var isLast = i === msgs.length - 1;

      html +=
        '<div class="msg-mgr-item ' + itemClass + selectedItemClass + '" data-msg-id="' + esc(m.id) + '" data-msg-index="' + i + '" draggable="false">' +
          '<div class="msg-mgr-top">' +
            '<span class="msg-drag-handle" title="Kéo thả để đổi thứ tự" aria-label="Kéo thả sắp xếp">⋮⋮</span>' +
            '<div class="msg-order-btns">' +
              '<button type="button" class="mgr-move-btn" data-move-msg="up" data-msg-index="' + i + '" title="Đưa lên"' + (isFirst ? ' disabled' : '') + '>↑</button>' +
              '<button type="button" class="mgr-move-btn" data-move-msg="down" data-msg-index="' + i + '" title="Đưa xuống"' + (isLast ? ' disabled' : '') + '>↓</button>' +
            '</div>' +
            '<div class="msg-mgr-body" data-select-msg="' + esc(m.id) + '" title="Bấm để mở Bảng sửa nhanh">' +
              '<div class="msg-mgr-meta">' +
                '<span class="msg-mgr-sender">' + esc(senderLabel) + '</span>' +
                tagsHtml +
              '</div>' +
              '<div class="msg-mgr-text">' + esc(getMessageSummaryText(state, m)) + '</div>' +
            '</div>' +
            '<div class="msg-mgr-actions">' + actionsHtml + '</div>' +
          '</div>' +
          drawerHtml +
        '</div>';
    }

    listEl.innerHTML = html;
  }

  function getMsgTypeLabel(type) {
    var map = {
      text: 'Văn bản',
      image: 'Ảnh / Album',
      sticker: 'Sticker',
      voice: 'Tin thoại',
      call: 'Cuộc gọi',
      unsent: 'Tin thu hồi',
      timestamp: 'Mốc thời gian',
      unread_divider: 'Vạch chưa đọc',
      system_notice: 'Thông báo hệ thống'
    };
    return map[type] || type;
  }

  function renderQuickEditPanel(state, uiState, reason) {
    var panelEl = document.getElementById('quick-edit-panel');
    if (!panelEl) return;

    var selectedId = uiState && uiState.selectedMessageId ? uiState.selectedMessageId : null;
    var msg = selectedId
      ? (state.messages || []).find(function (m) { return m.id === selectedId; })
      : null;

    if (!msg) {
      panelEl.classList.add('is-hidden');
      panelEl.innerHTML = '';
      panelEl.dataset.renderedMsgId = '';
      return;
    }

    panelEl.classList.remove('is-hidden');

    // Khi đang gõ chữ/kéo thông số trong chính #quick-edit-panel, không render đè để giữ con trỏ chuột
    if (reason === 'messages:quickEditInput' && panelEl.dataset.renderedMsgId === msg.id) {
      return;
    }
    if (
      panelEl.dataset.renderedMsgId === msg.id &&
      document.activeElement &&
      panelEl.contains(document.activeElement) &&
      (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT')
    ) {
      return;
    }

    var esc = window.ChatSim.emoji.escapeHtml;
    var validReactions = window.ChatSim.store.getValidReactions();
    var isMeta = msg.type === 'timestamp' || msg.type === 'unread_divider' || msg.type === 'system_notice';
    var isGroup = state.header.chatType === 'group';
    var seenArr = Array.isArray(msg.seenBy) ? msg.seenBy : [];
    var hasSeen = seenArr.length > 0;
    var msgIdx = (state.messages || []).findIndex(function (m) { return m.id === msg.id; });

    var fieldsHtml = '';

    // 1. Trường nội dung / thông số theo loại tin
    if (msg.type === 'text') {
      var pureEmoji = window.ChatSim.emoji.countPureEmojis(msg.text || '');
      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-text-input">Nội dung tin nhắn</label>' +
          '<textarea id="qe-text-input" class="text-input" rows="2" data-qe-field="text">' + esc(msg.text || '') + '</textarea>' +
        '</div>';
      if (pureEmoji > 0) {
        fieldsHtml +=
          '<label class="checkbox-inline">' +
            '<input type="checkbox" data-qe-check="disableBigEmoji"' + (msg.disableBigEmoji ? ' checked' : '') + '>' +
            '<span>Giữ khung nền cho 1–3 Emoji</span>' +
          '</label>';
      }
    } else if (msg.type === 'image') {
      fieldsHtml +=
        '<div class="card-row">' +
          '<div class="range-field">' +
            '<div class="range-head">' +
              '<label class="field-label" for="qe-img-width">Độ rộng ảnh/album</label>' +
              '<span class="range-val" id="qe-img-width-val">' + (msg.maxWidthPercent || 64) + '%</span>' +
            '</div>' +
            '<input type="range" id="qe-img-width" class="range-input" min="35" max="75" value="' + (msg.maxWidthPercent || 64) + '" data-qe-range="maxWidthPercent">' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label" for="qe-img-extra">Lớp phủ +N (0 = ẩn)</label>' +
            '<input type="number" id="qe-img-extra" class="text-input" min="0" max="999" value="' + (msg.extraCount || 0) + '" data-qe-num="extraCount">' +
          '</div>' +
        '</div>' +
        '<label class="checkbox-inline">' +
          '<input type="checkbox" data-qe-check="showForwardBtn"' + (msg.showForwardBtn ? ' checked' : '') + '>' +
          '<span>Hiện nút Chuyển tiếp (↪)</span>' +
        '</label>';
    } else if (msg.type === 'sticker') {
      fieldsHtml +=
        '<div class="range-field">' +
          '<div class="range-head">' +
            '<label class="field-label" for="qe-sticker-size">Kích thước Sticker</label>' +
            '<span class="range-val" id="qe-sticker-size-val">' + (msg.size || 125) + 'px</span>' +
          '</div>' +
          '<input type="range" id="qe-sticker-size" class="range-input" min="80" max="180" value="' + (msg.size || 125) + '" data-qe-range="size">' +
        '</div>' +
        '<label class="checkbox-inline">' +
          '<input type="checkbox" data-qe-check="showForwardBtn"' + (msg.showForwardBtn ? ' checked' : '') + '>' +
          '<span>Hiện nút Chuyển tiếp (↪)</span>' +
        '</label>';
    } else if (msg.type === 'voice') {
      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-voice-dur">Thời lượng tin thoại</label>' +
          '<div class="inline-input-row">' +
            '<input type="text" id="qe-voice-dur" class="text-input" maxlength="8" value="' + esc(msg.duration || '0:14') + '" data-qe-field="duration">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-qe-reroll-voice="1">Đổi sóng âm</button>' +
          '</div>' +
        '</div>';
    } else if (msg.type === 'call') {
      fieldsHtml +=
        '<div class="card-row">' +
          '<div class="field-group">' +
            '<label class="field-label" for="qe-call-type">Loại cuộc gọi</label>' +
            '<select id="qe-call-type" class="select-input" data-qe-select="callType">' +
              '<option value="audio"' + (msg.callType !== 'video' ? ' selected' : '') + '>Gọi thoại</option>' +
              '<option value="video"' + (msg.callType === 'video' ? ' selected' : '') + '>Gọi video</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label" for="qe-call-status">Trạng thái</label>' +
            '<select id="qe-call-status" class="select-input" data-qe-select="callStatus">' +
              '<option value="ended"' + (msg.callStatus === 'ended' ? ' selected' : '') + '>Đã kết thúc</option>' +
              '<option value="missed"' + (msg.callStatus === 'missed' ? ' selected' : '') + '>Cuộc gọi nhỡ</option>' +
              '<option value="cancelled"' + (msg.callStatus === 'cancelled' ? ' selected' : '') + '>Đã hủy</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label" for="qe-call-dur">Dòng phụ / Thời lượng</label>' +
          '<input type="text" id="qe-call-dur" class="text-input" maxlength="32" value="' + esc(msg.durationText || '') + '" data-qe-field="durationText">' +
        '</div>' +
        '<label class="checkbox-inline">' +
          '<input type="checkbox" data-qe-check="showCallbackBtn"' + (msg.showCallbackBtn ? ' checked' : '') + '>' +
          '<span>Hiện nút "GỌI LẠI"</span>' +
        '</label>';
    } else if (msg.type === 'unsent') {
      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-unsent-text">Nội dung thu hồi (để trống để tự điền)</label>' +
          '<input type="text" id="qe-unsent-text" class="text-input" value="' + esc(msg.customText || '') + '" data-qe-field="customText" placeholder="Bạn / [Tên] đã thu hồi một tin nhắn">' +
        '</div>';
    } else if (msg.type === 'timestamp' || msg.type === 'unread_divider') {
      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-meta-text">Nội dung hiển thị</label>' +
          '<input type="text" id="qe-meta-text" class="text-input" value="' + esc(msg.text || '') + '" data-qe-field="text">' +
        '</div>';
    } else if (msg.type === 'system_notice') {
      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-sys-text">Nội dung thông báo</label>' +
          '<input type="text" id="qe-sys-text" class="text-input" value="' + esc(msg.text || '') + '" data-qe-field="text">' +
        '</div>' +
        '<div class="field-group">' +
          '<label class="field-label" for="qe-sys-action">Chữ nổi màu accent (tùy chọn)</label>' +
          '<input type="text" id="qe-sys-action" class="text-input" value="' + esc(msg.actionText || '') + '" data-qe-field="actionText" placeholder="vd: Đổi, Tìm hiểu thêm">' +
        '</div>' +
        '<label class="checkbox-inline">' +
          '<input type="checkbox" data-qe-check="showLockIcon"' + (msg.showLockIcon ? ' checked' : '') + '>' +
          '<span>Hiện icon ổ khóa E2EE</span>' +
        '</label>';
    }

    // 2. Đổi người gửi, 6 Reaction, Đã xem, Tách cụm & Đã chuyển tiếp (cho tin hội thoại)
    if (!isMeta) {
      var senderOptions = '<option value="me"' + (msg.senderId === 'me' ? ' selected' : '') + '>Tôi (bên phải)</option>';
      if (isGroup) {
        (state.participants || []).forEach(function (p) {
          senderOptions +=
            '<option value="' + esc(p.id) + '"' + (msg.senderId === p.id ? ' selected' : '') + '>' +
              esc(p.name || 'Thành viên') +
            '</option>';
        });
      } else {
        var firstOtherId = state.participants[0] ? state.participants[0].id : 'other_1';
        senderOptions +=
          '<option value="' + esc(firstOtherId) + '"' + (msg.senderId !== 'me' ? ' selected' : '') + '>' +
            esc(state.header.name || 'Đối phương') + ' (bên trái)' +
          '</option>';
      }

      fieldsHtml +=
        '<div class="field-group">' +
          '<label class="field-label" for="qe-sender-select">Người gửi</label>' +
          '<select id="qe-sender-select" class="select-input" data-qe-select="senderId">' + senderOptions + '</select>' +
        '</div>';

      // 6 Reaction chuẩn Messenger
      var reactHtml = validReactions.map(function (em) {
        return (
          '<button type="button" class="mgr-react-btn' + (msg.reaction === em ? ' is-active' : '') + '" data-qe-react="' + esc(em) + '" title="Bấm lại để gỡ">' +
            esc(em) +
          '</button>'
        );
      }).join('');
      fieldsHtml +=
        '<div class="quick-edit-react-row">' +
          '<span class="field-label" style="margin-right:4px;">Cảm xúc:</span>' +
          reactHtml +
        '</div>';

      // Bật/tắt Đã xem
      if (isGroup) {
        var seenChips = (state.participants || []).map(function (p) {
          var active = seenArr.indexOf(p.id) !== -1;
          return (
            '<button type="button" class="chip-btn' + (active ? ' is-active' : '') + '" data-qe-seen-member="' + esc(p.id) + '">' +
              esc(p.name || 'Thành viên') +
            '</button>'
          );
        }).join('');
        fieldsHtml +=
          '<div class="field-group">' +
            '<span class="field-label">Đặt mốc Đã xem tại đây:</span>' +
            '<div class="chip-toggle-row">' + seenChips + '</div>' +
          '</div>';
      } else {
        fieldsHtml +=
          '<label class="checkbox-inline">' +
            '<input type="checkbox" data-qe-seen-direct="1"' + (hasSeen ? ' checked' : '') + '>' +
            '<span>Đặt mốc Avatar "Đã xem" tại tin nhắn này</span>' +
          '</label>';
      }

      // Bật/tắt Tách cụm & Đã chuyển tiếp
      var togglesHtml = '';
      if (msg.type !== 'sticker') {
        togglesHtml +=
          '<label class="checkbox-inline">' +
            '<input type="checkbox" data-qe-check="breakGroup"' + (msg.breakGroup ? ' checked' : '') + '>' +
            '<span>Tách cụm riêng</span>' +
          '</label>';
      }
      if (msg.type !== 'unsent') {
        togglesHtml +=
          '<label class="checkbox-inline">' +
            '<input type="checkbox" data-qe-check="isForwarded"' + (msg.isForwarded ? ' checked' : '') + '>' +
            '<span>Nhãn "Đã chuyển tiếp"</span>' +
          '</label>';
      }
      if (togglesHtml) {
        fieldsHtml += '<div class="composer-options" style="margin-top:0;">' + togglesHtml + '</div>';
      }
    }

    var mobileBackBtn =
      window.innerWidth <= 900
        ? '<button type="button" class="btn btn-secondary btn-sm" data-qe-preview="1">Xem máy</button>'
        : '';

    panelEl.innerHTML =
      '<div class="quick-edit-head">' +
        '<div class="quick-edit-title">' +
          '<span>Đang sửa tin #' + (msgIdx + 1) + '</span>' +
          '<span class="quick-edit-type-pill">' + esc(getMsgTypeLabel(msg.type)) + '</span>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:5px;">' +
          mobileBackBtn +
          '<button type="button" class="modal-close-btn" data-qe-close="1" title="Bỏ chọn" aria-label="Đóng bảng sửa nhanh">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="quick-edit-body">' +
        fieldsHtml +
        '<div class="quick-edit-insert-row">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-qe-insert="above">+ Chèn tin trên</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-qe-insert="below">+ Chèn tin dưới</button>' +
          '<button type="button" class="btn btn-danger-ghost btn-sm" data-qe-delete="1" style="margin-left:auto;">Xóa tin</button>' +
        '</div>' +
      '</div>';

    panelEl.dataset.renderedMsgId = msg.id;
  }

  function getInitialsShort(name) {
    var clean = String(name || '').trim();
    if (!clean) return '?';
    var parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getActiveAvatarValue(state, uiState) {
    if (state.header.chatType === 'group' && uiState.activeAvatarSlot === 'secondary') {
      return state.header.avatar2 || '';
    }
    return state.header.avatar || '';
  }

  function setActiveAvatarValue(src) {
    var store = window.ChatSim.store;
    var s = store.get();
    var ui = store.getUI();
    if (s.header.chatType === 'group' && ui.activeAvatarSlot === 'secondary') {
      store.updateHeader({ avatar2: src });
    } else {
      store.updateHeader({ avatar: src });
    }
  }

  function processImageFile(file, maxDim, onDone, label, keepAlpha) {
    if (!file) {
      showToast('Vui lòng chọn đúng tệp hình ảnh');
      return;
    }

    var isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
    var dbApi = window.ChatSim && window.ChatSim.db;

    if (dbApi && typeof dbApi.compressImage === 'function') {
      dbApi
        .compressImage(file, maxDim, Boolean(keepAlpha))
        .then(function (resultUrl) {
          if (!resultUrl) return;
          onDone(resultUrl);
          if (label) showToast('Đã cập nhật ' + label + (isGif ? ' (GIF)' : ''));
        })
        .catch(function (err) {
          showToast((err && err.message) || 'Vui lòng chọn đúng tệp hình ảnh');
        });
      return;
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = ev.target && ev.target.result ? String(ev.target.result) : '';
      if (!dataUrl) return;
      onDone(dataUrl);
      if (label) showToast('Đã cập nhật ' + label);
    };
    reader.readAsDataURL(file);
  }

  function processAvatarFile(file) {
    processImageFile(file, 300, setActiveAvatarValue, 'ảnh đại diện', false);
  }

  function processWallpaperFile(file) {
    processImageFile(
      file,
      1200,
      function (src) {
        window.ChatSim.store.updateWallpaper({ src: src });
      },
      'ảnh nền',
      false
    );
  }

  function processQuickReactionImageFile(file) {
    processImageFile(
      file,
      128,
      function (src) {
        window.ChatSim.store.updateQuickReaction({ type: 'image', value: src });
      },
      'ảnh cảm xúc nhanh',
      true
    );
  }

  function processMessageImageFiles(fileList) {
    if (!fileList || !fileList.length) return;
    var store = window.ChatSim.store;
    var remaining = 6 - store.getUI().draftImages.length;
    if (remaining <= 0) {
      showToast('Album hỗ trợ tối đa 6 ảnh (hãy xóa bớt hoặc dùng ô +N)');
      return;
    }
    var count = Math.min(remaining, fileList.length);
    for (var i = 0; i < count; i++) {
      processImageFile(
        fileList[i],
        1200,
        function (src) {
          store.addDraftImage(src);
        },
        'ảnh tin nhắn',
        false
      );
    }
    if (fileList.length > remaining) {
      showToast('Chỉ lấy thêm ' + remaining + ' ảnh (tối đa 6 ảnh mỗi cụm)');
    }
  }

  function processSingleStickerFile(file) {
    processImageFile(
      file,
      400,
      function (src) {
        window.ChatSim.store.setDraftStickerSrc(src);
      },
      'sticker lẻ',
      true
    );
  }

  function processReplyThumbFile(file) {
    processImageFile(
      file,
      300,
      function (src) {
        window.ChatSim.store.updateDraftReply({ thumbSrc: src });
      },
      'ảnh trích dẫn',
      false
    );
  }

  /**
   * Định dạng mốc thời gian chuẩn tiếng Việt (31B):
   * - Đảm bảo Chủ nhật (getDay() === 0) ra "CN LÚC HH:mm" (không ra TH 1 / TH 8).
   */
  function formatVietnameseTimestamp(dateStr, timeStr, fmt) {
    var now = new Date();
    var y = now.getFullYear();
    var m = now.getMonth() + 1;
    var d = now.getDate();
    if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      var dp = dateStr.split('-');
      y = Number(dp[0]);
      m = Number(dp[1]);
      d = Number(dp[2]);
    }
    var hhNum = now.getHours();
    var mmNum = now.getMinutes();
    if (timeStr && /^\d{1,2}:\d{2}/.test(timeStr)) {
      var tp = timeStr.split(':');
      hhNum = Number(tp[0]);
      mmNum = Number(tp[1]);
    }
    var hh = String(hhNum).padStart(2, '0');
    var mm = String(mmNum).padStart(2, '0');
    var localDate = new Date(y, m - 1, d, hhNum, mmNum);
    var dow = localDate.getDay();
    var dowLabel = dow === 0 ? 'CN' : ('TH ' + (dow + 1));

    if (fmt === 'hm') {
      return hh + ':' + mm;
    }
    if (fmt === 'dow_hm') {
      return dowLabel + ' LÚC ' + hh + ':' + mm;
    }
    if (fmt === 'hm_dm') {
      return hh + ':' + mm + ' ' + d + ' THG ' + m;
    }
    if (fmt === 'dmy_hm') {
      return d + ' THG ' + m + ', ' + y + ' LÚC ' + hhNum + ':' + mm;
    }
    return hh + ':' + mm;
  }

  var stickerForwardTouched = false;
  var draftCallType = 'audio';
  var draftCallStatus = 'ended';

  function renderStickerWarehouse(uiState) {
    var tabsEl = document.getElementById('sticker-pack-tabs');
    var gridEl = document.getElementById('sticker-warehouse-grid');
    var emptyEl = document.getElementById('sticker-warehouse-empty');
    if (!tabsEl || !gridEl || !emptyEl) return;

    var packs =
      window.ASSETS_MANIFEST && Array.isArray(window.ASSETS_MANIFEST.stickers)
        ? window.ASSETS_MANIFEST.stickers.filter(function (pk) {
            return pk && Array.isArray(pk.items) && pk.items.length > 0;
          })
        : [];

    if (packs.length === 0) {
      tabsEl.innerHTML = '';
      gridEl.innerHTML = '';
      gridEl.classList.add('is-hidden');
      emptyEl.classList.remove('is-hidden');
      return;
    }

    emptyEl.classList.add('is-hidden');
    gridEl.classList.remove('is-hidden');

    var activePackId = uiState.activeStickerPack;
    var activePack = packs.find(function (pk) {
      return pk.id === activePackId;
    }) || packs[0];
    if (activePack && activePack.id !== uiState.activeStickerPack) {
      uiState.activeStickerPack = activePack.id;
    }

    var esc = window.ChatSim.emoji.escapeHtml;
    var tabsHtml = '';
    for (var i = 0; i < packs.length; i++) {
      var pk = packs[i];
      var isAct = pk.id === activePack.id ? ' is-active' : '';
      tabsHtml +=
        '<button type="button" class="chip-btn' + isAct + '" data-sticker-pack="' + esc(pk.id) + '">' +
          esc(pk.name || pk.id) + ' (' + pk.items.length + ')' +
        '</button>';
    }
    tabsEl.innerHTML = tabsHtml;

    var itemsHtml = '';
    for (var j = 0; j < activePack.items.length; j++) {
      var it = activePack.items[j];
      var src = typeof it === 'string' ? it : (it && it.src ? it.src : '');
      var title = typeof it === 'string' ? ('Sticker ' + (j + 1)) : (it.name || it.file || ('Sticker ' + (j + 1)));
      if (!src) continue;
      itemsHtml +=
        '<button type="button" class="sticker-pick-btn" data-send-warehouse-sticker="' + esc(src) + '" title="Gửi: ' + esc(title) + '">' +
          '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="' + esc(title) + '">' +
        '</button>';
    }
    gridEl.innerHTML = itemsHtml;
  }

  function renderVoiceComposerPreview(seed) {
    var container = document.getElementById('voice-preview-bars');
    if (!container || !window.ChatSim || !window.ChatSim.render) return;
    var bars = window.ChatSim.render.generateVoiceBars(seed, 26);
    var html = '';
    for (var i = 0; i < bars.length; i++) {
      html += '<span class="voice-preview-bar" style="height:' + bars[i] + '%"></span>';
    }
    container.innerHTML = html;
  }

  function syncComposerPha4UI(state, uiState) {
    var esc = window.ChatSim.emoji.escapeHtml;
    var cType = uiState.composerType || 'text';
    var isMetaMode = cType === 'meta';

    // Tab chọn loại tin
    document.querySelectorAll('#composer-type-bar [data-composer-type]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-composer-type') === cType);
    });
    document.querySelectorAll('[data-composer-panel]').forEach(function (panel) {
      panel.classList.toggle('is-active', panel.getAttribute('data-composer-panel') === cType);
    });

    // Ẩn thanh chọn vai & 2 nút gửi khi ở chế độ Mốc & Hệ thống
    var activeSenderBar = document.getElementById('active-sender-bar');
    var sendRow = document.getElementById('composer-send-row');
    var groupChips = document.getElementById('group-sender-chips');
    if (activeSenderBar) activeSenderBar.classList.toggle('is-hidden', isMetaMode);
    if (sendRow) sendRow.classList.toggle('is-hidden', isMetaMode);
    if (groupChips && isMetaMode) groupChips.classList.add('is-hidden');

    // Khối ảnh tạm (stagedImages)
    var stagedGrid = document.getElementById('staged-images-grid');
    if (stagedGrid) {
      var imgs = uiState.draftImages || [];
      stagedGrid.classList.toggle('is-hidden', imgs.length === 0);
      var sHtml = '';
      for (var i = 0; i < imgs.length; i++) {
        sHtml +=
          '<div class="staged-img-card">' +
            '<img src="' + esc(imgs[i]) + '" alt="Ảnh ' + (i + 1) + '">' +
            '<button type="button" class="staged-img-del" data-del-staged-img="' + i + '" title="Gỡ ảnh">✕</button>' +
          '</div>';
      }
      stagedGrid.innerHTML = sHtml;
    }

    // Kho Sticker & sticker lẻ
    renderStickerWarehouse(uiState);
    var stPreview = document.getElementById('sticker-single-preview');
    if (stPreview) {
      if (uiState.draftStickerSrc) {
        stPreview.innerHTML = '<img src="' + esc(uiState.draftStickerSrc) + '" alt="Sticker">';
      } else {
        stPreview.textContent = 'Trống';
      }
    }
    var stFwdChk = document.getElementById('sticker-show-forward');
    if (stFwdChk && !stickerForwardTouched) {
      stFwdChk.checked = uiState.activeSenderId !== 'me';
    }

    // Sóng âm xem trước
    renderVoiceComposerPreview(uiState.draftVoiceSeed);

    // Call switches
    document.querySelectorAll('#call-type-switch [data-call-type]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-call-type') === draftCallType);
    });
    document.querySelectorAll('#call-status-switch [data-call-status]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-call-status') === draftCallStatus);
    });

    // Khung đính kèm Reply (chỉ áp dụng cho text, image, sticker, voice, call)
    var canReply = !isMetaMode && cType !== 'unsent';
    var replyToggleWrap = document.getElementById('reply-toggle-wrap');
    var replyToggleBtn = document.getElementById('btn-toggle-reply-box');
    var replyBox = document.getElementById('reply-composer-box');
    var draftReply = uiState.draftReply;

    if (replyToggleWrap) replyToggleWrap.classList.toggle('is-hidden', !canReply);
    if (replyToggleBtn) replyToggleBtn.classList.toggle('is-hidden', Boolean(draftReply));
    if (replyBox) {
      replyBox.classList.toggle('is-hidden', !draftReply);
      replyBox.classList.toggle('is-thumb-armed', Boolean(uiState.replyThumbArmed));
    }

    if (draftReply) {
      document.querySelectorAll('#reply-mode-switch [data-reply-mode]').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-reply-mode') === (draftReply.mode || 'msg'));
      });
      var rLabelIn = document.getElementById('reply-label-input');
      if (rLabelIn && document.activeElement !== rLabelIn) {
        rLabelIn.value = draftReply.label || '';
      }
      var rTextIn = document.getElementById('reply-text-input');
      if (rTextIn && document.activeElement !== rTextIn) {
        rTextIn.value = draftReply.text || '';
      }
      var rThumbPrev = document.getElementById('reply-thumb-preview');
      if (rThumbPrev) {
        if (draftReply.thumbSrc) {
          rThumbPrev.innerHTML = '<img src="' + esc(draftReply.thumbSrc) + '" alt="Thumb">';
        } else {
          rThumbPrev.textContent = 'Ảnh';
        }
      }
    }

    // Trạng thái giao hàng (deliveryStatus / deliveryStyle)
    var delivSel = document.getElementById('delivery-status-select');
    if (delivSel) {
      delivSel.value = state.deliveryStatus || 'none';
    }
    document.querySelectorAll('#delivery-style-switch [data-delivery-style]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-delivery-style') === (state.deliveryStyle || 'text'));
    });
  }

  function renderAvatarManifest(state, uiState) {
    var grid = document.getElementById('avatar-manifest-list');
    var emptyNote = document.getElementById('avatar-manifest-empty');
    if (!grid || !emptyNote) return;

    var list =
      window.ASSETS_MANIFEST && Array.isArray(window.ASSETS_MANIFEST.avatars)
        ? window.ASSETS_MANIFEST.avatars
        : [];

    if (list.length === 0) {
      grid.classList.add('is-hidden');
      grid.innerHTML = '';
      emptyNote.classList.remove('is-hidden');
      return;
    }

    grid.classList.remove('is-hidden');
    emptyNote.classList.add('is-hidden');

    var esc = window.ChatSim.emoji.escapeHtml;
    var currentSrc = getActiveAvatarValue(state, uiState);
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var src = typeof item === 'string' ? item : (item && item.src ? item.src : '');
      var label = typeof item === 'string' ? ('Avatar ' + (i + 1)) : (item.name || item.file || ('Avatar ' + (i + 1)));
      if (!src) continue;
      var activeClass = currentSrc === src ? ' is-active' : '';
      html +=
        '<button type="button" class="asset-thumb-btn' + activeClass + '" data-manifest-avatar="' + esc(src) + '" title="' + esc(label) + '">' +
          '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="' + esc(label) + '">' +
        '</button>';
    }
    grid.innerHTML = html;
  }

  function syncTab2AndTab3UI(state, uiState) {
    var d = state.device;
    var sb = state.statusBar;
    var h = state.header;
    var isIos = d.os !== 'android';
    var isGroup = h.chatType === 'group';

    // --- TAB 2: MÁY & PIN ---
    var dimBadge = document.getElementById('device-dim-badge');
    if (dimBadge) {
      dimBadge.textContent = (d.width || 390) + ' × ' + (d.height || 844) + ' px';
    }

    document.querySelectorAll('#os-switch [data-os-pick]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-os-pick') === d.os);
    });
    document.querySelectorAll('#scroll-mode-switch [data-scroll-mode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-scroll-mode') === d.scrollMode);
    });
    document.querySelectorAll('#device-preset-switch [data-device-preset]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-device-preset') === d.preset);
    });
    document.querySelectorAll('#notch-type-switch [data-notch-type]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-notch-type') === (d.notchType || 'none'));
    });

    var mockupChk = document.getElementById('opt-show-mockup');
    if (mockupChk) mockupChk.checked = Boolean(d.showMockup);

    // Status Bar
    var timeInput = document.getElementById('sb-time-input');
    if (timeInput && document.activeElement !== timeInput) {
      timeInput.value = sb.time || '';
    }

    var iosLeftGroup = document.getElementById('sb-left-ios-group');
    var androidLeftGroup = document.getElementById('sb-left-android-group');
    if (iosLeftGroup) iosLeftGroup.classList.toggle('is-hidden', !isIos);
    if (androidLeftGroup) androidLeftGroup.classList.toggle('is-hidden', isIos);

    var iosIconSel = document.getElementById('sb-ios-left-icon');
    if (iosIconSel) iosIconSel.value = sb.iosLeftIcon || 'none';
    var iosPillSel = document.getElementById('sb-ios-time-pill');
    if (iosPillSel) iosPillSel.value = sb.iosTimePill || 'none';

    var androidNotifs = Array.isArray(sb.androidNotifIcons) ? sb.androidNotifIcons : [];
    document.querySelectorAll('#android-notif-chips [data-android-notif]').forEach(function (btn) {
      var key = btn.getAttribute('data-android-notif');
      btn.classList.toggle('is-active', androidNotifs.indexOf(key) !== -1);
    });

    document.querySelectorAll('#sb-sim-mode-switch [data-sim-mode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-sim-mode') === (sb.simMode || 'dual'));
    });

    var netTypeSel = document.getElementById('sb-network-type');
    if (netTypeSel) netTypeSel.value = sb.networkType || 'wifi';

    var sig1 = document.getElementById('sb-signal-1');
    var sig1Val = document.getElementById('sb-signal-1-val');
    if (sig1) sig1.value = String(sb.signalLevel);
    if (sig1Val) sig1Val.textContent = sb.signalLevel + '/4';

    var sig2Wrap = document.getElementById('sb-signal-2-wrap');
    var sig2 = document.getElementById('sb-signal-2');
    var sig2Val = document.getElementById('sb-signal-2-val');
    if (sig2Wrap) sig2Wrap.style.opacity = sb.simMode === 'dual' ? '1' : '0.45';
    if (sig2) {
      sig2.value = String(sb.signalLevel2);
      sig2.disabled = sb.simMode !== 'dual';
    }
    if (sig2Val) sig2Val.textContent = sb.signalLevel2 + '/4';

    var wifiWrap = document.getElementById('sb-wifi-level-wrap');
    var wifiRange = document.getElementById('sb-wifi-level');
    var wifiVal = document.getElementById('sb-wifi-level-val');
    var isWifi = sb.networkType === 'wifi';
    if (wifiWrap) wifiWrap.style.opacity = isWifi ? '1' : '0.45';
    if (wifiRange) {
      wifiRange.value = String(sb.wifiLevel);
      wifiRange.disabled = !isWifi;
    }
    if (wifiVal) wifiVal.textContent = sb.wifiLevel + '/3';

    var muteSel = document.getElementById('sb-mute-mode');
    if (muteSel) muteSel.value = sb.muteMode || 'none';

    var netValInput = document.getElementById('sb-net-speed-val');
    if (netValInput && document.activeElement !== netValInput) {
      netValInput.value = sb.netSpeedValue || '';
    }
    var netUnitSel = document.getElementById('sb-net-speed-unit');
    if (netUnitSel) netUnitSel.value = sb.netSpeedUnit || 'MB/s';

    var chkNetSpeed = document.getElementById('sb-show-netspeed');
    if (chkNetSpeed) chkNetSpeed.checked = Boolean(sb.showNetSpeed);
    var chkBt = document.getElementById('sb-show-bluetooth');
    if (chkBt) chkBt.checked = Boolean(sb.showBluetooth);
    var chkAlarm = document.getElementById('sb-show-alarm');
    if (chkAlarm) chkAlarm.checked = Boolean(sb.showAlarm);
    var chkVpn = document.getElementById('sb-show-vpn');
    if (chkVpn) chkVpn.checked = Boolean(sb.showVpn);
    var chkRot = document.getElementById('sb-show-rotation');
    if (chkRot) chkRot.checked = Boolean(sb.showRotationLock);

    // Pin
    var batRange = document.getElementById('sb-battery-level');
    var batVal = document.getElementById('sb-battery-val');
    if (batRange) batRange.value = String(sb.batteryLevel);
    if (batVal) batVal.textContent = sb.batteryLevel + '%';

    document.querySelectorAll('#sb-battery-style-switch [data-battery-style]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-battery-style') === (sb.batteryStyle || 'inside'));
    });

    var chkSaver = document.getElementById('sb-battery-saver');
    if (chkSaver) chkSaver.checked = Boolean(sb.batterySaver);
    var chkCharging = document.getElementById('sb-battery-charging');
    if (chkCharging) chkCharging.checked = Boolean(sb.batteryCharging);

    // --- TAB 3: HEADER & AVATAR ---
    var grpSlotWrap = document.getElementById('group-avatar-slot-wrap');
    if (grpSlotWrap) grpSlotWrap.classList.toggle('is-hidden', !isGroup);
    document.querySelectorAll('#group-avatar-slot-switch [data-avatar-slot]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-avatar-slot') === uiState.activeAvatarSlot);
    });

    var previewBox = document.getElementById('avatar-preview-box');
    if (previewBox) {
      var activeSrc = getActiveAvatarValue(state, uiState);
      if (activeSrc) {
        var esc = window.ChatSim.emoji.escapeHtml;
        var posX = Number(h.avatarPosX);
        var posY = Number(h.avatarPosY);
        var zoom = Number(h.avatarZoom) || 100;
        var imgStyle =
          'object-position:' + posX + '% ' + posY + '%;' +
          'transform-origin:' + posX + '% ' + posY + '%;' +
          'transform:scale(' + (zoom / 100).toFixed(3) + ');';
        previewBox.innerHTML = '<img decoding="async" src="' + esc(activeSrc) + '" style="' + imgStyle + '" alt="">';
      } else {
        previewBox.textContent = getInitialsShort(h.name);
      }
    }

    renderAvatarManifest(state, uiState);

    var zoomIn = document.getElementById('hdr-avatar-zoom');
    var zoomVal = document.getElementById('hdr-avatar-zoom-val');
    if (zoomIn) zoomIn.value = String(h.avatarZoom);
    if (zoomVal) zoomVal.textContent = h.avatarZoom + '%';

    var posXIn = document.getElementById('hdr-avatar-posx');
    var posXVal = document.getElementById('hdr-avatar-posx-val');
    if (posXIn) posXIn.value = String(h.avatarPosX);
    if (posXVal) posXVal.textContent = h.avatarPosX + '%';

    var posYIn = document.getElementById('hdr-avatar-posy');
    var posYVal = document.getElementById('hdr-avatar-posy-val');
    if (posYIn) posYIn.value = String(h.avatarPosY);
    if (posYVal) posYVal.textContent = h.avatarPosY + '%';

    document.querySelectorAll('#hdr-avatar-ring-switch [data-avatar-ring]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-avatar-ring') === (h.avatarRing || 'none'));
    });

    var hdrNameInput = document.getElementById('hdr-name-input');
    if (hdrNameInput && document.activeElement !== hdrNameInput) {
      hdrNameInput.value = h.name || '';
    }

    var unreadWrap = document.getElementById('hdr-unread-wrap');
    if (unreadWrap) unreadWrap.classList.toggle('is-hidden', !isIos);
    var unreadInput = document.getElementById('hdr-unread-input');
    if (unreadInput && document.activeElement !== unreadInput) {
      unreadInput.value = h.unreadBadge || '';
    }

    var statusInput = document.getElementById('hdr-status-input');
    if (statusInput && document.activeElement !== statusInput) {
      statusInput.value = h.statusText || '';
    }

    document.querySelectorAll('#hdr-status-presets [data-status-preset]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-status-preset') === (h.statusText || ''));
    });

    var chkVerified = document.getElementById('hdr-show-verified');
    if (chkVerified) chkVerified.checked = Boolean(h.showVerified);
    var chkMuted = document.getElementById('hdr-show-muted');
    if (chkMuted) chkMuted.checked = Boolean(h.showMutedBell);
    var chkE2ee = document.getElementById('hdr-show-e2ee');
    if (chkE2ee) chkE2ee.checked = Boolean(h.showE2EE);

    var nameSizeIn = document.getElementById('hdr-name-size');
    var nameSizeVal = document.getElementById('hdr-name-size-val');
    if (nameSizeIn) nameSizeIn.value = String(h.nameFontSize);
    if (nameSizeVal) nameSizeVal.textContent = h.nameFontSize + 'px';

    var nameWeightSel = document.getElementById('hdr-name-weight');
    if (nameWeightSel) nameWeightSel.value = String(h.nameFontWeight);

    var statusSizeIn = document.getElementById('hdr-status-size');
    var statusSizeVal = document.getElementById('hdr-status-size-val');
    if (statusSizeIn) statusSizeIn.value = String(h.statusFontSize);
    if (statusSizeVal) statusSizeVal.textContent = h.statusFontSize + 'px';

    var chkCall = document.getElementById('hdr-show-call');
    if (chkCall) chkCall.checked = Boolean(h.showCallBtn);
    var chkVideo = document.getElementById('hdr-show-video');
    if (chkVideo) chkVideo.checked = Boolean(h.showVideoBtn);
    var chkVideoDot = document.getElementById('hdr-video-online-dot');
    if (chkVideoDot) {
      chkVideoDot.checked = Boolean(h.videoOnlineDot);
      chkVideoDot.disabled = !h.showVideoBtn;
    }
    var chkInfo = document.getElementById('hdr-show-info');
    if (chkInfo) chkInfo.checked = Boolean(h.showInfoBtn);

    var blurSection = document.getElementById('hdr-blur-section');
    var blurChk = document.getElementById('hdr-enable-blur');
    var blurOpacityWrap = document.getElementById('hdr-blur-opacity-wrap');
    var blurRange = document.getElementById('hdr-blur-opacity');
    var blurVal = document.getElementById('hdr-blur-opacity-val');
    var blurHint = document.getElementById('hdr-blur-hint');

    if (blurSection) blurSection.style.opacity = isIos ? '1' : '0.55';
    if (blurChk) {
      blurChk.checked = Boolean(h.enableBlur);
      blurChk.disabled = !isIos;
    }
    if (blurOpacityWrap) {
      blurOpacityWrap.style.opacity = isIos && h.enableBlur ? '1' : '0.45';
    }
    if (blurRange) {
      blurRange.value = String(h.blurOpacity);
      blurRange.disabled = !isIos || !h.enableBlur;
    }
    if (blurVal) blurVal.textContent = Number(h.blurOpacity).toFixed(2);
    if (blurHint) {
      blurHint.textContent = isIos
        ? 'Kéo thanh Cuộn chat phía trên khung điện thoại để canh tin nhắn lấp ló mờ sau Header.'
        : 'Hiệu ứng kính mờ chỉ áp dụng khi hệ điều hành là iOS.';
    }
  }

  function renderThemePresetGrid(state, uiState) {
    var grid = document.getElementById('theme-preset-grid');
    if (!grid || !window.ChatSim || !window.ChatSim.themes) return;

    var esc = window.ChatSim.emoji.escapeHtml;
    var presets = window.ChatSim.themes.getPresets();
    var customs = Array.isArray(uiState.customThemes) ? uiState.customThemes : [];
    var activeId = state.theme && state.theme.presetId ? state.theme.presetId : 'default_light';
    var html = '';

    for (var i = 0; i < presets.length; i++) {
      var p = presets[i];
      var activeClass = activeId === p.id ? ' is-active' : '';
      html +=
        '<button type="button" class="theme-card' + activeClass + '" data-theme-preset="' + esc(p.id) + '">' +
          '<span class="theme-swatch" style="background:' + esc(p.previewBg) + '">' +
            '<span class="theme-swatch-bubble" style="background:' + esc(p.previewBubble) + '"></span>' +
          '</span>' +
          '<span class="theme-card-name">' + esc(p.name) + '</span>' +
        '</button>';
    }

    for (var j = 0; j < customs.length; j++) {
      var c = customs[j];
      var cActive = activeId === c.id ? ' is-active' : '';
      html +=
        '<div class="theme-card' + cActive + '" role="button" tabindex="0" data-theme-preset="' + esc(c.id) + '">' +
          '<button type="button" class="theme-card-del" data-del-custom-theme="' + esc(c.id) + '" title="Xóa Theme đã lưu" aria-label="Xóa Theme">✕</button>' +
          '<span class="theme-swatch" style="background:' + esc(c.previewBg || '#ffffff') + '">' +
            '<span class="theme-swatch-bubble" style="background:' + esc(c.previewBubble || '#0084ff') + '"></span>' +
          '</span>' +
          '<span class="theme-card-name">' + esc(c.name) + '</span>' +
        '</div>';
    }

    grid.innerHTML = html;
  }

  function renderWallpaperManifest(state) {
    var grid = document.getElementById('wallpaper-manifest-list');
    var emptyNote = document.getElementById('wallpaper-manifest-empty');
    if (!grid || !emptyNote) return;

    var list =
      window.ASSETS_MANIFEST && Array.isArray(window.ASSETS_MANIFEST.themes)
        ? window.ASSETS_MANIFEST.themes
        : [];

    if (list.length === 0) {
      grid.classList.add('is-hidden');
      grid.innerHTML = '';
      emptyNote.classList.remove('is-hidden');
      return;
    }

    grid.classList.remove('is-hidden');
    emptyNote.classList.add('is-hidden');

    var esc = window.ChatSim.emoji.escapeHtml;
    var currentSrc = (state.theme && state.theme.wallpaper && state.theme.wallpaper.src) || '';
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var src = typeof item === 'string' ? item : (item && item.src ? item.src : '');
      var label = typeof item === 'string' ? ('Ảnh nền ' + (i + 1)) : (item.name || item.file || ('Ảnh nền ' + (i + 1)));
      if (!src) continue;
      var activeClass = currentSrc === src ? ' is-active' : '';
      html +=
        '<button type="button" class="wallpaper-thumb-btn' + activeClass + '" data-manifest-wallpaper="' + esc(src) + '" title="' + esc(label) + '">' +
          '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="' + esc(label) + '">' +
        '</button>';
    }
    grid.innerHTML = html;
  }

  function setColorControl(inputId, hexId, value, customLabel) {
    var el = document.getElementById(inputId);
    var hexEl = document.getElementById(hexId);
    var v = value || '#0084FF';
    if (el && /^#[0-9a-f]{6}$/i.test(v)) {
      el.value = v.toLowerCase();
    }
    if (hexEl) {
      hexEl.textContent = customLabel || v.toUpperCase();
    }
  }

  function syncTab4AndTab5UI(state, uiState) {
    var t = state.theme;
    var ov = t.customOverrides || {};
    var wp = t.wallpaper || {};
    var bb = state.bottomBar || {};
    var qr = bb.quickReaction || { type: 'like', value: '👍' };
    var esc = window.ChatSim.emoji.escapeHtml;

    // --- TAB 4: THEME ---
    document.querySelectorAll('#theme-mode-switch [data-theme-mode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-theme-mode') === (t.mode || 'light'));
    });

    renderThemePresetGrid(state, uiState);

    var isGrad = t.bubbleColorMode === 'gradient';
    document.querySelectorAll('#bubble-color-mode-switch [data-bubble-mode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-bubble-mode') === (t.bubbleColorMode || 'solid'));
    });

    var gradGroup = document.getElementById('bubble-gradient-group');
    if (gradGroup) gradGroup.classList.toggle('is-hidden', !isGrad);

    setColorControl('theme-my-bubble-color', 'theme-my-bubble-color-hex', t.myBubbleColor || '#0084FF');
    setColorControl('theme-accent-color', 'theme-accent-color-hex', t.accentColor || '#0084FF');
    setColorControl('theme-grad-top', 'theme-grad-top-hex', t.myBubbleGradTop || '#00B2FF');
    setColorControl('theme-grad-mid', 'theme-grad-mid-hex', t.myBubbleGradMid || '#0084FF');
    setColorControl('theme-grad-bot', 'theme-grad-bot-hex', t.myBubbleGradBot || '#006AFF');

    // Ảnh nền
    var wpPreview = document.getElementById('wallpaper-preview-box');
    if (wpPreview) {
      if (wp.src) {
        wpPreview.innerHTML = '<img src="' + esc(wp.src) + '" alt="Ảnh nền">';
      } else {
        wpPreview.textContent = 'Trống';
      }
    }
    renderWallpaperManifest(state);

    var fitMode = wp.fitMode || 'cover';
    document.querySelectorAll('#wallpaper-fit-switch [data-wp-fit]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-wp-fit') === fitMode);
    });

    var tileGroup = document.getElementById('wp-tile-group');
    var freeGroup = document.getElementById('wp-free-group');
    if (tileGroup) tileGroup.classList.toggle('is-hidden', fitMode !== 'tile');
    if (freeGroup) freeGroup.classList.toggle('is-hidden', fitMode !== 'free');

    var tileSizeIn = document.getElementById('wp-tile-size');
    var tileSizeVal = document.getElementById('wp-tile-size-val');
    if (tileSizeIn) tileSizeIn.value = String(wp.tileSize || 160);
    if (tileSizeVal) tileSizeVal.textContent = (wp.tileSize || 160) + 'px';

    var wpZoomIn = document.getElementById('wp-zoom');
    var wpZoomVal = document.getElementById('wp-zoom-val');
    if (wpZoomIn) wpZoomIn.value = String(wp.zoom || 100);
    if (wpZoomVal) wpZoomVal.textContent = (wp.zoom || 100) + '%';

    var wpPosXIn = document.getElementById('wp-pos-x');
    var wpPosXVal = document.getElementById('wp-pos-x-val');
    if (wpPosXIn) wpPosXIn.value = String(wp.posX != null ? wp.posX : 50);
    if (wpPosXVal) wpPosXVal.textContent = (wp.posX != null ? wp.posX : 50) + '%';

    var wpPosYIn = document.getElementById('wp-pos-y');
    var wpPosYVal = document.getElementById('wp-pos-y-val');
    if (wpPosYIn) wpPosYIn.value = String(wp.posY != null ? wp.posY : 50);
    if (wpPosYVal) wpPosYVal.textContent = (wp.posY != null ? wp.posY : 50) + '%';

    var wpBlurIn = document.getElementById('wp-blur');
    var wpBlurVal = document.getElementById('wp-blur-val');
    if (wpBlurIn) wpBlurIn.value = String(wp.blur || 0);
    if (wpBlurVal) wpBlurVal.textContent = (wp.blur || 0) + 'px';

    var wpOvOpIn = document.getElementById('wp-overlay-opacity');
    var wpOvOpVal = document.getElementById('wp-overlay-opacity-val');
    if (wpOvOpIn) wpOvOpIn.value = String(wp.overlayOpacity || 0);
    if (wpOvOpVal) wpOvOpVal.textContent = Math.round((wp.overlayOpacity || 0) * 100) + '%';

    setColorControl('wp-overlay-color', 'wp-overlay-color-hex', wp.overlayColor || '#000000');

    var barsSolidChk = document.getElementById('theme-bars-solid');
    if (barsSolidChk) barsSolidChk.checked = Boolean(t.barsSolid);

    // Tùy chỉnh màu chi tiết (customOverrides)
    var ovEn = document.getElementById('ov-enabled');
    var ovWrap = document.getElementById('ov-fields-wrap');
    if (ovEn) ovEn.checked = Boolean(ov.enabled);
    if (ovWrap) {
      ovWrap.style.opacity = ov.enabled ? '1' : '0.5';
      ovWrap.style.pointerEvents = ov.enabled ? 'auto' : 'none';
    }

    setColorControl('ov-other-bg', 'ov-other-bg-hex', ov.otherBubbleBg || '#F0F0F0');
    var ovAlphaIn = document.getElementById('ov-other-alpha');
    var ovAlphaVal = document.getElementById('ov-other-alpha-val');
    var ovAlpha = ov.otherBubbleAlpha != null ? ov.otherBubbleAlpha : 1;
    if (ovAlphaIn) ovAlphaIn.value = String(ovAlpha);
    if (ovAlphaVal) ovAlphaVal.textContent = Math.round(ovAlpha * 100) + '%';

    setColorControl('ov-my-text', 'ov-my-text-hex', ov.myTextColor || '#FFFFFF');
    setColorControl('ov-other-text', 'ov-other-text-hex', ov.otherTextColor || '#050505');
    var sysColor = ov.systemTextColor && String(ov.systemTextColor).trim() ? ov.systemTextColor : '';
    setColorControl('ov-system-text', 'ov-system-text-hex', sysColor || '#65676B', sysColor ? sysColor.toUpperCase() : 'TỰ ĐỘNG');

    var sepIconChk = document.getElementById('ov-separate-icon');
    var iconWrap = document.getElementById('ov-icon-color-wrap');
    if (sepIconChk) sepIconChk.checked = Boolean(ov.separateIconColor);
    if (iconWrap) iconWrap.style.opacity = ov.separateIconColor ? '1' : '0.45';
    setColorControl('ov-icon-color', 'ov-icon-color-hex', ov.iconColor || t.accentColor || '#0084FF');

    // --- TAB 5: THANH ĐÁY & BÀN PHÍM ---
    document.querySelectorAll('#bb-layout-switch [data-bb-layout]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-bb-layout') === (bb.layout || 'full'));
    });

    var phInput = document.getElementById('bb-placeholder');
    if (phInput && document.activeElement !== phInput) {
      phInput.value = bb.placeholder != null ? bb.placeholder : 'Nhắn tin';
    }

    var alphaIn = document.getElementById('bb-input-alpha');
    var alphaVal = document.getElementById('bb-input-alpha-val');
    var inAlpha = bb.inputBgAlpha != null ? bb.inputBgAlpha : 1;
    if (alphaIn) alphaIn.value = String(inAlpha);
    if (alphaVal) alphaVal.textContent = Math.round(inAlpha * 100) + '%';

    // Nút cảm xúc nhanh
    var qrType = qr.type || 'like';
    document.querySelectorAll('#bb-qr-type-switch [data-qr-type]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-qr-type') === qrType);
    });

    var qrEmojiWrap = document.getElementById('bb-qr-emoji-wrap');
    var qrImgWrap = document.getElementById('bb-qr-image-wrap');
    if (qrEmojiWrap) qrEmojiWrap.classList.toggle('is-hidden', qrType !== 'emoji');
    if (qrImgWrap) qrImgWrap.classList.toggle('is-hidden', qrType !== 'image');

    var qrEmojiInput = document.getElementById('bb-qr-emoji-input');
    if (qrEmojiInput && document.activeElement !== qrEmojiInput) {
      qrEmojiInput.value = qrType === 'emoji' ? (qr.value || '❤️') : '';
    }
    document.querySelectorAll('#bb-qr-emoji-presets [data-qr-emoji]').forEach(function (btn) {
      btn.classList.toggle('is-active', qrType === 'emoji' && btn.getAttribute('data-qr-emoji') === qr.value);
    });

    var qrPreview = document.getElementById('qr-img-preview');
    if (qrPreview) {
      if (qrType === 'image' && qr.value && String(qr.value).indexOf('data:') === 0) {
        qrPreview.innerHTML = '<img src="' + esc(qr.value) + '" alt="">';
      } else if (qrType === 'image' && qr.value && /^assets\//i.test(String(qr.value))) {
        qrPreview.innerHTML = '<img src="' + esc(qr.value) + '" alt="">';
      } else {
        qrPreview.textContent = '26px';
      }
    }

    // Thanh điều hướng & Bàn phím ảo
    var navSel = document.getElementById('bb-navbar-style');
    if (navSel) navSel.value = bb.navBarStyle || 'auto';

    var navFlipChk = document.getElementById('bb-navbar-flip');
    var resolvedNav = bb.navBarStyle === 'auto'
      ? (state.device.os === 'android' ? 'android_samsung' : 'ios_home')
      : bb.navBarStyle;
    var is3BtnNav = resolvedNav === 'android_samsung' || resolvedNav === 'android_pixel';
    if (navFlipChk) {
      navFlipChk.checked = Boolean(bb.navBarFlip);
      navFlipChk.disabled = !is3BtnNav;
    }

    var kbChk = document.getElementById('bb-show-keyboard');
    if (kbChk) kbChk.checked = Boolean(bb.showKeyboard);
  }

  function createRafThrottle(fn) {
    var rafId = 0;
    var latestArgs = null;
    return function () {
      latestArgs = arguments;
      if (rafId) return;
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        var args = latestArgs;
        latestArgs = null;
        fn.apply(null, args);
      });
    };
  }

  function syncUI(state, uiState, reason) {
    // Nhánh cập nhật nhanh cho thanh trượt & Zoom xem trước (tránh render lại toàn bộ bảng điều khiển)
    if (reason === 'device:zoom') {
      document.querySelectorAll('.zoom-btn').forEach(function (btn) {
        btn.classList.toggle('is-active', Number(btn.getAttribute('data-zoom')) === state.device.previewZoom);
      });
      return;
    }
    if (reason === 'statusBar:batteryLevel') {
      var fastBatVal = document.getElementById('sb-battery-val');
      if (fastBatVal) fastBatVal.textContent = state.statusBar.batteryLevel + '%';
      return;
    }
    if (reason === 'header:blurOpacity') {
      var fastBlurVal = document.getElementById('hdr-blur-opacity-val');
      if (fastBlurVal) fastBlurVal.textContent = Math.round(Number(state.header.blurOpacity) * 100) + '%';
      return;
    }
    if (reason === 'bottomBar:inputAlpha') {
      var fastAlphaVal = document.getElementById('bb-input-alpha-val');
      var fastAlpha = state.bottomBar && state.bottomBar.inputBgAlpha != null ? state.bottomBar.inputBgAlpha : 1;
      if (fastAlphaVal) fastAlphaVal.textContent = Math.round(fastAlpha * 100) + '%';
      return;
    }
    if (reason === 'header:avatarCrop') {
      var fh = state.header || {};
      var fZoomVal = document.getElementById('hdr-avatar-zoom-val');
      var fPosXVal = document.getElementById('hdr-avatar-posx-val');
      var fPosYVal = document.getElementById('hdr-avatar-posy-val');
      if (fZoomVal) fZoomVal.textContent = fh.avatarZoom + '%';
      if (fPosXVal) fPosXVal.textContent = fh.avatarPosX + '%';
      if (fPosYVal) fPosYVal.textContent = fh.avatarPosY + '%';
      var fPrevImg = document.querySelector('#avatar-preview-box img');
      if (fPrevImg) {
        var fPosStr = Number(fh.avatarPosX) + '% ' + Number(fh.avatarPosY) + '%';
        var fZoom = Number(fh.avatarZoom) || 100;
        fPrevImg.style.objectPosition = fPosStr;
        fPrevImg.style.transformOrigin = fPosStr;
        fPrevImg.style.transform = 'scale(' + (fZoom / 100).toFixed(3) + ')';
      }
      return;
    }
    if (reason === 'theme:wallpaperLive') {
      var fwp = (state.theme && state.theme.wallpaper) || {};
      var fTileVal = document.getElementById('wp-tile-size-val');
      var fWpZoomVal = document.getElementById('wp-zoom-val');
      var fWpPosXVal = document.getElementById('wp-pos-x-val');
      var fWpPosYVal = document.getElementById('wp-pos-y-val');
      var fWpBlurVal = document.getElementById('wp-blur-val');
      var fWpOvOpVal = document.getElementById('wp-overlay-opacity-val');
      if (fTileVal) fTileVal.textContent = (fwp.tileSize || 160) + 'px';
      if (fWpZoomVal) fWpZoomVal.textContent = (fwp.zoom || 100) + '%';
      if (fWpPosXVal) fWpPosXVal.textContent = (fwp.posX != null ? fwp.posX : 50) + '%';
      if (fWpPosYVal) fWpPosYVal.textContent = (fwp.posY != null ? fwp.posY : 50) + '%';
      if (fWpBlurVal) fWpBlurVal.textContent = (fwp.blur || 0) + 'px';
      if (fWpOvOpVal) fWpOvOpVal.textContent = Math.round((fwp.overlayOpacity || 0) * 100) + '%';
      setColorControl('wp-overlay-color', 'wp-overlay-color-hex', fwp.overlayColor || '#000000');
      return;
    }

    // 1. Mobile view
    document.body.setAttribute('data-mobile-view', uiState.mobileView || 'editor');
    document.querySelectorAll('.mobile-nav-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-mobile-target') === uiState.mobileView);
    });

    // 2. Active tab (5 tabs)
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === uiState.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(function (panel) {
      panel.classList.toggle('is-active', panel.getAttribute('data-panel') === uiState.activeTab);
    });

    // 3. Zoom buttons
    document.querySelectorAll('.zoom-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.getAttribute('data-zoom')) === state.device.previewZoom);
    });

    // 4. Chế độ 1-1 / Nhóm
    var isGroup = state.header.chatType === 'group';
    document.querySelectorAll('#chat-type-switch .seg-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-chat-type') === state.header.chatType);
    });

    var groupCard = document.getElementById('group-members-card');
    if (groupCard) groupCard.classList.toggle('is-hidden', !isGroup);

    var nameLabel = document.getElementById('quick-chat-name-label');
    if (nameLabel) {
      nameLabel.textContent = isGroup ? 'Tên nhóm chat' : 'Tên đối phương';
    }

    var nameInput = document.getElementById('quick-chat-name');
    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = state.header.name || '';
    }

    // 5. Bộ Emoji
    var emojiSelect = document.getElementById('emoji-style-select');
    if (emojiSelect) {
      emojiSelect.value = state.emojiStyle || 'auto';
    }
    if (state.emojiStyle === 'system' && window.ChatSim.emoji) {
      window.ChatSim.emoji.setLoadWarning(false);
    }

    // 6. Danh sách thành viên (tránh re-render khi đang gõ trực tiếp trong ô tên thành viên)
    if (reason !== 'participants:update') {
      renderParticipantsEditor(state);
    }

    // 7. Chip chọn người gửi & nhãn vai đang chọn
    renderGroupSenderChips(state, uiState);

    var activeBadge = document.getElementById('active-sender-badge');
    if (activeBadge) {
      var isMe = uiState.activeSenderId === 'me';
      activeBadge.textContent = getSenderLabel(state, uiState.activeSenderId);
      activeBadge.classList.toggle('is-me', isMe);
      activeBadge.classList.toggle('is-other', !isMe);
    }

    var otherBtnLabel = document.getElementById('btn-send-other-label');
    if (otherBtnLabel) {
      if (isGroup) {
        var targetName = getSenderLabel(state, uiState.selectedOtherId);
        otherBtnLabel.textContent = 'Gửi ' + targetName;
      } else {
        otherBtnLabel.textContent = 'Gửi Đối phương';
      }
    }

    // 8. Đồng bộ Form soạn thảo Pha 4, Bảng sửa nhanh & Danh sách quản lý tin nhắn
    renderQuickEditPanel(state, uiState, reason);
    syncComposerPha4UI(state, uiState);
    if (reason !== 'messages:quickEditInput') {
      renderMessageManager(state, uiState);
    }

    // 9. Đồng bộ toàn bộ điều khiển Tab 2 & Tab 3 (Pha 2) và Tab 4 & Tab 5 (Pha 3 + Pha 5)
    syncTab2AndTab3UI(state, uiState);
    syncTab4AndTab5UI(state, uiState);

    // Đồng bộ tùy chọn Xuất ảnh (Tab 5)
    document.querySelectorAll('#export-scale-switch [data-export-scale]').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.getAttribute('data-export-scale')) === Number(uiState.exportScale || 2));
    });
    document.querySelectorAll('#export-format-switch [data-export-format]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-export-format') === (uiState.exportFormat || 'png'));
    });
  }

  function getPreparedReplyDraft() {
    var draft = window.ChatSim.store.getUI().draftReply;
    if (!draft) return null;
    return {
      mode: draft.mode || 'msg',
      label: draft.label || '',
      text: draft.text || '',
      thumbSrc: draft.thumbSrc || ''
    };
  }

  function sendFromComposer(senderId) {
    var store = window.ChatSim.store;
    var ui = store.getUI();
    var cType = ui.composerType || 'text';
    var replyTo = getPreparedReplyDraft();

    if (cType === 'text') {
      var input = document.getElementById('composer-input');
      var breakOpt = document.getElementById('opt-break-group');
      var disableBigOpt = document.getElementById('opt-disable-big-emoji');
      var fwdOpt = document.getElementById('opt-is-forwarded');
      if (!input) return;

      var text = input.value;
      if (!text.trim()) {
        input.focus();
        return;
      }

      store.addTextMessage(senderId, text, {
        breakGroup: breakOpt ? breakOpt.checked : false,
        disableBigEmoji: disableBigOpt ? disableBigOpt.checked : false,
        isForwarded: fwdOpt ? fwdOpt.checked : false,
        replyTo: replyTo
      });

      input.value = '';
      if (breakOpt) breakOpt.checked = false;
      if (disableBigOpt) disableBigOpt.checked = false;
      if (fwdOpt) fwdOpt.checked = false;
      if (replyTo) store.setDraftReply(null);
      input.focus();
      return;
    }

    if (cType === 'image') {
      var imgs = ui.draftImages || [];
      if (imgs.length === 0) {
        showToast('Hãy chọn, kéo thả hoặc dán (Ctrl+V) ít nhất 1 ảnh trước khi gửi');
        return;
      }
      var maxWEl = document.getElementById('img-max-width');
      var extraEl = document.getElementById('img-extra-count');
      var fwdBtnEl = document.getElementById('img-show-forward');
      var isFwdEl = document.getElementById('img-is-forwarded');
      var brkEl = document.getElementById('img-break-group');

      store.addMessage({
        type: 'image',
        senderId: senderId,
        images: imgs.slice(),
        maxWidthPercent: maxWEl ? Number(maxWEl.value) : 64,
        extraCount: extraEl ? Math.max(0, Number(extraEl.value) || 0) : 0,
        showForwardBtn: fwdBtnEl ? fwdBtnEl.checked : false,
        isForwarded: isFwdEl ? isFwdEl.checked : false,
        breakGroup: brkEl ? brkEl.checked : false,
        replyTo: replyTo
      });

      store.setDraftImages([]);
      if (extraEl) extraEl.value = '0';
      if (isFwdEl) isFwdEl.checked = false;
      if (brkEl) brkEl.checked = false;
      if (replyTo) store.setDraftReply(null);
      return;
    }

    if (cType === 'sticker') {
      if (!ui.draftStickerSrc) {
        showToast('Hãy chọn sticker từ kho hoặc tải/dán (Ctrl+V) sticker lẻ');
        return;
      }
      var stSizeEl = document.getElementById('sticker-size');
      var stFwdBtnEl = document.getElementById('sticker-show-forward');
      var stIsFwdEl = document.getElementById('sticker-is-forwarded');
      var showFwd = stickerForwardTouched
        ? Boolean(stFwdBtnEl && stFwdBtnEl.checked)
        : (senderId !== 'me');

      store.addMessage({
        type: 'sticker',
        senderId: senderId,
        src: ui.draftStickerSrc,
        size: stSizeEl ? Number(stSizeEl.value) : 125,
        showForwardBtn: showFwd,
        isForwarded: stIsFwdEl ? stIsFwdEl.checked : false,
        replyTo: replyTo
      });

      store.setDraftStickerSrc('');
      if (stIsFwdEl) stIsFwdEl.checked = false;
      if (replyTo) store.setDraftReply(null);
      return;
    }

    if (cType === 'voice') {
      var vDurEl = document.getElementById('voice-duration-input');
      var vFwdEl = document.getElementById('voice-is-forwarded');
      var vBrkEl = document.getElementById('voice-break-group');

      store.addMessage({
        type: 'voice',
        senderId: senderId,
        duration: vDurEl && vDurEl.value.trim() ? vDurEl.value.trim() : '0:14',
        waveSeed: ui.draftVoiceSeed,
        isForwarded: vFwdEl ? vFwdEl.checked : false,
        breakGroup: vBrkEl ? vBrkEl.checked : false,
        replyTo: replyTo
      });

      store.randomizeDraftVoiceSeed();
      if (vFwdEl) vFwdEl.checked = false;
      if (vBrkEl) vBrkEl.checked = false;
      if (replyTo) store.setDraftReply(null);
      return;
    }

    if (cType === 'call') {
      var cDurEl = document.getElementById('call-duration-input');
      var cCbEl = document.getElementById('call-show-callback');
      var cFwdEl = document.getElementById('call-is-forwarded');
      var cBrkEl = document.getElementById('call-break-group');

      store.addMessage({
        type: 'call',
        senderId: senderId,
        callType: draftCallType,
        callStatus: draftCallStatus,
        durationText: cDurEl ? cDurEl.value.trim() : '',
        showCallbackBtn: cCbEl ? cCbEl.checked : false,
        isForwarded: cFwdEl ? cFwdEl.checked : false,
        breakGroup: cBrkEl ? cBrkEl.checked : false,
        replyTo: replyTo
      });

      if (cFwdEl) cFwdEl.checked = false;
      if (cBrkEl) cBrkEl.checked = false;
      if (replyTo) store.setDraftReply(null);
      return;
    }

    if (cType === 'unsent') {
      var uTextEl = document.getElementById('unsent-custom-text');
      var uBrkEl = document.getElementById('unsent-break-group');

      store.addMessage({
        type: 'unsent',
        senderId: senderId,
        customText: uTextEl ? uTextEl.value.trim() : '',
        breakGroup: uBrkEl ? uBrkEl.checked : false
      });

      if (uTextEl) uTextEl.value = '';
      if (uBrkEl) uBrkEl.checked = false;
    }
  }

  function init() {
    var store = window.ChatSim.store;

    // 1. Chuyển 5 Tab
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setActiveTab(btn.getAttribute('data-tab'));
      });
    });

    // 2. Chuyển 2 chế độ Mobile
    document.querySelectorAll('.mobile-nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setMobileView(btn.getAttribute('data-mobile-target'));
      });
    });

    // 3. Các nút Topbar & Modal Pha 5 (Mẫu thử, Lưu/Mở JSON, Xuất ảnh, Nhập kịch bản)
    function openModalById(modalId) {
      var el = document.getElementById(modalId);
      if (el) el.classList.remove('is-hidden');
    }
    function closeModalById(modalId) {
      var el = document.getElementById(modalId);
      if (el) el.classList.add('is-hidden');
      if (modalId === 'script-import-modal' && window.ChatSim && window.ChatSim.aiGen && typeof window.ChatSim.aiGen.onModalClose === 'function') {
        window.ChatSim.aiGen.onModalClose();
      }
    }
    function closeAllModals() {
      ['script-import-modal', 'demos-modal', 'json-modal'].forEach(closeModalById);
    }

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModalById(btn.getAttribute('data-close-modal'));
      });
    });

    ['script-import-modal', 'demos-modal', 'json-modal'].forEach(function (mId) {
      var backdrop = document.getElementById(mId);
      if (!backdrop) return;
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          closeModalById(mId);
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeAllModals();
      }
    });

    function loadDemoById(demoId) {
      var demosApi = window.ChatSim && window.ChatSim.demos;
      if (!demosApi || typeof demosApi.getDemoState !== 'function') return;
      var demoState = demosApi.getDemoState(demoId);
      var meta = demosApi.getDemoList().find(function (d) { return d.id === demoId; });
      store.hydrateState(demoState, null, 'state:demo');
      closeModalById('demos-modal');
      showToast('Đã nạp mẫu: ' + (meta ? meta.title : demoId));
    }

    function renderDemosModalList() {
      var listEl = document.getElementById('demos-modal-list');
      var demosApi = window.ChatSim && window.ChatSim.demos;
      if (!listEl || !demosApi) return;
      var esc = window.ChatSim.emoji.escapeHtml;
      var list = demosApi.getDemoList();
      listEl.innerHTML = list.map(function (d) {
        return (
          '<button type="button" class="demo-card" data-load-demo="' + esc(d.id) + '">' +
            '<div class="demo-card-info">' +
              '<div class="demo-card-title-row">' +
                '<span class="demo-card-title">' + esc(d.title) + '</span>' +
                '<span class="demo-card-badge">' + esc(d.badge) + '</span>' +
              '</div>' +
              '<div class="demo-card-desc">' + esc(d.description) + '</div>' +
            '</div>' +
            '<span class="btn btn-primary btn-sm">Dùng mẫu</span>' +
          '</button>'
        );
      }).join('');
    }

    var btnOpenDemos = document.getElementById('btn-open-demos');
    if (btnOpenDemos) {
      btnOpenDemos.addEventListener('click', function () {
        renderDemosModalList();
        openModalById('demos-modal');
      });
    }

    var demosModalList = document.getElementById('demos-modal-list');
    if (demosModalList) {
      demosModalList.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-load-demo]');
        if (!btn) return;
        loadDemoById(btn.getAttribute('data-load-demo'));
      });
    }

    var tab5DemoQuick = document.getElementById('tab5-demo-quick-btns');
    if (tab5DemoQuick) {
      tab5DemoQuick.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-load-demo]');
        if (!btn) return;
        loadDemoById(btn.getAttribute('data-load-demo'));
      });
    }

    var btnOpenJson = document.getElementById('btn-open-json');
    if (btnOpenJson) {
      btnOpenJson.addEventListener('click', function () {
        openModalById('json-modal');
      });
    }

    var jsonFileInput = document.getElementById('json-file-input');
    function handleExportJson() {
      var dbApi = window.ChatSim && window.ChatSim.db;
      if (!dbApi) return;
      var fileName = dbApi.exportProjectJson(store.get(), store.getUI().customThemes);
      closeModalById('json-modal');
      showToast('Đã xuất tệp dự án: ' + fileName);
    }
    function handleTriggerImportJson() {
      if (jsonFileInput) {
        jsonFileInput.value = '';
        jsonFileInput.click();
      }
    }

    if (jsonFileInput) {
      jsonFileInput.addEventListener('change', function () {
        var file = jsonFileInput.files && jsonFileInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
          var raw = ev.target && typeof ev.target.result === 'string' ? ev.target.result : '';
          var dbApi = window.ChatSim && window.ChatSim.db;
          if (!dbApi) return;
          var checked = dbApi.validateProjectJson(raw);
          if (!checked.ok) {
            showToast('Lỗi nhập JSON: ' + checked.error);
            return;
          }
          store.hydrateState(checked.state, checked.customThemes, 'state:hydrate');
          if (Array.isArray(checked.customThemes)) {
            dbApi.saveCustomThemes(checked.customThemes);
          }
          closeModalById('json-modal');
          showToast('Đã nhập dự án JSON thành công (' + checked.state.messages.length + ' tin nhắn)');
        };
        reader.onerror = function () {
          showToast('Không thể đọc tệp JSON đã chọn.');
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    ['btn-modal-export-json', 'btn-tab5-export-json'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', handleExportJson);
    });
    ['btn-modal-import-json', 'btn-tab5-import-json'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', handleTriggerImportJson);
    });

    var btnGotoExport = document.getElementById('btn-goto-export');
    if (btnGotoExport) {
      btnGotoExport.addEventListener('click', function () {
        store.setActiveTab('bottom');
        if (window.innerWidth <= 900) {
          store.setMobileView('editor');
        }
        requestAnimationFrame(function () {
          var card = document.getElementById('export-card');
          if (card && typeof card.scrollIntoView === 'function') {
            card.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    }

    // Modal Nhập nhanh kịch bản (script-parser.js)
    var scriptTextarea = document.getElementById('script-import-textarea');
    var scriptPreviewEl = document.getElementById('script-parse-preview');
    function updateScriptPreview() {
      var parser = window.ChatSim && window.ChatSim.scriptParser;
      if (!parser || !scriptTextarea || !scriptPreviewEl) return;
      var parsed = parser.parseScriptText(scriptTextarea.value, store.get());
      if (parsed.length === 0) {
        scriptPreviewEl.textContent = 'Chưa có dòng tin nào.';
      } else {
        scriptPreviewEl.textContent = 'Nhận diện được ' + parsed.length + ' mục tin nhắn sẵn sàng chèn.';
      }
    }

    var btnOpenScript = document.getElementById('btn-open-script-modal');
    if (btnOpenScript) {
      btnOpenScript.addEventListener('click', function () {
        openModalById('script-import-modal');
        updateScriptPreview();
        if (window.ChatSim && window.ChatSim.aiGen && typeof window.ChatSim.aiGen.onModalOpen === 'function') {
          window.ChatSim.aiGen.onModalOpen();
        }
        var textPanel = document.getElementById('script-tab-panel-text');
        if (scriptTextarea && (!textPanel || !textPanel.classList.contains('is-hidden'))) {
          scriptTextarea.focus();
        }
      });
    }

    // Khởi tạo Tab 2: Tạo kịch bản bằng AI (js/ai-gen.js)
    if (window.ChatSim && window.ChatSim.aiGen && typeof window.ChatSim.aiGen.init === 'function') {
      window.ChatSim.aiGen.init({
        closeModal: closeModalById,
        showToast: showToast
      });
    }
    if (scriptTextarea) {
      scriptTextarea.addEventListener('input', updateScriptPreview);
    }
    var btnScriptSample = document.getElementById('btn-script-fill-sample');
    if (btnScriptSample && scriptTextarea) {
      btnScriptSample.addEventListener('click', function () {
        var parser = window.ChatSim && window.ChatSim.scriptParser;
        if (!parser) return;
        scriptTextarea.value = parser.getSampleScript();
        updateScriptPreview();
        scriptTextarea.focus();
      });
    }
    var btnScriptAppend = document.getElementById('btn-script-append');
    if (btnScriptAppend) {
      btnScriptAppend.addEventListener('click', function () {
        var parser = window.ChatSim && window.ChatSim.scriptParser;
        if (!parser || !scriptTextarea) return;
        var parsed = parser.parseScriptText(scriptTextarea.value, store.get());
        if (parsed.length === 0) {
          showToast('Vui lòng nhập ít nhất 1 dòng kịch bản hợp lệ');
          return;
        }
        var added = store.appendMessages(parsed);
        closeModalById('script-import-modal');
        showToast('Đã nối thêm ' + added + ' tin nhắn vào cuối hội thoại');
      });
    }
    var btnScriptReplace = document.getElementById('btn-script-replace');
    if (btnScriptReplace) {
      btnScriptReplace.addEventListener('click', function () {
        var parser = window.ChatSim && window.ChatSim.scriptParser;
        if (!parser || !scriptTextarea) return;
        var parsed = parser.parseScriptText(scriptTextarea.value, store.get());
        if (parsed.length === 0) {
          showToast('Vui lòng nhập ít nhất 1 dòng kịch bản hợp lệ');
          return;
        }
        var count = store.replaceAllMessages(parsed);
        closeModalById('script-import-modal');
        showToast('Đã thay thế đoạn chat bằng ' + count + ' tin nhắn mới');
      });
    }

    // 4. Nút Reset có xác nhận rõ phạm vi xóa
    var resetBtn = document.getElementById('btn-reset-app');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var ok = window.confirm(
          'Bạn có chắc muốn đặt lại toàn bộ hội thoại và cài đặt máy về mẫu mặc định không?\n' +
          '(Các Theme cá nhân bạn đã lưu vẫn được giữ nguyên.)'
        );
        if (ok) {
          if (window.ChatSim.db && typeof window.ChatSim.db.clearSavedState === 'function') {
            window.ChatSim.db.clearSavedState();
          }
          store.resetState();
          showToast('Đã đặt lại toàn bộ dự án về mẫu mặc định');
        }
      });
    }

    // 5. Chuyển chế độ Chat 1-1 / Nhóm
    document.querySelectorAll('#chat-type-switch .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setChatType(btn.getAttribute('data-chat-type'));
      });
    });

    // 6. Đổi tên nhanh trên Header
    var quickNameInput = document.getElementById('quick-chat-name');
    if (quickNameInput) {
      quickNameInput.addEventListener('input', function () {
        store.setHeaderName(quickNameInput.value);
      });
    }

    // 7. Chọn bộ Emoji
    var emojiSelect = document.getElementById('emoji-style-select');
    if (emojiSelect) {
      emojiSelect.addEventListener('change', function () {
        if (window.ChatSim.emoji) {
          window.ChatSim.emoji.setLoadWarning(false);
        }
        store.setEmojiStyle(emojiSelect.value);
      });
    }

    // 8. Quản lý thành viên nhóm (Thêm / Sửa / Xóa)
    var newMemberInput = document.getElementById('new-member-name');
    var addMemberBtn = document.getElementById('btn-add-member');

    function handleAddMember() {
      if (!newMemberInput) return;
      var name = newMemberInput.value.trim();
      if (!name) {
        newMemberInput.focus();
        return;
      }
      store.addParticipant(name);
      newMemberInput.value = '';
      newMemberInput.focus();
    }

    if (addMemberBtn) {
      addMemberBtn.addEventListener('click', handleAddMember);
    }
    if (newMemberInput) {
      newMemberInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddMember();
        }
      });
    }

    var participantsList = document.getElementById('participants-list');
    if (participantsList) {
      participantsList.addEventListener('input', function (e) {
        var memberId = e.target.getAttribute('data-edit-member-id');
        if (memberId) {
          store.updateParticipantName(memberId, e.target.value);
        }
      });

      participantsList.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-del-member-id]');
        if (!delBtn) return;
        var memberId = delBtn.getAttribute('data-del-member-id');
        var ok = store.removeParticipant(memberId);
        if (!ok) {
          showToast('Cần giữ tối thiểu 1 thành viên trong nhóm');
        }
      });
    }

    // 9. Chip chọn thành viên gửi (chế độ Nhóm)
    var chipsEl = document.getElementById('group-sender-chips');
    if (chipsEl) {
      chipsEl.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-pick-sender]');
        if (!chip) return;
        store.setActiveSender(chip.getAttribute('data-pick-sender'));
        var composer = document.getElementById('composer-input');
        if (composer) composer.focus();
      });
    }

    // 10. Thanh soạn nhanh & phím tắt (Enter, Shift+Enter, Tab / Ctrl+Space)
    var composerInput = document.getElementById('composer-input');
    if (composerInput) {
      composerInput.addEventListener('keydown', function (e) {
        if (e.key === 'Tab' || (e.ctrlKey && e.code === 'Space')) {
          e.preventDefault();
          store.toggleSenderRole();
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendFromComposer(store.getUI().activeSenderId);
        }
      });
    }

    // 2 nút gửi tức thì theo vai
    var btnSendOther = document.getElementById('btn-send-other');
    if (btnSendOther) {
      btnSendOther.addEventListener('click', function () {
        var ui = store.getUI();
        var s = store.get();
        var targetId = s.header.chatType === 'group'
          ? ui.selectedOtherId
          : (s.participants[0] ? s.participants[0].id : 'other_1');
        store.setActiveSender(targetId);
        sendFromComposer(targetId);
      });
    }

    var btnSendMe = document.getElementById('btn-send-me');
    if (btnSendMe) {
      btnSendMe.addEventListener('click', function () {
        store.setActiveSender('me');
        sendFromComposer('me');
      });
    }

    // 10B. Chuyển loại tin nhắn & điều khiển soạn thảo Pha 4 (Ảnh, Sticker, Reply, Voice, Call, Thu hồi, Mốc & Hệ thống)
    document.querySelectorAll('#composer-type-bar [data-composer-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        stickerForwardTouched = false;
        store.setComposerType(btn.getAttribute('data-composer-type'));
      });
    });

    // Ảnh / Album: Upload, Clear, Drag & Drop, Remove tile, Width slider
    var uploadMsgImgBtn = document.getElementById('btn-upload-msg-images');
    var msgImgFileInput = document.getElementById('msg-images-file-input');
    if (uploadMsgImgBtn && msgImgFileInput) {
      uploadMsgImgBtn.addEventListener('click', function () {
        store.setReplyThumbArmed(false);
        msgImgFileInput.click();
      });
      msgImgFileInput.addEventListener('change', function () {
        if (msgImgFileInput.files && msgImgFileInput.files.length) {
          processMessageImageFiles(msgImgFileInput.files);
        }
        msgImgFileInput.value = '';
      });
    }

    var clearMsgImgBtn = document.getElementById('btn-clear-msg-images');
    if (clearMsgImgBtn) {
      clearMsgImgBtn.addEventListener('click', function () {
        store.setDraftImages([]);
      });
    }

    var imgMsgDropzone = document.getElementById('img-msg-dropzone');
    if (imgMsgDropzone) {
      imgMsgDropzone.addEventListener('click', function () {
        store.setReplyThumbArmed(false);
      });
      imgMsgDropzone.addEventListener('focus', function () {
        store.setReplyThumbArmed(false);
      });
      imgMsgDropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        imgMsgDropzone.classList.add('is-dragover');
      });
      imgMsgDropzone.addEventListener('dragleave', function () {
        imgMsgDropzone.classList.remove('is-dragover');
      });
      imgMsgDropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        imgMsgDropzone.classList.remove('is-dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          processMessageImageFiles(e.dataTransfer.files);
        }
      });
    }

    var stagedGridEl = document.getElementById('staged-images-grid');
    if (stagedGridEl) {
      stagedGridEl.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-del-staged-img]');
        if (!delBtn) return;
        store.removeDraftImage(Number(delBtn.getAttribute('data-del-staged-img')));
      });
    }

    var imgMaxW = document.getElementById('img-max-width');
    var imgMaxWVal = document.getElementById('img-max-width-val');
    if (imgMaxW && imgMaxWVal) {
      imgMaxW.addEventListener('input', function () {
        imgMaxWVal.textContent = imgMaxW.value + '%';
      });
    }

    // Sticker: Kho theo tab, gửi tức thì khi click, tải/dán lẻ, chỉnh cỡ, Forward toggle
    var stickerTabs = document.getElementById('sticker-pack-tabs');
    if (stickerTabs) {
      stickerTabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-sticker-pack]');
        if (!btn) return;
        store.setActiveStickerPack(btn.getAttribute('data-sticker-pack'));
      });
    }

    var stickerGrid = document.getElementById('sticker-warehouse-grid');
    if (stickerGrid) {
      stickerGrid.addEventListener('click', function (e) {
        var pickBtn = e.target.closest('[data-send-warehouse-sticker]');
        if (!pickBtn) return;
        var src = pickBtn.getAttribute('data-send-warehouse-sticker');
        var senderId = store.getUI().activeSenderId || 'me';
        var stSizeEl = document.getElementById('sticker-size');
        var stFwdBtnEl = document.getElementById('sticker-show-forward');
        var stIsFwdEl = document.getElementById('sticker-is-forwarded');
        var replyTo = getPreparedReplyDraft();
        var showFwd = stickerForwardTouched
          ? Boolean(stFwdBtnEl && stFwdBtnEl.checked)
          : (senderId !== 'me');

        store.addMessage({
          type: 'sticker',
          senderId: senderId,
          src: src,
          size: stSizeEl ? Number(stSizeEl.value) : 125,
          showForwardBtn: showFwd,
          isForwarded: stIsFwdEl ? stIsFwdEl.checked : false,
          replyTo: replyTo
        });
        if (stIsFwdEl) stIsFwdEl.checked = false;
        if (replyTo) store.setDraftReply(null);
      });
    }

    var uploadStickerBtn = document.getElementById('btn-upload-sticker');
    var stickerFileInput = document.getElementById('sticker-file-input');
    if (uploadStickerBtn && stickerFileInput) {
      uploadStickerBtn.addEventListener('click', function () {
        store.setReplyThumbArmed(false);
        stickerFileInput.click();
      });
      stickerFileInput.addEventListener('change', function () {
        var file = stickerFileInput.files && stickerFileInput.files[0];
        if (file) processSingleStickerFile(file);
        stickerFileInput.value = '';
      });
    }

    var clearStickerBtn = document.getElementById('btn-clear-sticker');
    if (clearStickerBtn) {
      clearStickerBtn.addEventListener('click', function () {
        store.setDraftStickerSrc('');
      });
    }

    var stickerDropzone = document.getElementById('sticker-single-dropzone');
    if (stickerDropzone) {
      stickerDropzone.addEventListener('click', function () {
        store.setReplyThumbArmed(false);
      });
      stickerDropzone.addEventListener('focus', function () {
        store.setReplyThumbArmed(false);
      });
      stickerDropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        stickerDropzone.classList.add('is-dragover');
      });
      stickerDropzone.addEventListener('dragleave', function () {
        stickerDropzone.classList.remove('is-dragover');
      });
      stickerDropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        stickerDropzone.classList.remove('is-dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) processSingleStickerFile(file);
      });
    }

    var stSizeRange = document.getElementById('sticker-size');
    var stSizeVal = document.getElementById('sticker-size-val');
    if (stSizeRange && stSizeVal) {
      stSizeRange.addEventListener('input', function () {
        stSizeVal.textContent = stSizeRange.value + 'px';
      });
    }

    var stFwdChk = document.getElementById('sticker-show-forward');
    if (stFwdChk) {
      stFwdChk.addEventListener('change', function () {
        stickerForwardTouched = true;
      });
    }

    // Voice: Presets & đổi sóng âm
    var voiceDurInput = document.getElementById('voice-duration-input');
    document.querySelectorAll('#voice-duration-presets [data-voice-dur]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (voiceDurInput) voiceDurInput.value = btn.getAttribute('data-voice-dur');
      });
    });

    var rerollVoiceBtn = document.getElementById('btn-reroll-voice-wave');
    if (rerollVoiceBtn) {
      rerollVoiceBtn.addEventListener('click', function () {
        store.randomizeDraftVoiceSeed();
      });
    }

    // Call: Loại & Trạng thái
    document.querySelectorAll('#call-type-switch [data-call-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        draftCallType = btn.getAttribute('data-call-type');
        syncComposerPha4UI(store.get(), store.getUI());
      });
    });

    document.querySelectorAll('#call-status-switch [data-call-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        draftCallStatus = btn.getAttribute('data-call-status');
        var durIn = document.getElementById('call-duration-input');
        if (durIn) {
          if (draftCallStatus === 'missed' || draftCallStatus === 'cancelled') {
            if (!durIn.value.trim() || durIn.value.trim() === '12 phút') {
              durIn.value = 'Nhấn để gọi lại';
            }
          } else if (durIn.value.trim() === 'Nhấn để gọi lại') {
            durIn.value = '12 phút';
          }
        }
        syncComposerPha4UI(store.get(), store.getUI());
      });
    });

    // Mốc thời gian 4 mẫu VN, Vạch chưa đọc & Thông báo hệ thống 5 mẫu
    var tsDateInput = document.getElementById('ts-date-input');
    var tsTimeInput = document.getElementById('ts-time-input');
    var tsTextInput = document.getElementById('ts-text-input');
    (function initTimestampPickers() {
      var now = new Date();
      var yyyy = now.getFullYear();
      var mm = String(now.getMonth() + 1).padStart(2, '0');
      var dd = String(now.getDate()).padStart(2, '0');
      var hh = String(now.getHours()).padStart(2, '0');
      var mi = String(now.getMinutes()).padStart(2, '0');
      if (tsDateInput && !tsDateInput.value) tsDateInput.value = yyyy + '-' + mm + '-' + dd;
      if (tsTimeInput && !tsTimeInput.value) tsTimeInput.value = hh + ':' + mi;
    })();

    document.querySelectorAll('#ts-format-presets [data-ts-format]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var fmt = btn.getAttribute('data-ts-format');
        var formatted = formatVietnameseTimestamp(
          tsDateInput ? tsDateInput.value : '',
          tsTimeInput ? tsTimeInput.value : '',
          fmt
        );
        if (tsTextInput) {
          tsTextInput.value = formatted;
          tsTextInput.focus();
        }
      });
    });

    var addTsBtn = document.getElementById('btn-add-timestamp');
    if (addTsBtn) {
      addTsBtn.addEventListener('click', function () {
        var val = tsTextInput ? tsTextInput.value.trim() : '';
        if (!val) {
          val = formatVietnameseTimestamp(
            tsDateInput ? tsDateInput.value : '',
            tsTimeInput ? tsTimeInput.value : '',
            'hm_dm'
          );
        }
        store.addMessage({ type: 'timestamp', text: val });
        if (tsTextInput) tsTextInput.value = '';
      });
    }

    var addUnreadBtn = document.getElementById('btn-add-unread-divider');
    if (addUnreadBtn) {
      addUnreadBtn.addEventListener('click', function () {
        var uIn = document.getElementById('unread-divider-text');
        var label = uIn && uIn.value.trim() ? uIn.value.trim() : 'Tin nhắn chưa đọc';
        store.addMessage({ type: 'unread_divider', text: label });
      });
    }

    var sysTextIn = document.getElementById('sys-notice-text');
    var sysActIn = document.getElementById('sys-notice-action');
    var sysLockChk = document.getElementById('sys-notice-lock');

    document.querySelectorAll('#sys-notice-presets [data-sys-text]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (sysTextIn) sysTextIn.value = btn.getAttribute('data-sys-text') || '';
        if (sysActIn) sysActIn.value = btn.getAttribute('data-sys-action') || '';
        if (sysLockChk) sysLockChk.checked = btn.getAttribute('data-sys-lock') === '1';
      });
    });

    var addSysBtn = document.getElementById('btn-add-system-notice');
    if (addSysBtn) {
      addSysBtn.addEventListener('click', function () {
        var txt = sysTextIn ? sysTextIn.value.trim() : '';
        if (!txt) {
          showToast('Hãy chọn mẫu hoặc nhập nội dung thông báo hệ thống');
          if (sysTextIn) sysTextIn.focus();
          return;
        }
        store.addMessage({
          type: 'system_notice',
          text: txt,
          actionText: sysActIn ? sysActIn.value.trim() : '',
          showLockIcon: Boolean(sysLockChk && sysLockChk.checked)
        });
        if (sysTextIn) sysTextIn.value = '';
        if (sysActIn) sysActIn.value = '';
        if (sysLockChk) sysLockChk.checked = false;
      });
    }

    // Reply / Trích dẫn (tự soạn hoặc từ tin có sẵn)
    var toggleReplyBtn = document.getElementById('btn-toggle-reply-box');
    if (toggleReplyBtn) {
      toggleReplyBtn.addEventListener('click', function () {
        store.setDraftReply({
          mode: 'note',
          label: 'Bạn đã trả lời ghi chú của họ',
          text: '',
          thumbSrc: ''
        });
      });
    }

    var clearReplyBtn = document.getElementById('btn-clear-reply-draft');
    if (clearReplyBtn) {
      clearReplyBtn.addEventListener('click', function () {
        store.setDraftReply(null);
      });
    }

    document.querySelectorAll('#reply-mode-switch [data-reply-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateDraftReply({ mode: btn.getAttribute('data-reply-mode') });
      });
    });

    document.querySelectorAll('#reply-label-presets [data-reply-label]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var lbl = btn.getAttribute('data-reply-label') || '';
        var presetMode = btn.getAttribute('data-reply-preset-mode') || 'msg';
        store.updateDraftReply({ label: lbl, mode: presetMode });
      });
    });

    var replyLabelIn = document.getElementById('reply-label-input');
    if (replyLabelIn) {
      replyLabelIn.addEventListener('input', function () {
        store.updateDraftReply({ label: replyLabelIn.value });
      });
    }

    var replyTextIn = document.getElementById('reply-text-input');
    if (replyTextIn) {
      replyTextIn.addEventListener('input', function () {
        store.updateDraftReply({ text: replyTextIn.value });
      });
    }

    var uploadReplyThumbBtn = document.getElementById('btn-upload-reply-thumb');
    var replyThumbFileIn = document.getElementById('reply-thumb-file-input');
    if (uploadReplyThumbBtn && replyThumbFileIn) {
      uploadReplyThumbBtn.addEventListener('click', function () {
        store.setReplyThumbArmed(true);
        replyThumbFileIn.click();
      });
      replyThumbFileIn.addEventListener('change', function () {
        var file = replyThumbFileIn.files && replyThumbFileIn.files[0];
        if (file) processReplyThumbFile(file);
        replyThumbFileIn.value = '';
      });
    }

    var clearReplyThumbBtn = document.getElementById('btn-clear-reply-thumb');
    if (clearReplyThumbBtn) {
      clearReplyThumbBtn.addEventListener('click', function () {
        store.updateDraftReply({ thumbSrc: '' });
      });
    }

    var replyThumbDrop = document.getElementById('reply-thumb-dropzone');
    if (replyThumbDrop) {
      replyThumbDrop.addEventListener('click', function () {
        store.setReplyThumbArmed(true);
        var rb = document.getElementById('reply-composer-box');
        if (rb) rb.classList.add('is-thumb-armed');
      });
      replyThumbDrop.addEventListener('focus', function () {
        store.setReplyThumbArmed(true);
        var rb = document.getElementById('reply-composer-box');
        if (rb) rb.classList.add('is-thumb-armed');
      });
      replyThumbDrop.addEventListener('dragover', function (e) {
        e.preventDefault();
        replyThumbDrop.classList.add('is-dragover');
      });
      replyThumbDrop.addEventListener('dragleave', function () {
        replyThumbDrop.classList.remove('is-dragover');
      });
      replyThumbDrop.addEventListener('drop', function (e) {
        e.preventDefault();
        replyThumbDrop.classList.remove('is-dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) processReplyThumbFile(file);
      });
    }

    // Trạng thái giao hàng (deliveryStatus & deliveryStyle)
    var delivSelect = document.getElementById('delivery-status-select');
    if (delivSelect) {
      delivSelect.addEventListener('change', function () {
        store.setDeliveryStatus(delivSelect.value);
      });
    }

    document.querySelectorAll('#delivery-style-switch [data-delivery-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setDeliveryStyle(btn.getAttribute('data-delivery-style'));
      });
    });

    // 11. Thao tác nhanh trên danh sách tin nhắn + Kéo thả (draggable) + Nút ↑ ↓
    var msgMgr = document.getElementById('message-manager-list');
    var dragFromIdx = null;
    if (msgMgr) {
      // Chỉ bật draggable="true" khi nhấn giữ đúng tay cầm .msg-drag-handle để không cản nút bấm
      msgMgr.addEventListener('mousedown', function (e) {
        var handle = e.target.closest('.msg-drag-handle');
        if (!handle) return;
        var item = handle.closest('.msg-mgr-item');
        if (item) item.setAttribute('draggable', 'true');
      });

      document.addEventListener('mouseup', function () {
        if (!msgMgr) return;
        msgMgr.querySelectorAll('.msg-mgr-item[draggable="true"]').forEach(function (el) {
          el.setAttribute('draggable', 'false');
        });
      });

      msgMgr.addEventListener('dragstart', function (e) {
        var item = e.target.closest('.msg-mgr-item');
        if (!item || item.getAttribute('draggable') !== 'true') {
          e.preventDefault();
          return;
        }
        dragFromIdx = Number(item.getAttribute('data-msg-index'));
        item.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          try {
            e.dataTransfer.setData('text/plain', String(dragFromIdx));
          } catch (err) {
            // Bỏ qua trên một số trình duyệt cũ
          }
        }
      });

      msgMgr.addEventListener('dragover', function (e) {
        if (dragFromIdx === null) return;
        var item = e.target.closest('.msg-mgr-item');
        if (!item) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        msgMgr.querySelectorAll('.msg-mgr-item.is-drag-over').forEach(function (el) {
          if (el !== item) el.classList.remove('is-drag-over');
        });
        item.classList.add('is-drag-over');
      });

      msgMgr.addEventListener('dragleave', function (e) {
        var item = e.target.closest('.msg-mgr-item');
        if (item) item.classList.remove('is-drag-over');
      });

      msgMgr.addEventListener('drop', function (e) {
        if (dragFromIdx === null) return;
        var item = e.target.closest('.msg-mgr-item');
        if (!item) return;
        e.preventDefault();
        var toIdx = Number(item.getAttribute('data-msg-index'));
        var fromIdx = dragFromIdx;
        dragFromIdx = null;
        msgMgr.querySelectorAll('.msg-mgr-item').forEach(function (el) {
          el.classList.remove('is-dragging', 'is-drag-over');
          el.setAttribute('draggable', 'false');
        });
        if (!isNaN(fromIdx) && !isNaN(toIdx) && fromIdx !== toIdx) {
          store.moveMessage(fromIdx, toIdx);
          showToast('Đã đổi thứ tự tin nhắn');
        }
      });

      msgMgr.addEventListener('dragend', function () {
        dragFromIdx = null;
        msgMgr.querySelectorAll('.msg-mgr-item').forEach(function (el) {
          el.classList.remove('is-dragging', 'is-drag-over');
          el.setAttribute('draggable', 'false');
        });
      });

      msgMgr.addEventListener('click', function (e) {
        var moveBtn = e.target.closest('[data-move-msg]');
        if (moveBtn) {
          var dir = moveBtn.getAttribute('data-move-msg');
          var idx = Number(moveBtn.getAttribute('data-msg-index'));
          if (dir === 'up' && idx > 0) {
            store.moveMessage(idx, idx - 1);
          } else if (dir === 'down') {
            store.moveMessage(idx, idx + 1);
          }
          return;
        }

        var selectBody = e.target.closest('[data-select-msg]');
        if (selectBody) {
          var selId = selectBody.getAttribute('data-select-msg');
          store.selectMessage(selId);
          var scrollWrap = document.getElementById('tab-content-scroll');
          if (scrollWrap) scrollWrap.scrollTop = 0;
          return;
        }

        var replyBtn = e.target.closest('[data-reply-msg]');
        if (replyBtn) {
          var targetId = replyBtn.getAttribute('data-reply-msg');
          var s = store.get();
          var targetMsg = s.messages.find(function (m) { return m.id === targetId; });
          if (targetMsg) {
            var isTargetMe = targetMsg.senderId === 'me';
            var label = isTargetMe
              ? 'Bạn đã trả lời chính mình'
              : ('Bạn đã trả lời ' + getSenderLabel(s, targetMsg.senderId));
            var quoteText = '';
            var thumbSrc = '';
            if (targetMsg.type === 'text') {
              quoteText = targetMsg.text || '';
            } else if (targetMsg.type === 'image') {
              thumbSrc = Array.isArray(targetMsg.images) && targetMsg.images[0] ? targetMsg.images[0] : '';
              quoteText = targetMsg.images && targetMsg.images.length > 1 ? ('Album ' + targetMsg.images.length + ' ảnh') : 'Hình ảnh';
            } else if (targetMsg.type === 'sticker') {
              thumbSrc = targetMsg.src || '';
              quoteText = 'Nhãn dán';
            } else if (targetMsg.type === 'voice') {
              quoteText = 'Tin nhắn thoại (' + (targetMsg.duration || '0:14') + ')';
            } else if (targetMsg.type === 'call') {
              quoteText = targetMsg.callType === 'video' ? 'Cuộc gọi video' : 'Cuộc gọi thoại';
            }
            if (store.getUI().composerType === 'meta' || store.getUI().composerType === 'unsent') {
              store.setComposerType('text');
            }
            store.setDraftReply({
              mode: 'msg',
              label: label,
              text: quoteText,
              thumbSrc: thumbSrc
            });
            showToast('Đã chọn tin nhắn để trả lời');
            var composerEl = document.getElementById('composer-input');
            if (composerEl && store.getUI().composerType === 'text') composerEl.focus();
          }
          return;
        }

        var openPanelBtn = e.target.closest('[data-open-mgr-panel]');
        if (openPanelBtn) {
          store.toggleMsgManagerPanel(
            openPanelBtn.getAttribute('data-msg-id'),
            openPanelBtn.getAttribute('data-open-mgr-panel')
          );
          return;
        }

        var reactBtn = e.target.closest('[data-set-react]');
        if (reactBtn) {
          store.toggleMessageReaction(
            reactBtn.getAttribute('data-msg-id'),
            reactBtn.getAttribute('data-set-react')
          );
          return;
        }

        var directSeenBtn = e.target.closest('[data-toggle-seen-direct]');
        if (directSeenBtn) {
          var firstOther = store.get().participants[0] ? store.get().participants[0].id : 'other_1';
          store.toggleMessageSeenBy(directSeenBtn.getAttribute('data-toggle-seen-direct'), firstOther);
          return;
        }

        var memberSeenBtn = e.target.closest('[data-toggle-seen-member]');
        if (memberSeenBtn) {
          store.toggleMessageSeenBy(
            memberSeenBtn.getAttribute('data-msg-id'),
            memberSeenBtn.getAttribute('data-toggle-seen-member')
          );
          return;
        }

        var clearSeenBtn = e.target.closest('[data-clear-seen]');
        if (clearSeenBtn) {
          store.clearMessageSeenBy(clearSeenBtn.getAttribute('data-clear-seen'));
          return;
        }

        var breakBtn = e.target.closest('[data-toggle-break]');
        if (breakBtn) {
          store.toggleMessageBreakGroup(breakBtn.getAttribute('data-toggle-break'));
          return;
        }

        var fwdLabelBtn = e.target.closest('[data-toggle-forwarded]');
        if (fwdLabelBtn) {
          var fid = fwdLabelBtn.getAttribute('data-toggle-forwarded');
          var fm = store.get().messages.find(function (m) { return m.id === fid; });
          if (fm) store.updateMessage(fid, { isForwarded: !fm.isForwarded });
          return;
        }

        var fwdArrowBtn = e.target.closest('[data-toggle-forward-btn]');
        if (fwdArrowBtn) {
          var aid = fwdArrowBtn.getAttribute('data-toggle-forward-btn');
          var am = store.get().messages.find(function (m) { return m.id === aid; });
          if (am) store.updateMessage(aid, { showForwardBtn: !am.showForwardBtn });
          return;
        }

        var rerollMsgVoiceBtn = e.target.closest('[data-reroll-msg-voice]');
        if (rerollMsgVoiceBtn) {
          store.randomizeMessageVoiceSeed(rerollMsgVoiceBtn.getAttribute('data-reroll-msg-voice'));
          return;
        }

        var emojiBtn = e.target.closest('[data-toggle-big-emoji]');
        if (emojiBtn) {
          store.toggleMessageBigEmoji(emojiBtn.getAttribute('data-toggle-big-emoji'));
          return;
        }

        var delBtn = e.target.closest('[data-del-msg]');
        if (delBtn) {
          store.deleteMessage(delBtn.getAttribute('data-del-msg'));
        }
      });
    }

    // 12. Thanh Zoom & Thanh kéo cuộn nhanh
    document.querySelectorAll('.zoom-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setPreviewZoom(Number(btn.getAttribute('data-zoom')));
      });
    });

    var scrollSlider = document.getElementById('chat-scroll-slider');
    if (scrollSlider) {
      var onScrollSliderInput = createRafThrottle(function () {
        window.ChatSim.render.scrollChatToRatio(scrollSlider.value);
      });
      scrollSlider.addEventListener('input', onScrollSliderInput);
    }

    // 13. Điều khiển Tab 2: Khung máy, Hệ điều hành, Status Bar & Pin
    document.querySelectorAll('#os-switch [data-os-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setOS(btn.getAttribute('data-os-pick'));
      });
    });

    document.querySelectorAll('#scroll-mode-switch [data-scroll-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateDevice({ scrollMode: btn.getAttribute('data-scroll-mode') });
      });
    });

    document.querySelectorAll('#device-preset-switch [data-device-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setDevicePreset(btn.getAttribute('data-device-preset'));
      });
    });

    document.querySelectorAll('#notch-type-switch [data-notch-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateDevice({ notchType: btn.getAttribute('data-notch-type') });
      });
    });

    var mockupChk = document.getElementById('opt-show-mockup');
    if (mockupChk) {
      mockupChk.addEventListener('change', function () {
        store.updateDevice({ showMockup: mockupChk.checked });
      });
    }

    var timeInput = document.getElementById('sb-time-input');
    if (timeInput) {
      timeInput.addEventListener('input', function () {
        store.updateStatusBar({ time: timeInput.value });
      });
    }

    var nowTimeBtn = document.getElementById('btn-now-time');
    if (nowTimeBtn) {
      nowTimeBtn.addEventListener('click', function () {
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        store.updateStatusBar({ time: hh + ':' + mm });
        showToast('Đã lấy giờ hiện tại: ' + hh + ':' + mm);
      });
    }

    var iosIconSel = document.getElementById('sb-ios-left-icon');
    if (iosIconSel) {
      iosIconSel.addEventListener('change', function () {
        store.updateStatusBar({ iosLeftIcon: iosIconSel.value });
      });
    }

    var iosPillSel = document.getElementById('sb-ios-time-pill');
    if (iosPillSel) {
      iosPillSel.addEventListener('change', function () {
        store.updateStatusBar({ iosTimePill: iosPillSel.value });
      });
    }

    document.querySelectorAll('#android-notif-chips [data-android-notif]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ok = store.toggleAndroidNotifIcon(btn.getAttribute('data-android-notif'));
        if (!ok) {
          showToast('Android chỉ hiển thị tối đa 3 icon thông báo nhỏ');
        }
      });
    });

    document.querySelectorAll('#sb-sim-mode-switch [data-sim-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateStatusBar({ simMode: btn.getAttribute('data-sim-mode') });
      });
    });

    var netTypeSel = document.getElementById('sb-network-type');
    if (netTypeSel) {
      netTypeSel.addEventListener('change', function () {
        store.updateStatusBar({ networkType: netTypeSel.value });
      });
    }

    var sig1 = document.getElementById('sb-signal-1');
    if (sig1) {
      sig1.addEventListener('input', function () {
        store.updateStatusBar({ signalLevel: Number(sig1.value) });
      });
    }

    var sig2 = document.getElementById('sb-signal-2');
    if (sig2) {
      sig2.addEventListener('input', function () {
        store.updateStatusBar({ signalLevel2: Number(sig2.value) });
      });
    }

    var wifiRange = document.getElementById('sb-wifi-level');
    if (wifiRange) {
      wifiRange.addEventListener('input', function () {
        store.updateStatusBar({ wifiLevel: Number(wifiRange.value) });
      });
    }

    var muteSel = document.getElementById('sb-mute-mode');
    if (muteSel) {
      muteSel.addEventListener('change', function () {
        store.updateStatusBar({ muteMode: muteSel.value });
      });
    }

    var netValInput = document.getElementById('sb-net-speed-val');
    if (netValInput) {
      netValInput.addEventListener('input', function () {
        store.updateStatusBar({ netSpeedValue: netValInput.value });
      });
    }

    var netUnitSel = document.getElementById('sb-net-speed-unit');
    if (netUnitSel) {
      netUnitSel.addEventListener('change', function () {
        store.updateStatusBar({ netSpeedUnit: netUnitSel.value });
      });
    }

    function bindStatusCheck(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = el.checked;
        store.updateStatusBar(patch);
      });
    }

    bindStatusCheck('sb-show-netspeed', 'showNetSpeed');
    bindStatusCheck('sb-show-bluetooth', 'showBluetooth');
    bindStatusCheck('sb-show-alarm', 'showAlarm');
    bindStatusCheck('sb-show-vpn', 'showVpn');
    bindStatusCheck('sb-show-rotation', 'showRotationLock');
    bindStatusCheck('sb-battery-saver', 'batterySaver');
    bindStatusCheck('sb-battery-charging', 'batteryCharging');

    var batRange = document.getElementById('sb-battery-level');
    if (batRange) {
      var onBatteryInput = createRafThrottle(function () {
        store.updateStatusBar({ batteryLevel: Number(batRange.value) }, 'statusBar:batteryLevel');
      });
      batRange.addEventListener('input', onBatteryInput);
    }

    document.querySelectorAll('#sb-battery-style-switch [data-battery-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateStatusBar({ batteryStyle: btn.getAttribute('data-battery-style') });
      });
    });

    // 14. Điều khiển Tab 3: Header, Avatar Upload/Drag/Paste/Manifest & Kính mờ
    document.querySelectorAll('#group-avatar-slot-switch [data-avatar-slot]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setActiveAvatarSlot(btn.getAttribute('data-avatar-slot'));
      });
    });

    var uploadAvatarBtn = document.getElementById('btn-upload-avatar');
    var avatarFileInput = document.getElementById('avatar-file-input');
    if (uploadAvatarBtn && avatarFileInput) {
      uploadAvatarBtn.addEventListener('click', function () {
        avatarFileInput.click();
      });
      avatarFileInput.addEventListener('change', function () {
        var file = avatarFileInput.files && avatarFileInput.files[0];
        if (file) {
          processAvatarFile(file);
        }
        avatarFileInput.value = '';
      });
    }

    var clearAvatarBtn = document.getElementById('btn-clear-avatar');
    if (clearAvatarBtn) {
      clearAvatarBtn.addEventListener('click', function () {
        setActiveAvatarValue('');
        showToast('Đã xóa ảnh đại diện');
      });
    }

    var dropzone = document.getElementById('avatar-dropzone');
    if (dropzone) {
      dropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
      dropzone.addEventListener('dragleave', function () {
        dropzone.classList.remove('is-dragover');
      });
      dropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) {
          processAvatarFile(file);
        }
      });
    }

    // Dán ảnh Ctrl+V định tuyến theo đúng tab/mục đang mở (chỉ bắt image/*, giữ nguyên .gif & kênh trong suốt, không cản dán chữ)
    document.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items || !items.length) return;

      var imgFiles = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (imgFiles.length === 0) return;

      var ui = store.getUI();
      var s = store.get();
      var tab = ui.activeTab;

      if (tab === 'compose') {
        var replyBox = document.getElementById('reply-composer-box');
        var replyOpen = Boolean(ui.draftReply);
        var activeEl = document.activeElement;
        var focusInReply = Boolean(replyOpen && replyBox && activeEl && replyBox.contains(activeEl));
        var prioritizeReplyThumb = Boolean(replyOpen && (ui.replyThumbArmed || focusInReply));

        if (prioritizeReplyThumb) {
          e.preventDefault();
          processReplyThumbFile(imgFiles[0]);
          return;
        }
        if (ui.composerType === 'image') {
          e.preventDefault();
          processMessageImageFiles(imgFiles);
          return;
        }
        if (ui.composerType === 'sticker') {
          e.preventDefault();
          processSingleStickerFile(imgFiles[0]);
          return;
        }
        if (replyOpen) {
          e.preventDefault();
          processReplyThumbFile(imgFiles[0]);
        }
        return;
      }

      if (tab === 'header') {
        e.preventDefault();
        processAvatarFile(imgFiles[0]);
        return;
      }

      if (tab === 'theme') {
        e.preventDefault();
        processWallpaperFile(imgFiles[0]);
        return;
      }

      if (
        tab === 'bottom' &&
        s.bottomBar &&
        s.bottomBar.quickReaction &&
        s.bottomBar.quickReaction.type === 'image'
      ) {
        e.preventDefault();
        processQuickReactionImageFile(imgFiles[0]);
      }
    });

    var manifestList = document.getElementById('avatar-manifest-list');
    if (manifestList) {
      manifestList.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-manifest-avatar]');
        if (!btn) return;
        setActiveAvatarValue(btn.getAttribute('data-manifest-avatar'));
        showToast('Đã chọn Avatar từ kho mẫu');
      });
    }

    var resetCropBtn = document.getElementById('btn-reset-avatar-crop');
    if (resetCropBtn) {
      resetCropBtn.addEventListener('click', function () {
        store.updateHeader({ avatarPosX: 50, avatarPosY: 50, avatarZoom: 100 });
      });
    }

    var avZoom = document.getElementById('hdr-avatar-zoom');
    if (avZoom) {
      var onAvZoomInput = createRafThrottle(function () {
        store.updateHeader({ avatarZoom: Number(avZoom.value) }, 'header:avatarCrop');
      });
      avZoom.addEventListener('input', onAvZoomInput);
    }
    var avPosX = document.getElementById('hdr-avatar-posx');
    if (avPosX) {
      var onAvPosXInput = createRafThrottle(function () {
        store.updateHeader({ avatarPosX: Number(avPosX.value) }, 'header:avatarCrop');
      });
      avPosX.addEventListener('input', onAvPosXInput);
    }
    var avPosY = document.getElementById('hdr-avatar-posy');
    if (avPosY) {
      var onAvPosYInput = createRafThrottle(function () {
        store.updateHeader({ avatarPosY: Number(avPosY.value) }, 'header:avatarCrop');
      });
      avPosY.addEventListener('input', onAvPosYInput);
    }

    document.querySelectorAll('#hdr-avatar-ring-switch [data-avatar-ring]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateHeader({ avatarRing: btn.getAttribute('data-avatar-ring') });
      });
    });

    var hdrNameInput = document.getElementById('hdr-name-input');
    if (hdrNameInput) {
      hdrNameInput.addEventListener('input', function () {
        store.setHeaderName(hdrNameInput.value);
      });
    }

    var unreadInput = document.getElementById('hdr-unread-input');
    if (unreadInput) {
      unreadInput.addEventListener('input', function () {
        store.updateHeader({ unreadBadge: unreadInput.value });
      });
    }

    var statusInput = document.getElementById('hdr-status-input');
    if (statusInput) {
      statusInput.addEventListener('input', function () {
        store.updateHeader({ statusText: statusInput.value });
      });
    }

    document.querySelectorAll('#hdr-status-presets [data-status-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var presetText = btn.getAttribute('data-status-preset') || '';
        var patch = { statusText: presetText };
        if (btn.getAttribute('data-suggest-online') === '1' && store.get().header.avatarRing === 'none') {
          patch.avatarRing = 'online';
          showToast('Đã gợi ý bật chấm xanh Online');
        }
        store.updateHeader(patch);
      });
    });

    function bindHeaderCheck(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = el.checked;
        store.updateHeader(patch);
      });
    }

    bindHeaderCheck('hdr-show-verified', 'showVerified');
    bindHeaderCheck('hdr-show-muted', 'showMutedBell');
    bindHeaderCheck('hdr-show-e2ee', 'showE2EE');
    bindHeaderCheck('hdr-show-call', 'showCallBtn');
    bindHeaderCheck('hdr-show-video', 'showVideoBtn');
    bindHeaderCheck('hdr-video-online-dot', 'videoOnlineDot');
    bindHeaderCheck('hdr-show-info', 'showInfoBtn');
    bindHeaderCheck('hdr-enable-blur', 'enableBlur');

    var nameSizeIn = document.getElementById('hdr-name-size');
    if (nameSizeIn) {
      nameSizeIn.addEventListener('input', function () {
        store.updateHeader({ nameFontSize: Number(nameSizeIn.value) });
      });
    }

    var nameWeightSel = document.getElementById('hdr-name-weight');
    if (nameWeightSel) {
      nameWeightSel.addEventListener('change', function () {
        store.updateHeader({ nameFontWeight: Number(nameWeightSel.value) });
      });
    }

    var statusSizeIn = document.getElementById('hdr-status-size');
    if (statusSizeIn) {
      statusSizeIn.addEventListener('input', function () {
        store.updateHeader({ statusFontSize: Number(statusSizeIn.value) });
      });
    }

    var blurRange = document.getElementById('hdr-blur-opacity');
    if (blurRange) {
      var onBlurOpacityInput = createRafThrottle(function () {
        store.updateHeader({ blurOpacity: Number(blurRange.value) }, 'header:blurOpacity');
      });
      blurRange.addEventListener('input', onBlurOpacityInput);
    }

    // 15. Điều khiển Tab 4: Theme, Screen-space Gradient, Ảnh nền & Màu chi tiết (Pha 3)
    document.querySelectorAll('#theme-mode-switch [data-theme-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setThemeMode(btn.getAttribute('data-theme-mode'));
      });
    });

    var themePresetGrid = document.getElementById('theme-preset-grid');
    if (themePresetGrid) {
      themePresetGrid.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-del-custom-theme]');
        if (delBtn) {
          e.stopPropagation();
          var delId = delBtn.getAttribute('data-del-custom-theme');
          if (store.deleteCustomTheme(delId)) {
            showToast('Đã xóa Theme đã lưu');
          }
          return;
        }
        var card = e.target.closest('[data-theme-preset]');
        if (!card) return;
        store.applyThemePreset(card.getAttribute('data-theme-preset'));
      });
    }

    var saveThemeBtn = document.getElementById('btn-save-custom-theme');
    var saveThemeInput = document.getElementById('custom-theme-name');
    function handleSaveCustomTheme() {
      var nameVal = saveThemeInput ? saveThemeInput.value : '';
      var created = store.saveCustomTheme(nameVal);
      if (saveThemeInput) saveThemeInput.value = '';
      showToast('Đã lưu "' + created.name + '"');
    }
    if (saveThemeBtn) {
      saveThemeBtn.addEventListener('click', handleSaveCustomTheme);
    }
    if (saveThemeInput) {
      saveThemeInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSaveCustomTheme();
        }
      });
    }

    document.querySelectorAll('#bubble-color-mode-switch [data-bubble-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateTheme({ bubbleColorMode: btn.getAttribute('data-bubble-mode') });
      });
    });

    function bindThemeColor(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        var patch = {};
        patch[key] = el.value;
        store.updateTheme(patch);
      });
    }
    bindThemeColor('theme-my-bubble-color', 'myBubbleColor');
    bindThemeColor('theme-accent-color', 'accentColor');
    bindThemeColor('theme-grad-top', 'myBubbleGradTop');
    bindThemeColor('theme-grad-mid', 'myBubbleGradMid');
    bindThemeColor('theme-grad-bot', 'myBubbleGradBot');

    // Ảnh nền: Upload / Clear / Drag & Drop / Manifest / Fit & Overlay
    var uploadWpBtn = document.getElementById('btn-upload-wallpaper');
    var wpFileInput = document.getElementById('wallpaper-file-input');
    if (uploadWpBtn && wpFileInput) {
      uploadWpBtn.addEventListener('click', function () {
        wpFileInput.click();
      });
      wpFileInput.addEventListener('change', function () {
        var file = wpFileInput.files && wpFileInput.files[0];
        if (file) processWallpaperFile(file);
        wpFileInput.value = '';
      });
    }

    var clearWpBtn = document.getElementById('btn-clear-wallpaper');
    if (clearWpBtn) {
      clearWpBtn.addEventListener('click', function () {
        store.updateWallpaper({ src: '' });
        showToast('Đã gỡ ảnh nền');
      });
    }

    var wpDropzone = document.getElementById('wallpaper-dropzone');
    if (wpDropzone) {
      wpDropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        wpDropzone.classList.add('is-dragover');
      });
      wpDropzone.addEventListener('dragleave', function () {
        wpDropzone.classList.remove('is-dragover');
      });
      wpDropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        wpDropzone.classList.remove('is-dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) processWallpaperFile(file);
      });
    }

    var wpManifestList = document.getElementById('wallpaper-manifest-list');
    if (wpManifestList) {
      wpManifestList.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-manifest-wallpaper]');
        if (!btn) return;
        store.updateWallpaper({ src: btn.getAttribute('data-manifest-wallpaper') });
        showToast('Đã chọn ảnh nền từ kho mẫu');
      });
    }

    document.querySelectorAll('#wallpaper-fit-switch [data-wp-fit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateWallpaper({ fitMode: btn.getAttribute('data-wp-fit') });
      });
    });

    function bindWallpaperRange(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      var onWpRangeInput = createRafThrottle(function () {
        var patch = {};
        patch[key] = Number(el.value);
        store.updateWallpaper(patch, 'theme:wallpaperLive');
      });
      el.addEventListener('input', onWpRangeInput);
    }
    bindWallpaperRange('wp-tile-size', 'tileSize');
    bindWallpaperRange('wp-zoom', 'zoom');
    bindWallpaperRange('wp-pos-x', 'posX');
    bindWallpaperRange('wp-pos-y', 'posY');
    bindWallpaperRange('wp-blur', 'blur');
    bindWallpaperRange('wp-overlay-opacity', 'overlayOpacity');

    var wpOverlayColor = document.getElementById('wp-overlay-color');
    if (wpOverlayColor) {
      var onWpOverlayColorInput = createRafThrottle(function () {
        store.updateWallpaper({ overlayColor: wpOverlayColor.value }, 'theme:wallpaperLive');
      });
      wpOverlayColor.addEventListener('input', onWpOverlayColorInput);
    }

    var barsSolidChk = document.getElementById('theme-bars-solid');
    if (barsSolidChk) {
      barsSolidChk.addEventListener('change', function () {
        store.updateTheme({ barsSolid: barsSolidChk.checked });
      });
    }

    // Tùy chỉnh màu chi tiết (customOverrides)
    var ovEnabledChk = document.getElementById('ov-enabled');
    if (ovEnabledChk) {
      ovEnabledChk.addEventListener('change', function () {
        store.updateThemeOverrides({ enabled: ovEnabledChk.checked });
      });
    }

    function bindOverrideColor(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        var patch = { enabled: true };
        patch[key] = el.value;
        store.updateThemeOverrides(patch);
      });
    }
    bindOverrideColor('ov-other-bg', 'otherBubbleBg');
    bindOverrideColor('ov-my-text', 'myTextColor');
    bindOverrideColor('ov-other-text', 'otherTextColor');
    bindOverrideColor('ov-system-text', 'systemTextColor');

    var ovOtherAlpha = document.getElementById('ov-other-alpha');
    if (ovOtherAlpha) {
      ovOtherAlpha.addEventListener('input', function () {
        store.updateThemeOverrides({ enabled: true, otherBubbleAlpha: Number(ovOtherAlpha.value) });
      });
    }

    var btnOvSystemAuto = document.getElementById('btn-ov-system-auto');
    if (btnOvSystemAuto) {
      btnOvSystemAuto.addEventListener('click', function () {
        store.updateThemeOverrides({ systemTextColor: '' });
      });
    }

    var ovSepIcon = document.getElementById('ov-separate-icon');
    if (ovSepIcon) {
      ovSepIcon.addEventListener('change', function () {
        store.updateThemeOverrides({ enabled: true, separateIconColor: ovSepIcon.checked });
      });
    }

    var ovIconColor = document.getElementById('ov-icon-color');
    if (ovIconColor) {
      ovIconColor.addEventListener('input', function () {
        store.updateThemeOverrides({ enabled: true, separateIconColor: true, iconColor: ovIconColor.value });
      });
    }

    // 16. Điều khiển Tab 5: Thanh đáy, Nút cảm xúc nhanh, Thanh điều hướng & Bàn phím ảo
    document.querySelectorAll('#bb-layout-switch [data-bb-layout]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateBottomBar({ layout: btn.getAttribute('data-bb-layout') });
      });
    });

    var bbPlaceholder = document.getElementById('bb-placeholder');
    if (bbPlaceholder) {
      bbPlaceholder.addEventListener('input', function () {
        store.updateBottomBar({ placeholder: bbPlaceholder.value });
      });
    }

    var bbInputAlpha = document.getElementById('bb-input-alpha');
    if (bbInputAlpha) {
      var onInputAlphaChange = createRafThrottle(function () {
        store.updateBottomBar({ inputBgAlpha: Number(bbInputAlpha.value) }, 'bottomBar:inputAlpha');
      });
      bbInputAlpha.addEventListener('input', onInputAlphaChange);
    }

    document.querySelectorAll('#bb-qr-type-switch [data-qr-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextType = btn.getAttribute('data-qr-type');
        var curQr = store.get().bottomBar.quickReaction || {};
        if (nextType === 'like') {
          store.updateQuickReaction({ type: 'like', value: '👍' });
        } else if (nextType === 'emoji') {
          var fallbackEmoji = curQr.type === 'emoji' && curQr.value ? curQr.value : '❤️';
          store.updateQuickReaction({ type: 'emoji', value: fallbackEmoji });
        } else if (nextType === 'image') {
          var existingImg =
            curQr.type === 'image' && curQr.value && /^(data:|assets\/)/i.test(curQr.value)
              ? curQr.value
              : '';
          store.updateQuickReaction({ type: 'image', value: existingImg });
        }
      });
    });

    var qrEmojiInput = document.getElementById('bb-qr-emoji-input');
    if (qrEmojiInput) {
      qrEmojiInput.addEventListener('input', function () {
        store.updateQuickReaction({ type: 'emoji', value: qrEmojiInput.value });
      });
    }

    document.querySelectorAll('#bb-qr-emoji-presets [data-qr-emoji]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.updateQuickReaction({ type: 'emoji', value: btn.getAttribute('data-qr-emoji') });
      });
    });

    var uploadQrImgBtn = document.getElementById('btn-upload-qr-img');
    var qrImgFileInput = document.getElementById('qr-img-file-input');
    if (uploadQrImgBtn && qrImgFileInput) {
      uploadQrImgBtn.addEventListener('click', function () {
        qrImgFileInput.click();
      });
      qrImgFileInput.addEventListener('change', function () {
        var file = qrImgFileInput.files && qrImgFileInput.files[0];
        if (file) processQuickReactionImageFile(file);
        qrImgFileInput.value = '';
      });
    }

    var clearQrImgBtn = document.getElementById('btn-clear-qr-img');
    if (clearQrImgBtn) {
      clearQrImgBtn.addEventListener('click', function () {
        store.updateQuickReaction({ type: 'image', value: '' });
        showToast('Đã xóa ảnh cảm xúc nhanh');
      });
    }

    var qrImgDropzone = document.getElementById('qr-img-dropzone');
    if (qrImgDropzone) {
      qrImgDropzone.addEventListener('dragover', function (e) {
        e.preventDefault();
        qrImgDropzone.classList.add('is-dragover');
      });
      qrImgDropzone.addEventListener('dragleave', function () {
        qrImgDropzone.classList.remove('is-dragover');
      });
      qrImgDropzone.addEventListener('drop', function (e) {
        e.preventDefault();
        qrImgDropzone.classList.remove('is-dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) processQuickReactionImageFile(file);
      });
    }

    var navStyleSel = document.getElementById('bb-navbar-style');
    if (navStyleSel) {
      navStyleSel.addEventListener('change', function () {
        store.updateBottomBar({ navBarStyle: navStyleSel.value });
      });
    }

    var navFlipChk = document.getElementById('bb-navbar-flip');
    if (navFlipChk) {
      navFlipChk.addEventListener('change', function () {
        store.updateBottomBar({ navBarFlip: navFlipChk.checked });
      });
    }

    var showKbChk = document.getElementById('bb-show-keyboard');
    if (showKbChk) {
      showKbChk.addEventListener('change', function () {
        store.updateBottomBar({ showKeyboard: showKbChk.checked });
      });
    }

    // 16B. Điều khiển Tab 5 — Xuất ảnh siêu nét (1x/2x/3x, PNG/JPG, 2 nút chụp & Copy Clipboard)
    document.querySelectorAll('#export-scale-switch [data-export-scale]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setExportOptions({ scale: Number(btn.getAttribute('data-export-scale')) });
      });
    });

    document.querySelectorAll('#export-format-switch [data-export-format]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.setExportOptions({ format: btn.getAttribute('data-export-format') });
      });
    });

    var btnExportCurrent = document.getElementById('btn-export-current');
    if (btnExportCurrent) {
      btnExportCurrent.addEventListener('click', function () {
        if (window.ChatSim.exporter) {
          window.ChatSim.exporter.downloadImage('current');
        }
      });
    }

    var btnExportFull = document.getElementById('btn-export-full');
    if (btnExportFull) {
      btnExportFull.addEventListener('click', function () {
        if (window.ChatSim.exporter) {
          window.ChatSim.exporter.downloadImage('full');
        }
      });
    }

    var btnExportClip = document.getElementById('btn-export-clipboard');
    if (btnExportClip) {
      btnExportClip.addEventListener('click', function () {
        if (window.ChatSim.exporter) {
          window.ChatSim.exporter.copyImageToClipboard('current');
        }
      });
    }

    // 16C. Sự kiện trong Bảng chỉnh sửa nhanh (#quick-edit-panel)
    var quickEditPanel = document.getElementById('quick-edit-panel');
    if (quickEditPanel) {
      quickEditPanel.addEventListener('input', function (e) {
        var selId = store.getUI().selectedMessageId;
        if (!selId) return;

        var field = e.target.getAttribute('data-qe-field');
        if (field) {
          var patch = {};
          patch[field] = e.target.value;
          store.updateMessage(selId, patch, 'messages:quickEditInput');
          return;
        }

        var rangeKey = e.target.getAttribute('data-qe-range');
        if (rangeKey) {
          var val = Number(e.target.value);
          var patchR = {};
          patchR[rangeKey] = val;
          var labelSpan = document.getElementById(
            rangeKey === 'maxWidthPercent' ? 'qe-img-width-val' : 'qe-sticker-size-val'
          );
          if (labelSpan) {
            labelSpan.textContent = val + (rangeKey === 'maxWidthPercent' ? '%' : 'px');
          }
          store.updateMessage(selId, patchR, 'messages:quickEditInput');
          return;
        }

        var numKey = e.target.getAttribute('data-qe-num');
        if (numKey) {
          var numVal = Math.max(0, Math.floor(Number(e.target.value) || 0));
          var patchN = {};
          patchN[numKey] = numVal;
          store.updateMessage(selId, patchN, 'messages:quickEditInput');
        }
      });

      quickEditPanel.addEventListener('change', function (e) {
        var selId = store.getUI().selectedMessageId;
        if (!selId) return;

        var selKey = e.target.getAttribute('data-qe-select');
        if (selKey) {
          var patchS = {};
          patchS[selKey] = e.target.value;
          store.updateMessage(selId, patchS);
          return;
        }

        var chkKey = e.target.getAttribute('data-qe-check');
        if (chkKey) {
          var patchC = {};
          patchC[chkKey] = Boolean(e.target.checked);
          store.updateMessage(selId, patchC);
          return;
        }

        if (e.target.getAttribute('data-qe-seen-direct') === '1') {
          var firstOther = store.get().participants[0] ? store.get().participants[0].id : 'other_1';
          store.toggleMessageSeenBy(selId, firstOther);
        }
      });

      quickEditPanel.addEventListener('click', function (e) {
        var selId = store.getUI().selectedMessageId;

        if (e.target.closest('[data-qe-close]')) {
          store.clearSelection();
          return;
        }

        if (e.target.closest('[data-qe-preview]')) {
          store.setMobileView('preview');
          return;
        }

        if (!selId) return;

        var reactBtn = e.target.closest('[data-qe-react]');
        if (reactBtn) {
          store.toggleMessageReaction(selId, reactBtn.getAttribute('data-qe-react'));
          return;
        }

        var seenMemberBtn = e.target.closest('[data-qe-seen-member]');
        if (seenMemberBtn) {
          store.toggleMessageSeenBy(selId, seenMemberBtn.getAttribute('data-qe-seen-member'));
          return;
        }

        if (e.target.closest('[data-qe-reroll-voice]')) {
          store.randomizeMessageVoiceSeed(selId);
          return;
        }

        var insertBtn = e.target.closest('[data-qe-insert]');
        if (insertBtn) {
          var pos = insertBtn.getAttribute('data-qe-insert');
          var s = store.get();
          var idx = s.messages.findIndex(function (m) { return m.id === selId; });
          if (idx === -1) return;
          var refMsg = s.messages[idx];
          var defaultSender = refMsg && refMsg.senderId ? refMsg.senderId : 'me';
          var insertIdx = pos === 'above' ? idx : idx + 1;
          var created = store.insertMessageAt(insertIdx, {
            type: 'text',
            senderId: defaultSender,
            text: 'Tin nhắn mới chèn'
          });
          if (created) {
            store.selectMessage(created.id);
            showToast(pos === 'above' ? 'Đã chèn tin mới phía trên' : 'Đã chèn tin mới phía dưới');
            requestAnimationFrame(function () {
              var ta = document.getElementById('qe-text-input');
              if (ta) {
                ta.focus();
                ta.select();
              }
            });
          }
          return;
        }

        if (e.target.closest('[data-qe-delete]')) {
          store.deleteMessage(selId);
          showToast('Đã xóa tin nhắn');
        }
      });
    }

    // 17. Tương tác trực tiếp 2 chiều trên màn hình điện thoại: nút i -> Tab 3, click tin nhắn -> sửa nhanh, click khoảng trống -> bỏ chọn
    var phoneScreen = document.getElementById('phone-screen');
    if (phoneScreen) {
      phoneScreen.addEventListener('click', function (e) {
        var openTabBtn = e.target.closest('[data-open-tab]');
        if (openTabBtn) {
          var targetTab = openTabBtn.getAttribute('data-open-tab');
          if (targetTab) {
            store.setActiveTab(targetTab);
            if (window.innerWidth <= 900) {
              store.setMobileView('editor');
            }
            showToast('Đã mở mục cài đặt Header');
          }
          return;
        }

        var msgNode = e.target.closest('[data-msg-id]');
        if (msgNode) {
          var clickedId = msgNode.getAttribute('data-msg-id');
          if (clickedId) {
            store.selectMessage(clickedId);
            if (window.innerWidth <= 900) {
              store.setMobileView('editor');
            }
            var scrollWrap = document.getElementById('tab-content-scroll');
            if (scrollWrap) {
              scrollWrap.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }
          return;
        }

        // Bấm vào vùng trống trong khung chat -> bỏ chọn .is-selected
        if (e.target.closest('#chat-messages')) {
          store.clearSelection();
        }
      });
    }
  }

  window.ChatSim.controls = {
    init: init,
    syncUI: syncUI,
    showToast: showToast
  };
})();
