'use strict';

/**
 * 店小二預約通｜前端執行設定
 * 示範站固定使用 demo 模式。網址參數不能改 apiBase、mode、liffId。
 */
(function () {
  var baseConfig = {
    API_MODE: 'demo',
    API_BASE_URL: '',
    LIFF_ID: ''
  };
  window.APP_CONFIG = Object.freeze(Object.assign({}, baseConfig));
})();
