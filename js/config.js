'use strict';

/**
 * 店小二預約通｜前端執行設定
 * - 靜態部署（例如 GitHub Pages）預設使用 demo 模式，開箱即用免後端。
 * - 若要串接 Node.js/Express 後端，可修改 API_MODE 為 'api'，
 *   或直接在網址加上 ?mode=api 進行測試。
 * - 若要啟用 LINE LIFF 官方登入與訊息推播，請填入您的 LIFF_ID。
 */
(function () {
  var params = new URLSearchParams(window.location.search || '');
  var queryMode = params.get('mode');
  var queryApiBase = params.get('apiBase');
  var queryLiffId = params.get('liffId');

  var defaultApiBase =
    window.location.protocol === 'http:' || window.location.protocol === 'https:'
      ? window.location.origin
      : 'http://localhost:3000';

  var baseConfig = {
    API_MODE: 'demo', // 'demo' | 'api'
    API_BASE_URL: defaultApiBase,
    LIFF_ID: '' // 例如：'2006123456-AbCdEfGh'
  };

  if (queryMode === 'api' || queryMode === 'demo') {
    baseConfig.API_MODE = queryMode;
  }
  if (queryApiBase) {
    baseConfig.API_BASE_URL = queryApiBase.replace(/\/+$/, '');
  }
  if (queryLiffId) {
    baseConfig.LIFF_ID = queryLiffId.trim();
  }

  window.APP_CONFIG = Object.assign({}, baseConfig, window.APP_CONFIG_OVERRIDE || {});
})();
