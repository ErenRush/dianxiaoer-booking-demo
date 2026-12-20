'use strict';

/**
 * 店小二預約通｜LINE LIFF 整合橋接層
 * - 未設定 LIFF_ID、離線、SDK 載入失敗或不在 LINE App 內時，
 *   皆會無縫降級為「示範模式」，不會產生任何 console error。
 * - 啟用 LIFF_ID 後會自動動態載入官方 SDK，支援取得顧客 LINE 名稱／頭像／userId
 *   與呼叫 liff.sendMessages() 回傳預約 Flex Message 卡片。
 */
(function () {
  var LIFF_SDK_URL = 'https://static.line-scdn.net/liff/edge/2/sdk.js';

  var state = {
    status: 'demo', // 'demo' | 'ready' | 'logged_in'
    label: '示範模式',
    inClient: false,
    profile: null,
    initialized: false,
    sdkLoaded: false
  };

  function loadSdkScript() {
    if (window.liff) {
      state.sdkLoaded = true;
      return Promise.resolve(true);
    }
    return new Promise(function (resolve) {
      var script = document.createElement('script');
      script.src = LIFF_SDK_URL;
      script.async = true;
      var timeoutId = setTimeout(function () {
        resolve(false);
      }, 6000);
      script.onload = function () {
        clearTimeout(timeoutId);
        state.sdkLoaded = Boolean(window.liff);
        resolve(state.sdkLoaded);
      };
      script.onerror = function () {
        clearTimeout(timeoutId);
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  function buildReceiptFlex(info) {
    return {
      type: 'flex',
      altText: '【預約成立】' + (info.shopName || '沐光沙龍') + ' ' + info.dateLabel + ' ' + info.startTime,
      contents: {
        type: 'bubble',
        size: 'kilo',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#103D33',
          paddingAll: '16px',
          contents: [
            { type: 'text', text: '預約成立通知', color: '#FDE68A', size: 'xs', weight: 'bold' },
            { type: 'text', text: info.shopName || '沐光沙龍・左營概念店', color: '#FFFFFF', size: 'md', weight: 'bold', margin: 'xs' }
          ]
        },
        body: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          paddingAll: '16px',
          contents: [
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: '預約編號', color: '#7F8F89', size: 'xs', flex: 3 },
                { type: 'text', text: String(info.code || ''), color: '#1B2A26', size: 'xs', weight: 'bold', flex: 5, align: 'end' }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: '服務項目', color: '#7F8F89', size: 'xs', flex: 3 },
                { type: 'text', text: String(info.serviceName || ''), color: '#1B2A26', size: 'xs', weight: 'bold', flex: 5, align: 'end' }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: '服務師傅', color: '#7F8F89', size: 'xs', flex: 3 },
                { type: 'text', text: String(info.stylistName || ''), color: '#1B2A26', size: 'xs', weight: 'bold', flex: 5, align: 'end' }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: '預約時間', color: '#7F8F89', size: 'xs', flex: 3 },
                { type: 'text', text: String(info.dateLabel || '') + ' ' + String(info.startTime || ''), color: '#103D33', size: 'xs', weight: 'bold', flex: 5, align: 'end' }
              ]
            },
            {
              type: 'box',
              layout: 'baseline',
              contents: [
                { type: 'text', text: '預估金額', color: '#7F8F89', size: 'xs', flex: 3 },
                { type: 'text', text: String(info.priceLabel || ''), color: '#B45309', size: 'sm', weight: 'bold', flex: 5, align: 'end' }
              ]
            }
          ]
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#F8F5EE',
          paddingAll: '12px',
          contents: [
            { type: 'text', text: info.address || '高雄市左營區博愛三路 168 號 2 樓', color: '#546660', size: 'xxs', wrap: true, align: 'center' }
          ]
        }
      }
    };
  }

  function init() {
    if (state.initialized) {
      return Promise.resolve(getStatus());
    }
    var cfg = window.APP_CONFIG || {};
    var liffId = (cfg.LIFF_ID || '').trim();

    if (!liffId) {
      state.initialized = true;
      state.status = 'demo';
      state.label = '示範模式';
      return Promise.resolve(getStatus());
    }

    return loadSdkScript()
      .then(function (loaded) {
        if (!loaded || !window.liff) {
          state.initialized = true;
          state.status = 'demo';
          state.label = '示範模式';
          return getStatus();
        }
        return window.liff
          .init({ liffId: liffId })
          .then(function () {
            state.initialized = true;
            state.inClient = Boolean(window.liff.isInClient && window.liff.isInClient());
            if (window.liff.isLoggedIn && window.liff.isLoggedIn()) {
              return window.liff
                .getProfile()
                .then(function (profile) {
                  state.profile = {
                    userId: profile.userId || '',
                    displayName: profile.displayName || '',
                    pictureUrl: profile.pictureUrl || ''
                  };
                  state.status = 'logged_in';
                  state.label = 'LINE 已登入：' + (state.profile.displayName || '顧客');
                  return getStatus();
                })
                .catch(function () {
                  state.status = 'ready';
                  state.label = 'LINE LIFF 就緒';
                  return getStatus();
                });
            }
            state.status = 'ready';
            state.label = 'LINE LIFF 就緒';
            return getStatus();
          })
          .catch(function () {
            // 無縫降級為示範模式，避免任何錯誤訊息干擾體驗
            state.initialized = true;
            state.status = 'demo';
            state.label = '示範模式';
            return getStatus();
          });
      })
      .catch(function () {
        state.initialized = true;
        state.status = 'demo';
        state.label = '示範模式';
        return getStatus();
      });
  }

  function getStatus() {
    return {
      status: state.status,
      label: state.label,
      inClient: state.inClient,
      profile: state.profile ? Object.assign({}, state.profile) : null
    };
  }

  function getProfile() {
    return state.profile ? Object.assign({}, state.profile) : null;
  }

  function sendBookingReceipt(info) {
    if (!state.sdkLoaded || !window.liff || !state.inClient || !window.liff.sendMessages) {
      return Promise.resolve({ ok: false, simulated: true, flex: buildReceiptFlex(info) });
    }
    var flexMsg = buildReceiptFlex(info);
    return window.liff
      .sendMessages([flexMsg])
      .then(function () {
        return { ok: true, simulated: false, flex: flexMsg };
      })
      .catch(function () {
        return { ok: false, simulated: true, flex: flexMsg };
      });
  }

  window.LiffBridge = {
    init: init,
    getStatus: getStatus,
    getProfile: getProfile,
    sendBookingReceipt: sendBookingReceipt,
    buildReceiptFlex: buildReceiptFlex
  };
})();
