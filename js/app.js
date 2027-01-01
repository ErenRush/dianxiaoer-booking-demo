'use strict';

(function () {
  var D = window.SalonDomain;
  var Api = window.ApiClient;
  var Liff = window.LiffBridge;

  var VALID_THEMES = ['rose', 'emerald', 'cream', 'apricot', 'roast'];
  var urlParams = new URLSearchParams(window.location.search);
  // 網址只允許選擇本頁既有的示範店；其他值一律回到預設示範店。
  var DEFAULT_SHOP_NAME = '沐光沙龍・左營概念店';
  var requestedStore = (urlParams.get('store') || '').trim();
  var customStore = requestedStore === DEFAULT_SHOP_NAME ? DEFAULT_SHOP_NAME : '';
  var SHOP_NAME = customStore || DEFAULT_SHOP_NAME;
  var initialTheme = (urlParams.get('theme') || 'rose').toLowerCase();
  if (VALID_THEMES.indexOf(initialTheme) === -1) initialTheme = 'rose';

  function applyBrandTheme(themeName) {
    if (VALID_THEMES.indexOf(themeName) === -1) themeName = 'rose';
    document.documentElement.setAttribute('data-theme', themeName);
    document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-theme') === themeName);
    });
    return themeName;
  }

  function applyStoreBrandDOM() {
    if (!customStore) return;
    document.title = '店小二預約通｜' + SHOP_NAME + ' 互動示範';
    var sub = document.querySelector('.brand-sub');
    if (sub) sub.textContent = SHOP_NAME;
    var liffTitle = document.querySelector('.liff-title');
    if (liffTitle) {
      liffTitle.textContent = SHOP_NAME;
    }
  }
  var SHOP_ADDR = '示範地址';
  var SHOP_PHONE = '示範電話';
  var SERVICE_CATEGORIES = ['全部', '剪髮', '染燙', '護髮', '美甲'];
  var MY_BOOKING_IDS_KEY = 'dianxiaoer_my_booking_ids_v3';
  var LEGACY_MY_BOOKING_IDS_KEY = 'dianxiaoer_my_booking_ids_v2';
  var DEMO_FALLBACK_CUSTOMER_ID = 'cust_01'; // 示範顧客 A

  var DEMO_CUSTOMER_SAMPLES = [
    { name: '示範顧客 A', phone: '0900000000', note: '想修層次，希望能保留長度' },
    { name: '示範顧客 B', phone: '0900000001', note: '兩側推高，上方自然抓線條' },
    { name: '示範顧客 C', phone: '0900000002', note: '第一次來體驗，謝謝' },
    { name: '示範顧客 D', phone: '0900000003', note: '希望不要染太淺，職場適合' }
  ];

  /* ========================================================================
     專屬 SVG 向量圖示（每個服務項目獨立設計）
     ======================================================================== */
  var SERVICE_ICONS = {
    scissors: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
    comb: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="5" rx="2"/><path d="M6 11v6M9.5 11v6M13 11v6M16.5 11v6M19 11v4"/></svg>',
    clipper: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l-1 4H8L7 3z"/><path d="M8 7h8v10a4 4 0 0 1-8 0V7z"/><path d="M10 3V1.8M12 3V1.8M14 3V1.8"/><circle cx="12" cy="12" r="1.4"/></svg>',
    brush: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18.37 2.63a2.12 2.12 0 0 1 3 3L14 13l-4 1 1-4Z"/><path d="M9 14c-3.5 0-5.5 2-5.5 5 1.8.8 4.2 1 6.2.1 1.6-.7 2.3-2.1 2.3-3.6"/></svg>',
    wave: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8c2.5-3 5-3 7.5 0S15.5 11 18 8s3-3 3-3"/><path d="M3 14c2.5-3 5-3 7.5 0S15.5 17 18 14s3-3 3-3"/><path d="M3 20c2.5-3 5-3 7.5 0S15.5 23 18 20"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9Z"/><path d="M19 3l.8 2.1L22 6l-2.2.8L19 9l-.8-2.2L16 6l2.2-.9Z"/><path d="M5 17l.6 1.5L7 19l-1.4.6L5 21l-.6-1.4L3 19l1.4-.5Z"/></svg>',
    droplet: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/><path d="M9.5 14.5a3.2 3.2 0 0 0 3.2 2.5"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    polish: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9.5" y="2.5" width="5" height="6.5" rx="1"/><path d="M7.5 11.5h9l1 7.5a2 2 0 0 1-2 2.2h-7a2 2 0 0 1-2-2.2l1-7.5z"/><path d="M10.5 15.5h3"/></svg>',
    gem: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21L8.5 9 12 3l3.5 6L12 21z"/></svg>'
  };

  /* ========================================================================
     應用狀態
     ======================================================================== */
  var store = {
    services: [],
    stylists: [],
    customers: [],
    bookings: [],
    mode: Api.getMode(),
    lineConfigured: false
  };

  var ui = {
    activeView: 'customer',
    customerTab: 'book', // 'book' | 'my'
    ownerTab: 'timeline',
    timelineDate: D.getTodayISO(),
    customerSearch: '',
    customerFilter: 'all',
    pushStylistId: null,
    pushSentMap: {},
    sampleIdx: 0,
    myPhone: '',
    myBookingIds: loadMyBookingIds(),
    wizard: createEmptyWizard(),
    drawer: null, // { type: 'walkin' | 'reschedule', origin: 'owner' | 'customer', ... }
    confirmAction: null // { title, desc, okLabel, okClass, onConfirm }
  };

  function createEmptyWizard() {
    var profile = Liff.getProfile();
    return {
      step: 1,
      category: '全部',
      serviceId: null,
      stylistId: null,
      date: D.getTodayISO(),
      startTime: null,
      name: profile && profile.displayName ? profile.displayName : '',
      phone: ui && ui.myPhone ? ui.myPhone : '',
      note: '',
      errors: {},
      confirmedBookingId: null
    };
  }

  function loadMyBookingIds() {
    try {
      localStorage.removeItem(LEGACY_MY_BOOKING_IDS_KEY);
      localStorage.removeItem('dianxiaoer_booking_demo_v2');
      var raw = localStorage.getItem(MY_BOOKING_IDS_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveMyBookingId(id, phone) {
    if (id && ui.myBookingIds.indexOf(id) === -1) {
      ui.myBookingIds.unshift(id);
      try {
        localStorage.setItem(MY_BOOKING_IDS_KEY, JSON.stringify(ui.myBookingIds));
      } catch (e) {}
    }
    if (phone) {
      ui.myPhone = D.normalizePhone(phone);
    }
  }

  function clearMyBookingIds() {
    ui.myBookingIds = [];
    ui.myPhone = '';
    try {
      localStorage.removeItem(MY_BOOKING_IDS_KEY);
        localStorage.removeItem(LEGACY_MY_BOOKING_IDS_KEY);
    } catch (e) {}
  }

  /* ========================================================================
     基礎工具函式
     ======================================================================== */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNT(amount) {
    return 'NT$' + Number(amount || 0).toLocaleString('zh-Hant-TW');
  }

  function formatDateCompact(iso) {
    var d = D.parseISODate(iso);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function getDayRelativeLabel(iso) {
    var today = D.getTodayISO();
    if (iso === today) return '今天';
    if (iso === D.addDaysISO(today, 1)) return '明天';
    if (iso === D.addDaysISO(today, 2)) return '後天';
    return '';
  }

  function isValidTWPhone(raw) {
    return /^09\d{8}$/.test(D.normalizePhone(raw));
  }

  function getService(id) {
    return store.services.find(function (s) { return s.id === id; }) || null;
  }

  function getStylist(id) {
    return store.stylists.find(function (s) { return s.id === id; }) || null;
  }

  function getCustomer(id) {
    return store.customers.find(function (c) { return c.id === id; }) || null;
  }

  function getBooking(id) {
    return store.bookings.find(function (b) { return b.id === id; }) || null;
  }

  function getTodayBookingsSorted(isoDate) {
    return store.bookings
      .filter(function (b) { return b.date === isoDate; })
      .sort(function (a, b) {
        return D.timeToMinutes(a.startTime) - D.timeToMinutes(b.startTime);
      });
  }

  function getStylistDayStats(stylistId, isoDate) {
    var list = store.bookings.filter(function (b) {
      return b.stylistId === stylistId && b.date === isoDate && b.status !== 'cancelled';
    });
    var revenue = list.reduce(function (sum, b) {
      return D.isRevenueCounting(b) ? sum + Number(b.price || 0) : sum;
    }, 0);
    return { count: list.length, revenue: revenue };
  }

  function getMyBookingsResult() {
    var profile = Liff.getProfile();
    var lineUserId = profile && profile.userId ? profile.userId : '';

    var matched = store.bookings.filter(function (b) {
      if (ui.myBookingIds.indexOf(b.id) !== -1) return true;
      var cust = getCustomer(b.customerId);
      if (!cust) return false;
      if (lineUserId && cust.lineUserId && cust.lineUserId === lineUserId) return true;
      if (ui.myPhone && D.normalizePhone(cust.phone) === ui.myPhone) {
        var samePhone = store.customers.filter(function (c) { return D.normalizePhone(c.phone) === ui.myPhone; });
        if (samePhone.length === 1) return true;
      }
      return false;
    });

    if (matched.length > 0) {
      matched.sort(function (a, b) {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return D.timeToMinutes(b.startTime) - D.timeToMinutes(a.startTime);
      });
      var firstCust = getCustomer(matched[0].customerId);
      return {
        isDemoSample: false,
        displayName: (profile && profile.displayName) || (firstCust ? firstCust.name : '我的預約'),
        displaySub: (firstCust && firstCust.phone) ? D.formatPhonePretty(firstCust.phone) : '已綁定本裝置預約',
        pictureUrl: profile && profile.pictureUrl ? profile.pictureUrl : '',
        bookings: matched
      };
    }

    // 若尚未在本裝置送出預約，顯示「示範顧客 A」的預約紀錄方便體驗改期／取消
    var demoBookings = store.bookings
      .filter(function (b) { return b.customerId === DEMO_FALLBACK_CUSTOMER_ID; })
      .sort(function (a, b) {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return D.timeToMinutes(b.startTime) - D.timeToMinutes(a.startTime);
      });
    var demoCust = getCustomer(DEMO_FALLBACK_CUSTOMER_ID);

    return {
      isDemoSample: true,
      displayName: demoCust ? demoCust.name + '（示範顧客）' : '示範顧客',
      displaySub: demoCust ? D.formatPhonePretty(demoCust.phone) : '',
      pictureUrl: '',
      bookings: demoBookings
    };
  }

  /* ========================================================================
     狀態徽章（示範模式 / API 模式 / LINE LIFF 狀態）
     ======================================================================== */
  function updateModeBadges() {
    var liffStatus = Liff.getStatus();
    var isApi = store.mode === 'api';
    var globalPill = document.getElementById('global-status-pill');
    var modeChip = document.getElementById('liff-mode-chip');
    var liffSub = document.getElementById('liff-status-sub');

    var label = liffStatus.label || '示範模式';
    var cls = '';
    if (liffStatus.status === 'logged_in' || liffStatus.status === 'ready') {
      cls = 'is-line';
    } else if (isApi) {
      label = '即時連線';
      cls = 'is-api';
    }

    if (globalPill) {
      globalPill.textContent = label;
      globalPill.className = 'demo-pill' + (cls ? ' ' + cls : '');
      globalPill.title = isApi ? '目前連線至雲端預約後端' : '目前使用瀏覽器本機示範資料';
    }
    if (modeChip) {
      modeChip.textContent = label;
      modeChip.className = 'liff-mode-chip' + (cls ? ' ' + cls : '');
    }
    if (liffSub) {
      if (liffStatus.status === 'logged_in') {
        liffSub.textContent = 'LINE 快速預約・' + liffStatus.label;
      } else if (isApi) {
        liffSub.textContent = '即時同步後端資料庫' + (store.lineConfigured ? '・LINE 已連線' : '・模擬推播');
      } else {
        liffSub.textContent = '官方 LINE 預約中心・示範模式';
      }
    }
  }

  /* ========================================================================
     資料同步載入
     ======================================================================== */
  function refreshFromBackend(showErr) {
    return Api.bootstrap()
      .then(function (payload) {
        store.services = payload.services || [];
        store.stylists = payload.stylists || [];
        store.customers = payload.customers || [];
        store.bookings = payload.bookings || [];
        store.mode = payload.mode || Api.getMode();
        store.lineConfigured = Boolean(payload.lineConfigured);
        if (!ui.pushStylistId && store.stylists.length) {
          ui.pushStylistId = store.stylists[0].id;
        }
        updateModeBadges();
        renderAll();
      })
      .catch(function (err) {
        // 若指定 api 模式但後端尚未啟動，降級為示範模式並提示，不留 console error
        if (Api.getMode() === 'api') {
          Api.switchToDemoFallback();
          return Api.bootstrap().then(function (fallbackPayload) {
            store.services = fallbackPayload.services || [];
            store.stylists = fallbackPayload.stylists || [];
            store.customers = fallbackPayload.customers || [];
            store.bookings = fallbackPayload.bookings || [];
            store.mode = 'demo';
            store.lineConfigured = false;
            if (!ui.pushStylistId && store.stylists.length) {
              ui.pushStylistId = store.stylists[0].id;
            }
            updateModeBadges();
            renderAll();
            if (showErr) {
              showToast('暫時無法連線至雲端後端，已自動切換為示範模式', true);
            }
          });
        }
        if (showErr && err) showToast(err.message || '載入失敗', true);
      });
  }

  /* ========================================================================
     行事曆（.ics 與 Google 行事曆）與 CSV 下載
     ======================================================================== */
  function formatICSDateTimeLocal(isoDate, hhmm) {
    return D.formatDateCompactNoDash(isoDate) + 'T' + hhmm.replace(':', '') + '00';
  }

  function escapeICSText(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function downloadICS(booking) {
    var svc = getService(booking.serviceId);
    var st = getStylist(booking.stylistId);
    var endTime = D.minutesToTime(D.timeToMinutes(booking.startTime) + booking.duration);
    var now = new Date();
    var dtStamp =
      now.getUTCFullYear() + D.pad2(now.getUTCMonth() + 1) + D.pad2(now.getUTCDate()) +
      'T' + D.pad2(now.getUTCHours()) + D.pad2(now.getUTCMinutes()) + D.pad2(now.getUTCSeconds()) + 'Z';

    var icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//店小二數位//店小二預約通//ZH-HANT',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-TIMEZONE:Asia/Taipei',
      'BEGIN:VEVENT',
      'UID:' + booking.code + '@dianxiaoer-demo',
      'DTSTAMP:' + dtStamp,
      'DTSTART;TZID=Asia/Taipei:' + formatICSDateTimeLocal(booking.date, booking.startTime),
      'DTEND;TZID=Asia/Taipei:' + formatICSDateTimeLocal(booking.date, endTime),
      'SUMMARY:' + escapeICSText('【示範預約】' + SHOP_NAME + '｜' + (svc ? svc.name : '預約服務')),
      'LOCATION:' + escapeICSText(SHOP_ADDR),
      'DESCRIPTION:' + escapeICSText(
        '此為示範預約，僅供體驗，未實際保留時段。\n預約編號：' + booking.code + '\n服務師傅：' + (st ? st.name : '') + '\n金額：' + formatNT(booking.price) + '\n電話：' + SHOP_PHONE
      ),
      'STATUS:TENTATIVE',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    triggerDownload(
      new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }),
      '沐光沙龍預約_' + booking.code + '.ics'
    );
    showToast('已下載行事曆檔案，點開即可加入行事曆');
  }

  function buildGoogleCalendarUrl(booking) {
    var svc = getService(booking.serviceId);
    var st = getStylist(booking.stylistId);
    var endTime = D.minutesToTime(D.timeToMinutes(booking.startTime) + booking.duration);
    var dates = formatICSDateTimeLocal(booking.date, booking.startTime) + '/' + formatICSDateTimeLocal(booking.date, endTime);
    return (
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent('【示範預約】' + SHOP_NAME + '｜' + (svc ? svc.name : '預約服務')) +
      '&dates=' + encodeURIComponent(dates) +
      '&ctz=Asia/Taipei' +
      '&location=' + encodeURIComponent(SHOP_ADDR) +
      '&details=' + encodeURIComponent('此為示範預約，僅供體驗，未實際保留時段。\n預約編號：' + booking.code + '\n服務師傅：' + (st ? st.name : '') + '\n金額：' + formatNT(booking.price))
    );
  }

  /* ========================================================================
     提示氣泡 & 確認對話框
     ======================================================================== */
  var toastTimer = null;

  function showToast(message, isError, inlineConfirmation) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    container.innerHTML = '';
    document.querySelectorAll('.toast-inline-confirm').forEach(function (old) { old.remove(); });
    var el = document.createElement('div');
    el.className = 'toast' + (isError ? ' is-error' : '');
    el.textContent = message;
    el.title = '點擊關閉';
    el.addEventListener('click', function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
    });
    var confirmCard = inlineConfirmation ? document.querySelector('#customer-content .confirm-hero') : null;
    if (inlineConfirmation === 'autofill') {
      confirmCard = document.getElementById('customer-booking-form');
    }
    if (confirmCard && confirmCard.parentNode) {
      el.classList.add('toast-inline-confirm');
      if (inlineConfirmation === 'autofill') el.classList.add('toast-inline-autofill');
      el.setAttribute('role', 'status');
      confirmCard.parentNode.insertBefore(el, confirmCard);
    } else {
      container.appendChild(el);
    }
    toastTimer = setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
      toastTimer = null;
    }, 2400);
  }

  function openConfirmDialog(opts) {
    ui.confirmAction = opts;
    var backdrop = document.getElementById('confirm-backdrop');
    var titleEl = document.getElementById('confirm-title');
    var descEl = document.getElementById('confirm-desc');
    var okBtn = document.getElementById('confirm-ok');
    if (!backdrop || !titleEl || !descEl || !okBtn) return;

    titleEl.textContent = opts.title || '確定執行？';
    descEl.textContent = opts.desc || '';
    okBtn.textContent = opts.okLabel || '確定';
    okBtn.className = 'btn ' + (opts.okClass || 'btn-primary');
    backdrop.hidden = false;
  }

  function closeConfirmDialog() {
    ui.confirmAction = null;
    var backdrop = document.getElementById('confirm-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  /* ========================================================================
     視角切換與時鐘
     ======================================================================== */
  function setActiveView(viewName) {
    ui.activeView = viewName;
    document.querySelectorAll('.switch-btn').forEach(function (btn) {
      var active = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.getElementById('view-customer').classList.toggle('is-active', viewName === 'customer');
    document.getElementById('view-owner').classList.toggle('is-active', viewName === 'owner');
    closeDrawer();
    renderAll();
  }

  function updatePhoneClock() {
    var el = document.getElementById('phone-clock');
    if (!el) return;
    var now = new Date();
    el.textContent = D.pad2(now.getHours()) + ':' + D.pad2(now.getMinutes());
  }

  /* ========================================================================
     視角 A：顧客端渲染（立即預約 1→4 ＋ 我的預約）
     ======================================================================== */
  function validateWizardSelection() {
    var w = ui.wizard;
    if (w.stylistId && w.stylistId !== 'auto') {
      var st = getStylist(w.stylistId);
      if (!st || D.isStylistOffOnDate(st, w.date)) {
        w.stylistId = null;
        w.startTime = null;
      }
    }
    if (w.serviceId && w.stylistId && w.date && w.startTime) {
      var svc = getService(w.serviceId);
      var slots = D.computeSlots(store, svc, w.stylistId, w.date, null);
      if (!slots.some(function (s) { return s.time === w.startTime && s.available; })) {
        w.startTime = null;
      }
    }
  }

  function renderCustomerView() {
    var myRes = getMyBookingsResult();
    var activeMyCount = myRes.bookings.filter(function (b) {
      return b.status === 'pending' || b.status === 'rescheduled' || b.status === 'arrived';
    }).length;
    var badgeEl = document.getElementById('my-bookings-badge');
    if (badgeEl) {
      badgeEl.textContent = String(activeMyCount);
      badgeEl.hidden = activeMyCount === 0;
    }

    document.querySelectorAll('#customer-bottom-nav .nav-tab').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.custTab === ui.customerTab);
    });

    var root = document.getElementById('customer-content');
    if (!root) return;

    if (ui.customerTab === 'my') {
      root.innerHTML = renderMyBookingsView(myRes);
      return;
    }

    validateWizardSelection();
    if (ui.wizard.confirmedBookingId) {
      var confirmed = getBooking(ui.wizard.confirmedBookingId);
      if (confirmed) {
        root.innerHTML = renderConfirmationCard(confirmed);
        return;
      }
      ui.wizard.confirmedBookingId = null;
    }

    var w = ui.wizard;
    var steps = [
      { num: 1, label: '選服務' },
      { num: 2, label: '選師傅' },
      { num: 3, label: '選時間' },
      { num: 4, label: '填資料' }
    ];

    var stepperHtml =
      '<div class="stepper-wrap">' +
        '<div class="step-progress-track"><div class="step-progress-fill" data-step="' + w.step + '"></div></div>' +
        '<div class="stepper" role="tablist" aria-label="預約步驟">';

    steps.forEach(function (st) {
      var cls = 'step-item';
      if (st.num === w.step) cls += ' is-active';
      else if (st.num < w.step) cls += ' is-done';
      var canJump = st.num < w.step;
      stepperHtml +=
        '<button type="button" class="' + cls + '" data-step-jump="' + st.num + '" ' + (canJump ? '' : 'disabled') + '>' +
          '<span class="step-num">' + (st.num < w.step ? '✓' : st.num) + '</span>' +
          '<span class="step-label">' + st.label + '</span>' +
        '</button>';
    });
    stepperHtml += '</div></div>';

    var heroHtml = w.step === 1
      ? '<div class="hero-banner">' +
          '<span class="hero-kicker">' + escapeHtml(SHOP_NAME) + '・線上即時空檔</span>' +
          '<h1 class="hero-title">今天想換個好心情嗎？</h1>' +
          '<p class="hero-desc">' + escapeHtml(SHOP_ADDR) + '｜免下載、LINE 15 秒預約</p>' +
        '</div>'
      : '';

    var bodyHtml = '';
    if (w.step === 1) bodyHtml = renderStep1Service();
    else if (w.step === 2) bodyHtml = renderStep2Stylist();
    else if (w.step === 3) bodyHtml = renderStep3DateTime();
    else bodyHtml = renderStep4Form();

    root.innerHTML = heroHtml + stepperHtml + '<div class="step-panel">' + bodyHtml + '</div>';
  }

  function renderStep1Service() {
    var w = ui.wizard;
    var chips = SERVICE_CATEGORIES.map(function (cat) {
      return '<button type="button" class="chip-btn ' + (w.category === cat ? 'is-active' : '') + '" data-cust-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + '</button>';
    }).join('');

    var filtered = store.services.filter(function (s) {
      return w.category === '全部' || s.category === w.category;
    });

    var cards = filtered.map(function (s, idx) {
      var selected = w.serviceId === s.id;
      var iconSvg = SERVICE_ICONS[s.icon] || SERVICE_ICONS.scissors;
      return (
        '<button type="button" class="service-card ' + (selected ? 'is-selected' : '') + '" data-pick-service="' + s.id + '">' +
          '<div class="service-icon-box cat-' + escapeHtml(s.category) + '" aria-hidden="true">' + iconSvg + '</div>' +
          '<div class="service-main">' +
            '<div class="service-tags-row">' +
              '<span class="service-cat-tag">' + escapeHtml(s.category) + '</span>' +
              (s.tag ? '<span class="service-highlight-tag">✦ ' + escapeHtml(s.tag) + '</span>' : '') +
            '</div>' +
            '<div class="service-name">' + escapeHtml(s.name) + '</div>' +
            '<div class="service-desc">' + escapeHtml(s.desc) + '</div>' +
          '</div>' +
          '<div class="service-meta">' +
            '<span class="service-price">' + formatNT(s.price) + '</span>' +
            '<span class="service-dur">' + s.duration + ' 分鐘</span>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="section-heading"><h3>步驟 1｜選擇服務項目</h3><span>共 ' + filtered.length + ' 項</span></div>' +
      '<div class="chip-row">' + chips + '</div>' +
      '<div class="service-list">' + cards + '</div>' +
      '<div class="step-nav-bar">' +
        '<button type="button" class="btn btn-primary btn-block" data-goto-step="2" ' + (w.serviceId ? '' : 'disabled') + '>下一步：選師傅 →</button>' +
      '</div>'
    );
  }

  function renderStep2Stylist() {
    var w = ui.wizard;
    var svc = getService(w.serviceId);
    var autoSelected = w.stylistId === 'auto';

    var autoCard =
      '<button type="button" class="stylist-card is-auto ' + (autoSelected ? 'is-selected' : '') + '" data-pick-stylist="auto">' +
        '<div class="stylist-auto-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' +
        '</div>' +
        '<div class="stylist-info">' +
          '<div class="stylist-name-row">' +
            '<span class="stylist-name">不指定（智慧配最快空檔）</span>' +
            '<span class="badge badge-gold">推薦</span>' +
          '</div>' +
          '<div class="stylist-role">自動媒合擅長此項目且最早可預約的營業中師傅</div>' +
        '</div>' +
      '</button>';

    var cards = store.stylists.map(function (st, idx) {
      var isOff = Boolean(st.isDayOffToday);
      var selected = !isOff && w.stylistId === st.id;
      var matchesCat = svc && st.categories && st.categories.indexOf(svc.category) !== -1;
      var skillsHtml = (st.skills || []).map(function (sk) {
        return '<span class="skill-chip">' + escapeHtml(sk) + '</span>';
      }).join('');

      return (
        '<button type="button" class="stylist-card ' + (selected ? 'is-selected' : '') + (isOff ? ' is-off' : '') + '" ' +
        'data-stylist="' + escapeHtml(st.id) + '" ' +
        'data-pick-stylist="' + st.id + '" ' + (isOff ? 'disabled' : '') + '>' +
          '<img src="' + st.avatar + '" alt="' + escapeHtml(st.name) + '" class="stylist-avatar" width="54" height="54" />' +
          '<div class="stylist-info">' +
            '<div class="stylist-name-row">' +
              '<span class="stylist-name">' + escapeHtml(st.name) + '</span>' +
              '<span class="stylist-rating"><span class="demo-rating-tag">示範評分</span> ★ ' + Number(st.rating || 4.9).toFixed(1) + '</span>' +
              '<span class="badge ' + (isOff ? 'badge-status-no_show' : 'badge-forest') + '">' + (isOff ? '今日公休' : escapeHtml(st.specialty)) + '</span>' +
              (!isOff && matchesCat ? '<span class="badge badge-gold">擅長</span>' : '') +
            '</div>' +
            '<div class="stylist-role">' + escapeHtml(st.title) + '・資歷 ' + Number(st.years || 6) + ' 年</div>' +
            (skillsHtml ? '<div class="stylist-skills">' + skillsHtml + '</div>' : '') +
            '<div class="stylist-hours">' + (isOff ? '今日暫停接單，請改選其他師傅' : '營業時間：' + st.startHour + ' – ' + st.endHour) + '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="section-heading"><h3>步驟 2｜選擇師傅</h3><span>' + escapeHtml(svc ? svc.name : '') + '</span></div>' +
      '<div class="stylist-grid">' + autoCard + cards + '</div>' +
      '<div class="step-nav-bar">' +
        '<button type="button" class="btn btn-outline" data-goto-step="1">← 上一步</button>' +
        '<button type="button" class="btn btn-primary btn-grow" data-goto-step="3" ' + (w.stylistId ? '' : 'disabled') + '>下一步：選時間 →</button>' +
      '</div>'
    );
  }

  function renderStep3DateTime() {
    var w = ui.wizard;
    var svc = getService(w.serviceId);
    var today = D.getTodayISO();

    var dateStrip = '';
    for (var i = 0; i < 7; i++) {
      var iso = D.addDaysISO(today, i);
      var dObj = D.parseISODate(iso);
      var rel = getDayRelativeLabel(iso);
      dateStrip +=
        '<button type="button" class="date-pill ' + (w.date === iso ? 'is-selected' : '') + '" data-pick-date="' + iso + '">' +
          '<span class="date-pill-sub">' + (rel || '開放') + '</span>' +
          '<span class="date-pill-main">' + (dObj.getMonth() + 1) + '/' + dObj.getDate() + '</span>' +
          '<span class="date-pill-wk">週' + D.WEEKDAYS_TW[dObj.getDay()] + '</span>' +
        '</button>';
    }

    var slots = D.computeSlots(store, svc, w.stylistId, w.date, null);
    var slotHtml = '';
    if (!slots.length) {
      slotHtml =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>' +
          '<div class="empty-state-title">當日暫無可預約時段</div>' +
          '<div class="empty-state-desc">可能所有師傅皆公休或營業時間不足，請換其他日期試試。</div>' +
        '</div>';
    } else {
      slotHtml = '<div class="slot-grid">' + slots.map(function (sl) {
        var selected = sl.available && w.startTime === sl.time;
        return (
          '<button type="button" class="slot-btn ' + (selected ? 'is-selected' : '') + (!sl.available ? ' is-full' : '') + '" ' +
          'data-pick-time="' + sl.time + '" ' + (sl.available ? '' : 'disabled') + '>' +
            '<span class="slot-time">' + sl.time + '</span>' +
            '<span class="slot-state">' + (selected ? '已選擇' : sl.available ? '可預約' : '已約滿') + '</span>' +
          '</button>'
        );
      }).join('') + '</div>';
    }

    var selectedStylistLabel = '不指定（系統自動配對）';
    if (w.stylistId === 'auto' && w.startTime) {
      var preview = D.pickAutoStylist(store, svc, w.date, w.startTime, null);
      if (preview) selectedStylistLabel = '系統配對：' + preview.name + '（' + preview.specialty + '）';
    } else if (w.stylistId && w.stylistId !== 'auto') {
      var st = getStylist(w.stylistId);
      if (st) selectedStylistLabel = st.name + '（' + st.startHour + '–' + st.endHour + '）';
    }

    return (
      '<div class="section-heading"><h3>步驟 3｜選擇日期與時段</h3><span>需連續 ' + (svc ? svc.duration : 60) + ' 分鐘</span></div>' +
      '<div class="date-strip">' + dateStrip + '</div>' +
      '<div class="slot-legend">' +
        '<span><i class="legend-dot is-open"></i>可預約</span>' +
        '<span><i class="legend-dot is-full"></i>已約滿</span>' +
        '<span><i class="legend-dot is-pick"></i>目前選擇</span>' +
      '</div>' +
      slotHtml +
      '<div class="slot-note"><strong>' + escapeHtml(selectedStylistLabel) + '</strong><br/>已即時排除重疊預約、已佔用時段與公休師傅，杜絕撞單。</div>' +
      '<div class="step-nav-bar">' +
        '<button type="button" class="btn btn-outline" data-goto-step="2">← 上一步</button>' +
        '<button type="button" class="btn btn-primary btn-grow" data-goto-step="4" ' + (w.startTime ? '' : 'disabled') + '>下一步：填寫資料 →</button>' +
      '</div>'
    );
  }

  function renderStep4Form() {
    var w = ui.wizard;
    var svc = getService(w.serviceId);
    var endTime = w.startTime && svc ? D.minutesToTime(D.timeToMinutes(w.startTime) + svc.duration) : '';
    var stName = '不指定（送出時自動分配）';
    if (w.stylistId === 'auto' && svc && w.startTime) {
      var autoSt = D.pickAutoStylist(store, svc, w.date, w.startTime, null);
      if (autoSt) stName = autoSt.name + '（智慧配對）';
    } else if (w.stylistId && w.stylistId !== 'auto') {
      var st = getStylist(w.stylistId);
      if (st) stName = st.name;
    }

    return (
      '<div class="section-heading"><h3>步驟 4｜填寫聯絡資料</h3><span>最後一步</span></div>' +
      '<div class="summary-box">' +
        '<div class="summary-row"><span class="summary-label">服務項目</span><span class="summary-val">' + escapeHtml(svc ? svc.name : '') + '（' + (svc ? svc.duration : 0) + '分）</span></div>' +
        '<div class="summary-row"><span class="summary-label">服務師傅</span><span class="summary-val">' + escapeHtml(stName) + '</span></div>' +
        '<div class="summary-row"><span class="summary-label">預約時間</span><span class="summary-val">' + D.formatDateTW(w.date) + ' ' + escapeHtml(w.startTime || '') + '–' + escapeHtml(endTime) + '</span></div>' +
        '<div class="summary-row"><span class="summary-label">預估金額</span><span class="summary-val is-price">' + formatNT(svc ? svc.price : 0) + '</span></div>' +
      '</div>' +

      '<div class="autofill-row">' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-autofill-customer">⚡ 一鍵填入示範資料</button>' +
      '</div>' +

      '<form id="customer-booking-form" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label" for="cust-name-input">預約姓名<span class="form-req">*</span></label>' +
          '<input id="cust-name-input" type="text" class="form-input ' + (w.errors.name ? 'is-error' : '') + '" placeholder="例如：示範顧客 A" value="' + escapeHtml(w.name) + '" autocomplete="name" />' +
          (w.errors.name ? '<div class="form-error">' + escapeHtml(w.errors.name) + '</div>' : '') +
        '</div>' +

        '<div class="form-group">' +
          '<label class="form-label" for="cust-phone-input">台灣手機號碼<span class="form-req">*</span></label>' +
          '<input id="cust-phone-input" type="tel" class="form-input ' + (w.errors.phone ? 'is-error' : '') + '" placeholder="09xxxxxxxx" value="' + escapeHtml(w.phone) + '" autocomplete="tel" />' +
          (w.errors.phone ? '<div class="form-error">' + escapeHtml(w.errors.phone) + '</div>' : '<div class="form-hint">將同步用於示範用的預約通知與我的預約查詢</div>') +
        '</div>' +

        '<div class="form-group">' +
          '<label class="form-label" for="cust-note-input">備註需求（選填）</label>' +
          '<textarea id="cust-note-input" rows="2" class="form-textarea" placeholder="例如：希望修層次、上次染深色">' + escapeHtml(w.note) + '</textarea>' +
        '</div>' +

        '<div class="submit-privacy-note"><a id="submit-privacy-link" href="#demo-privacy-notice">示範資料只保存在此瀏覽器</a></div>' +
        '<div class="step-nav-bar">' +
          '<button type="button" class="btn btn-outline" data-goto-step="3">← 上一步</button>' +
          '<button type="submit" class="btn btn-primary btn-grow">送出預約 ✓</button>' +
        '</div>' +
      '</form>'
    );
  }

  function renderConfirmationCard(bk) {
    var svc = getService(bk.serviceId);
    var st = getStylist(bk.stylistId);
    var cust = getCustomer(bk.customerId);
    var endTime = D.minutesToTime(D.timeToMinutes(bk.startTime) + bk.duration);
    var dateTW = D.formatDateTW(bk.date);
    var gcalUrl = buildGoogleCalendarUrl(bk);

    return (
      '<div class="confirm-hero">' +
        '<div class="confirm-check">✓</div>' +
        '<h3>示範預約完成</h3>' +
        '<div class="confirm-code">預約編號：' + escapeHtml(bk.code) + '</div>' +
      '</div>' +

      '<div class="summary-box">' +
        '<div class="summary-row"><span class="summary-label">顧客姓名</span><span class="summary-val">' + escapeHtml(cust ? cust.name : '') + '（' + escapeHtml(cust ? D.formatPhonePretty(cust.phone) : '') + '）</span></div>' +
        '<div class="summary-row"><span class="summary-label">服務項目</span><span class="summary-val">' + escapeHtml(svc ? svc.name : '') + '（' + bk.duration + '分）</span></div>' +
        '<div class="summary-row"><span class="summary-label">服務師傅</span><span class="summary-val">' + escapeHtml(st ? st.name + '｜' + st.specialty : '') + '</span></div>' +
        '<div class="summary-row"><span class="summary-label">日期時間</span><span class="summary-val">' + dateTW + ' ' + bk.startTime + '–' + endTime + '</span></div>' +
        '<div class="summary-row"><span class="summary-label">預估金額</span><span class="summary-val is-price">' + formatNT(bk.price) + '</span></div>' +
      '</div>' +

      '<div class="calendar-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-download-ics="' + bk.id + '">加到行事曆</button>' +
        '<a class="btn btn-gold btn-sm" href="' + escapeHtml(gcalUrl) + '" target="_blank" rel="noopener noreferrer">加入 Google 行事曆</a>' +
      '</div>' +

      '<div class="section-heading"><h3>模擬 LINE 官方帳號通知</h3><span>LINE 卡片通知</span></div>' +
      '<div class="line-preview-box">' +
        '<div class="line-chat-topbar">' +
          '<div class="line-chat-topbar-left"><span>‹</span><span>' + escapeHtml(SHOP_NAME) + '</span></div>' +
          '<span>⋮</span>' +
        '</div>' +
        '<div class="line-chat-body">' +
          '<div class="line-date-divider">今天（示範預覽）</div>' +
          '<div class="line-msg-row">' +
            '<img src="assets/salon-logo.svg" alt="官方帳號" class="line-msg-avatar" width="28" height="28" />' +
            '<div class="line-msg-col">' +
              '<div class="line-msg-sender">' + escapeHtml(SHOP_NAME) + '</div>' +
              '<div class="line-flex-wrap">' +
                '<div class="line-flex-card">' +
                  '<div class="line-flex-head">' +
                    '<div class="line-flex-kicker">示範預約通知</div>' +
                    '<div class="line-flex-title">此為示範，未實際保留時段</div>' +
                  '</div>' +
                  '<div class="line-flex-body">' +
                    '<div class="line-kv"><span>編號</span><strong>' + escapeHtml(bk.code) + '</strong></div>' +
                    '<div class="line-kv"><span>服務</span><strong>' + escapeHtml(svc ? svc.name : '') + '</strong></div>' +
                    '<div class="line-kv"><span>師傅</span><strong>' + escapeHtml(st ? st.name : '') + '</strong></div>' +
                    '<div class="line-kv"><span>時間</span><strong>' + dateTW + ' ' + bk.startTime + '</strong></div>' +
                    '<div class="line-kv"><span>金額</span><strong>' + formatNT(bk.price) + '</strong></div>' +
                  '</div>' +
                  '<div class="line-flex-foot"><span>' + SHOP_ADDR + '</span></div>' +
                '</div>' +
                '<span class="line-msg-time">剛剛</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="step-nav-bar step-nav-stack">' +
        '<button type="button" class="btn btn-primary btn-block" id="btn-jump-owner">去老闆後台看剛剛的「新預約」→</button>' +
        '<div class="two-col-actions">' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-goto-my-bookings">查看我的預約</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-book-again">再預約一筆</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderMyBookingsView(myRes) {
    var activeCount = myRes.bookings.filter(function (b) {
      return b.status === 'pending' || b.status === 'rescheduled' || b.status === 'arrived';
    }).length;
    var initial = (myRes.displayName || '顧').slice(0, 1);
    var avatarHtml = myRes.pictureUrl
      ? '<img src="' + escapeHtml(myRes.pictureUrl) + '" alt="頭像" class="my-profile-avatar" width="42" height="42" />'
      : '<div class="my-profile-avatar">' + escapeHtml(initial) + '</div>';

    var cardsHtml = '';
    if (!myRes.bookings.length) {
      cardsHtml =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>' +
          '<div class="empty-state-title">目前沒有預約紀錄</div>' +
          '<div class="empty-state-desc">快去挑選喜歡的服務，最快 15 秒完成預約</div>' +
        '</div>';
    } else {
      cardsHtml = '<div class="my-bk-list">' + myRes.bookings.map(function (b) {
        var svc = getService(b.serviceId);
        var st = getStylist(b.stylistId);
        var meta = D.STATUS_META[b.status] || D.STATUS_META.pending;
        var endTime = D.minutesToTime(D.timeToMinutes(b.startTime) + b.duration);
        var canModify = b.status === 'pending' || b.status === 'rescheduled';
        var canCalendar = b.status !== 'cancelled' && b.status !== 'no_show';
        var gcalUrl = canCalendar ? buildGoogleCalendarUrl(b) : '';

        return (
          '<article class="my-bk-card is-status-' + b.status + '">' +
            '<div class="my-bk-head">' +
              '<span class="my-bk-code">' + escapeHtml(b.code) + '</span>' +
              '<span class="badge ' + meta.badgeClass + '">' + meta.label + '</span>' +
            '</div>' +
            '<div class="my-bk-title">' +
              '<span>' + escapeHtml(svc ? svc.name : '預約服務') + '</span>' +
              '<span class="bk-price ' + (b.status === 'cancelled' ? 'is-cancelled' : '') + '">' + formatNT(b.price) + '</span>' +
            '</div>' +
            '<div class="my-bk-meta">' +
              '<div>時間：<strong>' + D.formatDateTW(b.date) + ' ' + b.startTime + '–' + endTime + '</strong>（' + b.duration + '分）</div>' +
              '<div>師傅：<strong>' + escapeHtml(st ? st.name + '｜' + st.specialty : '') + '</strong></div>' +
              (b.note ? '<div>備註：' + escapeHtml(b.note) + '</div>' : '') +
              (b.status === 'cancelled' ? '<div class="cancelled-note">此預約已取消，時段已自動釋放</div>' : '') +
            '</div>' +
            (canCalendar
              ? '<div class="my-bk-cal-actions">' +
                  '<button type="button" class="btn btn-outline btn-sm" data-download-ics="' + b.id + '">加到行事曆</button>' +
                  '<a class="btn btn-gold btn-sm" href="' + escapeHtml(gcalUrl) + '" target="_blank" rel="noopener noreferrer">加入 Google 行事曆</a>' +
                '</div>'
              : '') +
            (canModify
              ? '<div class="my-bk-actions">' +
                  '<button type="button" class="btn btn-sky-soft btn-sm" data-my-reschedule="' + b.id + '">改期</button>' +
                  '<button type="button" class="btn btn-danger-soft btn-sm" data-my-cancel="' + b.id + '">取消預約</button>' +
                '</div>'
              : '') +
          '</article>'
        );
      }).join('') + '</div>';
    }

    return (
      '<div class="my-profile-card">' +
        '<div class="my-profile-left">' +
          avatarHtml +
          '<div class="min-w-0">' +
            '<div class="my-profile-name">' + escapeHtml(myRes.displayName) + '</div>' +
            '<div class="my-profile-sub">' + escapeHtml(myRes.displaySub) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="my-profile-count">' +
          '<strong>' + activeCount + '</strong>' +
          '<span>進行中預約</span>' +
        '</div>' +
      '</div>' +
      (myRes.isDemoSample
        ? '<div class="my-demo-hint">示範模式提示：您尚未在本裝置送出預約，目前顯示「示範顧客 A」的預約紀錄。您可直接測試「改期」或「取消預約」，結果會即時同步至老闆後台。</div>'
        : '') +
      cardsHtml +
      '<div class="step-nav-bar">' +
        '<button type="button" class="btn btn-primary btn-block" id="btn-my-new-booking">＋ 預約新時段</button>' +
      '</div>'
    );
  }

  /* ========================================================================
     視角 B：老闆後台渲染
     ======================================================================== */
  function renderOwnerHeader() {
    var header = document.getElementById('owner-header');
    if (!header) return;

    var today = D.getTodayISO();
    var activeDate = ui.timelineDate || today;
    var activeList = getTodayBookingsSorted(activeDate);
    var activeCount = activeList.filter(function (b) { return b.status !== 'cancelled'; }).length;
    var estRevenue = activeList.reduce(function (sum, b) {
      return D.isRevenueCounting(b) ? sum + Number(b.price || 0) : sum;
    }, 0);
    var newCount = activeList.filter(function (b) { return b.isNew && b.status !== 'cancelled'; }).length;
    var datePrefix = getDayRelativeLabel(activeDate) || formatDateCompact(activeDate);

    header.innerHTML =
      '<div class="owner-top-row">' +
        '<div class="owner-shop-title"><span>' + escapeHtml(SHOP_NAME) + '</span><span class="owner-demo-tag">' + (store.mode === 'api' ? '即時連線' : '示範資料') + '</span></div>' +
        '<div class="owner-date-label" id="owner-header-date">' + D.formatDateTW(activeDate) + '</div>' +
      '</div>' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card">' +
          '<div class="kpi-label">' + datePrefix + '有效預約' + (newCount > 0 ? '（新單 ' + newCount + '）' : '') + '</div>' +
          '<div class="kpi-val">' + activeCount + ' 筆</div>' +
        '</div>' +
        '<div class="kpi-card">' +
          '<div class="kpi-label">' + datePrefix + '預估營業額</div>' +
          '<div class="kpi-val is-gold">' + formatNT(estRevenue) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="pricing-ribbon">★ 單店不限人頭・月費 NT$299 不加價</div>';
  }

  function renderOwnerView() {
    renderOwnerHeader();
    document.querySelectorAll('#owner-bottom-nav .nav-tab').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.tab === ui.ownerTab);
    });

    var root = document.getElementById('owner-content');
    if (!root) return;

    if (ui.ownerTab === 'timeline') root.innerHTML = renderOwnerTimeline();
    else if (ui.ownerTab === 'staff') root.innerHTML = renderOwnerStaff();
    else if (ui.ownerTab === 'customers') root.innerHTML = renderOwnerCustomers();
    else root.innerHTML = renderOwnerPush();
  }

  function renderOwnerTimeline() {
    var today = D.getTodayISO();
    var dateStrip = '';
    for (var i = 0; i < 5; i++) {
      var iso = D.addDaysISO(today, i);
      var rel = getDayRelativeLabel(iso);
      var count = store.bookings.filter(function (b) { return b.date === iso && b.status !== 'cancelled'; }).length;
      dateStrip +=
        '<button type="button" class="chip-btn ' + (ui.timelineDate === iso ? 'is-active' : '') + '" data-timeline-date="' + iso + '">' +
          (rel ? rel + ' ' : '') + formatDateCompact(iso) + '（' + count + '）' +
        '</button>';
    }

    var list = getTodayBookingsSorted(ui.timelineDate);
    var cards = '';
    if (!list.length) {
      cards =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>' +
          '<div class="empty-state-title">這天目前沒有預約</div>' +
          '<div class="empty-state-desc">點擊上方「10 秒幫電話客補單」即可立即建立預約。</div>' +
        '</div>';
    } else {
      cards = '<div class="timeline-list">' + list.map(function (b) {
        var svc = getService(b.serviceId);
        var st = getStylist(b.stylistId);
        var cust = getCustomer(b.customerId);
        var stats = cust ? D.getCustomerComputedStats(store, cust) : { noShows: 0 };
        var meta = D.STATUS_META[b.status] || D.STATUS_META.pending;
        var endTime = D.minutesToTime(D.timeToMinutes(b.startTime) + b.duration);

        return (
          '<article class="booking-card is-status-' + b.status + (b.isNew && b.status !== 'cancelled' ? ' is-new' : '') + '">' +
            '<div class="bk-top">' +
              '<div class="bk-time">' + b.startTime + ' – ' + endTime + '</div>' +
              '<div class="bk-badges">' +
                (b.isNew && b.status !== 'cancelled' ? '<span class="badge badge-new">新預約</span>' : '') +
                (b.source === 'phone' ? '<span class="badge badge-muted">電話補單</span>' : '') +
                '<span class="badge ' + meta.badgeClass + '">' + meta.label + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="bk-customer-row">' +
              '<div class="bk-name">' +
                '<span>' + escapeHtml(cust ? cust.name : '顧客') + '</span>' +
                (cust && cust.isVip ? '<span class="badge badge-gold">貴賓</span>' : '') +
                (stats.noShows > 0 ? '<span class="badge badge-danger">放鳥 ' + stats.noShows + '</span>' : '') +
              '</div>' +
              '<div class="bk-price ' + (b.status === 'cancelled' ? 'is-cancelled' : '') + '">' + formatNT(b.price) + '</div>' +
            '</div>' +
            '<div class="bk-detail">' +
              '<span>' + escapeHtml(svc ? svc.name : '') + '（' + b.duration + '分）</span>' +
              '<span>・</span>' +
              '<span>師傅：<strong>' + escapeHtml(st ? st.name : '') + '</strong></span>' +
            '</div>' +
            (b.note ? '<div class="bk-note">備註：' + escapeHtml(b.note) + '</div>' : '') +
            '<div class="bk-actions">' +
              '<button type="button" class="status-act-btn ' + (b.status === 'pending' ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="pending">待到店</button>' +
              '<button type="button" class="status-act-btn ' + (b.status === 'arrived' ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="arrived">已到店</button>' +
              '<button type="button" class="status-act-btn ' + (b.status === 'completed' ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="completed">已完成</button>' +
              '<button type="button" class="status-act-btn is-reschedule" data-open-reschedule="' + b.id + '">改期</button>' +
              '<button type="button" class="status-act-btn ' + (b.status === 'no_show' ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="no_show">放鳥</button>' +
              '<button type="button" class="status-act-btn ' + (b.status === 'cancelled' ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="cancelled">取消</button>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>';
    }

    return (
      '<button type="button" class="quick-add-cta" id="btn-open-walkin">' +
        '<span>＋ 10 秒手動幫電話客補單</span>' +
        '<span class="quick-add-sub">立即鎖時段 ▸</span>' +
      '</button>' +
      '<div class="chip-row">' + dateStrip + '</div>' +
      cards
    );
  }

  function renderOwnerStaff() {
    var today = D.getTodayISO();
    var hourOptions = [];
    for (var h = 9; h <= 22; h++) {
      hourOptions.push(D.pad2(h) + ':00');
    }

    var cards = store.stylists.map(function (st) {
      var stats = getStylistDayStats(st.id, today);
      var isOff = Boolean(st.isDayOffToday);
      var startOpts = hourOptions.filter(function (hh) {
        return D.timeToMinutes(hh) < D.timeToMinutes(st.endHour);
      }).map(function (hh) {
        return '<option value="' + hh + '" ' + (st.startHour === hh ? 'selected' : '') + '>上班 ' + hh + '</option>';
      }).join('');
      var endOpts = hourOptions.filter(function (hh) {
        return D.timeToMinutes(hh) > D.timeToMinutes(st.startHour);
      }).map(function (hh) {
        return '<option value="' + hh + '" ' + (st.endHour === hh ? 'selected' : '') + '>下班 ' + hh + '</option>';
      }).join('');

      return (
        '<div class="staff-card ' + (isOff ? 'is-off' : '') + '" data-stylist="' + escapeHtml(st.id) + '">' +
          '<div class="staff-head">' +
            '<img src="' + st.avatar + '" alt="' + escapeHtml(st.name) + '" class="stylist-avatar" width="48" height="48" />' +
            '<div class="staff-meta">' +
              '<div class="staff-name">' +
                '<span>' + escapeHtml(st.name) + '</span>' +
                '<span class="stylist-rating"><span class="demo-rating-tag">示範評分</span> ★ ' + Number(st.rating || 4.9).toFixed(1) + '</span>' +
                '<span class="badge badge-forest">' + escapeHtml(st.specialty) + '</span>' +
              '</div>' +
              '<div class="staff-stats">今日有效預約 <strong>' + stats.count + '</strong> 筆・預估 ' + formatNT(stats.revenue) + '</div>' +
            '</div>' +
            '<button type="button" class="toggle-switch ' + (isOff ? 'is-off' : 'is-open') + '" data-toggle-off="' + st.id + '" aria-pressed="' + (isOff ? 'true' : 'false') + '">' +
              '<span class="toggle-dot"></span>' +
              '<span>' + (isOff ? '今日公休' : '營業中') + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="staff-hours-row">' +
            '<select class="hours-select" data-shift-start="' + st.id + '" aria-label="' + escapeHtml(st.name) + '上班時間">' + startOpts + '</select>' +
            '<span class="muted-strong">至</span>' +
            '<select class="hours-select" data-shift-end="' + st.id + '" aria-label="' + escapeHtml(st.name) + '下班時間">' + endOpts + '</select>' +
          '</div>' +
          (isOff && stats.count > 0
            ? '<div class="staff-off-warn">提醒：今日尚有 ' + stats.count + ' 筆有效預約，顧客端已暫停新預約，建議至「今日時間軸」改期。</div>'
            : '') +
        '</div>'
      );
    }).join('');

    return (
      '<div class="unlimited-banner">' +
        '<div class="unlimited-icon">∞</div>' +
        '<div>' +
          '<div class="unlimited-title">單店不限人頭・月費 NT$299 不加價</div>' +
          '<div class="unlimited-sub">不論店內 4 位或 14 位師傅同價。公休與班表即時同步顧客端。</div>' +
        '</div>' +
      '</div>' +
      cards
    );
  }

  function renderOwnerCustomers() {
    var kw = ui.customerSearch.trim().toLowerCase();
    var kwPhone = D.normalizePhone(kw);

    var enriched = store.customers.map(function (cust) {
      return { cust: cust, stats: D.getCustomerComputedStats(store, cust) };
    });

    var vipCount = enriched.filter(function (item) { return item.cust.isVip; }).length;
    var regularCount = enriched.filter(function (item) { return !item.cust.isVip && item.stats.visits >= 3; }).length;
    var noShowWarnCount = enriched.filter(function (item) { return item.stats.noShows > 0; }).length;

    var filtered = enriched.filter(function (item) {
      if (ui.customerFilter === 'vip' && !item.cust.isVip) return false;
      if (ui.customerFilter === 'regular' && (item.cust.isVip || item.stats.visits < 3)) return false;
      if (ui.customerFilter === 'noshow' && item.stats.noShows === 0) return false;
      if (kw) {
        var nameHit = item.cust.name.toLowerCase().indexOf(kw) !== -1;
        var phoneHit = kwPhone && D.normalizePhone(item.cust.phone).indexOf(kwPhone) !== -1;
        if (!nameHit && !phoneHit) return false;
      }
      return true;
    });

    var listHtml = '';
    if (!filtered.length) {
      listHtml =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg></div>' +
          '<div class="empty-state-title">找不到符合條件的顧客</div>' +
          '<div class="empty-state-desc">試試其他姓名、手機號碼或切換篩選條件。</div>' +
        '</div>';
    } else {
      listHtml = filtered.map(function (item) {
        var c = item.cust;
        var s = item.stats;
        var latestText = s.latestDate ? D.formatDateTW(s.latestDate) + '｜' + s.latestService : '尚無預約紀錄';

        // 修正：有預約紀錄的新顧客不顯示令人誤會的 0 次 / NT$0，清楚標示預約中／已取消狀態
        var hasOnlyPending = s.visits === 0 && s.pendingVisits > 0;
        var hasOnlyCancelled = s.visits === 0 && s.pendingVisits === 0 && s.cancelledCount > 0;
        var visitsLabel = hasOnlyPending ? '預約中' : (hasOnlyCancelled ? '已取消' : '來店次數');
        var visitsValue = hasOnlyPending ? (s.pendingVisits + ' 筆') : (hasOnlyCancelled ? (s.cancelledCount + ' 筆') : (s.visits + ' 次'));
        var spendLabel = hasOnlyPending ? '待結金額' : '累計消費';
        var spendValue = hasOnlyPending ? formatNT(s.pendingSpend) : (hasOnlyCancelled ? '—' : formatNT(s.spend));
        var statModClass = hasOnlyPending ? 'is-pending' : (hasOnlyCancelled ? 'is-cancelled' : '');
        var latestDisplay = hasOnlyCancelled ? '僅有已取消預約紀錄' : latestText;

        return (
          '<div class="customer-card ' + (s.noShows > 0 ? 'is-noshow' : '') + '">' +
            '<div class="cust-top">' +
              '<div>' +
                '<div class="cust-name">' +
                  '<span>' + escapeHtml(c.name) + '</span>' +
                  (c.isVip ? '<span class="badge badge-gold">貴賓</span>' : '') +
                  (!c.isVip && s.visits >= 3 ? '<span class="badge badge-forest">熟客</span>' : '') +
                  (s.pendingVisits > 0 && !hasOnlyPending ? '<span class="badge badge-status-pending">待到店 ' + s.pendingVisits + '</span>' : '') +
                  (hasOnlyCancelled ? '<span class="badge badge-status-cancelled">已取消</span>' : '') +
                  (s.noShows > 0 ? '<span class="badge badge-danger">放鳥警示</span>' : '') +
                '</div>' +
                '<div class="cust-phone">' + escapeHtml(D.formatPhonePretty(c.phone)) + '</div>' +
              '</div>' +
              '<button type="button" class="vip-toggle-btn ' + (c.isVip ? 'is-vip' : '') + '" data-toggle-vip="' + c.id + '">' +
                (c.isVip ? '★ 取消貴賓' : '☆ 設為貴賓') +
              '</button>' +
            '</div>' +
            '<div class="cust-stats-grid">' +
              '<div class="cust-stat ' + statModClass + '"><div class="cust-stat-label">' + visitsLabel + '</div><div class="cust-stat-val ' + statModClass + '">' + visitsValue + '</div></div>' +
              '<div class="cust-stat"><div class="cust-stat-label">放鳥次數</div><div class="cust-stat-val ' + (s.noShows > 0 ? 'is-danger' : '') + '">' + s.noShows + ' 次</div></div>' +
              '<div class="cust-stat ' + statModClass + '"><div class="cust-stat-label">' + spendLabel + '</div><div class="cust-stat-val ' + statModClass + '">' + spendValue + '</div></div>' +
            '</div>' +
            '<div class="cust-latest">最近預約：' + escapeHtml(latestDisplay) + '</div>' +
          '</div>'
        );
      }).join('');
    }

    return (
      '<div class="toolbar-row">' +
        '<div class="search-wrap">' +
          '<span class="search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg></span>' +
          '<input type="search" id="owner-cust-search" class="search-input" placeholder="搜尋姓名或手機" value="' + escapeHtml(ui.customerSearch) + '" />' +
        '</div>' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-export-csv" title="下載顧客名單試算表">匯出名單</button>' +
      '</div>' +
      '<div class="chip-row chip-row-wrap">' +
        '<button type="button" class="chip-btn ' + (ui.customerFilter === 'all' ? 'is-active' : '') + '" data-cust-filter="all">全部（' + enriched.length + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.customerFilter === 'vip' ? 'is-active' : '') + '" data-cust-filter="vip">貴賓（' + vipCount + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.customerFilter === 'regular' ? 'is-active' : '') + '" data-cust-filter="regular">熟客（' + regularCount + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.customerFilter === 'noshow' ? 'is-active' : '') + '" data-cust-filter="noshow">放鳥警示（' + noShowWarnCount + '）</button>' +
      '</div>' +
      listHtml
    );
  }

  function renderOwnerPush() {
    var today = D.getTodayISO();
    var stylist = getStylist(ui.pushStylistId) || store.stylists[0];
    if (!stylist) return '';

    var list = store.bookings
      .filter(function (b) { return b.stylistId === stylist.id && b.date === today && b.status !== 'cancelled'; })
      .sort(function (a, b) { return D.timeToMinutes(a.startTime) - D.timeToMinutes(b.startTime); });

    var chips = store.stylists.map(function (st) {
      var cnt = store.bookings.filter(function (b) { return b.stylistId === st.id && b.date === today && b.status !== 'cancelled'; }).length;
      return '<button type="button" class="chip-btn ' + (stylist.id === st.id ? 'is-active' : '') + '" data-push-stylist="' + st.id + '">' + escapeHtml(st.name) + '（' + cnt + '）</button>';
    }).join('');

    var slotsBody = '';
    if (stylist.isDayOffToday) {
      slotsBody = '<div class="slot-empty is-offday">今日設定為「公休」' + (list.length ? '（請留意 ' + list.length + ' 筆待改期）' : '，好好休息') + '</div>';
    } else if (!list.length) {
      slotsBody = '<div class="slot-empty">今日目前尚無有效預約，可先準備現場接待。</div>';
    } else {
      slotsBody = list.map(function (b) {
        var svc = getService(b.serviceId);
        var cust = getCustomer(b.customerId);
        var stats = cust ? D.getCustomerComputedStats(store, cust) : { noShows: 0 };
        var meta = D.STATUS_META[b.status] || D.STATUS_META.pending;
        return (
          '<div class="push-slot-item">' +
            '<div class="push-slot-time">' + b.startTime + '</div>' +
            '<div class="push-slot-info">' +
              '<div class="push-slot-cust">' +
                escapeHtml(cust ? cust.name : '顧客') +
                (cust && cust.isVip ? ' ★貴賓' : '') +
                (stats.noShows > 0 ? ' ⚠放鳥紀錄' : '') +
              '</div>' +
              '<div class="push-slot-svc">' + escapeHtml(svc ? svc.name : '') + '（' + b.duration + '分）</div>' +
              (b.note ? '<div class="push-slot-svc push-note">備註：' + escapeHtml(b.note) + '</div>' : '') +
            '</div>' +
            '<span class="badge ' + meta.badgeClass + '">' + meta.label + '</span>' +
          '</div>'
        );
      }).join('');
    }

    var sentTime = ui.pushSentMap[stylist.id];

    return (
      '<div class="section-heading"><h3>早 8:00 師傅班表推播</h3><span>即時連動資料</span></div>' +
      '<div class="chip-row">' + chips + '</div>' +
      '<div class="line-preview-box">' +
        '<div class="line-chat-topbar">' +
          '<div class="line-chat-topbar-left"><span>‹</span><span>店小二通知小幫手（' + escapeHtml(stylist.name) + '）</span></div>' +
          '<span>⋮</span>' +
        '</div>' +
        '<div class="line-chat-body">' +
          '<div class="line-date-divider">' + D.formatDateTW(today) + '</div>' +
          '<div class="line-msg-row">' +
            '<img src="assets/salon-logo.svg" alt="通知小幫手" class="line-msg-avatar" width="28" height="28" />' +
            '<div class="line-msg-col">' +
              '<div class="line-msg-sender">' + escapeHtml(SHOP_NAME) + '・班表機器人</div>' +
              '<div class="line-flex-wrap">' +
                '<div class="line-flex-card">' +
                  '<div class="line-flex-head is-push">' +
                    '<div class="line-flex-kicker">早 8:00 自動推播 LINE 卡片</div>' +
                    '<div class="line-flex-title">' + escapeHtml(stylist.name) + ' 早安，今日共有 ' + list.length + ' 筆預約</div>' +
                  '</div>' +
                  '<div class="line-flex-body">' +
                    '<div class="line-kv line-kv-split">' +
                      '<span>班別狀態</span><strong>' + (stylist.isDayOffToday ? '今日公休' : stylist.startHour + ' – ' + stylist.endHour) + '</strong>' +
                    '</div>' +
                    slotsBody +
                  '</div>' +
                  '<div class="line-flex-foot"><span>' + (sentTime ? '✓ 已推播：' + sentTime : '每日 08:00 自動發送') + '</span><span>免手動抄表</span></div>' +
                '</div>' +
                '<span class="line-msg-time">' + (sentTime || '08:00') + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-line btn-block" data-send-push="' + stylist.id + '">' +
        (store.mode === 'api' && store.lineConfigured ? '立即發送 LINE 班表給「' : '模擬立即發送給「') + escapeHtml(stylist.name) + '」' +
      '</button>'
    );
  }

  /* ========================================================================
     底部抽屜：10 秒幫電話客補單 & 改期（老闆端／顧客我的預約共用）
     ======================================================================== */
  function openWalkinDrawer() {
    var defaultSvc = store.services[0];
    if (!defaultSvc) return;
    ui.drawer = {
      type: 'walkin',
      origin: 'owner',
      serviceId: defaultSvc.id,
      stylistId: 'auto',
      date: ui.timelineDate || D.getTodayISO(),
      startTime: null,
      name: '',
      phone: '',
      note: '',
      error: ''
    };
    renderDrawer();
  }

  function openRescheduleDrawer(bookingId, origin) {
    var bk = getBooking(bookingId);
    if (!bk) return;
    ui.drawer = {
      type: 'reschedule',
      origin: origin || 'owner',
      bookingId: bk.id,
      serviceId: bk.serviceId,
      stylistId: bk.stylistId,
      date: bk.date,
      startTime: bk.startTime,
      error: ''
    };
    renderDrawer();
  }

  function closeDrawer() {
    ui.drawer = null;
    var backdrop = document.getElementById('drawer-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  function renderDrawer() {
    var backdrop = document.getElementById('drawer-backdrop');
    var panel = document.getElementById('drawer-panel');
    if (!backdrop || !panel || !ui.drawer) return;

    var dr = ui.drawer;
    var svc = getService(dr.serviceId);
    var excludeId = dr.type === 'reschedule' ? dr.bookingId : null;
    var slots = D.computeSlots(store, svc, dr.stylistId, dr.date, excludeId);

    if (dr.startTime && !slots.some(function (s) { return s.time === dr.startTime && s.available; })) {
      dr.startTime = null;
    }

    var today = D.getTodayISO();
    var dateOptions = '';
    for (var i = 0; i < 7; i++) {
      var iso = D.addDaysISO(today, i);
      var rel = getDayRelativeLabel(iso);
      dateOptions += '<option value="' + iso + '" ' + (dr.date === iso ? 'selected' : '') + '>' + (rel ? rel + ' ' : '') + D.formatDateTW(iso) + '</option>';
    }

    var svcOptions = store.services.map(function (s) {
      return '<option value="' + s.id + '" ' + (dr.serviceId === s.id ? 'selected' : '') + '>' + escapeHtml(s.name) + '（' + s.duration + '分／' + formatNT(s.price) + '）</option>';
    }).join('');

    var stOptions = '';
    if (dr.type === 'walkin') {
      stOptions += '<option value="auto" ' + (dr.stylistId === 'auto' ? 'selected' : '') + '>自動分配最快空檔</option>';
    }
    stOptions += store.stylists.map(function (st) {
      var isOff = D.isStylistOffOnDate(st, dr.date);
      return '<option value="' + st.id + '" ' + (dr.stylistId === st.id ? 'selected' : '') + (isOff ? ' disabled' : '') + '>' +
        escapeHtml(st.name) + (isOff ? '（今日公休）' : '（' + st.specialty + '）') +
      '</option>';
    }).join('');

    var slotGrid = slots.length
      ? '<div class="drawer-slot-grid">' + slots.map(function (sl) {
          var sel = sl.available && dr.startTime === sl.time;
          return '<button type="button" class="drawer-slot-btn ' + (sel ? 'is-selected' : '') + (!sl.available ? ' is-full' : '') + '" data-drawer-time="' + sl.time + '" ' + (sl.available ? '' : 'disabled') + '>' + sl.time + '</button>';
        }).join('') + '</div>'
      : '<div class="form-error">當日無可用時段，請改選其他日期或師傅</div>';

    if (dr.type === 'walkin') {
      panel.innerHTML =
        '<div class="drawer-grab"></div>' +
        '<div class="drawer-header">' +
          '<h3 id="drawer-title" class="drawer-title">10 秒幫電話客補單</h3>' +
          '<button type="button" class="drawer-close" data-close-drawer aria-label="關閉">✕</button>' +
        '</div>' +
        '<div class="autofill-row"><button type="button" class="btn btn-gold btn-sm" id="btn-drawer-autofill">⚡ 一鍵帶入電話客資料</button></div>' +
        '<form id="drawer-form" novalidate>' +
          '<div class="form-group"><label class="form-label" for="dr-service">服務項目</label><select id="dr-service" class="form-select">' + svcOptions + '</select></div>' +
          '<div class="two-col-actions">' +
            '<div class="form-group"><label class="form-label" for="dr-stylist">指定師傅</label><select id="dr-stylist" class="form-select">' + stOptions + '</select></div>' +
            '<div class="form-group"><label class="form-label" for="dr-date">預約日期</label><select id="dr-date" class="form-select">' + dateOptions + '</select></div>' +
          '</div>' +
          '<div class="form-group"><label class="form-label">選擇空檔時段（劃線為已約滿）</label>' + slotGrid + '</div>' +
          '<div class="two-col-actions">' +
            '<div class="form-group"><label class="form-label" for="dr-name">顧客姓名<span class="form-req">*</span></label><input id="dr-name" type="text" class="form-input" placeholder="例如：示範顧客 A" value="' + escapeHtml(dr.name) + '" /></div>' +
            '<div class="form-group"><label class="form-label" for="dr-phone">手機號碼<span class="form-req">*</span></label><input id="dr-phone" type="tel" class="form-input" placeholder="09xxxxxxxx" value="' + escapeHtml(dr.phone) + '" /></div>' +
          '</div>' +
          '<div class="form-group"><label class="form-label" for="dr-note">備註（選填）</label><input id="dr-note" type="text" class="form-input" placeholder="例如：電話急約、指定剪短" value="' + escapeHtml(dr.note) + '" /></div>' +
          (dr.error ? '<div class="form-error form-error-gap">' + escapeHtml(dr.error) + '</div>' : '') +
          '<button type="submit" class="btn btn-primary btn-block">立即建單並鎖定時段</button>' +
        '</form>';
    } else {
      var bk = getBooking(dr.bookingId);
      var cust = bk ? getCustomer(bk.customerId) : null;
      panel.innerHTML =
        '<div class="drawer-grab"></div>' +
        '<div class="drawer-header">' +
          '<h3 id="drawer-title" class="drawer-title">改期｜' + escapeHtml(cust ? cust.name : '') + '</h3>' +
          '<button type="button" class="drawer-close" data-close-drawer aria-label="關閉">✕</button>' +
        '</div>' +
        '<div class="summary-box summary-box-gap">' +
          '<div class="summary-row"><span class="summary-label">原時段</span><span class="summary-val">' + (bk ? D.formatDateTW(bk.date) + ' ' + bk.startTime : '') + '</span></div>' +
          '<div class="summary-row"><span class="summary-label">服務項目</span><span class="summary-val">' + escapeHtml(svc ? svc.name : '') + '（' + (svc ? svc.duration : 0) + '分）</span></div>' +
        '</div>' +
        '<form id="drawer-form" novalidate>' +
          '<div class="two-col-actions">' +
            '<div class="form-group"><label class="form-label" for="dr-stylist">師傅</label><select id="dr-stylist" class="form-select">' + stOptions + '</select></div>' +
            '<div class="form-group"><label class="form-label" for="dr-date">新日期</label><select id="dr-date" class="form-select">' + dateOptions + '</select></div>' +
          '</div>' +
          '<div class="form-group"><label class="form-label">選擇新空檔（防撞單檢查已啟用）</label>' + slotGrid + '</div>' +
          (dr.error ? '<div class="form-error form-error-gap">' + escapeHtml(dr.error) + '</div>' : '') +
          '<div class="step-nav-bar">' +
            '<button type="button" class="btn btn-outline" data-close-drawer>取消</button>' +
            '<button type="submit" class="btn btn-primary btn-grow">確認改期</button>' +
          '</div>' +
        '</form>';
    }

    backdrop.hidden = false;
  }

  function renderAll() {
    renderCustomerView();
    renderOwnerView();
    if (ui.drawer) renderDrawer();
  }

  /* ========================================================================
     事件委派與 API 連動
     ======================================================================== */
  function bindEvents() {
    document.querySelectorAll('.switch-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveView(btn.dataset.view);
      });
    });

    // 重設示範資料按鈕
    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      openConfirmDialog({
        title: '確定重設示範資料？',
        desc: '將會清除您在顧客端與老闆後台所做的預約、改期、取消、公休與貴賓標籤修改，還原至初始示範狀態。',
        okLabel: '確定重設',
        okClass: 'btn-primary',
        onConfirm: function () {
          Api.resetDemo()
            .then(function () {
              clearMyBookingIds();
              ui.ownerTab = 'timeline';
              ui.customerTab = 'book';
              ui.timelineDate = D.getTodayISO();
              ui.customerSearch = '';
              ui.customerFilter = 'all';
              ui.pushSentMap = {};
              ui.wizard = createEmptyWizard();
              closeDrawer();
              return refreshFromBackend(true);
            })
            .then(function () {
              showToast('已重設為初始示範資料');
            });
        }
      });
    });

    document.getElementById('btn-clear-demo-storage').addEventListener('click', function () {
      openConfirmDialog({
        title: '確定清除示範資料？',
        desc: '會刪除這個瀏覽器裡的 dianxiaoer_booking_demo_v3 與 dianxiaoer_my_booking_ids_v3。刪除後畫面回到初始示範內容，不會立刻寫回瀏覽器。',
        okLabel: '確定清除',
        okClass: 'btn-primary',
        onConfirm: function () {
          Api.clearDemoStorage()
            .then(function (fresh) {
              clearMyBookingIds();
              store.services = fresh.services || [];
              store.stylists = fresh.stylists || [];
              store.customers = fresh.customers || [];
              store.bookings = fresh.bookings || [];
              ui.ownerTab = 'timeline';
              ui.customerTab = 'book';
              ui.timelineDate = D.getTodayISO();
              ui.customerSearch = '';
              ui.customerFilter = 'all';
              ui.pushSentMap = {};
              ui.wizard = createEmptyWizard();
              closeDrawer();
              renderAll();
              showToast('已清除示範資料');
            });
        }
      });
    });

    // 通用確認對話框
    var confirmBackdrop = document.getElementById('confirm-backdrop');
    document.getElementById('confirm-cancel').addEventListener('click', closeConfirmDialog);
    confirmBackdrop.addEventListener('click', function (e) {
      if (e.target === confirmBackdrop) closeConfirmDialog();
    });
    document.getElementById('confirm-ok').addEventListener('click', function () {
      var action = ui.confirmAction;
      closeConfirmDialog();
      if (action && typeof action.onConfirm === 'function') {
        action.onConfirm();
      }
    });

    // 顧客端底部導覽（立即預約 / 我的預約）
    document.querySelectorAll('#customer-bottom-nav .nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.customerTab = btn.dataset.custTab;
        renderCustomerView();
        var sc = document.getElementById('customer-scroll');
        if (sc) sc.scrollTop = 0;
      });
    });

    // 老闆後台底部導覽
    document.querySelectorAll('#owner-bottom-nav .nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.ownerTab = btn.dataset.tab;
        renderOwnerView();
        var sc = document.getElementById('owner-scroll');
        if (sc) sc.scrollTop = 0;
      });
    });

    // 顧客端點擊委派
    document.getElementById('customer-content').addEventListener('click', function (e) {
      var target = e.target.closest('button');
      if (!target) return;

      if (target.dataset.custCat) {
        ui.wizard.category = target.dataset.custCat;
        renderCustomerView();
        return;
      }
      if (target.dataset.pickService) {
        ui.wizard.serviceId = target.dataset.pickService;
        ui.wizard.startTime = null;
        renderCustomerView();
        return;
      }
      if (target.dataset.pickStylist) {
        ui.wizard.stylistId = target.dataset.pickStylist;
        ui.wizard.startTime = null;
        renderCustomerView();
        return;
      }
      if (target.dataset.pickDate) {
        ui.wizard.date = target.dataset.pickDate;
        ui.wizard.startTime = null;
        renderCustomerView();
        return;
      }
      if (target.dataset.pickTime) {
        ui.wizard.startTime = target.dataset.pickTime;
        renderCustomerView();
        return;
      }
      if (target.dataset.stepJump) {
        ui.wizard.step = Number(target.dataset.stepJump);
        renderCustomerView();
        return;
      }
      if (target.dataset.gotoStep) {
        ui.wizard.step = Number(target.dataset.gotoStep);
        ui.wizard.errors = {};
        renderCustomerView();
        var sc = document.getElementById('customer-scroll');
        if (sc) sc.scrollTop = 0;
        return;
      }
      if (target.id === 'btn-autofill-customer') {
        var sample = DEMO_CUSTOMER_SAMPLES[ui.sampleIdx % DEMO_CUSTOMER_SAMPLES.length];
        ui.sampleIdx += 1;
        ui.wizard.name = sample.name;
        ui.wizard.phone = sample.phone;
        ui.wizard.note = sample.note;
        ui.wizard.errors = {};
        renderCustomerView();
        showToast('已帶入示範聯絡資料', false, 'autofill');
        return;
      }
      if (target.dataset.downloadIcs) {
        var bk = getBooking(target.dataset.downloadIcs);
        if (bk) downloadICS(bk);
        return;
      }
      if (target.id === 'btn-jump-owner') {
        var confirmed = getBooking(ui.wizard.confirmedBookingId);
        if (confirmed) ui.timelineDate = confirmed.date;
        ui.ownerTab = 'timeline';
        setActiveView('owner');
        return;
      }
      if (target.id === 'btn-goto-my-bookings') {
        ui.customerTab = 'my';
        ui.wizard.confirmedBookingId = null;
        renderCustomerView();
        return;
      }
      if (target.id === 'btn-book-again' || target.id === 'btn-my-new-booking') {
        ui.customerTab = 'book';
        ui.wizard = createEmptyWizard();
        renderCustomerView();
        var sc2 = document.getElementById('customer-scroll');
        if (sc2) sc2.scrollTop = 0;
        return;
      }
      if (target.dataset.myReschedule) {
        openRescheduleDrawer(target.dataset.myReschedule, 'customer');
        return;
      }
      if (target.dataset.myCancel) {
        var bkCancel = getBooking(target.dataset.myCancel);
        if (!bkCancel) return;
        var svcC = getService(bkCancel.serviceId);
        openConfirmDialog({
          title: '確定取消這筆預約？',
          desc: '即將取消「' + (svcC ? svcC.name : '預約') + '（' + D.formatDateTW(bkCancel.date) + ' ' + bkCancel.startTime + '）」。取消後將立即釋放該時段並通知店家後台。',
          okLabel: '確定取消',
          okClass: 'btn-danger',
          onConfirm: function () {
            Api.cancelBooking(bkCancel.id, '顧客於我的預約取消')
              .then(function () { return refreshFromBackend(false); })
              .then(function () {
                showToast('預約已取消，時段已釋放並同步店家後台');
              })
              .catch(function (err) {
                showToast(err.message || '取消失敗', true);
              });
          }
        });
      }
    });

    document.getElementById('customer-content').addEventListener('click', function (e) {
      var link = e.target.closest('#submit-privacy-link');
      if (!link) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var notice = document.getElementById('demo-privacy-notice');
      if (!notice) return;
      e.preventDefault();
      notice.scrollIntoView({ behavior: 'instant', block: 'start' });
      notice.focus({ preventScroll: true });
    });

    // 顧客端表單輸入與送出
    document.getElementById('customer-content').addEventListener('input', function (e) {
      if (e.target.id === 'cust-name-input') ui.wizard.name = e.target.value;
      if (e.target.id === 'cust-phone-input') ui.wizard.phone = e.target.value;
      if (e.target.id === 'cust-note-input') ui.wizard.note = e.target.value;
    });

    document.getElementById('customer-content').addEventListener('submit', function (e) {
      if (e.target.id !== 'customer-booking-form') return;
      e.preventDefault();

      var w = ui.wizard;
      var errors = {};
      if (!w.name.trim()) errors.name = '請輸入預約姓名';
      if (!isValidTWPhone(w.phone)) errors.phone = '請輸入正確的台灣手機號碼（09 開頭共 10 碼）';

      if (Object.keys(errors).length) {
        w.errors = errors;
        renderCustomerView();
        return;
      }

      var profile = Liff.getProfile();
      Api.createBooking({
        serviceId: w.serviceId,
        stylistId: w.stylistId,
        date: w.date,
        startTime: w.startTime,
        customerName: w.name.trim(),
        customerPhone: w.phone.trim(),
        note: w.note.trim(),
        source: 'line',
        lineUserId: profile && profile.userId ? profile.userId : ''
      })
        .then(function (res) {
          var created = res.booking;
          saveMyBookingId(created.id, w.phone);
          return refreshFromBackend(false).then(function () { return created; });
        })
        .then(function (created) {
          var svc = getService(created.serviceId);
          var st = getStylist(created.stylistId);
          Liff.sendBookingReceipt({
            shopName: SHOP_NAME,
            address: SHOP_ADDR,
            code: created.code,
            serviceName: svc ? svc.name : '',
            stylistName: st ? st.name : '',
            dateLabel: D.formatDateTW(created.date),
            startTime: created.startTime,
            priceLabel: formatNT(created.price)
          });

          w.confirmedBookingId = created.id;
          w.errors = {};
          renderAll();
          var sc = document.getElementById('customer-scroll');
          if (sc) sc.scrollTop = 0;
          showToast('示範預約完成，已同步老闆後台並鎖定時段', false, true);
        })
        .catch(function (err) {
          if (err && err.status === 409) {
            w.step = 3;
            w.startTime = null;
            refreshFromBackend(false);
          }
          showToast((err && err.message) || '送出預約失敗', true);
        });
    });

    // 老闆後台點擊委派
    document.getElementById('owner-content').addEventListener('click', function (e) {
      var target = e.target.closest('button');
      if (!target) return;

      if (target.id === 'btn-open-walkin') {
        openWalkinDrawer();
        return;
      }
      if (target.dataset.timelineDate) {
        ui.timelineDate = target.dataset.timelineDate;
        renderOwnerView();
        return;
      }
      if (target.dataset.setStatus) {
        var bkId = target.dataset.setStatus;
        var nextStatus = target.dataset.status;
        if (!D.STATUS_META[nextStatus]) return;

        var doUpdate = function () {
          Api.updateBooking(bkId, { status: nextStatus })
            .then(function () { return refreshFromBackend(false); })
            .then(function () {
              var msg = '已更新狀態為「' + D.STATUS_META[nextStatus].label + '」';
              if (nextStatus === 'no_show') msg += '，已同步顧客放鳥紀錄';
              if (nextStatus === 'cancelled') msg += '，已釋放時段並移出營業額';
              showToast(msg);
            })
            .catch(function (err) {
              showToast((err && err.message) || '更新狀態失敗', true);
            });
        };

        if (nextStatus === 'cancelled') {
          openConfirmDialog({
            title: '確定將此預約設為「已取消」？',
            desc: '取消後將釋放該師傅時段，並自今日預估營業額中排除，顧客端「我的預約」也會同步顯示已取消。',
            okLabel: '確定取消',
            okClass: 'btn-danger',
            onConfirm: doUpdate
          });
        } else {
          doUpdate();
        }
        return;
      }
      if (target.dataset.openReschedule) {
        openRescheduleDrawer(target.dataset.openReschedule, 'owner');
        return;
      }
      if (target.dataset.toggleOff) {
        var st = getStylist(target.dataset.toggleOff);
        if (!st) return;
        var nextOff = !st.isDayOffToday;
        Api.updateStylist(st.id, { isDayOffToday: nextOff })
          .then(function () { return refreshFromBackend(false); })
          .then(function () {
            showToast(st.name + (nextOff ? ' 已設為「今日公休」，顧客端已同步阻擋' : ' 已恢復「營業中」，顧客端已同步開放'));
          })
          .catch(function (err) {
            showToast((err && err.message) || '更新班表失敗', true);
          });
        return;
      }
      if (target.dataset.custFilter) {
        ui.customerFilter = target.dataset.custFilter;
        renderOwnerView();
        return;
      }
      if (target.dataset.toggleVip) {
        var c = getCustomer(target.dataset.toggleVip);
        if (!c) return;
        var nextVip = !c.isVip;
        Api.updateCustomer(c.id, { isVip: nextVip })
          .then(function () { return refreshFromBackend(false); })
          .then(function () {
            showToast(c.name + (nextVip ? ' 已標記為貴賓' : ' 已取消貴賓標籤'));
          })
          .catch(function (err) {
            showToast((err && err.message) || '更新顧客失敗', true);
          });
        return;
      }
      if (target.id === 'btn-export-csv') {
        Api.exportCustomersCsv()
          .then(function (res) {
            triggerDownload(res.blob, res.filename);
            showToast('已匯出顧客名單試算表（共 ' + store.customers.length + ' 筆）');
          })
          .catch(function (err) {
            showToast((err && err.message) || '名單匯出失敗', true);
          });
        return;
      }
      if (target.dataset.pushStylist) {
        ui.pushStylistId = target.dataset.pushStylist;
        renderOwnerView();
        return;
      }
      if (target.dataset.sendPush) {
        var targetSt = getStylist(target.dataset.sendPush);
        Api.sendMorningSchedulePush(target.dataset.sendPush)
          .then(function (res) {
            var now = new Date();
            ui.pushSentMap[target.dataset.sendPush] = (res && res.sentAt) || (D.pad2(now.getHours()) + ':' + D.pad2(now.getMinutes()));
            renderOwnerView();
            showToast((res && res.simulated === false ? '已透過 LINE 推播給 ' : '已模擬推播今日班表給 ') + (targetSt ? targetSt.name : '師傅'));
          })
          .catch(function (err) {
            showToast((err && err.message) || '推播失敗', true);
          });
      }
    });

    // 顧客搜尋
    document.getElementById('owner-content').addEventListener('input', function (e) {
      if (e.target.id === 'owner-cust-search') {
        var cursor = e.target.selectionStart;
        ui.customerSearch = e.target.value;
        renderOwnerView();
        var nextInput = document.getElementById('owner-cust-search');
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(cursor, cursor); } catch (err) {}
        }
      }
    });

    // 師傅班表時間下拉
    document.getElementById('owner-content').addEventListener('change', function (e) {
      var stId = e.target.dataset.shiftStart || e.target.dataset.shiftEnd;
      if (!stId) return;
      var st = getStylist(stId);
      if (!st) return;
      var patch = e.target.dataset.shiftStart
        ? { startHour: e.target.value }
        : { endHour: e.target.value };
      Api.updateStylist(stId, patch)
        .then(function () { return refreshFromBackend(false); })
        .then(function () {
          showToast('已更新 ' + st.name + ' 班表時間，顧客端已同步');
        })
        .catch(function (err) {
          showToast((err && err.message) || '更新時間失敗', true);
        });
    });

    // 底部抽屜事件
    var drawerBackdrop = document.getElementById('drawer-backdrop');
    drawerBackdrop.addEventListener('click', function (e) {
      if (e.target === drawerBackdrop || e.target.closest('[data-close-drawer]')) {
        closeDrawer();
        return;
      }
      var btn = e.target.closest('button');
      if (!btn || !ui.drawer) return;

      if (btn.dataset.drawerTime) {
        ui.drawer.startTime = btn.dataset.drawerTime;
        ui.drawer.error = '';
        renderDrawer();
        return;
      }
      if (btn.id === 'btn-drawer-autofill') {
        var s = DEMO_CUSTOMER_SAMPLES[ui.sampleIdx % DEMO_CUSTOMER_SAMPLES.length];
        ui.sampleIdx += 1;
        ui.drawer.name = s.name;
        ui.drawer.phone = s.phone;
        ui.drawer.note = '電話急約補單';
        ui.drawer.error = '';
        renderDrawer();
      }
    });

    drawerBackdrop.addEventListener('change', function (e) {
      if (!ui.drawer) return;
      if (e.target.id === 'dr-service') {
        ui.drawer.serviceId = e.target.value;
        ui.drawer.startTime = null;
        renderDrawer();
      } else if (e.target.id === 'dr-stylist') {
        ui.drawer.stylistId = e.target.value;
        ui.drawer.startTime = null;
        renderDrawer();
      } else if (e.target.id === 'dr-date') {
        ui.drawer.date = e.target.value;
        ui.drawer.startTime = null;
        if (ui.drawer.stylistId !== 'auto') {
          var chosen = getStylist(ui.drawer.stylistId);
          if (chosen && D.isStylistOffOnDate(chosen, ui.drawer.date) && ui.drawer.type === 'walkin') {
            ui.drawer.stylistId = 'auto';
          }
        }
        renderDrawer();
      }
    });

    drawerBackdrop.addEventListener('input', function (e) {
      if (!ui.drawer) return;
      if (e.target.id === 'dr-name') ui.drawer.name = e.target.value;
      if (e.target.id === 'dr-phone') ui.drawer.phone = e.target.value;
      if (e.target.id === 'dr-note') ui.drawer.note = e.target.value;
    });

    drawerBackdrop.addEventListener('submit', function (e) {
      if (e.target.id !== 'drawer-form' || !ui.drawer) return;
      e.preventDefault();
      var dr = ui.drawer;

      if (!dr.startTime) {
        dr.error = '請先選擇一個可用的空檔時段';
        renderDrawer();
        return;
      }

      if (dr.type === 'walkin') {
        if (!dr.name.trim()) {
          dr.error = '請輸入顧客姓名';
          renderDrawer();
          return;
        }
        if (!isValidTWPhone(dr.phone)) {
          dr.error = '請輸入正確的台灣手機號碼（09 開頭 10 碼）';
          renderDrawer();
          return;
        }

        Api.createBooking({
          serviceId: dr.serviceId,
          stylistId: dr.stylistId,
          date: dr.date,
          startTime: dr.startTime,
          customerName: dr.name.trim(),
          customerPhone: dr.phone.trim(),
          note: dr.note.trim(),
          source: 'phone'
        })
          .then(function () {
            ui.timelineDate = dr.date;
            closeDrawer();
            return refreshFromBackend(false);
          })
          .then(function () {
            showToast('已幫電話客補單，顧客端同步標為「已約滿」');
          })
          .catch(function (err) {
            dr.error = (err && err.message) || '建單失敗';
            dr.startTime = null;
            renderDrawer();
          });
      } else {
        Api.updateBooking(dr.bookingId, {
          stylistId: dr.stylistId,
          date: dr.date,
          startTime: dr.startTime,
          status: 'rescheduled'
        })
          .then(function () {
            ui.timelineDate = dr.date;
            closeDrawer();
            return refreshFromBackend(false);
          })
          .then(function () {
            showToast('改期完成，已同步更新雙端狀態與防撞單時段');
          })
          .catch(function (err) {
            dr.error = (err && err.message) || '改期失敗';
            dr.startTime = null;
            renderDrawer();
          });
      }
    });

    // 跨分頁即時同步（demo 模式）
    window.addEventListener('storage', function (e) {
      if (Api.getMode() === 'demo' && e.key === Api.getStorageKey()) {
        refreshFromBackend(false);
      }
    });
  }

  /* ========================================================================
     啟動流程
     ======================================================================== */
  updatePhoneClock();
  setInterval(updatePhoneClock, 30000);
  bindEvents();

  Liff.init()
    .then(function () {
      var profile = Liff.getProfile();
      if (profile && profile.displayName && !ui.wizard.name) {
        ui.wizard.name = profile.displayName;
      }
      return refreshFromBackend(true);
    })
    .catch(function () {
      return refreshFromBackend(false);
    });

  (function initBrandThemeSystem() {
    function run() {
      applyBrandTheme(initialTheme);
      applyStoreBrandDOM();
      document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var nextTheme = applyBrandTheme(btn.getAttribute('data-set-theme'));
          showToast('已切換主題色系：' + btn.textContent.trim(), 'success');
          initialTheme = nextTheme;
        });
      });
      var mobileThemeBtn = document.getElementById('mobile-theme-cycle');
      if (mobileThemeBtn) {
        mobileThemeBtn.addEventListener('click', function () {
          var nextIdx = (VALID_THEMES.indexOf(initialTheme) + 1) % VALID_THEMES.length;
          initialTheme = applyBrandTheme(VALID_THEMES[nextIdx]);
          var labels = { rose: '柔霧玫瑰', emerald: '墨綠暖金', cream: '奶油奶茶', apricot: '暖陽杏橘', roast: '深焙木質' };
          showToast('已切換主題：' + labels[initialTheme], 'success');
        });
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
  })();

  const phraseSegmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("zh-Hant", { granularity: "word" }) : null;
  function protectPhrases(root) {
    const overlapProtected = ["耳圈染", "毛長", "店內", "資料卡", "示範站", "鍵名", "撞色", "假資料"];
    const phrases = ["耳圈染", "毛長", "店內", "資料卡", "示範站", "鍵名", "撞色", "假資料", "5 公斤", "公斤", "示範用小型犬", "示範犬種", "3 歲", "8 歲", "分鐘）", "不會", "自動", "訊息", "改期", "任何", "參考", "瀏覽器", "溝通", "整理", "暫存", "保存", "使用", "包含", "是否", "同樣", "毛躁", "加厚", "正式系統", "還原", "示範用", "已結紮", "示範顧客 A", "示範顧客 B", "示範顧客", "注意事項", "性別", "陌生環境", "勾選同意", "示範電話", "勾選", "總計", "資料", "示範", "同意", "保濕", "保留", "個性", "健康", "全站", "基礎", "填寫", "客製", "寵物", "居家", "建立", "手機", "提醒", "操作", "教學", "時長", "正式", "注意", "病史", "目前", "短毛", "稱呼", "系統", "肩頸", "蒐集", "蓬鬆", "瀏海", "造型", "跨境", "電棒", "頁面", "項目", "預約", "設定", "觀察", "告知", "重新"];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, textarea, .nowrap-phrase")) continue;
      const text = node.textContent;
      const dynamicWords = new Map();
      if (phraseSegmenter) {
        for (const part of phraseSegmenter.segment(text)) {
          const word = part.segment;
          if (part.isWordLike && word.length >= 2 && word.length <= 12 && /[\u3400-\u9fff]/.test(word)) dynamicWords.set(part.index, word);
        }
      }
      const matchPhrase = (pos) => {
        let found = null;
        for (const p of phrases) {
          if (text.startsWith(p, pos) && (!found || p.length > found.length)) found = p;
        }
        const dynamic = dynamicWords.get(pos);
        if (dynamic && (!found || dynamic.length > found.length)) found = dynamic;
        if (found) {
          // 前段詞語若跨進指定詞語，合併成一整段，避免指定詞語被拆開。
          let end = pos + found.length;
          for (let k = pos + 1; k < end; k++) {
            for (const p of overlapProtected) {
              if (text.startsWith(p, k) && k + p.length > end) end = k + p.length;
            }
          }
          found = text.slice(pos, end);
        }
        return found;
      };
      if (!dynamicWords.size && !phrases.some((p) => text.includes(p))) continue;
      const frag = document.createDocumentFragment();
      let i = 0;
      while (i < text.length) {
        const hit = matchPhrase(i);
        if (hit) {
          const span = document.createElement("span");
          span.className = "nowrap-phrase";
          span.textContent = hit;
          frag.appendChild(span);
          i += hit.length;
        } else {
          let j = i + 1;
          while (j < text.length && !matchPhrase(j)) j++;
          frag.appendChild(document.createTextNode(text.slice(i, j)));
          i = j;
        }
      }
      // 彈性或格狀版面中，同一段文字必須維持成單一項目，避免字詞之間多出空隙
      if (/flex|grid/.test(getComputedStyle(parent).display)) {
        const flow = document.createElement("span");
        flow.className = "phrase-flow";
        flow.appendChild(frag);
        parent.replaceChild(flow, node);
      } else {
        parent.replaceChild(frag, node);
      }
    }
  }
  let phraseBusy = false;
  function schedulePhraseProtect() {
    if (phraseBusy) return;
    phraseBusy = true;
    protectPhrases(document.body);
    phraseBusy = false;
  }
  schedulePhraseProtect();
  new MutationObserver(() => schedulePhraseProtect()).observe(document.body, { childList: true, subtree: true, characterData: true });

})();