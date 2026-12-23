/* ==========================================================================
   APP.JS — Điểm khởi chạy (Bootstrap) của Chat Simulator
   Quy trình Pha 5: nạp IndexedDB -> nếu trống nạp Demo 1 -> render -> tự lưu
   ========================================================================== */

(function () {
  'use strict';

  var NON_PERSIST_REASONS = {
    'init': true,
    'ui:tab': true,
    'ui:mobile': true,
    'ui:sender': true,
    'ui:avatarSlot': true,
    'ui:composerType': true,
    'ui:stickerPack': true,
    'ui:draftImages': true,
    'ui:draftSticker': true,
    'ui:voiceSeed': true,
    'ui:draftReply': true,
    'ui:msgPanel': true,
    'ui:select': true,
    'ui:export': true,
    'device:zoom': true
  };

  document.addEventListener('DOMContentLoaded', function () {
    var ChatSim = window.ChatSim;
    if (!ChatSim || !ChatSim.store || !ChatSim.render || !ChatSim.controls) {
      console.error('[ChatSim] Thiếu module cốt lõi khi khởi chạy.');
      return;
    }

    var store = ChatSim.store;
    var dbApi = ChatSim.db;
    var demosApi = ChatSim.demos;

    function finishBootstrap(loadedData) {
      var savedState = loadedData && loadedData.state ? loadedData.state : null;
      var savedThemes = loadedData && Array.isArray(loadedData.customThemes) ? loadedData.customThemes : [];

      if (savedThemes.length > 0) {
        store.setCustomThemes(savedThemes);
      }

      if (savedState) {
        store.hydrateState(savedState, savedThemes, null);
      } else if (demosApi && typeof demosApi.getDemoState === 'function') {
        store.hydrateState(demosApi.getDemoState('iphone_light'), savedThemes, null);
      }

      ChatSim.controls.init();

      store.subscribe(function (state, uiState, reason) {
        ChatSim.render.renderAll(state, uiState, reason);
        ChatSim.controls.syncUI(state, uiState, reason);

        if (dbApi) {
          if (reason === 'theme:customSave' || reason === 'theme:customDelete') {
            dbApi.saveCustomThemes(uiState.customThemes);
          }
          if (!NON_PERSIST_REASONS[reason]) {
            dbApi.scheduleSaveState(state);
          }
        }
      });

      // Kết xuất lần đầu
      store.notify('init');
    }

    if (dbApi && typeof dbApi.loadAll === 'function') {
      dbApi.loadAll()
        .then(finishBootstrap)
        .catch(function (err) {
          console.warn('[ChatSim] Không thể đọc dữ liệu đã lưu, nạp mẫu mặc định:', err);
          finishBootstrap({ state: null, customThemes: [] });
        });
    } else {
      finishBootstrap({ state: null, customThemes: [] });
    }
  });
})();
