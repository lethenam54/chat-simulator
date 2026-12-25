/* ==========================================================================
   AI-GEN.JS — Tạo kịch bản hội thoại nâng cao bằng AI (Gemini & OpenAI-Compat)
   Thuần ES6 trình duyệt (không ES Module), tương thích file:// & GitHub Pages
   ========================================================================== */

(function () {
  'use strict';

  window.ChatSim = window.ChatSim || {};

  var STORAGE_KEY = 'chatsim_ai_settings_v1';
  var DEFAULT_OPENAI_BASE = 'https://api.openai.com/v1';
  var GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
  var VALID_REACTIONS = ['❤️', '😆', '😮', '😢', '😠', '👍'];
  var VALID_DELIVERY_STATUSES = ['none', 'sending', 'sent', 'delivered', 'failed'];
  var VALID_CALL_TYPES = ['audio', 'video'];
  var VALID_CALL_STATUSES = ['ended', 'missed', 'cancelled'];
  var MAX_AI_MESSAGES = 80;
  var CUSTOM_MODEL_VALUE = '__custom__';
  var DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
  var RECOMMENDED_GEMINI_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
    'gemini-3-flash-preview'
  ];
  var GEMINI_EXCLUDED_RE = /tts|image|audio|imagen|veo|embedding|customtools|robotics|live|aqa|gemma/i;
  var RETRYABLE_HTTP_STATUSES = [500, 503, 504];
  var MAX_OVERLOAD_RETRIES = 2;
  var OVERLOAD_RETRY_DELAY_MS = 2500;

  var OPENAI_PRESETS = {
    groq: {
      id: 'groq',
      label: 'Groq',
      shortLabel: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      recommendedModels: [
        'openai/gpt-oss-120b',
        'openai/gpt-oss-20b',
        'qwen/qwen3.8-27b'
      ]
    },
    openrouter: {
      id: 'openrouter',
      label: 'OpenRouter (Miễn phí)',
      shortLabel: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      recommendedModels: [
        'openrouter/free'
      ]
    },
    sambanova: {
      id: 'sambanova',
      label: 'SambaNova',
      shortLabel: 'SambaNova',
      baseUrl: 'https://api.sambanova.ai/v1',
      recommendedModels: []
    },
    cerebras: {
      id: 'cerebras',
      label: 'Cerebras',
      shortLabel: 'Cerebras',
      baseUrl: 'https://api.cerebras.ai/v1',
      recommendedModels: []
    },
    custom: {
      id: 'custom',
      label: 'Tự nhập Base URL',
      shortLabel: 'OpenAI',
      baseUrl: DEFAULT_OPENAI_BASE,
      recommendedModels: []
    }
  };

  var DEFAULT_SETTINGS = {
    provider: 'gemini',
    openaiPreset: 'groq',
    baseUrl: DEFAULT_OPENAI_BASE,
    model: DEFAULT_GEMINI_MODEL,
    rememberKey: false,
    openRouterShowPaid: false
  };

  var IDEA_PRESETS = {
    night_food: {
      label: 'Bạn bè rủ ăn đêm',
      story: 'Hai đứa bạn thân thức khuya đói bụng, rủ nhau đặt đồ ăn đêm (bánh mì nướng muối ớt hoặc mì cay), cà khịa nhau chuyện giảm cân rồi chốt đơn ship tới nhà.',
      pronouns: 'Mình / cậu',
      tone: 'Hài hước / Cà khịa',
      count: 14
    },
    furniture_sales: {
      label: 'Tư vấn bán hàng nội thất',
      story: 'Khách nhắn hỏi mua bộ bàn ăn gỗ sồi 6 ghế cho chung cư 70m². Shop tư vấn kích thước, màu gỗ, báo giá ưu đãi giao lắp tận nơi và gửi lịch hẹn ghé showroom.',
      pronouns: 'Shop / khách',
      tone: 'Chuyên nghiệp / Bán hàng',
      count: 14
    },
    group_deadline: {
      label: 'Nhóm chạy deadline',
      story: 'Nhóm dự án còn 2 tiếng nữa đến hạn nộp slide thuyết trình. Mọi người thúc nhau gửi file, sửa gấp biểu đồ, gọi nhỡ 1 cuộc để réo thành viên, cuối cùng nộp kịp và thở phào.',
      pronouns: 'Mình / cậu',
      tone: 'Căng thẳng nhẹ',
      count: 20
    },
    funny_misunderstanding: {
      label: 'Hiểu lầm nhẹ hài hước',
      story: 'Người kia nhắn tin đầy ẩn ý khiến đối phương tưởng sắp chia tay hoặc giận chuyện lớn, hóa ra chỉ là chuyện làm rơi vỡ ly trà sữa yêu thích hoặc quên mua bánh tráng trộn.',
      pronouns: 'Anh / em',
      tone: 'Hài hước / Cà khịa',
      count: 14
    }
  };

  // Trạng thái nội bộ của module (apiKey luôn giữ trong RAM theo từng preset/provider; chỉ ghi localStorage nếu rememberKey === true)
  var loadedInit = loadSettingsFromStorage();
  var settings = loadedInit.settings;
  var ramApiKeys = loadedInit.ramApiKeys;

  var activeAbortController = null;
  var isGenerating = false;
  var isTestingConn = false;
  var isLoadingModels = false;
  var isCustomModelMode = false;
  var loadedModelsCache = {}; // { [profileKey]: { baseUrl, rawNames } }

  // Kết quả kiểm duyệt hiện tại trong Modal
  var currentPreview = null; // { payload, items: [{ msg, selected, meta }], rawText }
  var previewViewMode = 'cards'; // 'cards' | 'raw'
  var activeModalTab = 'text'; // 'text' | 'ai'
  var uiCallbacks = {
    closeModal: null,
    showToast: null
  };

  /* ------------------------------------------------------------------------
     1. TIỆN ÍCH CƠ BẢN & BẢO MẬT LƯU CẤU HÌNH
     ------------------------------------------------------------------------ */

  function escapeHtml(str) {
    if (window.ChatSim && window.ChatSim.emoji && typeof window.ChatSim.emoji.escapeHtml === 'function') {
      return window.ChatSim.emoji.escapeHtml(str);
    }
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeKeyText(str) {
    return String(str || '')
      .trim()
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function cleanModelName(name) {
    return String(name || '').trim().replace(/^models\//i, '');
  }

  function cleanBaseUrl(url) {
    var val = String(url || '').trim();
    if (!val) return DEFAULT_OPENAI_BASE;
    return val.replace(/\/+$/, '');
  }

  function isOpenRouterBaseUrl(url) {
    return /^https?:\/\/(?:[^/]*\.)?openrouter\.ai(?:\/|:|$)/i.test(String(url || '').trim());
  }

  function isOpenRouterFreeModel(modelId) {
    var id = String(modelId || '').trim().toLowerCase();
    return id === 'openrouter/free' || /:free$/i.test(id);
  }

  function detectOpenAiPresetByUrl(url) {
    var norm = cleanBaseUrl(url).toLowerCase();
    if (/^https?:\/\/(?:[^/]*\.)?groq\.com(?:\/|:|$)/i.test(norm)) return 'groq';
    if (/^https?:\/\/(?:[^/]*\.)?openrouter\.ai(?:\/|:|$)/i.test(norm)) return 'openrouter';
    if (/^https?:\/\/(?:[^/]*\.)?sambanova\.ai(?:\/|:|$)/i.test(norm)) return 'sambanova';
    if (/^https?:\/\/(?:[^/]*\.)?cerebras\.ai(?:\/|:|$)/i.test(norm)) return 'cerebras';
    return 'custom';
  }

  function createDefaultProfiles() {
    return {
      gemini: {
        baseUrl: '',
        model: DEFAULT_GEMINI_MODEL
      },
      'openai:groq': {
        baseUrl: OPENAI_PRESETS.groq.baseUrl,
        model: OPENAI_PRESETS.groq.recommendedModels[0]
      },
      'openai:openrouter': {
        baseUrl: OPENAI_PRESETS.openrouter.baseUrl,
        model: OPENAI_PRESETS.openrouter.recommendedModels[0]
      },
      'openai:sambanova': {
        baseUrl: OPENAI_PRESETS.sambanova.baseUrl,
        model: ''
      },
      'openai:cerebras': {
        baseUrl: OPENAI_PRESETS.cerebras.baseUrl,
        model: ''
      },
      'openai:custom': {
        baseUrl: DEFAULT_OPENAI_BASE,
        model: ''
      }
    };
  }

  function getProfileKey(provider, preset) {
    if (provider === 'gemini') return 'gemini';
    var p = OPENAI_PRESETS[preset] ? preset : 'custom';
    return 'openai:' + p;
  }

  function getActiveProfileKey() {
    return getProfileKey(settings.provider, settings.openaiPreset);
  }

  function ensureProfile(profileKey) {
    if (!settings.profiles || typeof settings.profiles !== 'object') {
      settings.profiles = createDefaultProfiles();
    }
    if (!settings.profiles[profileKey]) {
      var defaults = createDefaultProfiles();
      settings.profiles[profileKey] = defaults[profileKey]
        ? Object.assign({}, defaults[profileKey])
        : { baseUrl: DEFAULT_OPENAI_BASE, model: '' };
    }
    return settings.profiles[profileKey];
  }

  function syncActiveToProfile() {
    var pKey = getActiveProfileKey();
    var prof = ensureProfile(pKey);
    prof.model = String(settings.model || '').trim();
    if (settings.provider === 'openai_compat') {
      prof.baseUrl = cleanBaseUrl(settings.baseUrl);
    }
  }

  function loadSettingsFromStorage() {
    var defaults = createDefaultProfiles();
    var out = {
      provider: DEFAULT_SETTINGS.provider,
      openaiPreset: DEFAULT_SETTINGS.openaiPreset,
      baseUrl: defaults['openai:groq'].baseUrl,
      model: DEFAULT_SETTINGS.model,
      rememberKey: DEFAULT_SETTINGS.rememberKey,
      openRouterShowPaid: DEFAULT_SETTINGS.openRouterShowPaid,
      profiles: defaults
    };
    var keysMap = {};

    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { settings: out, ramApiKeys: keysMap };
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return { settings: out, ramApiKeys: keysMap };
      }

      out.provider = parsed.provider === 'openai_compat' ? 'openai_compat' : 'gemini';
      out.rememberKey = Boolean(parsed.rememberKey);
      out.openRouterShowPaid = Boolean(parsed.openRouterShowPaid);

      if (parsed.profiles && typeof parsed.profiles === 'object') {
        Object.keys(out.profiles).forEach(function (pk) {
          var savedProf = parsed.profiles[pk];
          if (!savedProf || typeof savedProf !== 'object') return;
          if (typeof savedProf.baseUrl === 'string' && savedProf.baseUrl.trim()) {
            out.profiles[pk].baseUrl = cleanBaseUrl(savedProf.baseUrl);
          }
          if (typeof savedProf.model === 'string') {
            var m = savedProf.model.trim();
            if (m || pk !== 'gemini') {
              out.profiles[pk].model = m;
            }
          }
          if (out.rememberKey && typeof savedProf.apiKey === 'string' && savedProf.apiKey.trim()) {
            keysMap[pk] = savedProf.apiKey.trim();
          }
        });
        out.openaiPreset = OPENAI_PRESETS[parsed.openaiPreset]
          ? parsed.openaiPreset
          : detectOpenAiPresetByUrl(parsed.baseUrl || DEFAULT_OPENAI_BASE);
      } else {
        // Di chuyển cấu hình cũ (v1 trước khi có profiles)
        var legacyBase = cleanBaseUrl(parsed.baseUrl || DEFAULT_OPENAI_BASE);
        var legacyPreset = detectOpenAiPresetByUrl(legacyBase);
        out.openaiPreset = legacyPreset;
        var legacyModel = typeof parsed.model === 'string' ? parsed.model.trim() : '';
        var legacyKey = (out.rememberKey && typeof parsed.apiKey === 'string') ? parsed.apiKey.trim() : '';

        if (out.provider === 'gemini') {
          out.profiles.gemini.model = legacyModel || DEFAULT_GEMINI_MODEL;
          if (legacyKey) keysMap.gemini = legacyKey;
        } else {
          var oaiKey = getProfileKey('openai_compat', legacyPreset);
          out.profiles[oaiKey].baseUrl = legacyBase;
          out.profiles[oaiKey].model = legacyModel;
          if (legacyKey) keysMap[oaiKey] = legacyKey;
        }
      }

      var activeKey = getProfileKey(out.provider, out.openaiPreset);
      var activeProf = out.profiles[activeKey] || out.profiles.gemini;
      out.baseUrl = out.provider === 'openai_compat'
        ? cleanBaseUrl(activeProf.baseUrl || (OPENAI_PRESETS[out.openaiPreset] && OPENAI_PRESETS[out.openaiPreset].baseUrl) || DEFAULT_OPENAI_BASE)
        : cleanBaseUrl(out.profiles['openai:' + out.openaiPreset].baseUrl || DEFAULT_OPENAI_BASE);
      out.model = activeProf.model || (out.provider === 'gemini' ? DEFAULT_GEMINI_MODEL : '');
    } catch (err) {
      // Bỏ qua nếu localStorage bị chặn hoặc hỏng
    }
    return { settings: out, ramApiKeys: keysMap };
  }

  function persistSettings() {
    syncActiveToProfile();
    var serializedProfiles = {};
    var allKeys = Object.keys(settings.profiles || {});
    for (var i = 0; i < allKeys.length; i++) {
      var pk = allKeys[i];
      var prof = settings.profiles[pk] || {};
      var item = {
        baseUrl: pk === 'gemini' ? '' : cleanBaseUrl(prof.baseUrl),
        model: String(prof.model || '').trim()
      };
      if (settings.rememberKey && ramApiKeys[pk]) {
        item.apiKey = String(ramApiKeys[pk]).trim();
      }
      serializedProfiles[pk] = item;
    }

    var data = {
      provider: settings.provider === 'openai_compat' ? 'openai_compat' : 'gemini',
      openaiPreset: OPENAI_PRESETS[settings.openaiPreset] ? settings.openaiPreset : 'custom',
      baseUrl: cleanBaseUrl(settings.baseUrl),
      model: String(settings.model || '').trim(),
      rememberKey: Boolean(settings.rememberKey),
      openRouterShowPaid: Boolean(settings.openRouterShowPaid),
      profiles: serializedProfiles
    };
    var activeKey = getApiKey();
    if (data.rememberKey && activeKey) {
      data.apiKey = activeKey;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      // Không chặn thao tác nếu localStorage đầy/bị khóa
    }
  }

  function clearSavedSettings() {
    ramApiKeys = {};
    isCustomModelMode = false;
    loadedModelsCache = {};
    var defaults = createDefaultProfiles();
    settings = {
      provider: DEFAULT_SETTINGS.provider,
      openaiPreset: DEFAULT_SETTINGS.openaiPreset,
      baseUrl: defaults['openai:groq'].baseUrl,
      model: DEFAULT_GEMINI_MODEL,
      rememberKey: false,
      openRouterShowPaid: false,
      profiles: defaults
    };
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      // Bỏ qua
    }
  }

  function isExcludedGeminiModel(name) {
    return GEMINI_EXCLUDED_RE.test(cleanModelName(name));
  }

  function organizeGeminiModels(rawList) {
    var uniqueMap = {};
    var validNames = [];
    for (var i = 0; i < rawList.length; i++) {
      var clean = cleanModelName(rawList[i]);
      if (!clean || isExcludedGeminiModel(clean)) continue;
      var lower = clean.toLowerCase();
      if (!uniqueMap[lower]) {
        uniqueMap[lower] = clean;
        validNames.push(clean);
      }
    }

    var recommended = [];
    var recLookup = {};
    for (var r = 0; r < RECOMMENDED_GEMINI_MODELS.length; r++) {
      var prefLower = RECOMMENDED_GEMINI_MODELS[r].toLowerCase();
      if (uniqueMap[prefLower]) {
        recommended.push(uniqueMap[prefLower]);
        recLookup[prefLower] = true;
      }
    }

    var others = [];
    for (var j = 0; j < validNames.length; j++) {
      var m = validNames[j];
      if (!recLookup[m.toLowerCase()]) {
        others.push(m);
      }
    }
    others.sort();

    // Nếu tài khoản API không trả model nào trùng 5 tên mặc định, ưu tiên các bản flash vào nhóm Khuyên dùng
    if (recommended.length === 0 && others.length > 0) {
      var flashFirst = others.filter(function (n) { return /flash/i.test(n); });
      var rest = others.filter(function (n) { return !/flash/i.test(n); });
      if (flashFirst.length > 0) {
        recommended = flashFirst;
        others = rest;
      } else {
        recommended = others.slice(0, 5);
        others = others.slice(5);
      }
    }

    return {
      recommended: recommended,
      others: others,
      all: recommended.concat(others)
    };
  }

  function organizeOpenAiModels(rawList, preferredList) {
    var seen = {};
    var unique = [];
    for (var i = 0; i < rawList.length; i++) {
      var clean = String(rawList[i] || '').trim();
      if (!clean) continue;
      var k = clean.toLowerCase();
      if (!seen[k]) {
        seen[k] = clean;
        unique.push(clean);
      }
    }
    unique.sort();

    var recommended = [];
    var recSet = {};
    if (Array.isArray(preferredList)) {
      for (var p = 0; p < preferredList.length; p++) {
        var prefLower = String(preferredList[p] || '').trim().toLowerCase();
        if (prefLower && seen[prefLower] && !recSet[seen[prefLower]]) {
          recommended.push(seen[prefLower]);
          recSet[seen[prefLower]] = true;
        }
      }
    }

    var heuristic = unique.filter(function (n) {
      if (recSet[n]) return false;
      return /(?:mini|flash|gpt-4|gpt-5|gpt-oss|qwen|llama|claude|deepseek|gemma|free)/i.test(n) &&
        !/(?:embed|whisper|tts|dall-e|moderation|realtime|audio|transcribe|guard|vision-preview)/i.test(n);
    });

    for (var h = 0; h < heuristic.length && recommended.length < 10; h++) {
      recommended.push(heuristic[h]);
      recSet[heuristic[h]] = true;
    }

    if (recommended.length === 0) {
      recommended = unique.slice(0, 8);
      recommended.forEach(function (n) { recSet[n] = true; });
    }

    var others = unique.filter(function (n) { return !recSet[n]; });
    return {
      recommended: recommended,
      others: others,
      all: recommended.concat(others)
    };
  }

  function getModelGroupsForProvider(provider) {
    if (provider === 'gemini') {
      var gemCache = loadedModelsCache.gemini;
      if (gemCache && Array.isArray(gemCache.rawNames) && gemCache.rawNames.length > 0) {
        return organizeGeminiModels(gemCache.rawNames);
      }
      return {
        recommended: RECOMMENDED_GEMINI_MODELS.slice(),
        others: [],
        all: RECOMMENDED_GEMINI_MODELS.slice()
      };
    }

    var pKey = getActiveProfileKey();
    var presetObj = OPENAI_PRESETS[settings.openaiPreset] || OPENAI_PRESETS.custom;
    var curBase = cleanBaseUrl(settings.baseUrl);
    var cached = loadedModelsCache[pKey];
    if (cached && cached.baseUrl === curBase && Array.isArray(cached.rawNames) && cached.rawNames.length > 0) {
      var names = cached.rawNames.slice();
      if (isOpenRouterBaseUrl(curBase) && !settings.openRouterShowPaid) {
        names = names.filter(isOpenRouterFreeModel);
      }
      return organizeOpenAiModels(names, presetObj.recommendedModels);
    }

    var presetRecs = Array.isArray(presetObj.recommendedModels) ? presetObj.recommendedModels.slice() : [];
    return {
      recommended: presetRecs,
      others: [],
      all: presetRecs.slice()
    };
  }

  function getApiKey(profileKey) {
    var k = profileKey || getActiveProfileKey();
    return String(ramApiKeys[k] || '').trim();
  }

  function setApiKey(val, profileKey) {
    var k = profileKey || getActiveProfileKey();
    ramApiKeys[k] = String(val || '').trim();
  }

  function hasValidConfig() {
    var hasKey = Boolean(getApiKey()) ||
      (settings.provider === 'openai_compat' && /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i.test(cleanBaseUrl(settings.baseUrl)));
    return Boolean(hasKey && cleanModelName(settings.model));
  }

  function notifyToast(msg) {
    if (uiCallbacks.showToast) {
      uiCallbacks.showToast(msg);
    } else if (window.ChatSim && window.ChatSim.controls && window.ChatSim.controls.showToast) {
      window.ChatSim.controls.showToast(msg);
    }
  }

  function getStickerManifestEntries() {
    var manifest = window.ASSETS_MANIFEST;
    var entries = [];
    if (!manifest || !Array.isArray(manifest.stickers)) return entries;
    for (var i = 0; i < manifest.stickers.length; i++) {
      var pack = manifest.stickers[i];
      if (!pack || !Array.isArray(pack.items)) continue;
      for (var j = 0; j < pack.items.length; j++) {
        var it = pack.items[j];
        var src = typeof it === 'string' ? it : (it && it.src ? String(it.src) : '');
        var name = typeof it === 'string' ? src : (it.name || it.file || src);
        if (src) {
          entries.push({
            pack: pack.name || pack.id || 'Sticker',
            name: String(name),
            src: src
          });
        }
      }
    }
    return entries;
  }

  /* ------------------------------------------------------------------------
     2. TẠO PROMPT & COMPACT JSON SCHEMA
     ------------------------------------------------------------------------ */

  function readFormConfig() {
    var getEl = function (id) { return document.getElementById(id); };
    var getVal = function (id, fb) {
      var el = getEl(id);
      return el ? String(el.value || '').trim() : (fb || '');
    };
    var getChk = function (id, fb) {
      var el = getEl(id);
      return el ? Boolean(el.checked) : Boolean(fb);
    };

    var stickerEntries = getStickerManifestEntries();
    var stickerAllowed = stickerEntries.length > 0 && getChk('ai-feat-sticker', false);

    return {
      story: getVal('ai-story-input', ''),
      updateNames: getChk('ai-update-names', false),
      msgCount: Number(getVal('ai-msg-count', '14')) || 14,
      pronouns: getVal('ai-pronouns', 'Mình / cậu'),
      tone: getVal('ai-tone', 'Tự nhiên đời thường'),
      language: getVal('ai-language', 'Tiếng Việt'),
      includeContext: getChk('ai-include-context', false),
      extraNotes: getVal('ai-extra-notes', ''),
      features: {
        timestamp: getChk('ai-feat-timestamp', true),
        reply: getChk('ai-feat-reply', true),
        reaction: getChk('ai-feat-reaction', true),
        seenDelivery: getChk('ai-feat-seen', true),
        voiceCall: getChk('ai-feat-voice-call', false),
        unsentForward: getChk('ai-feat-unsent-forward', false),
        unreadSystem: getChk('ai-feat-unread-system', false),
        replyQuote: getChk('ai-feat-reply-quote', false),
        sticker: stickerAllowed
      },
      stickerEntries: stickerEntries
    };
  }

  function getSenderDisplayName(state, senderId) {
    if (senderId === 'me') return 'Tôi (me)';
    if (state.header.chatType === 'direct') {
      return state.header.name || 'Đối phương';
    }
    var found = (state.participants || []).find(function (p) { return p.id === senderId; });
    return found ? (found.name || 'Thành viên') : 'Thành viên';
  }

  function summarizeExistingMessage(state, m) {
    if (!m) return '';
    if (m.type === 'timestamp') return '[Mốc thời gian] ' + (m.text || '');
    if (m.type === 'unread_divider') return '[Vạch chưa đọc] ' + (m.text || 'Tin nhắn chưa đọc');
    if (m.type === 'system_notice') return '[Hệ thống] ' + (m.text || '');
    var who = getSenderDisplayName(state, m.senderId);
    if (m.type === 'text') return who + ': ' + (m.text || '');
    if (m.type === 'voice') return who + ': [Tin thoại ' + (m.duration || '0:14') + ']';
    if (m.type === 'call') return who + ': [Cuộc gọi ' + (m.callType || 'audio') + ' - ' + (m.callStatus || 'ended') + ']';
    if (m.type === 'unsent') return who + ': [Đã thu hồi tin nhắn]';
    if (m.type === 'sticker') return who + ': [Sticker]';
    if (m.type === 'image') return who + ': [Ảnh]';
    return who + ': [' + m.type + ']';
  }

  function buildPrompts(state, cfg) {
    var isGroup = state.header.chatType === 'group';
    var participants = Array.isArray(state.participants) ? state.participants : [];
    var otherDisplay = isGroup
      ? participants.map(function (p) { return p.name || 'Thành viên'; }).join(', ')
      : (state.header.name || (participants[0] && participants[0].name) || 'Đối phương');

    var allowedTypes = ['text'];
    if (cfg.features.timestamp) allowedTypes.push('timestamp');
    if (cfg.features.voiceCall) {
      allowedTypes.push('voice', 'call');
    }
    if (cfg.features.unsentForward) allowedTypes.push('unsent');
    if (cfg.features.unreadSystem) {
      allowedTypes.push('unread_divider', 'system_notice');
    }
    if (cfg.features.sticker && cfg.stickerEntries.length > 0) {
      allowedTypes.push('sticker');
    }

    var systemPrompt = [
      'Bạn là biên kịch hội thoại Messenger chuyên nghiệp. Nhiệm vụ của bạn là tạo kịch bản tin nhắn chân thực, nhịp điệu tự nhiên như người thật nhắn tin (có tin ngắn gửi liên tiếp 2-3 bong bóng cùng một người, tránh văn phong khuôn mẫu dài dòng).',
      'QUY TẮC BẮT BUỘC:',
      '1. CHỈ trả về DUY NHẤT 1 đối tượng JSON hợp lệ (UTF-8), KHÔNG bọc markdown ```, KHÔNG thêm lời giải thích ngoài JSON.',
      '2. Mỗi phần tử trong "messages" phải có mã tham chiếu "ref" duy nhất dạng "m1", "m2", "m3"...',
      '3. Trường "type" CHỈ được dùng các loại được bật: ' + allowedTypes.join(', ') + '.',
      '4. Trường "sender": dùng "me" cho nhân vật Tôi (bong bóng bên phải). ' +
        (isGroup
          ? 'Với thành viên nhóm (bên trái), ghi CHÍNH XÁC tên thành viên từ danh sách vai.'
          : 'Với đối phương (bên trái), ghi "other" hoặc tên đối phương.'),
      '5. Bỏ qua "sender" đối với "timestamp", "unread_divider", "system_notice".',
      '6. "reaction": ' +
        (cfg.features.reaction
          ? 'chỉ dùng tối đa 1 trong đúng 6 emoji chuẩn Messenger: ❤️, 😆, 😮, 😢, 😠, 👍 (hoặc null). Dùng tiết chế tự nhiên (khoảng 15-30% tin nhắn).'
          : 'ĐANG TẮT — luôn đặt null hoặc bỏ qua.'),
      '7. "replyRef": ' +
        (cfg.features.reply
          ? 'nếu trả lời một tin nhắn có sẵn trong kịch bản, chỉ được trỏ tới "ref" của một tin ĐỨNG TRƯỚC trong mảng (không trỏ tin meta/unsent).'
          : 'ĐANG TẮT — luôn đặt null hoặc bỏ qua.'),
      '8. "replyQuote": ' +
        (cfg.features.replyQuote
          ? 'có thể dùng { "kind": "note" | "story", "label": "nhãn ngắn", "text": "nội dung trích dẫn" } cho 1-2 tin mở đầu tự nhiên (không dùng đồng thời với replyRef).'
          : 'ĐANG TẮT — không sử dụng.'),
      '9. "isForwarded": ' +
        (cfg.features.unsentForward
          ? 'boolean (chỉ bật true cho 1-2 tin có lý do hợp lý, không dùng cho unsent/meta).'
          : 'ĐANG TẮT — luôn đặt false.'),
      '10. "seenBy" và "deliveryStatus": ' +
        (cfg.features.seenDelivery
          ? '"seenBy" là mảng tên/vai đã đọc dừng ở tin đó (mỗi người chỉ xuất hiện ở 1 tin cuối họ đã đọc). "deliveryStatus" là 1 trong: "none", "sending", "sent", "delivered", "failed".'
          : 'ĐANG TẮT — đặt deliveryStatus: "none" và không dùng seenBy.'),
      cfg.features.timestamp
        ? '11. Mốc thời gian "timestamp" dùng định dạng Messenger tiếng Việt tự nhiên (vd: "22:15", "HÔM NAY 21:30", "23:04 12 THG 12", "TH 5 LÚC 19:45").'
        : '11. Không dùng loại "timestamp".',
      cfg.features.sticker && cfg.stickerEntries.length > 0
        ? '12. Khi dùng type "sticker", trường "stickerSrc" BẮT BUỘC khớp CHÍNH XÁC 100% 1 đường dẫn trong danh sách sticker được cung cấp.'
        : '12. Không dùng type "sticker".',
      '',
      'COMPACT JSON SCHEMA BẮT BUỘC:',
      '{',
      '  "suggestedTitle": "string (tùy chọn - tên đối phương hoặc tên nhóm gợi ý)",',
      '  "suggestedMembers": ["tên nếu là nhóm chat (tùy chọn)"],',
      '  "deliveryStatus": "none | sending | sent | delivered | failed",',
      '  "messages": [',
      '    {',
      '      "ref": "m1",',
      '      "type": "text | voice | call | unsent | timestamp | unread_divider | system_notice | sticker",',
      '      "sender": "me | tên thành viên hoặc \'other\'",',
      '      "text": "nội dung cho text / timestamp / unread_divider / system_notice / unsent tùy chỉnh",',
      '      "actionText": "chữ nhấn màu accent (tùy chọn cho system_notice)",',
      '      "hasLockIcon": false,',
      '      "isForwarded": false,',
      '      "reaction": "❤️ | 😆 | 😮 | 😢 | 😠 | 👍 | null",',
      '      "replyRef": "ref của tin ĐỨNG TRƯỚC hoặc null",',
      '      "replyQuote": { "kind": "note | story", "label": "nhãn ngắn", "text": "nội dung trích dẫn" },',
      '      "duration": "0:12 (cho voice)",',
      '      "callType": "audio | video",',
      '      "callStatus": "ended | missed | cancelled",',
      '      "callDuration": "5 phút 12 giây hoặc rỗng",',
      '      "showCallbackBtn": false,',
      '      "stickerSrc": "chỉ đường dẫn khớp chính xác từ kho nếu bật",',
      '      "seenBy": ["tên người đã đọc dừng ở tin này, tùy chọn"]',
      '    }',
      '  ]',
      '}'
    ].join('\n');

    var userLines = [
      'Hãy viết kịch bản hội thoại theo thông số sau:',
      '- Chế độ hội thoại: ' + (isGroup ? 'Nhóm chat nhiều thành viên' : 'Chat 1–1'),
      '- Tên đoạn chat hiện tại: ' + (state.header.name || '(chưa đặt)'),
      '- Danh sách vai tham gia: Tôi ("me") và ' + otherDisplay,
      '- Số lượng tin nhắn mục tiêu: khoảng ' + cfg.msgCount + ' mục (bao gồm cả mốc thời gian/thành phần phụ nếu bật)',
      '- Xưng hô: ' + cfg.pronouns,
      '- Giọng điệu: ' + cfg.tone,
      '- Ngôn ngữ: ' + cfg.language,
      '- Ý tưởng / Cốt truyện: ' + (cfg.story || 'Cuộc trò chuyện đời thường tự nhiên, gần gũi.')
    ];

    if (cfg.updateNames) {
      userLines.push('- Có thể đề xuất "suggestedTitle"' + (isGroup ? ' và "suggestedMembers"' : '') + ' phù hợp với cốt truyện.');
    }

    if (cfg.extraNotes) {
      userLines.push('- Ghi chú bổ sung: ' + cfg.extraNotes);
    }

    if (cfg.features.sticker && cfg.stickerEntries.length > 0) {
      var sampleStickers = cfg.stickerEntries.slice(0, 40).map(function (st) {
        return '  * "' + st.src + '" (' + st.pack + ' - ' + st.name + ')';
      });
      userLines.push('- Danh sách stickerSrc hợp lệ (chỉ dùng đúng chuỗi trong dấu ngoặc kép):');
      userLines.push(sampleStickers.join('\n'));
    }

    if (cfg.includeContext && Array.isArray(state.messages) && state.messages.length > 0) {
      var lastSix = state.messages.slice(-6);
      userLines.push('- Ngữ cảnh ' + lastSix.length + ' tin nhắn cuối đang có (hãy viết TIẾP NỐI mạch truyện này, không lặp lại các tin cũ):');
      for (var i = 0; i < lastSix.length; i++) {
        userLines.push('  ' + (i + 1) + '. ' + summarizeExistingMessage(state, lastSix[i]));
      }
    }

    return {
      systemPrompt: systemPrompt,
      userPrompt: userLines.join('\n'),
      combinedPrompt: systemPrompt + '\n\n---\n\n' + userLines.join('\n')
    };
  }

  /* ------------------------------------------------------------------------
     3. TRÍCH XUẤT JSON & BỘ LỌC normalizeAiPayload() NGHIÊM NGẶT
     ------------------------------------------------------------------------ */

  function extractJsonFromText(rawText) {
    var text = String(rawText || '').trim();
    if (!text) {
      return { ok: false, error: 'Dữ liệu đầu vào đang trống.' };
    }

    // 1. Thử parse trực tiếp
    try {
      return { ok: true, data: JSON.parse(text), cleanedText: text };
    } catch (err1) {
      // Tiếp tục thử gỡ markdown code fence
    }

    // 2. Thử tách bên trong ```json ... ``` hoặc ``` ... ```
    var fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      var inside = fenceMatch[1].trim();
      try {
        return { ok: true, data: JSON.parse(inside), cleanedText: inside };
      } catch (err2) {
        text = inside;
      }
    }

    // 3. Tìm đối tượng JSON { ... } cân bằng ngoài cùng
    var startIdx = text.indexOf('{');
    if (startIdx !== -1) {
      var depth = 0;
      var inStr = false;
      var escaped = false;
      for (var i = startIdx; i < text.length; i++) {
        var ch = text[i];
        if (inStr) {
          if (escaped) {
            escaped = false;
          } else if (ch === '\\') {
            escaped = true;
          } else if (ch === '"') {
            inStr = false;
          }
          continue;
        }
        if (ch === '"') {
          inStr = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            var slice = text.slice(startIdx, i + 1);
            try {
              return { ok: true, data: JSON.parse(slice), cleanedText: slice };
            } catch (err3) {
              break;
            }
          }
        }
      }
    }

    return {
      ok: false,
      error: 'AI trả về dữ liệu không đúng định dạng JSON hợp lệ. Bạn có thể chuyển sang tab Raw JSON để kiểm tra hoặc chỉnh sửa lại.'
    };
  }

  function formatVoiceDuration(rawDur) {
    var s = String(rawDur || '').trim();
    var m = s.match(/^(\d{1,2}):([0-5]\d)$/);
    if (m) {
      return Number(m[1]) + ':' + m[2];
    }
    var secOnly = s.match(/^(\d{1,3})\s*(?:s|giay|giây)?$/i);
    if (secOnly) {
      var total = Math.max(1, Math.min(599, Number(secOnly[1])));
      var mins = Math.floor(total / 60);
      var secs = total % 60;
      return mins + ':' + String(secs).padStart(2, '0');
    }
    return null;
  }

  function deterministicSeed(str, idx) {
    var h = 2166136261 + idx * 131;
    var s = String(str || 'voice');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h % 900000) + 1000;
  }

  function buildReplyLabel(senderId, targetSenderId, senderName, targetName) {
    if (senderId === 'me') {
      if (targetSenderId === 'me') return 'Bạn đã trả lời chính mình';
      return 'Bạn đã trả lời ' + (targetName || 'tin nhắn');
    }
    if (targetSenderId === 'me') {
      return (senderName || 'Họ') + ' đã trả lời bạn';
    }
    if (targetSenderId === senderId) {
      return (senderName || 'Họ') + ' đã trả lời chính họ';
    }
    return (senderName || 'Họ') + ' đã trả lời ' + (targetName || 'tin nhắn');
  }

  function summarizeTargetForReply(targetMsg) {
    if (!targetMsg) return '';
    if (targetMsg.type === 'text') return targetMsg.text || '';
    if (targetMsg.type === 'voice') return 'Tin nhắn thoại (' + (targetMsg.duration || '0:12') + ')';
    if (targetMsg.type === 'call') {
      return targetMsg.callType === 'video' ? 'Cuộc gọi video' : 'Cuộc gọi thoại';
    }
    if (targetMsg.type === 'sticker') return 'Sticker';
    return '';
  }

  /**
   * Bộ lọc chuẩn hóa & kiểm duyệt nghiêm ngặt payload AI trước khi xem trước / áp dụng.
   * options: { enforceFeatures?: boolean, features?: object, updateNames?: boolean }
   */
  function normalizeAiPayload(rawInput, state, options) {
    var opts = options || {};
    var features = opts.features || null;
    var enforceFeatures = Boolean(opts.enforceFeatures && features);
    var isGroup = state && state.header && state.header.chatType === 'group';
    var participants = (state && Array.isArray(state.participants) && state.participants.length > 0)
      ? state.participants
      : [{ id: 'other_1', name: (state && state.header && state.header.name) || 'Đối phương', avatar: '' }];
    var firstOtherId = participants[0].id;

    var obj = rawInput;
    if (typeof rawInput === 'string') {
      var extracted = extractJsonFromText(rawInput);
      if (!extracted.ok) return extracted;
      obj = extracted.data;
    }

    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'Dữ liệu JSON phải là một đối tượng chứa mảng "messages".' };
    }

    if (!Array.isArray(obj.messages)) {
      return { ok: false, error: 'JSON thiếu mảng "messages" hợp lệ.' };
    }

    var warnings = [];
    var normalizedCount = 0;

    function addFix(reason) {
      normalizedCount++;
      if (reason && warnings.length < 30) {
        warnings.push(reason);
      }
    }

    // 1. Tiêu đề gợi ý & danh sách thành viên gợi ý
    var suggestedTitle = '';
    if (typeof obj.suggestedTitle === 'string') {
      suggestedTitle = obj.suggestedTitle.trim().slice(0, 80);
    } else if (obj.suggestedTitle !== undefined && obj.suggestedTitle !== null) {
      addFix('Bỏ qua suggestedTitle không phải chuỗi.');
    }

    var suggestedMembers = [];
    if (Array.isArray(obj.suggestedMembers)) {
      var seenMemKeys = {};
      for (var sm = 0; sm < obj.suggestedMembers.length && suggestedMembers.length < 10; sm++) {
        var mName = String(obj.suggestedMembers[sm] || '').trim().slice(0, 40);
        var mKey = normalizeKeyText(mName);
        if (!mName || mKey === 'me' || mKey === 'toi' || mKey === 'ban') {
          if (mName) addFix('Bỏ qua thành viên trùng vai Tôi: ' + mName);
          continue;
        }
        if (!seenMemKeys[mKey]) {
          seenMemKeys[mKey] = true;
          suggestedMembers.push(mName);
        }
      }
    }

    // 2. Trạng thái giao hàng cuối
    var deliveryStatus = null;
    if (obj.deliveryStatus !== undefined && obj.deliveryStatus !== null && obj.deliveryStatus !== '') {
      var ds = String(obj.deliveryStatus).trim().toLowerCase();
      if (VALID_DELIVERY_STATUSES.indexOf(ds) !== -1) {
        if (!enforceFeatures || features.seenDelivery) {
          deliveryStatus = ds;
        } else if (ds !== 'none') {
          addFix('Bỏ qua deliveryStatus vì mục Đã xem & Trạng thái đang tắt.');
        }
      } else {
        addFix('Trạng thái giao hàng không hợp lệ: "' + ds + '".');
      }
    }

    // 3. Bản đồ kho sticker hợp lệ (khớp CHÍNH XÁC tuyệt đối)
    var validStickerSet = {};
    var manifestEntries = getStickerManifestEntries();
    for (var se = 0; se < manifestEntries.length; se++) {
      validStickerSet[manifestEntries[se].src] = true;
    }

    // 4. Bảng ánh xạ sender -> participantId
    var virtualParticipants = participants.map(function (p) {
      return { id: p.id, name: p.name || 'Thành viên', key: normalizeKeyText(p.name), isNew: false };
    });
    var pendingNewMembers = []; // Các thành viên mới cần thêm nếu ở chế độ nhóm + updateNames
    var unknownAliasMap = {};
    var roundRobinCursor = 0;

    if (isGroup && opts.updateNames && suggestedMembers.length > 0) {
      for (var gm = 0; gm < suggestedMembers.length; gm++) {
        var gName = suggestedMembers[gm];
        var gKey = normalizeKeyText(gName);
        var exists = virtualParticipants.some(function (vp) {
          return vp.key === gKey;
        });
        if (!exists) {
          var newId = 'ai_member_' + (gm + 1);
          var entry = { id: newId, name: gName, key: gKey, isNew: true };
          virtualParticipants.push(entry);
          pendingNewMembers.push(entry);
        }
      }
    }

    function resolveSender(rawSender, isSeenByLookup) {
      var raw = String(rawSender || '').trim();
      var key = normalizeKeyText(raw);

      if (!key) {
        if (isSeenByLookup) return null;
        addFix('Thiếu người gửi, tự gán về "me".');
        return { id: 'me', name: 'Tôi' };
      }

      if (key === 'me' || key === 'toi' || key === 'minh' || key === 'a') {
        if (isSeenByLookup) return null;
        return { id: 'me', name: 'Tôi' };
      }

      if (!isGroup) {
        // Chat 1-1: mọi vai khác "me" đều map về đối phương chính
        return {
          id: firstOtherId,
          name: (opts.updateNames && suggestedTitle) || (state && state.header && state.header.name) || participants[0].name || 'Đối phương'
        };
      }

      // Chế độ Nhóm chat
      if (key === 'other' || key === 'doi phuong' || key === 'b') {
        return { id: virtualParticipants[0].id, name: virtualParticipants[0].name };
      }

      // Khớp chính xác hoặc gần đúng theo tên trong virtualParticipants
      for (var i = 0; i < virtualParticipants.length; i++) {
        var vp = virtualParticipants[i];
        if (vp.key && (vp.key === key || vp.key.indexOf(key) !== -1 || key.indexOf(vp.key) !== -1)) {
          return { id: vp.id, name: vp.name };
        }
      }

      if (isSeenByLookup) {
        return null;
      }

      // Nếu bật cập nhật tên thành viên -> tạo thành viên ảo mới giữ nguyên tên AI đặt
      if (opts.updateNames && raw.length <= 40) {
        if (!unknownAliasMap[key]) {
          var dynId = 'ai_member_dyn_' + (pendingNewMembers.length + 1);
          var dynEntry = { id: dynId, name: raw, key: key, isNew: true };
          virtualParticipants.push(dynEntry);
          pendingNewMembers.push(dynEntry);
          unknownAliasMap[key] = { id: dynEntry.id, name: dynEntry.name };
        }
        return unknownAliasMap[key];
      }

      // Nếu không bật cập nhật tên -> ánh xạ ổn định sang thành viên sẵn có & ghi nhận chuẩn hóa
      if (!unknownAliasMap[key]) {
        var assigned = virtualParticipants[roundRobinCursor % virtualParticipants.length];
        roundRobinCursor++;
        unknownAliasMap[key] = { id: assigned.id, name: assigned.name };
        addFix('Ánh xạ vai "' + raw + '" sang thành viên sẵn có "' + assigned.name + '".');
      }
      return unknownAliasMap[key];
    }

    // 5. Chuẩn hóa từng tin nhắn trong mảng messages[]
    var rawMessages = obj.messages;
    if (rawMessages.length > MAX_AI_MESSAGES) {
      addFix('Cắt giới hạn tối đa ' + MAX_AI_MESSAGES + ' tin nhắn để đảm bảo hiệu năng.');
      rawMessages = rawMessages.slice(0, MAX_AI_MESSAGES);
    }

    var normalizedItems = [];
    var refIndexMap = {}; // ref -> { msg, senderName }
    var lastSeenByMember = {}; // participantId -> itemIndex (để tránh 1 người xuất hiện Đã xem ở 2 tin)

    for (var idx = 0; idx < rawMessages.length; idx++) {
      var item = rawMessages[idx];
      if (!item || typeof item !== 'object') {
        addFix('Bỏ qua tin #' + (idx + 1) + ' không phải object.');
        continue;
      }

      var rawType = String(item.type || '').trim().toLowerCase();
      var allowedCoreTypes = ['text', 'voice', 'call', 'unsent', 'timestamp', 'unread_divider', 'system_notice', 'sticker'];
      if (allowedCoreTypes.indexOf(rawType) === -1) {
        addFix('Bỏ qua tin #' + (idx + 1) + ' có loại không hỗ trợ: "' + rawType + '".');
        continue;
      }

      // Kiểm tra công tắc tính năng khi đang tạo từ AI trực tiếp
      if (enforceFeatures) {
        if (rawType === 'timestamp' && !features.timestamp) {
          addFix('Bỏ qua mốc thời gian vì công tắc đang tắt.');
          continue;
        }
        if ((rawType === 'voice' || rawType === 'call') && !features.voiceCall) {
          addFix('Bỏ qua tin thoại/cuộc gọi vì công tắc đang tắt.');
          continue;
        }
        if (rawType === 'unsent' && !features.unsentForward) {
          addFix('Bỏ qua tin thu hồi vì công tắc đang tắt.');
          continue;
        }
        if ((rawType === 'unread_divider' || rawType === 'system_notice') && !features.unreadSystem) {
          addFix('Bỏ qua vạch chưa đọc/thông báo vì công tắc đang tắt.');
          continue;
        }
        if (rawType === 'sticker' && !features.sticker) {
          addFix('Bỏ qua sticker vì công tắc đang tắt.');
          continue;
        }
      }

      var isMeta = rawType === 'timestamp' || rawType === 'unread_divider' || rawType === 'system_notice';
      var refKey = typeof item.ref === 'string' && item.ref.trim() ? item.ref.trim() : ('m' + (idx + 1));

      var senderInfo = isMeta ? null : resolveSender(item.sender, false);
      var msg = {
        type: rawType,
        breakGroup: false,
        isForwarded: false,
        reaction: null,
        seenBy: [],
        replyTo: null
      };

      if (!isMeta) {
        msg.senderId = senderInfo.id;
      }

      // Trường riêng theo từng loại
      if (rawType === 'text') {
        var textBody = String(item.text || '').replace(/\r\n/g, '\n').trim();
        if (!textBody) {
          addFix('Bỏ qua tin văn bản #' + (idx + 1) + ' bị rỗng.');
          continue;
        }
        msg.text = textBody;
        msg.disableBigEmoji = false;
      } else if (rawType === 'voice') {
        var fmtDur = formatVoiceDuration(item.duration);
        if (!fmtDur) {
          if (item.duration) {
            addFix('Chuẩn hóa thời lượng thoại "' + item.duration + '" -> "0:12".');
          }
          fmtDur = '0:12';
        }
        msg.duration = fmtDur;
        msg.waveSeed = deterministicSeed(refKey + fmtDur, idx);
      } else if (rawType === 'call') {
        var cType = String(item.callType || '').trim().toLowerCase();
        if (VALID_CALL_TYPES.indexOf(cType) === -1) {
          if (cType) addFix('Chuẩn hóa callType "' + cType + '" -> "audio".');
          cType = 'audio';
        }
        var cStatus = String(item.callStatus || '').trim().toLowerCase();
        if (VALID_CALL_STATUSES.indexOf(cStatus) === -1) {
          if (cStatus) addFix('Chuẩn hóa callStatus "' + cStatus + '" -> "ended".');
          cStatus = 'ended';
        }
        msg.callType = cType;
        msg.callStatus = cStatus;
        msg.durationText = String(item.callDuration != null ? item.callDuration : (item.durationText || '')).trim().slice(0, 40);
        msg.showCallbackBtn = Boolean(item.showCallbackBtn);
      } else if (rawType === 'unsent') {
        msg.customText = String(item.text != null ? item.text : (item.customText || '')).trim().slice(0, 80);
      } else if (rawType === 'timestamp') {
        var tsText = String(item.text || '').trim();
        if (!tsText) {
          addFix('Bỏ qua mốc thời gian rỗng #' + (idx + 1) + '.');
          continue;
        }
        msg.text = tsText.slice(0, 50);
      } else if (rawType === 'unread_divider') {
        msg.text = String(item.text || 'Tin nhắn chưa đọc').trim().slice(0, 50) || 'Tin nhắn chưa đọc';
      } else if (rawType === 'system_notice') {
        var sysText = String(item.text || '').trim();
        if (!sysText) {
          addFix('Bỏ qua thông báo hệ thống rỗng #' + (idx + 1) + '.');
          continue;
        }
        msg.text = sysText.slice(0, 160);
        msg.actionText = String(item.actionText || '').trim().slice(0, 40);
        msg.showLockIcon = Boolean(item.hasLockIcon || item.showLockIcon);
      } else if (rawType === 'sticker') {
        var stickerSrc = String(item.stickerSrc || item.src || '').trim();
        if (!stickerSrc || !validStickerSet[stickerSrc]) {
          addFix('Bỏ qua sticker không khớp kho ASSETS_MANIFEST: "' + (stickerSrc || 'trống') + '".');
          continue;
        }
        msg.src = stickerSrc;
        msg.size = 125;
        msg.showForwardBtn = msg.senderId !== 'me';
      }

      // isForwarded (chỉ cho tin hội thoại không phải unsent)
      if (!isMeta && rawType !== 'unsent' && item.isForwarded) {
        if (!enforceFeatures || features.unsentForward) {
          msg.isForwarded = true;
        } else {
          addFix('Bỏ cờ isForwarded vì công tắc Chuyển tiếp đang tắt.');
        }
      }

      // reaction (chỉ 1 trong 6 icon Messenger, không áp dụng cho meta)
      if (item.reaction !== undefined && item.reaction !== null && item.reaction !== '') {
        var rx = String(item.reaction).trim();
        if (isMeta) {
          addFix('Bỏ reaction trên tin hệ thống/mốc thời gian.');
        } else if (enforceFeatures && !features.reaction) {
          addFix('Bỏ reaction vì công tắc Thả cảm xúc đang tắt.');
        } else if (VALID_REACTIONS.indexOf(rx) !== -1) {
          msg.reaction = rx;
        } else {
          addFix('Bỏ reaction ngoài bộ 6 chuẩn Messenger: "' + rx + '".');
        }
      }

      // replyRef (chỉ tham chiếu tin ĐỨNG TRƯỚC trong mảng đã chấp nhận) & replyQuote (note/story)
      if (!isMeta && rawType !== 'unsent') {
        var hasValidReply = false;

        if (typeof item.replyRef === 'string' && item.replyRef.trim()) {
          var targetRef = item.replyRef.trim();
          if (enforceFeatures && !features.reply) {
            addFix('Bỏ replyRef vì công tắc Trả lời tin nhắn đang tắt.');
          } else if (targetRef === refKey || !refIndexMap[targetRef]) {
            addFix('Bỏ replyRef không hợp lệ hoặc không đứng trước: "' + targetRef + '".');
          } else {
            var targetEntry = refIndexMap[targetRef];
            var tMsg = targetEntry.msg;
            if (
              tMsg.type === 'timestamp' ||
              tMsg.type === 'unread_divider' ||
              tMsg.type === 'system_notice' ||
              tMsg.type === 'unsent'
            ) {
              addFix('Bỏ replyRef trỏ tới tin hệ thống/thu hồi: "' + targetRef + '".');
            } else {
              msg.replyTo = {
                mode: 'msg',
                label: buildReplyLabel(msg.senderId, tMsg.senderId, senderInfo.name, targetEntry.senderName),
                text: summarizeTargetForReply(tMsg),
                thumbSrc: tMsg.type === 'sticker' ? tMsg.src : ''
              };
              hasValidReply = true;
            }
          }
        }

        if (!hasValidReply && item.replyQuote && typeof item.replyQuote === 'object') {
          var rqKind = String(item.replyQuote.kind || '').trim().toLowerCase();
          var rqText = String(item.replyQuote.text || '').trim();
          var rqLabel = String(item.replyQuote.label || '').trim();

          if (enforceFeatures && !features.replyQuote) {
            addFix('Bỏ replyQuote vì công tắc Ghi chú/Story đang tắt.');
          } else if ((rqKind !== 'note' && rqKind !== 'story') || !rqText) {
            addFix('Bỏ replyQuote thiếu nội dung hoặc kind không hợp lệ.');
          } else {
            var defaultLabel =
              rqKind === 'note'
                ? (msg.senderId === 'me' ? 'Bạn đã trả lời ghi chú của họ' : (senderInfo.name + ' đã trả lời ghi chú của bạn'))
                : (msg.senderId === 'me' ? 'Bạn đã trả lời tin của họ' : (senderInfo.name + ' đã trả lời tin của bạn'));
            msg.replyTo = {
              mode: rqKind,
              label: rqLabel || defaultLabel,
              text: rqText.slice(0, 140),
              thumbSrc: ''
            };
          }
        }
      } else if (item.replyRef || item.replyQuote) {
        addFix('Bỏ trích dẫn trả lời trên tin ' + rawType + '.');
      }

      // seenBy (chỉ cho tin hội thoại; khử trùng mỗi thành viên chỉ hiện ở tin cuối họ đọc)
      if (Array.isArray(item.seenBy) && item.seenBy.length > 0) {
        if (isMeta) {
          addFix('Bỏ seenBy trên tin ' + rawType + '.');
        } else if (enforceFeatures && !features.seenDelivery) {
          addFix('Bỏ seenBy vì công tắc Đã xem đang tắt.');
        } else {
          var resolvedSeen = [];
          for (var sb = 0; sb < item.seenBy.length; sb++) {
            var sMem = resolveSender(item.seenBy[sb], true);
            if (!sMem || !sMem.id || sMem.id === 'me') {
              addFix('Bỏ mục seenBy không hợp lệ: "' + String(item.seenBy[sb]) + '".');
              continue;
            }
            if (resolvedSeen.indexOf(sMem.id) === -1) {
              resolvedSeen.push(sMem.id);
              // Nếu thành viên này từng gắn seenBy ở tin trước đó -> gỡ khỏi tin cũ để đúng logic Messenger
              if (Object.prototype.hasOwnProperty.call(lastSeenByMember, sMem.id)) {
                var prevIdx = lastSeenByMember[sMem.id];
                var prevSeen = normalizedItems[prevIdx].msg.seenBy;
                normalizedItems[prevIdx].msg.seenBy = prevSeen.filter(function (pid) { return pid !== sMem.id; });
                addFix('Dịch chuyển mốc Đã xem của "' + sMem.name + '" xuống tin mới hơn.');
              }
              lastSeenByMember[sMem.id] = normalizedItems.length;
            }
          }
          msg.seenBy = resolvedSeen;
        }
      }

      var itemEntry = {
        ref: refKey,
        msg: msg,
        senderName: senderInfo ? senderInfo.name : '',
        selected: true
      };
      normalizedItems.push(itemEntry);
      if (!refIndexMap[refKey]) {
        refIndexMap[refKey] = { msg: msg, senderName: senderInfo ? senderInfo.name : '' };
      }
    }

    if (normalizedItems.length === 0) {
      return {
        ok: false,
        error: 'Không có tin nhắn hợp lệ nào sau khi lọc dữ liệu JSON.',
        normalizedCount: normalizedCount,
        warnings: warnings
      };
    }

    return {
      ok: true,
      suggestedTitle: suggestedTitle,
      suggestedMembers: suggestedMembers,
      pendingNewMembers: pendingNewMembers,
      deliveryStatus: deliveryStatus,
      items: normalizedItems,
      normalizedCount: normalizedCount,
      warnings: warnings
    };
  }

  /* ------------------------------------------------------------------------
     4. GỌI API GEMINI & OPENAI-COMPATIBLE (CÓ ABORT, FALLBACK & LỖI CHI TIẾT)
     ------------------------------------------------------------------------ */

  function extractApiErrorMessage(jsonBody, textBody) {
    if (jsonBody && typeof jsonBody === 'object') {
      if (jsonBody.error && typeof jsonBody.error === 'object' && jsonBody.error.message) {
        return String(jsonBody.error.message).trim();
      }
      if (typeof jsonBody.error === 'string') return jsonBody.error.trim();
      if (typeof jsonBody.message === 'string') return jsonBody.message.trim();
    }
    return String(textBody || '').trim();
  }

  function mapHttpErrorToVietnamese(status, detail, afterRetry) {
    var suffix = detail ? ('\nChi tiết API: ' + detail) : '';
    if (status === 400) {
      return 'Yêu cầu không hợp lệ (400): hãy kiểm tra lại tên Model, Base URL hoặc định dạng tham số.' + suffix;
    }
    if (status === 401 || status === 403) {
      return 'API Key sai hoặc không có quyền truy cập (' + status + '). Vui lòng kiểm tra lại API Key.' + suffix;
    }
    if (status === 404) {
      return 'Không tìm thấy Model hoặc đường dẫn API (404). Hãy bấm "Tải danh sách model" hoặc chọn model khác trong ô Tên Model.' + suffix;
    }
    if (status === 429) {
      return 'Đã vượt giới hạn tốc độ hoặc hết hạn mức (429). Vui lòng đợi một chút rồi thử lại.' + suffix;
    }
    if (afterRetry && RETRYABLE_HTTP_STATUSES.indexOf(status) !== -1) {
      return (
        'Máy chủ AI vẫn đang quá tải (' + status + ') sau ' + MAX_OVERLOAD_RETRIES + ' lần tự thử lại. ' +
        'Gợi ý: đổi tạm sang model khác trong danh sách thả xuống (vd: gemini-3.1-flash-lite hoặc gemini-3-flash-preview) hoặc dùng nút "Copy Prompt (Không cần Key)".' +
        suffix
      );
    }
    if (status >= 500) {
      return 'Máy chủ AI đang quá tải hoặc gặp sự cố (' + status + '). Vui lòng thử lại sau hoặc đổi sang model khác.' + suffix;
    }
    return 'Lỗi kết nối API (HTTP ' + status + ').' + suffix;
  }

  function sleepWithAbort(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) {
        var alreadyAborted = new Error('Aborted');
        alreadyAborted.name = 'AbortError';
        reject(alreadyAborted);
        return;
      }
      var timerId = setTimeout(function () {
        if (signal) {
          signal.removeEventListener('abort', onAbort);
        }
        resolve();
      }, ms);

      function onAbort() {
        clearTimeout(timerId);
        var abortErr = new Error('Aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
      }

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }

  function executeWithOverloadRetry(performFetch, signal, onRetryStatus) {
    function attemptFetch(attemptIndex) {
      return performFetch()
        .then(safeReadJsonResponse)
        .then(function (resp) {
          if (!resp.ok && RETRYABLE_HTTP_STATUSES.indexOf(resp.status) !== -1) {
            if (attemptIndex < MAX_OVERLOAD_RETRIES) {
              var nextTry = attemptIndex + 1;
              if (typeof onRetryStatus === 'function') {
                onRetryStatus(resp.status, nextTry, MAX_OVERLOAD_RETRIES);
              }
              return sleepWithAbort(OVERLOAD_RETRY_DELAY_MS, signal).then(function () {
                return attemptFetch(nextTry);
              });
            }
            throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text), true));
          }
          return resp;
        });
    }
    return attemptFetch(0);
  }

  function mapNetworkErrorToVietnamese(err) {
    if (err && err.name === 'AbortError') {
      return 'Đã hủy yêu cầu tạo kịch bản.';
    }
    return 'Không thể kết nối trực tiếp tới máy chủ AI (lỗi mạng hoặc bị trình duyệt chặn CORS). Gợi ý: kiểm tra lại kết nối/Base URL hoặc dùng nút "Copy Prompt (Không cần Key)" rồi dán kết quả vào mục Raw JSON.';
  }

  function safeReadJsonResponse(res) {
    return res.text().then(function (txt) {
      var parsed = null;
      try {
        parsed = txt ? JSON.parse(txt) : null;
      } catch (e) {
        parsed = null;
      }
      return { ok: res.ok, status: res.status, json: parsed, text: txt };
    });
  }

  // Gọi Gemini với header x-goog-api-key; nếu lỗi mạng/CORS thì thử fallback 1 lần bằng ?key=
  function geminiFetchWithFallback(path, fetchInit, apiKey) {
    var primaryUrl = GEMINI_API_BASE + path;
    var headersWithKey = Object.assign({}, fetchInit.headers || {}, {
      'x-goog-api-key': apiKey
    });
    var primaryInit = Object.assign({}, fetchInit, { headers: headersWithKey });

    return window.fetch(primaryUrl, primaryInit).catch(function (err) {
      if (err && err.name === 'AbortError') {
        throw err;
      }
      // Thử phương án dự phòng ?key= (tránh CORS preflight do custom header trên một số môi trường)
      var sep = path.indexOf('?') !== -1 ? '&' : '?';
      var fallbackUrl = GEMINI_API_BASE + path + sep + 'key=' + encodeURIComponent(apiKey);
      var fallbackHeaders = Object.assign({}, fetchInit.headers || {});
      delete fallbackHeaders['x-goog-api-key'];
      var fallbackInit = Object.assign({}, fetchInit, { headers: fallbackHeaders });
      return window.fetch(fallbackUrl, fallbackInit);
    });
  }

  function fetchAvailableModels(signal) {
    var provider = settings.provider;
    var apiKey = getApiKey();

    if (provider === 'gemini') {
      if (!apiKey) {
        return Promise.reject(new Error('Vui lòng nhập Gemini API Key trước khi tải danh sách model.'));
      }
      return geminiFetchWithFallback('/models', { method: 'GET', signal: signal }, apiKey)
        .then(safeReadJsonResponse)
        .then(function (resp) {
          if (!resp.ok) {
            throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
          }
          var list = (resp.json && Array.isArray(resp.json.models)) ? resp.json.models : [];
          var rawNames = list
            .filter(function (m) {
              return m && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.indexOf('generateContent') !== -1;
            })
            .map(function (m) {
              return cleanModelName(m.name);
            })
            .filter(Boolean);
          var organized = organizeGeminiModels(rawNames);
          loadedModelsCache.gemini = { baseUrl: GEMINI_API_BASE, rawNames: rawNames };
          return organized;
        })
        .catch(function (err) {
          if (err instanceof TypeError) {
            throw new Error(mapNetworkErrorToVietnamese(err));
          }
          throw err;
        });
    }

    // OpenAI-compatible
    var baseUrl = cleanBaseUrl(settings.baseUrl);
    var pKey = getActiveProfileKey();
    var presetObj = OPENAI_PRESETS[settings.openaiPreset] || OPENAI_PRESETS.custom;
    var headers = {};
    if (apiKey) {
      headers['Authorization'] = 'Bearer ' + apiKey;
    }
    return window.fetch(baseUrl + '/models', { method: 'GET', headers: headers, signal: signal })
      .then(safeReadJsonResponse)
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
        }
        var arr = (resp.json && Array.isArray(resp.json.data)) ? resp.json.data : [];
        var rawNames = arr
          .map(function (m) { return m && m.id ? String(m.id).trim() : ''; })
          .filter(Boolean);
        loadedModelsCache[pKey] = { baseUrl: baseUrl, rawNames: rawNames };

        var filtered = rawNames.slice();
        var filteredOutPaid = 0;
        if (isOpenRouterBaseUrl(baseUrl) && !settings.openRouterShowPaid) {
          filtered = rawNames.filter(isOpenRouterFreeModel);
          filteredOutPaid = Math.max(0, rawNames.length - filtered.length);
        }
        var organized = organizeOpenAiModels(filtered, presetObj.recommendedModels);
        organized.totalRawCount = rawNames.length;
        organized.filteredOutPaid = filteredOutPaid;
        organized.isOpenRouter = isOpenRouterBaseUrl(baseUrl);
        return organized;
      })
      .catch(function (err) {
        if (err instanceof TypeError) {
          throw new Error(mapNetworkErrorToVietnamese(err));
        }
        throw err;
      });
  }

  function isResponseFormatHttp400(resp) {
    if (!resp || resp.status !== 400) return false;
    var detail = (extractApiErrorMessage(resp.json, resp.text) || '') + ' ' + String(resp.text || '');
    return /response_format|json_object|json mode|structured output/i.test(detail);
  }

  function openAiChatCompletionWithJsonFallback(baseUrl, reqHeaders, bodyObj, signal, onRetryStatus) {
    function sendBody(payload) {
      return executeWithOverloadRetry(
        function () {
          return window.fetch(baseUrl + '/chat/completions', {
            method: 'POST',
            headers: reqHeaders,
            body: JSON.stringify(payload),
            signal: signal
          });
        },
        signal,
        onRetryStatus
      );
    }

    return sendBody(bodyObj).then(function (resp) {
      if (!resp.ok && bodyObj && bodyObj.response_format && isResponseFormatHttp400(resp)) {
        var fallbackBody = Object.assign({}, bodyObj);
        delete fallbackBody.response_format;
        return sendBody(fallbackBody);
      }
      return resp;
    });
  }

  function requestAiGeneration(prompts, signal, onRetryStatus) {
    var provider = settings.provider;
    var apiKey = getApiKey();
    var model = cleanModelName(settings.model);

    if (!apiKey && (provider === 'gemini' || !/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i.test(cleanBaseUrl(settings.baseUrl)))) {
      return Promise.reject(new Error('Vui lòng nhập API Key (hoặc dùng nút "Copy Prompt (Không cần Key)").'));
    }
    if (!model) {
      return Promise.reject(new Error('Vui lòng chọn Model hoặc nhập tên Model ở mục "Tự nhập tên model khác...".'));
    }

    if (provider === 'gemini') {
      var path = '/models/' + encodeURIComponent(model) + ':generateContent';
      var bodyObj = {
        systemInstruction: {
          parts: [{ text: prompts.systemPrompt }]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: prompts.userPrompt }]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.85,
          maxOutputTokens: 4096
        }
      };

      return executeWithOverloadRetry(
        function () {
          return geminiFetchWithFallback(
            path,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(bodyObj),
              signal: signal
            },
            apiKey
          );
        },
        signal,
        onRetryStatus
      )
        .then(function (resp) {
          if (!resp.ok) {
            throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
          }
          var data = resp.json;
          if (!data || typeof data !== 'object') {
            throw new Error('Phản hồi từ Gemini không phải JSON hợp lệ.');
          }
          if (data.promptFeedback && data.promptFeedback.blockReason) {
            throw new Error('Yêu cầu bị bộ lọc an toàn của Gemini từ chối (' + data.promptFeedback.blockReason + '). Hãy điều chỉnh lại cốt truyện.');
          }
          var cand = Array.isArray(data.candidates) && data.candidates[0] ? data.candidates[0] : null;
          if (!cand) {
            throw new Error('Gemini không trả về kết quả nào. Hãy thử lại.');
          }
          var parts = cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
          var rawText = parts.map(function (p) { return p && p.text ? String(p.text) : ''; }).join('\n').trim();
          var finishReason = cand.finishReason || '';
          if (finishReason === 'MAX_TOKENS') {
            var truncErr = new Error('Kịch bản trả về bị cắt cụt do chạm giới hạn token (MAX_TOKENS). Hãy giảm số tin nhắn hoặc chọn model có giới hạn đầu ra cao hơn.');
            truncErr.rawText = rawText;
            truncErr.code = 'MAX_TOKENS';
            throw truncErr;
          }
          if (finishReason === 'SAFETY' || finishReason === 'RECITATION') {
            throw new Error('Phản hồi bị dừng bởi bộ lọc an toàn của Gemini (' + finishReason + ').');
          }
          if (!rawText) {
            throw new Error('Phản hồi từ Gemini bị rỗng.');
          }
          return { rawText: rawText, finishReason: finishReason };
        })
        .catch(function (err) {
          if (err && err.name === 'AbortError') {
            throw new Error('Đã hủy yêu cầu tạo kịch bản.');
          }
          if (err instanceof TypeError) {
            throw new Error(mapNetworkErrorToVietnamese(err));
          }
          throw err;
        });
    }

    // OpenAI-Compatible
    var baseUrl = cleanBaseUrl(settings.baseUrl);
    var reqHeaders = { 'Content-Type': 'application/json' };
    if (apiKey) {
      reqHeaders['Authorization'] = 'Bearer ' + apiKey;
    }
    var oaiBody = {
      model: model,
      messages: [
        { role: 'system', content: prompts.systemPrompt },
        { role: 'user', content: prompts.userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.85,
      max_tokens: 4096
    };

    return openAiChatCompletionWithJsonFallback(baseUrl, reqHeaders, oaiBody, signal, onRetryStatus)
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
        }
        var data = resp.json;
        var choice = data && Array.isArray(data.choices) && data.choices[0] ? data.choices[0] : null;
        if (!choice) {
          throw new Error('API OpenAI-compatible không trả về lựa chọn (choices) nào.');
        }
        var rawText = choice.message && typeof choice.message.content === 'string'
          ? choice.message.content.trim()
          : '';
        var finishReason = choice.finish_reason || '';
        if (finishReason === 'length') {
          var lenErr = new Error('Kịch bản trả về bị cắt cụt do chạm giới hạn token (finish_reason: length). Hãy giảm số tin nhắn hoặc dùng model hỗ trợ đầu ra dài hơn.');
          lenErr.rawText = rawText;
          lenErr.code = 'MAX_TOKENS';
          throw lenErr;
        }
        if (!rawText) {
          throw new Error('Nội dung trả về từ API bị rỗng.');
        }
        return { rawText: rawText, finishReason: finishReason };
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          throw new Error('Đã hủy yêu cầu tạo kịch bản.');
        }
        if (err instanceof TypeError) {
          throw new Error(mapNetworkErrorToVietnamese(err));
        }
        throw err;
      });
  }

  function testApiConnection() {
    var provider = settings.provider;
    var apiKey = getApiKey();
    var model = cleanModelName(settings.model);

    if (!apiKey && (provider === 'gemini' || !/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i.test(cleanBaseUrl(settings.baseUrl)))) {
      return Promise.reject(new Error('Chưa nhập API Key để kiểm tra.'));
    }

    // Nếu chưa nhập tên model -> kiểm tra bằng tải danh sách model
    if (!model) {
      return fetchAvailableModels().then(function (organized) {
        return 'Kết nối thành công! Tìm thấy ' + organized.all.length + ' model khả dụng.';
      });
    }

    // Nếu đã có model -> gọi 1 yêu cầu siêu ngắn kiểm tra cả Key lẫn Model
    if (provider === 'gemini') {
      var path = '/models/' + encodeURIComponent(model) + ':generateContent';
      var body = {
        contents: [{ role: 'user', parts: [{ text: 'Trả về JSON: {"ok":true}' }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 32, temperature: 0 }
      };
      return geminiFetchWithFallback(
        path,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        apiKey
      )
        .then(safeReadJsonResponse)
        .then(function (resp) {
          if (!resp.ok) {
            throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
          }
          return 'Kết nối thành công với Gemini (' + model + ').';
        })
        .catch(function (err) {
          if (err instanceof TypeError) throw new Error(mapNetworkErrorToVietnamese(err));
          throw err;
        });
    }

    var baseUrl = cleanBaseUrl(settings.baseUrl);
    var headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = 'Bearer ' + apiKey;
    return openAiChatCompletionWithJsonFallback(
      baseUrl,
      headers,
      {
        model: model,
        messages: [{ role: 'user', content: 'Trả về JSON {"ok":true}' }],
        response_format: { type: 'json_object' },
        max_tokens: 32,
        temperature: 0
      },
      undefined,
      null
    )
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error(mapHttpErrorToVietnamese(resp.status, extractApiErrorMessage(resp.json, resp.text)));
        }
        return 'Kết nối thành công với ' + model + '.';
      })
      .catch(function (err) {
        if (err instanceof TypeError) throw new Error(mapNetworkErrorToVietnamese(err));
        throw err;
      });
  }

  /* ------------------------------------------------------------------------
     5. ĐỒNG BỘ GIAO DIỆN MODAL 2 TAB & XEM TRƯỚC KIỂM DUYỆT
     ------------------------------------------------------------------------ */

  function setConnStatus(msg, level) {
    var el = document.getElementById('ai-conn-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('is-hidden');
      el.textContent = '';
      el.className = 'ai-status-msg is-hidden';
      return;
    }
    el.textContent = msg;
    el.className = 'ai-status-msg' + (level ? ' is-' + level : '');
  }

  function setGenFeedback(msg, level) {
    var el = document.getElementById('ai-gen-feedback');
    if (!el) return;
    if (!msg) {
      el.classList.add('is-hidden');
      el.textContent = '';
      el.className = 'ai-status-msg is-hidden';
      return;
    }
    el.textContent = msg;
    el.className = 'ai-status-msg' + (level ? ' is-' + level : '');
  }

  function updateConnectionBadgeAndDetails(autoCollapse) {
    var badge = document.getElementById('ai-conn-badge');
    var details = document.getElementById('ai-conn-details');
    var configured = hasValidConfig();

    if (badge) {
      if (configured) {
        var presetShort = (OPENAI_PRESETS[settings.openaiPreset] && OPENAI_PRESETS[settings.openaiPreset].shortLabel) || 'OpenAI';
        badge.textContent = 'Đã cấu hình (' + (settings.provider === 'gemini' ? 'Gemini' : presetShort) + ')';
        badge.className = 'ai-conn-badge is-ready';
      } else {
        badge.textContent = 'Chưa có Key — vẫn dùng được Copy Prompt';
        badge.className = 'ai-conn-badge is-empty';
      }
    }

    if (autoCollapse && details) {
      details.open = !configured;
    }
  }

  function refreshModelSelect() {
    var sel = document.getElementById('ai-model-select');
    var customIn = document.getElementById('ai-model-custom-input');
    if (!sel) return;

    var groups = getModelGroupsForProvider(settings.provider);
    var html = '';

    if (groups.recommended.length > 0) {
      html += '<optgroup label="Khuyên dùng (Nhanh, ổn định)">';
      for (var i = 0; i < groups.recommended.length; i++) {
        var rm = groups.recommended[i];
        html += '<option value="' + escapeHtml(rm) + '">' + escapeHtml(rm) + '</option>';
      }
      html += '</optgroup>';
    }

    if (groups.others.length > 0) {
      html += '<optgroup label="Model khác">';
      for (var j = 0; j < groups.others.length; j++) {
        var om = groups.others[j];
        html += '<option value="' + escapeHtml(om) + '">' + escapeHtml(om) + '</option>';
      }
      html += '</optgroup>';
    }

    html += '<option value="' + CUSTOM_MODEL_VALUE + '">Tự nhập tên model khác...</option>';
    sel.innerHTML = html;

    var curModel = cleanModelName(settings.model);
    var inList = curModel && groups.all.indexOf(curModel) !== -1;

    if (isCustomModelMode || !inList) {
      sel.value = CUSTOM_MODEL_VALUE;
      if (customIn) {
        customIn.classList.remove('is-hidden');
        if (document.activeElement !== customIn) {
          customIn.value = curModel || '';
        }
      }
    } else {
      sel.value = curModel;
      if (customIn) {
        customIn.classList.add('is-hidden');
        if (document.activeElement !== customIn) {
          customIn.value = '';
        }
      }
    }
  }

  function syncConnectionInputs() {
    var provBtns = document.querySelectorAll('#ai-provider-switch [data-ai-provider]');
    provBtns.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-ai-provider') === settings.provider);
    });

    var isOpenAi = settings.provider === 'openai_compat';
    var baseWrap = document.getElementById('ai-baseurl-wrap');
    if (baseWrap) {
      baseWrap.classList.toggle('is-hidden', !isOpenAi);
    }

    var presetBtns = document.querySelectorAll('#ai-openai-presets [data-ai-preset]');
    presetBtns.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-ai-preset') === settings.openaiPreset);
    });

    var baseIn = document.getElementById('ai-baseurl-input');
    if (baseIn && document.activeElement !== baseIn) {
      baseIn.value = settings.baseUrl || DEFAULT_OPENAI_BASE;
    }

    var paidWrap = document.getElementById('ai-openrouter-paid-wrap');
    var paidChk = document.getElementById('ai-openrouter-show-paid');
    var showOrFilter = isOpenAi && (settings.openaiPreset === 'openrouter' || isOpenRouterBaseUrl(settings.baseUrl));
    if (paidWrap) {
      paidWrap.classList.toggle('is-hidden', !showOrFilter);
    }
    if (paidChk) {
      paidChk.checked = Boolean(settings.openRouterShowPaid);
    }

    var keyIn = document.getElementById('ai-apikey-input');
    if (keyIn && document.activeElement !== keyIn) {
      keyIn.value = getApiKey();
    }

    var remChk = document.getElementById('ai-remember-key');
    if (remChk) {
      remChk.checked = Boolean(settings.rememberKey);
    }

    refreshModelSelect();
    updateConnectionBadgeAndDetails(false);
  }

  function syncContextAndRolesUI() {
    var store = window.ChatSim && window.ChatSim.store;
    if (!store) return;
    var state = store.get();
    var isGroup = state.header.chatType === 'group';

    var roleSummary = document.getElementById('ai-roles-summary');
    if (roleSummary) {
      if (isGroup) {
        var names = (state.participants || []).map(function (p) { return p.name || 'Thành viên'; });
        roleSummary.innerHTML =
          '<strong>Nhóm chat (' + (names.length + 1) + ' vai):</strong> Tôi, ' + escapeHtml(names.join(', '));
      } else {
        roleSummary.innerHTML =
          '<strong>Chat 1–1:</strong> Tôi ↔ ' + escapeHtml(state.header.name || 'Đối phương');
      }
    }

    var ctxHint = document.getElementById('ai-context-hint');
    var msgCountNow = Array.isArray(state.messages) ? state.messages.length : 0;
    if (ctxHint) {
      ctxHint.textContent = msgCountNow > 0
        ? '(hiện có ' + msgCountNow + ' tin, lấy tối đa 6 tin cuối)'
        : '(đoạn chat hiện đang trống)';
    }

    // Kiểm tra kho sticker để bật/tắt checkbox Sticker
    var stickerChk = document.getElementById('ai-feat-sticker');
    var stickerNote = document.getElementById('ai-feat-sticker-note');
    var stickerCount = getStickerManifestEntries().length;
    if (stickerChk) {
      if (stickerCount === 0) {
        stickerChk.checked = false;
        stickerChk.disabled = true;
      } else {
        stickerChk.disabled = false;
      }
    }
    if (stickerNote) {
      stickerNote.textContent = stickerCount > 0
        ? '(' + stickerCount + ' mẫu sẵn có)'
        : '(Kho đang trống)';
    }
  }

  function setGeneratingUI(busy, statusLabel) {
    isGenerating = Boolean(busy);
    var genBtn = document.getElementById('btn-ai-generate');
    var cancelBtn = document.getElementById('btn-ai-cancel');
    if (genBtn) {
      genBtn.disabled = isGenerating;
      genBtn.innerHTML = isGenerating
        ? '<span class="ai-inline-spinner" aria-hidden="true"></span> ' + escapeHtml(statusLabel || 'Đang tạo kịch bản...')
        : 'Tạo kịch bản bằng AI';
    }
    if (cancelBtn) {
      cancelBtn.classList.toggle('is-hidden', !isGenerating);
    }
  }

  function switchModalTab(tabName) {
    activeModalTab = tabName === 'ai' ? 'ai' : 'text';
    var dialog = document.querySelector('#script-import-modal .modal-dialog');
    if (dialog) {
      dialog.classList.toggle('is-ai-modal', activeModalTab === 'ai');
    }

    document.querySelectorAll('#script-modal-tabs [data-script-tab]').forEach(function (btn) {
      var isAct = btn.getAttribute('data-script-tab') === activeModalTab;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });

    var textPanel = document.getElementById('script-tab-panel-text');
    var aiPanel = document.getElementById('script-tab-panel-ai');
    var textFoot = document.getElementById('script-modal-foot-text');
    var aiFoot = document.getElementById('script-modal-foot-ai');

    if (textPanel) textPanel.classList.toggle('is-hidden', activeModalTab !== 'text');
    if (aiPanel) aiPanel.classList.toggle('is-hidden', activeModalTab !== 'ai');
    if (textFoot) textFoot.classList.toggle('is-hidden', activeModalTab !== 'text');
    if (aiFoot) aiFoot.classList.toggle('is-hidden', activeModalTab !== 'ai');

    if (activeModalTab === 'ai') {
      syncContextAndRolesUI();
      syncConnectionInputs();
      updateConnectionBadgeAndDetails(true);
      renderPreviewArea();
    }
  }

  function switchPreviewMode(mode) {
    previewViewMode = mode === 'raw' ? 'raw' : 'cards';
    document.querySelectorAll('#ai-preview-view-switch [data-ai-view]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-ai-view') === previewViewMode);
    });
    var cardsWrap = document.getElementById('ai-preview-cards-wrap');
    var rawWrap = document.getElementById('ai-preview-raw-wrap');
    if (cardsWrap) cardsWrap.classList.toggle('is-hidden', previewViewMode !== 'cards');
    if (rawWrap) rawWrap.classList.toggle('is-hidden', previewViewMode !== 'raw');
  }

  function buildPreviewItemDisplay(entry, index) {
    var m = entry.msg;
    var badges = [];
    var content = '';
    var roleText = '';

    if (m.type === 'timestamp') {
      roleText = 'Mốc giờ';
      content = m.text || '';
      badges.push('<span class="ai-badge is-neutral">Mốc giờ</span>');
    } else if (m.type === 'unread_divider') {
      roleText = 'Vạch chưa đọc';
      content = m.text || 'Tin nhắn chưa đọc';
      badges.push('<span class="ai-badge is-neutral">Chưa đọc</span>');
    } else if (m.type === 'system_notice') {
      roleText = 'Hệ thống';
      content = (m.showLockIcon ? '🔒 ' : '') + (m.text || '') + (m.actionText ? (' [' + m.actionText + ']') : '');
      badges.push('<span class="ai-badge is-neutral">Hệ thống</span>');
    } else {
      roleText = m.senderId === 'me' ? 'Tôi' : (entry.senderName || 'Đối phương');
      if (m.type === 'text') {
        content = m.text || '';
      } else if (m.type === 'voice') {
        content = 'Tin nhắn thoại';
        badges.push('<span class="ai-badge is-teal">Thoại ' + escapeHtml(m.duration || '0:12') + '</span>');
      } else if (m.type === 'call') {
        var cKind = m.callType === 'video' ? 'Gọi video' : 'Gọi thoại';
        var cSt = m.callStatus === 'missed' ? 'Gọi nhỡ' : (m.callStatus === 'cancelled' ? 'Đã hủy' : (m.durationText || 'Đã kết thúc'));
        content = cKind + (m.durationText ? (' · ' + m.durationText) : '');
        badges.push('<span class="ai-badge ' + (m.callStatus === 'missed' ? 'is-red' : 'is-blue') + '">' + escapeHtml(cSt) + '</span>');
      } else if (m.type === 'unsent') {
        content = m.customText || 'Đã thu hồi một tin nhắn';
        badges.push('<span class="ai-badge is-neutral">Thu hồi</span>');
      } else if (m.type === 'sticker') {
        content = 'Sticker (' + (m.src || '') + ')';
        badges.push('<span class="ai-badge is-purple">Sticker</span>');
      }

      if (m.replyTo) {
        if (m.replyTo.mode === 'note') {
          badges.push('<span class="ai-badge is-blue">↩ Ghi chú</span>');
        } else if (m.replyTo.mode === 'story') {
          badges.push('<span class="ai-badge is-blue">↩ Story</span>');
        } else {
          badges.push('<span class="ai-badge is-blue">↩ Trả lời</span>');
        }
      }
      if (m.isForwarded) {
        badges.push('<span class="ai-badge is-purple">↪ Chuyển tiếp</span>');
      }
      if (m.reaction) {
        badges.push('<span class="ai-badge is-warm">' + escapeHtml(m.reaction) + '</span>');
      }
      if (Array.isArray(m.seenBy) && m.seenBy.length > 0) {
        badges.push('<span class="ai-badge is-green">Đã xem' + (m.seenBy.length > 1 ? ' (' + m.seenBy.length + ')' : '') + '</span>');
      }
    }

    var replySnippet = m.replyTo
      ? '<div class="ai-card-reply-sub">↩ ' + escapeHtml(m.replyTo.label || 'Trả lời') + ': ' + escapeHtml((m.replyTo.text || '').slice(0, 70)) + '</div>'
      : '';

    var roleClass = m.type === 'timestamp' || m.type === 'unread_divider' || m.type === 'system_notice'
      ? 'is-meta'
      : (m.senderId === 'me' ? 'is-me' : 'is-other');

    return (
      '<label class="ai-preview-card ' + roleClass + (entry.selected ? '' : ' is-unchecked') + '">' +
        '<input type="checkbox" class="ai-preview-chk" data-ai-item-idx="' + index + '"' + (entry.selected ? ' checked' : '') + '>' +
        '<div class="ai-preview-card-main">' +
          '<div class="ai-preview-card-head">' +
            '<span class="ai-preview-idx">[#' + (index + 1) + ']</span>' +
            '<strong class="ai-preview-role">' + escapeHtml(roleText) + '</strong>' +
            '<span class="ai-preview-badges">' + badges.join('') + '</span>' +
          '</div>' +
          replySnippet +
          '<div class="ai-preview-text">' + escapeHtml(content) + '</div>' +
        '</div>' +
      '</label>'
    );
  }

  function renderPreviewArea() {
    var summaryEl = document.getElementById('ai-preview-summary');
    var listEl = document.getElementById('ai-preview-list');
    var btnAppend = document.getElementById('btn-ai-apply-append');
    var btnReplace = document.getElementById('btn-ai-apply-replace');
    var btnSelectAll = document.getElementById('btn-ai-toggle-all');

    if (!currentPreview || !Array.isArray(currentPreview.items) || currentPreview.items.length === 0) {
      if (summaryEl) {
        summaryEl.innerHTML = 'Chưa có kịch bản xem trước. Hãy bấm <strong>Tạo kịch bản bằng AI</strong> hoặc dán JSON vào mục <strong>Raw JSON</strong> rồi bấm <strong>Kiểm tra &amp; Xem trước</strong>.';
      }
      if (listEl) {
        listEl.innerHTML = '<div class="ai-preview-empty">Danh sách xem trước sẽ hiển thị tại đây để bạn kiểm duyệt trước khi áp dụng.</div>';
      }
      if (btnAppend) btnAppend.disabled = true;
      if (btnReplace) btnReplace.disabled = true;
      if (btnSelectAll) btnSelectAll.classList.add('is-hidden');
      return;
    }

    var items = currentPreview.items;
    var selectedCount = items.filter(function (it) { return it.selected; }).length;
    var metaBits = [];
    metaBits.push('<strong>' + selectedCount + '/' + items.length + ' tin được chọn</strong>');

    if (currentPreview.suggestedTitle) {
      metaBits.push('Tên gợi ý: <em>' + escapeHtml(currentPreview.suggestedTitle) + '</em>');
    }
    if (currentPreview.deliveryStatus && currentPreview.deliveryStatus !== 'none') {
      var deliveryMap = {
        sending: 'Đang gửi',
        sent: 'Đã gửi',
        delivered: 'Đã chuyển',
        failed: 'Không thể gửi'
      };
      metaBits.push('Trạng thái cuối: <strong>' + escapeHtml(deliveryMap[currentPreview.deliveryStatus] || currentPreview.deliveryStatus) + '</strong>');
    }

    var warnLine = '';
    if (currentPreview.normalizedCount > 0) {
      var detailTitle = (currentPreview.warnings || []).slice(0, 6).join(' • ');
      warnLine =
        '<div class="ai-preview-warn" title="' + escapeHtml(detailTitle) + '">' +
          'Đã chuẩn hóa / bỏ qua ' + currentPreview.normalizedCount + ' trường không hợp lệ.' +
        '</div>';
    }

    if (summaryEl) {
      summaryEl.innerHTML = '<div>' + metaBits.join(' · ') + '</div>' + warnLine;
    }

    if (listEl) {
      listEl.innerHTML = items.map(buildPreviewItemDisplay).join('');
    }

    if (btnAppend) btnAppend.disabled = selectedCount === 0;
    if (btnReplace) btnReplace.disabled = selectedCount === 0;
    if (btnSelectAll) {
      btnSelectAll.classList.remove('is-hidden');
      btnSelectAll.textContent = selectedCount === items.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
    }
  }

  /* ------------------------------------------------------------------------
     6. ÁP DỤNG KỊCH BẢN ĐÃ KIỂM DUYỆT VÀO ChatSim.store
     ------------------------------------------------------------------------ */

  function applyNormalizedPreview(mode) {
    if (!currentPreview || !Array.isArray(currentPreview.items)) return;
    var store = window.ChatSim && window.ChatSim.store;
    if (!store) return;

    var selectedEntries = currentPreview.items.filter(function (it) { return it.selected; });
    if (selectedEntries.length === 0) {
      notifyToast('Vui lòng chọn ít nhất 1 tin nhắn để áp dụng');
      return;
    }

    var state = store.get();
    if (mode === 'replace' && Array.isArray(state.messages) && state.messages.length > 0) {
      var ok = window.confirm(
        'Đoạn chat hiện tại đang có ' + state.messages.length + ' tin nhắn. Bạn có chắc muốn thay thế toàn bộ bằng ' + selectedEntries.length + ' tin nhắn AI vừa tạo không?'
      );
      if (!ok) return;
    }

    var cfg = readFormConfig();
    var isGroup = state.header.chatType === 'group';
    var idRemap = {};

    // 1. Tùy chọn cập nhật tên đối phương / nhóm & thành viên mới
    if (cfg.updateNames) {
      if (currentPreview.suggestedTitle) {
        store.setHeaderName(currentPreview.suggestedTitle);
        if (!isGroup && state.participants[0]) {
          store.updateParticipantName(state.participants[0].id, currentPreview.suggestedTitle);
        }
      }
      if (isGroup && Array.isArray(currentPreview.pendingNewMembers) && currentPreview.pendingNewMembers.length > 0) {
        currentPreview.pendingNewMembers.forEach(function (pm) {
          var existing = store.get().participants.find(function (p) {
            return normalizeKeyText(p.name) === normalizeKeyText(pm.name);
          });
          if (existing) {
            idRemap[pm.id] = existing.id;
          } else {
            var added = store.addParticipant(pm.name);
            if (added) {
              idRemap[pm.id] = added.id;
            }
          }
        });
      }
    }

    // 2. Tạo danh sách tin nhắn chuẩn hóa cuối cùng (remap virtual member id nếu có)
    var firstOther = store.get().participants[0] ? store.get().participants[0].id : 'other_1';
    var stats = { total: 0, replies: 0, reactions: 0, specials: 0 };

    var finalMsgs = selectedEntries.map(function (entry) {
      var copy = JSON.parse(JSON.stringify(entry.msg));
      if (copy.senderId && copy.senderId !== 'me') {
        if (idRemap[copy.senderId]) {
          copy.senderId = idRemap[copy.senderId];
        } else if (copy.senderId.indexOf('ai_member_') === 0) {
          copy.senderId = firstOther;
        }
      }
      if (Array.isArray(copy.seenBy) && copy.seenBy.length > 0) {
        copy.seenBy = copy.seenBy.map(function (sid) {
          if (idRemap[sid]) return idRemap[sid];
          if (sid.indexOf('ai_member_') === 0) return firstOther;
          return sid;
        });
      }

      stats.total++;
      if (copy.replyTo) stats.replies++;
      if (copy.reaction) stats.reactions++;
      if (copy.type === 'voice' || copy.type === 'call' || copy.type === 'unsent' || copy.type === 'sticker') {
        stats.specials++;
      }
      return copy;
    });

    // 3. Cập nhật trạng thái giao hàng trước khi chèn tin để sự kiện cuối là messages:add / messages:replace
    if (currentPreview.deliveryStatus) {
      store.setDeliveryStatus(currentPreview.deliveryStatus);
    }

    var appliedCount = 0;
    if (mode === 'replace') {
      appliedCount = store.replaceAllMessages(finalMsgs);
    } else {
      appliedCount = store.appendMessages(finalMsgs);
    }

    // 4. Đóng modal, đảm bảo render + updateGradientBubbles + cuộn xuống đáy khung chat
    if (uiCallbacks.closeModal) {
      uiCallbacks.closeModal('script-import-modal');
    } else {
      var modalEl = document.getElementById('script-import-modal');
      if (modalEl) modalEl.classList.add('is-hidden');
    }

    requestAnimationFrame(function () {
      var chatEl = document.getElementById('chat-messages');
      if (chatEl && store.get().device.scrollMode !== 'auto') {
        chatEl.scrollTop = chatEl.scrollHeight;
      }
      if (window.ChatSim.render && typeof window.ChatSim.render.syncScrollSliderFromChat === 'function') {
        window.ChatSim.render.syncScrollSliderFromChat();
      }
      if (window.ChatSim.themes && typeof window.ChatSim.themes.updateGradientBubbles === 'function') {
        window.ChatSim.themes.updateGradientBubbles();
      }
    });

    // 5. Toast thống kê ngắn
    var details = [];
    if (stats.replies > 0) details.push(stats.replies + ' trả lời');
    if (stats.reactions > 0) details.push(stats.reactions + ' cảm xúc');
    if (stats.specials > 0) details.push(stats.specials + ' tin đặc biệt');
    var detailText = details.length > 0 ? (' (' + details.join(', ') + ')') : '';
    var actionLabel = mode === 'replace' ? 'Đã thay thế đoạn chat bằng ' : 'Đã nối thêm ';
    notifyToast(actionLabel + appliedCount + ' tin nhắn AI' + detailText);
  }

  /* ------------------------------------------------------------------------
     7. CÁC HÀNH ĐỘNG NGƯỜI DÙNG (TẠO, HỦY, COPY PROMPT, PARSE RAW JSON)
     ------------------------------------------------------------------------ */

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopyText(text);
      });
    }
    return Promise.resolve(fallbackCopyText(text));
  }

  function fallbackCopyText(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (!ok) {
      throw new Error('Trình duyệt không cho phép sao chép tự động.');
    }
    return true;
  }

  function handleCopyPrompt() {
    var store = window.ChatSim && window.ChatSim.store;
    if (!store) return;
    var cfg = readFormConfig();
    var prompts = buildPrompts(store.get(), cfg);

    copyTextToClipboard(prompts.combinedPrompt)
      .then(function () {
        setGenFeedback(
          'Đã sao chép Prompt đầy đủ vào Clipboard! Bạn có thể dán vào Gemini/ChatGPT web, sau đó dán JSON trả về vào mục "Raw JSON" bên dưới rồi bấm "Kiểm tra & Xem trước".',
          'success'
        );
        notifyToast('Đã sao chép Prompt kịch bản AI');
      })
      .catch(function (err) {
        setGenFeedback((err && err.message) || 'Không thể sao chép Prompt.', 'error');
      });
  }

  function handleGenerateWithAi() {
    if (isGenerating) return;
    var store = window.ChatSim && window.ChatSim.store;
    if (!store) return;

    var cfg = readFormConfig();
    var prompts = buildPrompts(store.get(), cfg);

    activeAbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    setGeneratingUI(true, 'Đang tạo kịch bản...');
    setGenFeedback('Đang gửi yêu cầu tới AI...', 'info');

    requestAiGeneration(
      prompts,
      activeAbortController ? activeAbortController.signal : undefined,
      function onRetryStatus(httpStatus, retryNum, maxRetries) {
        var retryText = 'Máy chủ đang bận (' + httpStatus + '), tự thử lại ' + retryNum + '/' + maxRetries + '...';
        setGeneratingUI(true, 'Đang thử lại ' + retryNum + '/' + maxRetries + '...');
        setGenFeedback(retryText, 'info');
      }
    )
      .then(function (result) {
        var rawArea = document.getElementById('ai-raw-json-input');
        if (rawArea) {
          rawArea.value = result.rawText;
        }

        var normalized = normalizeAiPayload(result.rawText, store.get(), {
          enforceFeatures: true,
          features: cfg.features,
          updateNames: cfg.updateNames
        });

        if (!normalized.ok) {
          currentPreview = null;
          renderPreviewArea();
          switchPreviewMode('raw');
          setGenFeedback(normalized.error, 'error');
          return;
        }

        // Định dạng đẹp JSON trong ô Raw
        if (rawArea) {
          var extracted = extractJsonFromText(result.rawText);
          if (extracted.ok) {
            try {
              rawArea.value = JSON.stringify(extracted.data, null, 2);
            } catch (e) {
              // giữ nguyên rawText
            }
          }
        }

        currentPreview = normalized;
        switchPreviewMode('cards');
        renderPreviewArea();
        setGenFeedback(
          'Đã tạo xong ' + normalized.items.length + ' tin nhắn!' +
          (normalized.normalizedCount > 0 ? (' (Đã tự chuẩn hóa ' + normalized.normalizedCount + ' trường.)') : '') +
          ' Hãy kiểm duyệt bên dưới rồi bấm Nối thêm hoặc Thay thế.',
          'success'
        );
      })
      .catch(function (err) {
        var rawArea = document.getElementById('ai-raw-json-input');
        if (err && err.rawText && rawArea) {
          rawArea.value = err.rawText;
        }
        var msg = (err && err.message) ? err.message : 'Có lỗi xảy ra khi gọi AI.';
        setGenFeedback(msg, err && msg.indexOf('Đã hủy') === 0 ? 'info' : 'error');
      })
      .finally(function () {
        activeAbortController = null;
        setGeneratingUI(false);
      });
  }

  function handleCancelGeneration() {
    if (activeAbortController) {
      try {
        activeAbortController.abort();
      } catch (e) {
        // Bỏ qua
      }
      activeAbortController = null;
    }
    setGeneratingUI(false);
  }

  function handleParseRawJson() {
    var store = window.ChatSim && window.ChatSim.store;
    var rawArea = document.getElementById('ai-raw-json-input');
    if (!store || !rawArea) return;

    var rawVal = rawArea.value;
    if (!rawVal.trim()) {
      setGenFeedback('Ô Raw JSON đang trống. Hãy dán JSON kết quả từ AI vào đây trước.', 'error');
      return;
    }

    var cfg = readFormConfig();
    var normalized = normalizeAiPayload(rawVal, store.get(), {
      enforceFeatures: false,
      updateNames: cfg.updateNames
    });

    if (!normalized.ok) {
      setGenFeedback(normalized.error, 'error');
      return;
    }

    var extracted = extractJsonFromText(rawVal);
    if (extracted.ok) {
      try {
        rawArea.value = JSON.stringify(extracted.data, null, 2);
      } catch (e) {
        // giữ nguyên
      }
    }

    currentPreview = normalized;
    switchPreviewMode('cards');
    renderPreviewArea();
    setGenFeedback(
      'Kiểm tra JSON thành công: ' + normalized.items.length + ' tin nhắn sẵn sàng áp dụng' +
      (normalized.normalizedCount > 0 ? (' (đã chuẩn hóa / bỏ qua ' + normalized.normalizedCount + ' trường không hợp lệ).') : '.'),
      'success'
    );
  }

  /* ------------------------------------------------------------------------
     8. GẮN SỰ KIỆN DOM & API CÔNG KHAI window.ChatSim.aiGen
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // 1. Chuyển 2 tab trong Modal "Nhập nhanh kịch bản"
    document.querySelectorAll('#script-modal-tabs [data-script-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchModalTab(btn.getAttribute('data-script-tab'));
      });
    });

    // 2. Chọn Provider (Gemini / OpenAI-Compatible)
    function activateProfile(nextProvider, nextPreset) {
      syncActiveToProfile();
      settings.provider = nextProvider === 'openai_compat' ? 'openai_compat' : 'gemini';
      if (settings.provider === 'openai_compat' && nextPreset && OPENAI_PRESETS[nextPreset]) {
        settings.openaiPreset = nextPreset;
      }

      var targetKey = getActiveProfileKey();
      var prof = ensureProfile(targetKey);

      if (settings.provider === 'gemini') {
        settings.model = prof.model || DEFAULT_GEMINI_MODEL;
        var gGroups = getModelGroupsForProvider('gemini');
        isCustomModelMode = gGroups.all.indexOf(cleanModelName(settings.model)) === -1;
      } else {
        var presetObj = OPENAI_PRESETS[settings.openaiPreset] || OPENAI_PRESETS.custom;
        if (settings.openaiPreset !== 'custom') {
          settings.baseUrl = presetObj.baseUrl;
          prof.baseUrl = presetObj.baseUrl;
        } else {
          settings.baseUrl = cleanBaseUrl(prof.baseUrl || DEFAULT_OPENAI_BASE);
        }
        var defaultPresetModel = (presetObj.recommendedModels && presetObj.recommendedModels[0]) || '';
        settings.model = prof.model || defaultPresetModel;
        prof.model = settings.model;

        var oGroups = getModelGroupsForProvider('openai_compat');
        isCustomModelMode = oGroups.all.length === 0 || oGroups.all.indexOf(cleanModelName(settings.model)) === -1;
      }

      persistSettings();
      syncConnectionInputs();
      setConnStatus('', '');
    }

    document.querySelectorAll('#ai-provider-switch [data-ai-provider]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextProv = btn.getAttribute('data-ai-provider');
        if (nextProv !== 'gemini' && nextProv !== 'openai_compat') return;
        if (nextProv === settings.provider) return;
        activateProfile(nextProv, settings.openaiPreset);
      });
    });

    // 2B. Preset nhanh cho OpenAI-Compatible
    document.querySelectorAll('#ai-openai-presets [data-ai-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var presetId = btn.getAttribute('data-ai-preset');
        if (!OPENAI_PRESETS[presetId]) return;
        activateProfile('openai_compat', presetId);
        if (presetId === 'custom') {
          var baseEl = document.getElementById('ai-baseurl-input');
          if (baseEl) {
            baseEl.focus();
            baseEl.select();
          }
        }
      });
    });

    // 3. Base URL, OpenRouter filter, API Key, Model Select / Custom Input, Remember Key
    var baseIn = document.getElementById('ai-baseurl-input');
    if (baseIn) {
      baseIn.addEventListener('input', function () {
        settings.baseUrl = cleanBaseUrl(baseIn.value);
        ensureProfile(getActiveProfileKey()).baseUrl = settings.baseUrl;
        var paidWrap = document.getElementById('ai-openrouter-paid-wrap');
        if (paidWrap) {
          var showOr = settings.provider === 'openai_compat' &&
            (settings.openaiPreset === 'openrouter' || isOpenRouterBaseUrl(settings.baseUrl));
          paidWrap.classList.toggle('is-hidden', !showOr);
        }
        persistSettings();
        updateConnectionBadgeAndDetails(false);
      });
    }

    var paidChk = document.getElementById('ai-openrouter-show-paid');
    if (paidChk) {
      paidChk.addEventListener('change', function () {
        settings.openRouterShowPaid = Boolean(paidChk.checked);
        persistSettings();
        var groups = getModelGroupsForProvider('openai_compat');
        var curModel = cleanModelName(settings.model);
        if (curModel && groups.all.indexOf(curModel) !== -1) {
          isCustomModelMode = false;
        }
        refreshModelSelect();
        var cached = loadedModelsCache[getActiveProfileKey()];
        if (cached && cached.baseUrl === cleanBaseUrl(settings.baseUrl) && Array.isArray(cached.rawNames) && cached.rawNames.length > 0) {
          var hiddenCount = Math.max(0, cached.rawNames.length - groups.all.length);
          setConnStatus(
            settings.openRouterShowPaid
              ? ('Đang hiển thị toàn bộ ' + groups.all.length + ' model OpenRouter (bao gồm trả phí).')
              : ('Đang lọc giữ ' + groups.all.length + ' model miễn phí (đã ẩn ' + hiddenCount + ' model trả phí).'),
            'info'
          );
        }
      });
    }

    var keyIn = document.getElementById('ai-apikey-input');
    if (keyIn) {
      keyIn.addEventListener('input', function () {
        setApiKey(keyIn.value);
        persistSettings();
        updateConnectionBadgeAndDetails(false);
      });
    }

    var toggleVisBtn = document.getElementById('ai-toggle-key-vis');
    if (toggleVisBtn && keyIn) {
      toggleVisBtn.addEventListener('click', function () {
        var showing = keyIn.type === 'text';
        keyIn.type = showing ? 'password' : 'text';
        toggleVisBtn.setAttribute('aria-pressed', showing ? 'false' : 'true');
        toggleVisBtn.setAttribute('title', showing ? 'Hiện API Key' : 'Ẩn API Key');
        toggleVisBtn.classList.toggle('is-showing', !showing);
      });
    }

    var modelSel = document.getElementById('ai-model-select');
    var modelCustomIn = document.getElementById('ai-model-custom-input');
    if (modelSel) {
      modelSel.addEventListener('change', function () {
        var picked = modelSel.value;
        if (picked === CUSTOM_MODEL_VALUE) {
          isCustomModelMode = true;
          if (modelCustomIn) {
            modelCustomIn.classList.remove('is-hidden');
            modelCustomIn.value = cleanModelName(settings.model) || '';
            modelCustomIn.focus();
            modelCustomIn.select();
          }
        } else {
          isCustomModelMode = false;
          settings.model = cleanModelName(picked);
          if (modelCustomIn) {
            modelCustomIn.classList.add('is-hidden');
            modelCustomIn.value = '';
          }
          persistSettings();
        }
        updateConnectionBadgeAndDetails(false);
      });
    }

    if (modelCustomIn) {
      modelCustomIn.addEventListener('input', function () {
        isCustomModelMode = true;
        settings.model = cleanModelName(modelCustomIn.value);
        persistSettings();
        updateConnectionBadgeAndDetails(false);
      });
    }

    var remChk = document.getElementById('ai-remember-key');
    if (remChk) {
      remChk.addEventListener('change', function () {
        settings.rememberKey = remChk.checked;
        persistSettings();
        notifyToast(
          remChk.checked
            ? 'Đã bật lưu API Key trên trình duyệt này'
            : 'Đã gỡ API Key khỏi trình duyệt (chỉ giữ tạm trong phiên này)'
        );
      });
    }

    var btnClearCfg = document.getElementById('btn-ai-clear-config');
    if (btnClearCfg) {
      btnClearCfg.addEventListener('click', function () {
        clearSavedSettings();
        if (keyIn) keyIn.value = '';
        if (modelCustomIn) {
          modelCustomIn.value = '';
          modelCustomIn.classList.add('is-hidden');
        }
        if (baseIn) baseIn.value = DEFAULT_OPENAI_BASE;
        syncConnectionInputs();
        updateConnectionBadgeAndDetails(true);
        setConnStatus('Đã xóa toàn bộ cấu hình AI đã lưu trên trình duyệt.', 'info');
        notifyToast('Đã xóa cấu hình AI lưu cục bộ');
      });
    }

    // 4. Tải danh sách model & Kiểm tra kết nối
    var btnLoadModels = document.getElementById('btn-ai-load-models');
    if (btnLoadModels) {
      btnLoadModels.addEventListener('click', function () {
        if (isLoadingModels) return;
        isLoadingModels = true;
        btnLoadModels.disabled = true;
        setConnStatus('Đang tải danh sách model...', 'info');
        fetchAvailableModels()
          .then(function (organized) {
            var allModels = organized && Array.isArray(organized.all) ? organized.all : [];
            if (allModels.length === 0) {
              refreshModelSelect();
              setConnStatus('Kết nối được nhưng API không trả về model văn bản nào phù hợp.', 'error');
              return;
            }

            var curModel = cleanModelName(settings.model);
            var firstPreferred = (organized.recommended && organized.recommended[0]) || allModels[0];

            if (settings.provider === 'gemini') {
              // Nếu model hiện tại trống hoặc nằm trong danh sách bị lọc bỏ (vd -tts, -image, gemma) -> chuyển sang khuyên dùng đầu tiên
              if (!curModel || isExcludedGeminiModel(curModel)) {
                settings.model = firstPreferred;
                isCustomModelMode = false;
                persistSettings();
              } else if (allModels.indexOf(curModel) !== -1) {
                isCustomModelMode = false;
              } else {
                // Model văn bản hợp lệ nhưng không có trong danh sách trả về -> giữ ở __custom__
                isCustomModelMode = true;
              }
              refreshModelSelect();
              updateConnectionBadgeAndDetails(false);
              setConnStatus(
                'Đã tải ' + allModels.length + ' model văn bản (đã lọc bỏ TTS/Ảnh/Embedding) — bấm ô Tên Model để đổi',
                'success'
              );
            } else {
              if (!curModel) {
                settings.model = firstPreferred;
                isCustomModelMode = false;
                persistSettings();
              } else if (allModels.indexOf(curModel) !== -1) {
                isCustomModelMode = false;
              } else {
                isCustomModelMode = true;
              }
              refreshModelSelect();
              updateConnectionBadgeAndDetails(false);
              if (organized.isOpenRouter && !settings.openRouterShowPaid) {
                setConnStatus(
                  'Đã tải ' + allModels.length + ' model miễn phí (đã ẩn ' + (organized.filteredOutPaid || 0) + ' model trả phí) — bấm ô Tên Model để đổi',
                  'success'
                );
              } else {
                setConnStatus(
                  'Đã tải ' + allModels.length + ' model — bấm ô Tên Model để đổi',
                  'success'
                );
              }
            }
          })
          .catch(function (err) {
            setConnStatus((err && err.message) || 'Không tải được danh sách model.', 'error');
          })
          .finally(function () {
            isLoadingModels = false;
            btnLoadModels.disabled = false;
          });
      });
    }

    var btnTestConn = document.getElementById('btn-ai-test-conn');
    if (btnTestConn) {
      btnTestConn.addEventListener('click', function () {
        if (isTestingConn) return;
        isTestingConn = true;
        btnTestConn.disabled = true;
        setConnStatus('Đang kiểm tra kết nối...', 'info');
        testApiConnection()
          .then(function (okMsg) {
            setConnStatus(okMsg, 'success');
            updateConnectionBadgeAndDetails(false);
          })
          .catch(function (err) {
            setConnStatus((err && err.message) || 'Kiểm tra kết nối thất bại.', 'error');
          })
          .finally(function () {
            isTestingConn = false;
            btnTestConn.disabled = false;
          });
      });
    }

    // 5. 4 chip điền nhanh ý tưởng
    document.querySelectorAll('#ai-idea-chips [data-ai-idea]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var preset = IDEA_PRESETS[chip.getAttribute('data-ai-idea')];
        if (!preset) return;
        var storyIn = document.getElementById('ai-story-input');
        var pronSel = document.getElementById('ai-pronouns');
        var toneSel = document.getElementById('ai-tone');
        var countSel = document.getElementById('ai-msg-count');
        if (storyIn) storyIn.value = preset.story;
        if (pronSel) pronSel.value = preset.pronouns;
        if (toneSel) toneSel.value = preset.tone;
        if (countSel) countSel.value = String(preset.count);

        document.querySelectorAll('#ai-idea-chips [data-ai-idea]').forEach(function (c) {
          c.classList.toggle('is-active', c === chip);
        });
      });
    });

    // 6. Hành động Tạo / Hủy / Copy Prompt
    var btnGen = document.getElementById('btn-ai-generate');
    if (btnGen) btnGen.addEventListener('click', handleGenerateWithAi);

    var btnCancel = document.getElementById('btn-ai-cancel');
    if (btnCancel) btnCancel.addEventListener('click', handleCancelGeneration);

    var btnCopyPrompt = document.getElementById('btn-ai-copy-prompt');
    if (btnCopyPrompt) btnCopyPrompt.addEventListener('click', handleCopyPrompt);

    // 7. Chuyển góc nhìn Xem trước / Raw JSON & kiểm tra Raw JSON
    document.querySelectorAll('#ai-preview-view-switch [data-ai-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchPreviewMode(btn.getAttribute('data-ai-view'));
      });
    });

    var btnParseRaw = document.getElementById('btn-ai-parse-raw');
    if (btnParseRaw) btnParseRaw.addEventListener('click', handleParseRawJson);

    var previewList = document.getElementById('ai-preview-list');
    if (previewList) {
      previewList.addEventListener('change', function (e) {
        var idxAttr = e.target.getAttribute('data-ai-item-idx');
        if (idxAttr == null || !currentPreview || !currentPreview.items) return;
        var idx = Number(idxAttr);
        if (currentPreview.items[idx]) {
          currentPreview.items[idx].selected = Boolean(e.target.checked);
          renderPreviewArea();
        }
      });
    }

    var btnToggleAll = document.getElementById('btn-ai-toggle-all');
    if (btnToggleAll) {
      btnToggleAll.addEventListener('click', function () {
        if (!currentPreview || !currentPreview.items) return;
        var allSelected = currentPreview.items.every(function (it) { return it.selected; });
        currentPreview.items.forEach(function (it) { it.selected = !allSelected; });
        renderPreviewArea();
      });
    }

    // 8. Áp dụng vào hội thoại (Nối thêm / Thay thế)
    var btnApplyAppend = document.getElementById('btn-ai-apply-append');
    if (btnApplyAppend) {
      btnApplyAppend.addEventListener('click', function () {
        applyNormalizedPreview('append');
      });
    }

    var btnApplyReplace = document.getElementById('btn-ai-apply-replace');
    if (btnApplyReplace) {
      btnApplyReplace.addEventListener('click', function () {
        applyNormalizedPreview('replace');
      });
    }
  }

  function init(callbacks) {
    if (callbacks && typeof callbacks === 'object') {
      if (typeof callbacks.closeModal === 'function') uiCallbacks.closeModal = callbacks.closeModal;
      if (typeof callbacks.showToast === 'function') uiCallbacks.showToast = callbacks.showToast;
    }
    bindEvents();
    syncConnectionInputs();
    syncContextAndRolesUI();
    switchModalTab('text');
    switchPreviewMode('cards');
    renderPreviewArea();
  }

  function onModalOpen(preferredTab) {
    syncContextAndRolesUI();
    syncConnectionInputs();
    if (preferredTab === 'ai' || preferredTab === 'text') {
      switchModalTab(preferredTab);
    } else if (activeModalTab === 'ai') {
      updateConnectionBadgeAndDetails(true);
      renderPreviewArea();
    }
  }

  function onModalClose() {
    if (isGenerating) {
      handleCancelGeneration();
    }
  }

  window.ChatSim.aiGen = {
    init: init,
    onModalOpen: onModalOpen,
    onModalClose: onModalClose,
    switchModalTab: switchModalTab,
    buildPrompts: buildPrompts,
    extractJsonFromText: extractJsonFromText,
    normalizeAiPayload: normalizeAiPayload,
    getSettingsPublic: function () {
      return {
        provider: settings.provider,
        openaiPreset: settings.openaiPreset,
        baseUrl: settings.baseUrl,
        model: settings.model,
        rememberKey: settings.rememberKey,
        openRouterShowPaid: settings.openRouterShowPaid,
        hasApiKey: Boolean(getApiKey())
      };
    }
  };
})();
