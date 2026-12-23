/* ==========================================================================
   EMOJI.JS — Chống XSS, định dạng Link/SĐT/@Tag, nhận diện 1–3 Emoji & bộ ảnh
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  var graphemeSegmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('vi', { granularity: 'grapheme' })
      : null;

  var RE_EXTENDED_PICTO = /\p{Extended_Pictographic}/u;
  var RE_KEYCAP_EMOJI = /^[0-9#*]\uFE0F?\u20E3$/u;
  var RE_FLAG_EMOJI = /^\p{Regional_Indicator}{2}$/u;
  var RE_WHITESPACE_ONLY = /^\s+$/;
  var RE_ASCII_NON_EMOJI = /^[0-9#*]$/;

  // Regex gộp 1 lượt để không khớp chồng lấn vào thẻ HTML vừa tạo:
  // 1) URL (http/https, www., hoặc tên miền .vn/.com/.net/...)
  // 2) SĐT Việt Nam (10–11 chữ số bắt đầu bằng 0)
  // 3) @Tag hỗ trợ đầy đủ chữ tiếng Việt có dấu
  var RE_FORMAT_TOKENS =
    /((?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|\b[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.(?:vn|com|net|org|edu|gov|io|app|me)(?:\/[^\s<>"']*)?))|((?<!\d)0\d{9,10}(?!\d))|((?:^|(?<=[\s(\[{,.;:!?]))@[\p{L}\p{N}_]+)/gu;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function segmentGraphemes(text) {
    var str = String(text || '');
    if (graphemeSegmenter) {
      var out = [];
      var iter = graphemeSegmenter.segment(str);
      for (var item of iter) {
        out.push(item.segment);
      }
      return out;
    }
    return Array.from(str);
  }

  function isGraphicalEmojiGrapheme(grapheme) {
    if (!grapheme || RE_WHITESPACE_ONLY.test(grapheme)) return false;
    // Loại trừ thẳng chữ số 0-9, #, * đơn lẻ
    if (RE_ASCII_NON_EMOJI.test(grapheme)) return false;
    if (RE_KEYCAP_EMOJI.test(grapheme)) return true;
    if (RE_FLAG_EMOJI.test(grapheme)) return true;
    return RE_EXTENDED_PICTO.test(grapheme);
  }

  /**
   * Trả về số lượng emoji (1..3) nếu chuỗi chỉ gồm thuần 1–3 emoji đồ họa
   * (bỏ qua khoảng trắng). Trả về 0 nếu có chữ, số, ký tự khác hoặc > 3 emoji.
   */
  function countPureEmojis(text) {
    var trimmed = String(text || '').trim();
    if (!trimmed) return 0;

    var segments = segmentGraphemes(trimmed);
    var count = 0;
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (RE_WHITESPACE_ONLY.test(seg)) continue;
      if (!isGraphicalEmojiGrapheme(seg)) {
        return 0;
      }
      count++;
      if (count > 3) return 0;
    }
    return count;
  }

  function resolveEmojiStyle(emojiStyle, os) {
    if (emojiStyle === 'apple' || emojiStyle === 'google' || emojiStyle === 'system') {
      return emojiStyle;
    }
    return os === 'android' ? 'google' : 'apple';
  }

  function emojiToCodepointHex(grapheme, stripFe0f) {
    var cps = [];
    for (var ch of grapheme) {
      var cp = ch.codePointAt(0);
      if (stripFe0f && cp === 0xfe0f) continue;
      cps.push(cp.toString(16).toLowerCase());
    }
    return cps.join('-');
  }

  function getEmojiImageUrl(grapheme, style, stripFe0f) {
    var hex = emojiToCodepointHex(grapheme, stripFe0f);
    if (!hex) return '';
    if (style === 'apple') {
      return 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/' + hex + '.png';
    }
    if (style === 'google') {
      return 'https://cdn.jsdelivr.net/npm/emoji-datasource-google@15.1.2/img/google/64/' + hex + '.png';
    }
    return '';
  }

  function setLoadWarning(visible) {
    var warnEl = document.getElementById('emoji-load-warning');
    if (!warnEl) return;
    var currentStyle = window.ChatSim && window.ChatSim.state ? window.ChatSim.state.emojiStyle : 'auto';
    var shouldShow = Boolean(visible) && currentStyle !== 'system';
    warnEl.classList.toggle('is-hidden', !shouldShow);
  }

  function renderTextChunkWithEmoji(rawText, effectiveStyle) {
    if (effectiveStyle === 'system') {
      return escapeHtml(rawText);
    }

    var segments = segmentGraphemes(rawText);
    var html = '';
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (isGraphicalEmojiGrapheme(seg)) {
        var url = getEmojiImageUrl(seg, effectiveStyle, false);
        var safeAlt = escapeHtml(seg);
        if (url) {
          html +=
            '<img class="emoji-img" src="' +
            url +
            '" alt="' +
            safeAlt +
            '" data-emoji-style="' +
            effectiveStyle +
            '" crossorigin="anonymous" loading="lazy" onerror="window.ChatSim&&window.ChatSim.emoji&&window.ChatSim.emoji.handleImgError(this)">';
        } else {
          html += safeAlt;
        }
      } else {
        html += escapeHtml(seg);
      }
    }
    return html;
  }

  /**
   * Định dạng an toàn 1 lượt trên văn bản gốc (chưa tạo thẻ HTML):
   * - Escape toàn bộ HTML chống XSS
   * - Nhận diện Link / SĐT / @Tag tiếng Việt không chồng lấn
   * - Chuyển đổi Emoji theo bộ Apple/Google/Hệ thống
   */
  function formatMessageHtml(rawText, emojiStyle, os) {
    var text = String(rawText == null ? '' : rawText);
    var effectiveStyle = resolveEmojiStyle(emojiStyle, os);

    var result = '';
    var lastIndex = 0;
    RE_FORMAT_TOKENS.lastIndex = 0;

    var match;
    while ((match = RE_FORMAT_TOKENS.exec(text)) !== null) {
      var matchStart = match.index;
      var fullMatch = match[0];

      if (matchStart > lastIndex) {
        result += renderTextChunkWithEmoji(text.slice(lastIndex, matchStart), effectiveStyle);
      }

      if (match[1]) {
        // URL: tách dấu câu kết câu (.,!?:;)) ra khỏi link nếu dính cuối
        var urlText = match[1];
        var trailing = '';
        var trailMatch = urlText.match(/([.,!?:;)\]]+)$/);
        if (trailMatch) {
          trailing = trailMatch[1];
          urlText = urlText.slice(0, -trailing.length);
        }
        result += '<span class="msg-link">' + escapeHtml(urlText) + '</span>';
        if (trailing) {
          result += escapeHtml(trailing);
        }
      } else if (match[2]) {
        // SĐT
        result += '<span class="msg-link">' + escapeHtml(match[2]) + '</span>';
      } else if (match[3]) {
        // @Tag tiếng Việt
        result += '<span class="msg-mention">' + escapeHtml(match[3]) + '</span>';
      } else {
        result += renderTextChunkWithEmoji(fullMatch, effectiveStyle);
      }

      lastIndex = matchStart + fullMatch.length;
    }

    if (lastIndex < text.length) {
      result += renderTextChunkWithEmoji(text.slice(lastIndex), effectiveStyle);
    }

    return result;
  }

  function handleImgError(imgEl) {
    if (!imgEl || !imgEl.parentNode) return;

    // Thử lại tối đa 1 lần (chuyển giữa có/không -fe0f) để tránh vòng lặp onerror
    if (!imgEl.dataset.retried) {
      imgEl.dataset.retried = '1';
      var currentSrc = imgEl.getAttribute('src') || '';
      var style = imgEl.getAttribute('data-emoji-style') || 'apple';
      var grapheme = imgEl.getAttribute('alt') || '';
      var retryUrl = '';

      if (currentSrc.indexOf('-fe0f.png') !== -1) {
        retryUrl = getEmojiImageUrl(grapheme, style, true);
      } else if (currentSrc.slice(-4) === '.png') {
        retryUrl = currentSrc.slice(0, -4) + '-fe0f.png';
      }

      if (retryUrl && retryUrl !== currentSrc) {
        imgEl.setAttribute('src', retryUrl);
        return;
      }
    }

    var fallbackText = document.createTextNode(imgEl.getAttribute('alt') || '');
    imgEl.parentNode.replaceChild(fallbackText, imgEl);
    setLoadWarning(true);
  }

  window.ChatSim.emoji = {
    escapeHtml: escapeHtml,
    countPureEmojis: countPureEmojis,
    resolveEmojiStyle: resolveEmojiStyle,
    formatMessageHtml: formatMessageHtml,
    handleImgError: handleImgError,
    setLoadWarning: setLoadWarning
  };
})();
