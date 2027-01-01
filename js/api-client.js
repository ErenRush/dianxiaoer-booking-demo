'use strict';

/**
 * 店小二預約通｜統一資料存取介面層（demo / api 雙模式）
 * 實作方法：
 *   listBookings, createBooking, updateBooking, cancelBooking,
 *   listStylists, updateStylist, getSlots,
 *   listCustomers, updateCustomer, exportCustomersCsv, resetDemo,
 *   sendMorningSchedulePush, bootstrap
 */
(function () {
  var STORAGE_KEY = 'dianxiaoer_booking_demo_v3';
  var LEGACY_STORAGE_KEYS = ['dianxiaoer_booking_demo_v2', 'dianxiaoer_my_booking_ids_v2'];
  var WEEKDAYS_TW = ['日', '一', '二', '三', '四', '五', '六'];

  var STATUS_META = {
    pending: { label: '待到店', badgeClass: 'badge-status-pending', shortLabel: '待到店' },
    arrived: { label: '已到店', badgeClass: 'badge-status-arrived', shortLabel: '已到店' },
    completed: { label: '已完成', badgeClass: 'badge-status-completed', shortLabel: '已完成' },
    rescheduled: { label: '改期', badgeClass: 'badge-status-rescheduled', shortLabel: '改期' },
    no_show: { label: '放鳥', badgeClass: 'badge-status-no_show', shortLabel: '放鳥' },
    cancelled: { label: '已取消', badgeClass: 'badge-status-cancelled', shortLabel: '已取消' }
  };

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function toISODate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseISODate(iso) {
    var parts = String(iso || '').split('-');
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function getTodayISO() {
    return toISODate(new Date());
  }

  function addDaysISO(baseISO, days) {
    var d = parseISODate(baseISO);
    d.setDate(d.getDate() + days);
    return toISODate(d);
  }

  function formatDateTW(iso) {
    var d = parseISODate(iso);
    return (d.getMonth() + 1) + '/' + d.getDate() + '（' + WEEKDAYS_TW[d.getDay()] + '）';
  }

  function formatDateCompactNoDash(iso) {
    return String(iso || '').replace(/-/g, '');
  }

  function timeToMinutes(hhmm) {
    var p = String(hhmm || '00:00').split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }

  function minutesToTime(mins) {
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }

  function normalizePhone(raw) {
    return String(raw || '').replace(/[\s\-()]/g, '');
  }

  function formatPhonePretty(raw) {
    return String(raw || '').trim() ? '示範電話' : '';
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function generateBookingCode(iso, bookings) {
    var dayPart = formatDateCompactNoDash(iso);
    var seq = (bookings ? bookings.length : 0) + 1;
    var code = 'MG-' + dayPart + '-' + ('000' + seq).slice(-3);
    while (bookings && bookings.some(function (b) { return b.code === code; })) {
      seq += 1;
      code = 'MG-' + dayPart + '-' + ('000' + seq).slice(-3);
    }
    return code;
  }

  function createSeedData() {
    var today = getTodayISO();
    var d1 = addDaysISO(today, 1);
    var d2 = addDaysISO(today, 2);
    var d3 = addDaysISO(today, 3);
    var d4 = addDaysISO(today, 4);

    var services = [
      { id: 'svc_cut_style', category: '剪髮', icon: 'scissors', tag: '人氣首選', name: '質感設計剪髮', desc: '含洗髮、頭皮舒壓按摩與居家整理教學。', price: 800, duration: 60 },
      { id: 'svc_cut_bangs', category: '剪髮', icon: 'comb', tag: '快速煥新', name: '瀏海修剪與造型', desc: '修飾臉型八字瀏海、空氣瀏海微調與電棒吹整。', price: 350, duration: 30 },
      { id: 'svc_cut_men', category: '剪髮', icon: 'clipper', tag: '高回訪', name: '男士俐落剪洗', desc: '漸層推剪、線條雕塑與快速造型建議。', price: 650, duration: 45 },
      { id: 'svc_color_single', category: '染燙', icon: 'brush', tag: '高回訪', name: '霧感單色染髮', desc: '顯白日系冷茶／霧棕調，含染前頭皮隔離。', price: 2400, duration: 120 },
      { id: 'svc_perm_kr', category: '染燙', icon: 'wave', tag: '限量推薦', name: '韓系質感溫塑燙', desc: '氣墊燙、木馬捲自然蓬鬆，附燙後基礎修護。', price: 3200, duration: 150 },
      { id: 'svc_color_high', category: '染燙', icon: 'sparkle', tag: '質感必點', name: '設計挑染／耳圈染', desc: '低調層次光線染或耳圈撞色，褪色同樣耐看。', price: 2800, duration: 120 },
      { id: 'svc_care_tokio', category: '護髮', icon: 'droplet', tag: '修護首選', name: '京喚羽深層結構護髮', desc: '五劑式角蛋白修護，改善染燙乾燥毛躁。', price: 1600, duration: 60 },
      { id: 'svc_care_scalp', category: '護髮', icon: 'leaf', tag: '舒壓推薦', name: '頭皮淨化舒壓 SPA', desc: '微米氣泡清潔毛囊、草本精油放鬆肩頸。', price: 1200, duration: 45 },
      { id: 'svc_nail_gel', category: '美甲', icon: 'polish', tag: '人氣首選', name: '單色／貓眼凝膠美甲', desc: '含精緻甘皮保養、建構加厚與手部保濕。', price: 1300, duration: 90 },
      { id: 'svc_nail_art', category: '美甲', icon: 'gem', tag: '限量推薦', name: '輕奢手繪款式凝膠', desc: '暈染、鏡面或珍珠點綴客製設計（4–6 指）。', price: 1900, duration: 120 }
    ];

    var stylists = [
      {
        id: 'sty_xiaokai',
        name: '小凱',
        title: '首席總監',
        specialty: '剪染專精',
        categories: ['剪髮', '染燙'],
        avatar: 'assets/xiaokai.svg',
        accentColor: '#103D33',
        rating: 4.9,
        years: 12,
        skills: ['日系層次', '霧感染髮', '輪廓調整'],
        startHour: '10:00',
        endHour: '20:00',
        isDayOffToday: false
      },
      {
        id: 'sty_mina',
        name: '米娜',
        title: '資深設計師',
        specialty: '韓系燙髮',
        categories: ['染燙', '剪髮', '護髮'],
        avatar: 'assets/mina.svg',
        accentColor: '#8C4256',
        rating: 4.9,
        years: 8,
        skills: ['氣墊溫塑燙', '八字瀏海', '京喚羽'],
        startHour: '10:00',
        endHour: '20:00',
        isDayOffToday: false
      },
      {
        id: 'sty_youxi',
        name: '優希',
        title: '美甲暨護髮師',
        specialty: '質感美甲',
        categories: ['美甲', '護髮'],
        avatar: 'assets/youxi.svg',
        accentColor: '#5A4580',
        rating: 5.0,
        years: 7,
        skills: ['貓眼凝膠', '暈染彩繪', '頭皮SPA'],
        startHour: '11:00',
        endHour: '20:00',
        isDayOffToday: false
      },
      {
        id: 'sty_allen',
        name: '艾倫',
        title: '造型設計師',
        specialty: '男士／挑染',
        categories: ['剪髮', '染燙', '護髮'],
        avatar: 'assets/allen.svg',
        accentColor: '#285069',
        rating: 4.8,
        years: 6,
        skills: ['漸層推剪', '耳圈挑染', '油頭造型'],
        startHour: '11:00',
        endHour: '21:00',
        isDayOffToday: false
      }
    ];

    // 種子顧客歷史資料：來店次數與累計消費依歷史服務合理推算且自然一致
    var customers = [
      { id: 'cust_01', name: '示範顧客 A', phone: '0900000000', lineUserId: 'demo_user_chen', isVip: true, baseVisits: 9, baseNoShows: 0, baseSpend: 16400, lastHistoryDate: addDaysISO(today, -18), lastHistoryService: '韓系質感溫塑燙' },
      { id: 'cust_02', name: '示範顧客 B', phone: '0900000001', isVip: true, baseVisits: 7, baseNoShows: 0, baseSpend: 11800, lastHistoryDate: addDaysISO(today, -24), lastHistoryService: '霧感單色染髮' },
      { id: 'cust_03', name: '示範顧客 C', phone: '0900000002', isVip: true, baseVisits: 6, baseNoShows: 0, baseSpend: 9600, lastHistoryDate: addDaysISO(today, -14), lastHistoryService: '輕奢手繪款式凝膠' },
      { id: 'cust_04', name: '示範顧客 D', phone: '0900000003', isVip: false, baseVisits: 3, baseNoShows: 0, baseSpend: 4200, lastHistoryDate: addDaysISO(today, -32), lastHistoryService: '京喚羽深層結構護髮' },
      { id: 'cust_05', name: '示範顧客 E', phone: '0900000004', isVip: false, baseVisits: 4, baseNoShows: 0, baseSpend: 2750, lastHistoryDate: addDaysISO(today, -21), lastHistoryService: '男士俐落剪洗' },
      { id: 'cust_06', name: '示範顧客 F', phone: '0900000005', isVip: false, baseVisits: 2, baseNoShows: 0, baseSpend: 3100, lastHistoryDate: addDaysISO(today, -40), lastHistoryService: '單色／貓眼凝膠美甲' },
      { id: 'cust_07', name: '示範顧客 G', phone: '0900000006', isVip: false, baseVisits: 3, baseNoShows: 0, baseSpend: 4250, lastHistoryDate: addDaysISO(today, -29), lastHistoryService: '設計挑染／耳圈染' },
      { id: 'cust_08', name: '示範顧客 H', phone: '0900000007', isVip: false, baseVisits: 2, baseNoShows: 1, baseSpend: 1300, lastHistoryDate: addDaysISO(today, -45), lastHistoryService: '男士俐落剪洗' },
      { id: 'cust_09', name: '示範顧客 I', phone: '0900000008', isVip: false, baseVisits: 2, baseNoShows: 0, baseSpend: 2800, lastHistoryDate: addDaysISO(today, -27), lastHistoryService: '頭皮淨化舒壓 SPA' },
      { id: 'cust_10', name: '示範顧客 J', phone: '0900000009', isVip: false, baseVisits: 2, baseNoShows: 1, baseSpend: 1600, lastHistoryDate: addDaysISO(today, -36), lastHistoryService: '質感設計剪髮' },
      { id: 'cust_11', name: '示範顧客 K', phone: '0900000000', isVip: false, baseVisits: 3, baseNoShows: 0, baseSpend: 2250, lastHistoryDate: addDaysISO(today, -22), lastHistoryService: '男士俐落剪洗' },
      { id: 'cust_12', name: '示範顧客 L', phone: '0900000001', isVip: false, baseVisits: 4, baseNoShows: 0, baseSpend: 5600, lastHistoryDate: addDaysISO(today, -15), lastHistoryService: '質感設計剪髮' }
    ];

    var bookings = [
      {
        id: 'bk_t1', code: 'MG-' + formatDateCompactNoDash(today) + '-001',
        customerId: 'cust_01', serviceId: 'svc_cut_style', stylistId: 'sty_xiaokai',
        date: today, startTime: '10:30', duration: 60, price: 800,
        status: 'completed', source: 'line', note: '偏好髮尾打薄一點', isNew: false, createdAt: Date.now() - 86400000 * 2
      },
      {
        id: 'bk_t2', code: 'MG-' + formatDateCompactNoDash(today) + '-002',
        customerId: 'cust_02', serviceId: 'svc_color_single', stylistId: 'sty_mina',
        date: today, startTime: '11:00', duration: 120, price: 2400,
        status: 'arrived', source: 'line', note: '冷茶棕不要太紅', isNew: false, createdAt: Date.now() - 86400000
      },
      {
        id: 'bk_t3', code: 'MG-' + formatDateCompactNoDash(today) + '-003',
        customerId: 'cust_03', serviceId: 'svc_nail_gel', stylistId: 'sty_youxi',
        date: today, startTime: '11:30', duration: 90, price: 1300,
        status: 'pending', source: 'line', note: '想做奶茶貓眼款', isNew: false, createdAt: Date.now() - 72000000
      },
      {
        id: 'bk_t4', code: 'MG-' + formatDateCompactNoDash(today) + '-004',
        customerId: 'cust_08', serviceId: 'svc_cut_men', stylistId: 'sty_allen',
        date: today, startTime: '12:00', duration: 45, price: 650,
        status: 'no_show', source: 'phone', note: '聯絡未接聽', isNew: false, createdAt: Date.now() - 60000000
      },
      {
        id: 'bk_t5', code: 'MG-' + formatDateCompactNoDash(today) + '-005',
        customerId: 'cust_04', serviceId: 'svc_color_high', stylistId: 'sty_xiaokai',
        date: today, startTime: '13:30', duration: 120, price: 2800,
        status: 'pending', source: 'line', note: '耳圈想搭霧灰米色', isNew: false, createdAt: Date.now() - 48000000
      },
      {
        id: 'bk_t6', code: 'MG-' + formatDateCompactNoDash(today) + '-006',
        customerId: 'cust_09', serviceId: 'svc_care_tokio', stylistId: 'sty_mina',
        date: today, startTime: '14:30', duration: 60, price: 1600,
        status: 'rescheduled', source: 'line', note: '從早上 10:00 改期至下午', isNew: false, createdAt: Date.now() - 40000000
      },
      {
        id: 'bk_t7', code: 'MG-' + formatDateCompactNoDash(today) + '-007',
        customerId: 'cust_06', serviceId: 'svc_nail_art', stylistId: 'sty_youxi',
        date: today, startTime: '15:00', duration: 120, price: 1900,
        status: 'pending', source: 'line', note: '自備圖片討論配色', isNew: false, createdAt: Date.now() - 32000000
      },
      {
        id: 'bk_t8', code: 'MG-' + formatDateCompactNoDash(today) + '-008',
        customerId: 'cust_05', serviceId: 'svc_cut_men', stylistId: 'sty_allen',
        date: today, startTime: '16:30', duration: 45, price: 650,
        status: 'pending', source: 'phone', note: '電話老客預約', isNew: false, createdAt: Date.now() - 26000000
      },
      {
        id: 'bk_f1', code: 'MG-' + formatDateCompactNoDash(d1) + '-001',
        customerId: 'cust_12', serviceId: 'svc_perm_kr', stylistId: 'sty_mina',
        date: d1, startTime: '10:30', duration: 150, price: 3200,
        status: 'pending', source: 'line', note: '韓系水波紋大捲', isNew: false, createdAt: Date.now() - 20000000
      },
      {
        id: 'bk_f2', code: 'MG-' + formatDateCompactNoDash(d1) + '-002',
        customerId: 'cust_07', serviceId: 'svc_cut_men', stylistId: 'sty_allen',
        date: d1, startTime: '13:00', duration: 45, price: 650,
        status: 'pending', source: 'line', note: '', isNew: false, createdAt: Date.now() - 18000000
      },
      {
        id: 'bk_f3', code: 'MG-' + formatDateCompactNoDash(d1) + '-003',
        customerId: 'cust_01', serviceId: 'svc_nail_gel', stylistId: 'sty_youxi',
        date: d1, startTime: '14:00', duration: 90, price: 1300,
        status: 'pending', source: 'line', note: '卸甲重做單色', isNew: false, createdAt: Date.now() - 16000000
      },
      {
        id: 'bk_f4', code: 'MG-' + formatDateCompactNoDash(d1) + '-004',
        customerId: 'cust_11', serviceId: 'svc_cut_style', stylistId: 'sty_xiaokai',
        date: d1, startTime: '16:00', duration: 60, price: 800,
        status: 'pending', source: 'phone', note: '', isNew: false, createdAt: Date.now() - 15000000
      },
      {
        id: 'bk_f5', code: 'MG-' + formatDateCompactNoDash(d2) + '-001',
        customerId: 'cust_02', serviceId: 'svc_care_scalp', stylistId: 'sty_xiaokai',
        date: d2, startTime: '11:00', duration: 45, price: 1200,
        status: 'pending', source: 'line', note: '加強肩頸舒壓', isNew: false, createdAt: Date.now() - 14000000
      },
      {
        id: 'bk_f6', code: 'MG-' + formatDateCompactNoDash(d2) + '-002',
        customerId: 'cust_03', serviceId: 'svc_color_single', stylistId: 'sty_mina',
        date: d2, startTime: '14:00', duration: 120, price: 2400,
        status: 'pending', source: 'line', note: '', isNew: false, createdAt: Date.now() - 12000000
      },
      {
        id: 'bk_f7', code: 'MG-' + formatDateCompactNoDash(d3) + '-001',
        customerId: 'cust_04', serviceId: 'svc_nail_art', stylistId: 'sty_youxi',
        date: d3, startTime: '13:00', duration: 120, price: 1900,
        status: 'pending', source: 'line', note: '法式微金邊設計', isNew: false, createdAt: Date.now() - 10000000
      },
      {
        id: 'bk_f8', code: 'MG-' + formatDateCompactNoDash(d3) + '-002',
        customerId: 'cust_10', serviceId: 'svc_cut_style', stylistId: 'sty_allen',
        date: d3, startTime: '15:30', duration: 60, price: 800,
        status: 'pending', source: 'phone', note: '已提醒務必準時', isNew: false, createdAt: Date.now() - 9000000
      },
      {
        id: 'bk_f9', code: 'MG-' + formatDateCompactNoDash(d4) + '-001',
        customerId: 'cust_12', serviceId: 'svc_care_tokio', stylistId: 'sty_mina',
        date: d4, startTime: '11:30', duration: 60, price: 1600,
        status: 'pending', source: 'line', note: '', isNew: false, createdAt: Date.now() - 8000000
      }
    ];

    return {
      version: 2,
      seedDate: today,
      services: services,
      stylists: stylists,
      customers: customers,
      bookings: bookings
    };
  }

  /* ========================================================================
     共用的時段防撞與顧客統計邏輯
     ======================================================================== */
  function isStylistOffOnDate(stylist, isoDate) {
    if (!stylist) return true;
    return isoDate === getTodayISO() && Boolean(stylist.isDayOffToday);
  }

  function isBookingBlockingSlot(bk) {
    return bk && bk.status !== 'cancelled' && bk.status !== 'no_show';
  }

  function isSlotAvailableForStylist(store, stylist, isoDate, startTime, duration, excludeBookingId) {
    if (!stylist) return false;
    if (isStylistOffOnDate(stylist, isoDate)) return false;

    var sStart = timeToMinutes(startTime);
    var sEnd = sStart + duration;
    var shiftStart = timeToMinutes(stylist.startHour);
    var shiftEnd = timeToMinutes(stylist.endHour);

    if (sStart < shiftStart || sEnd > shiftEnd) return false;

    var hasConflict = (store.bookings || []).some(function (b) {
      if (excludeBookingId && b.id === excludeBookingId) return false;
      if (b.stylistId !== stylist.id) return false;
      if (b.date !== isoDate) return false;
      if (!isBookingBlockingSlot(b)) return false;
      var bStart = timeToMinutes(b.startTime);
      var bEnd = bStart + Number(b.duration || 60);
      return sStart < bEnd && bStart < sEnd;
    });

    return !hasConflict;
  }

  function pickAutoStylist(store, service, isoDate, startTime, excludeBookingId) {
    if (!service) return null;
    var candidates = (store.stylists || []).filter(function (st) {
      return isSlotAvailableForStylist(store, st, isoDate, startTime, service.duration, excludeBookingId);
    });
    if (!candidates.length) return null;

    candidates.sort(function (a, b) {
      var aMatch = a.categories && a.categories.indexOf(service.category) !== -1 ? 0 : 1;
      var bMatch = b.categories && b.categories.indexOf(service.category) !== -1 ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;

      var aCount = (store.bookings || []).filter(function (bk) {
        return bk.stylistId === a.id && bk.date === isoDate && isBookingBlockingSlot(bk);
      }).length;
      var bCount = (store.bookings || []).filter(function (bk) {
        return bk.stylistId === b.id && bk.date === isoDate && isBookingBlockingSlot(bk);
      }).length;
      return aCount - bCount;
    });

    return candidates[0];
  }

  function computeSlots(store, service, stylistId, isoDate, excludeBookingId) {
    if (!service) return [];
    var duration = Number(service.duration || 60);
    var pool = stylistId === 'auto'
      ? (store.stylists || []).filter(function (st) { return !isStylistOffOnDate(st, isoDate); })
      : (store.stylists || []).filter(function (st) { return st.id === stylistId; });

    if (!pool.length) return [];

    var minStart = Math.min.apply(null, pool.map(function (st) { return timeToMinutes(st.startHour); }));
    var maxEnd = Math.max.apply(null, pool.map(function (st) { return timeToMinutes(st.endHour); }));

    var slots = [];
    for (var m = minStart; m + duration <= maxEnd; m += 30) {
      var timeStr = minutesToTime(m);
      if (stylistId === 'auto') {
        var matched = pickAutoStylist(store, service, isoDate, timeStr, excludeBookingId);
        slots.push({
          time: timeStr,
          available: Boolean(matched),
          assignedStylistId: matched ? matched.id : null
        });
      } else {
        var target = pool[0];
        var ok = isSlotAvailableForStylist(store, target, isoDate, timeStr, duration, excludeBookingId);
        slots.push({
          time: timeStr,
          available: ok,
          assignedStylistId: ok ? target.id : null
        });
      }
    }
    return slots;
  }

  function getCustomerComputedStats(store, customer) {
    var custBookings = (store.bookings || []).filter(function (b) {
      return b.customerId === customer.id;
    });
    var visits = Number(customer.baseVisits || 0);
    var noShows = Number(customer.baseNoShows || 0);
    var spend = Number(customer.baseSpend || 0);
    var pendingVisits = 0;
    var pendingSpend = 0;
    var cancelledCount = 0;

    var latestDate = customer.lastHistoryDate || '';
    var latestService = customer.lastHistoryService || '';

    custBookings.forEach(function (b) {
      if (b.status === 'completed' || b.status === 'arrived') {
        visits += 1;
        spend += Number(b.price || 0);
      } else if (b.status === 'pending' || b.status === 'rescheduled') {
        pendingVisits += 1;
        pendingSpend += Number(b.price || 0);
      } else if (b.status === 'no_show') {
        noShows += 1;
      } else if (b.status === 'cancelled') {
        cancelledCount += 1;
      }
      if (b.status !== 'cancelled' && (!latestDate || b.date >= latestDate)) {
        var svc = (store.services || []).find(function (s) { return s.id === b.serviceId; });
        latestDate = b.date;
        latestService = svc ? svc.name : '預約服務';
      }
    });

    return {
      visits: visits,
      noShows: noShows,
      spend: spend,
      pendingVisits: pendingVisits,
      pendingSpend: pendingSpend,
      cancelledCount: cancelledCount,
      totalActiveBookings: visits + pendingVisits,
      latestDate: latestDate,
      latestService: latestService
    };
  }

  function isRevenueCounting(bk) {
    return bk && bk.status !== 'no_show' && bk.status !== 'cancelled';
  }

  /* ========================================================================
     Demo 實作（localStorage 持久化）
     ======================================================================== */
  function dropLegacyDemoKeys() {
    try {
      LEGACY_STORAGE_KEYS.forEach(function (key) {
        localStorage.removeItem(key);
      });
    } catch (e) {}
  }

  function readLocalStore() {
    dropLegacyDemoKeys();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.services) && Array.isArray(parsed.stylists) && Array.isArray(parsed.customers) && Array.isArray(parsed.bookings)) {
          return parsed;
        }
      }
    } catch (e) {
      // 若瀏覽器阻擋 localStorage 則建立記憶體預設資料
    }
    var fresh = createSeedData();
    writeLocalStore(fresh);
    return fresh;
  }

  function writeLocalStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      // 忽略無痕容量限制
    }
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeHttpError(status, message) {
    var err = new Error(message);
    err.status = status;
    return err;
  }

  function csvCell(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
  }

  function buildCsvContent(store) {
    var header = ['姓名', '手機', '顧客標籤', '來店次數', '預約中筆數', '未出席次數', '最近預約', '累計消費（元）', '待結金額（元）'];
    var rows = [header.map(csvCell).join(',')];

    store.customers.forEach(function (cust) {
      var stats = getCustomerComputedStats(store, cust);
      var tags = [];
      if (cust.isVip) tags.push('貴賓');
      if (stats.noShows > 0) tags.push('放鳥警示');
      if (!tags.length) tags.push(stats.visits >= 3 ? '熟客' : '一般顧客');

      var latestLabel = stats.latestDate
        ? formatDateTW(stats.latestDate) + ' ' + stats.latestService
        : '尚無紀錄';

      rows.push([
        cust.name,
        formatPhonePretty(cust.phone),
        tags.join('／'),
        stats.visits,
        stats.pendingVisits,
        stats.noShows,
        latestLabel,
        stats.spend,
        stats.pendingSpend
      ].map(csvCell).join(','));
    });

    return '\uFEFF' + rows.join('\r\n');
  }

  function createDemoAdapter() {
    var memoryStore = readLocalStore();

    function syncFromStorage() {
      memoryStore = readLocalStore();
      return memoryStore;
    }

    function commit(store) {
      memoryStore = store;
      writeLocalStore(store);
    }

    return {
      mode: 'demo',
      storageKey: STORAGE_KEY,

      bootstrap: function () {
        var s = syncFromStorage();
        return Promise.resolve({
          services: clone(s.services),
          stylists: clone(s.stylists),
          customers: clone(s.customers),
          bookings: clone(s.bookings),
          mode: 'demo',
          lineConfigured: false
        });
      },

      getHealth: function () {
        return Promise.resolve({ ok: true, mode: 'demo', lineMode: 'simulation' });
      },

      listBookings: function (params) {
        var s = syncFromStorage();
        var list = s.bookings.slice();
        if (params && params.date) {
          list = list.filter(function (b) { return b.date === params.date; });
        }
        if (params && params.phone) {
          var clean = normalizePhone(params.phone);
          list = list.filter(function (b) {
            var c = s.customers.find(function (x) { return x.id === b.customerId; });
            return c && normalizePhone(c.phone) === clean;
          });
        }
        return Promise.resolve(clone(list));
      },

      createBooking: function (payload) {
        var s = syncFromStorage();
        var svc = s.services.find(function (x) { return x.id === payload.serviceId; });
        if (!svc) return Promise.reject(makeHttpError(400, '找不到指定的服務項目'));
        if (!payload.date || !payload.startTime) return Promise.reject(makeHttpError(400, '請選擇預約日期與時段'));

        var assigned = payload.stylistId === 'auto'
          ? pickAutoStylist(s, svc, payload.date, payload.startTime, null)
          : s.stylists.find(function (st) { return st.id === payload.stylistId; });

        if (!assigned || !isSlotAvailableForStylist(s, assigned, payload.date, payload.startTime, svc.duration, null)) {
          return Promise.reject(makeHttpError(409, '該時段已被預約或師傅公休，請重新選擇'));
        }

        var cleanPhone = normalizePhone(payload.customerPhone);
        var wantedName = String(payload.customerName || '').trim();
        var phoneMatches = s.customers.filter(function (c) { return normalizePhone(c.phone) === cleanPhone; });
        var cust = phoneMatches.find(function (c) { return !wantedName || c.name === wantedName; }) || null;
        if (!cust && phoneMatches.length === 1 && !wantedName) cust = phoneMatches[0];
        if (!cust && payload.lineUserId) {
          cust = s.customers.find(function (c) { return c.lineUserId && c.lineUserId === payload.lineUserId; });
        }
        if (cust) {
          if (payload.customerName && payload.customerName.trim()) cust.name = payload.customerName.trim();
          if (payload.lineUserId) cust.lineUserId = payload.lineUserId;
        } else {
          cust = {
            id: makeId('cust'),
            name: String(payload.customerName || '顧客').trim(),
            phone: cleanPhone,
            lineUserId: payload.lineUserId || '',
            isVip: false,
            baseVisits: 0,
            baseNoShows: 0,
            baseSpend: 0,
            lastHistoryDate: '',
            lastHistoryService: ''
          };
          s.customers.unshift(cust);
        }

        var newBooking = {
          id: makeId('bk'),
          code: generateBookingCode(payload.date, s.bookings),
          customerId: cust.id,
          serviceId: svc.id,
          stylistId: assigned.id,
          date: payload.date,
          startTime: payload.startTime,
          duration: svc.duration,
          price: svc.price,
          status: 'pending',
          source: payload.source || 'line',
          note: String(payload.note || '').trim(),
          isNew: true,
          createdAt: Date.now()
        };

        s.bookings.push(newBooking);
        commit(s);
        return Promise.resolve({
          booking: clone(newBooking),
          customer: clone(cust),
          pushResult: { simulated: true, ok: true }
        });
      },

      updateBooking: function (id, patch) {
        var s = syncFromStorage();
        var bk = s.bookings.find(function (b) { return b.id === id; });
        if (!bk) return Promise.reject(makeHttpError(404, '找不到該筆預約'));

        var nextStylistId = patch.stylistId || bk.stylistId;
        var nextDate = patch.date || bk.date;
        var nextStart = patch.startTime || bk.startTime;
        var isRescheduling =
          nextStylistId !== bk.stylistId ||
          nextDate !== bk.date ||
          nextStart !== bk.startTime;

        if (isRescheduling) {
          var st = s.stylists.find(function (x) { return x.id === nextStylistId; });
          if (!st || !isSlotAvailableForStylist(s, st, nextDate, nextStart, bk.duration, bk.id)) {
            return Promise.reject(makeHttpError(409, '新時段與其他預約重疊或師傅公休，請換個時間'));
          }
          bk.stylistId = nextStylistId;
          bk.date = nextDate;
          bk.startTime = nextStart;
          if (!patch.status) {
            bk.status = 'rescheduled';
          }
          bk.isNew = false;
        }

        if (patch.status && STATUS_META[patch.status]) {
          bk.status = patch.status;
          if (patch.status !== 'pending') bk.isNew = false;
        }
        if (typeof patch.note === 'string') {
          bk.note = patch.note.trim();
        }
        if (typeof patch.isNew === 'boolean') {
          bk.isNew = patch.isNew;
        }

        bk.updatedAt = Date.now();
        commit(s);
        return Promise.resolve({ booking: clone(bk) });
      },

      cancelBooking: function (id, reason) {
        var s = syncFromStorage();
        var bk = s.bookings.find(function (b) { return b.id === id; });
        if (!bk) return Promise.reject(makeHttpError(404, '找不到該筆預約'));
        bk.status = 'cancelled';
        bk.isNew = false;
        bk.cancelReason = String(reason || '顧客自行取消').trim();
        bk.cancelledAt = Date.now();
        commit(s);
        return Promise.resolve({ booking: clone(bk) });
      },

      listStylists: function () {
        var s = syncFromStorage();
        return Promise.resolve(clone(s.stylists));
      },

      updateStylist: function (id, patch) {
        var s = syncFromStorage();
        var st = s.stylists.find(function (x) { return x.id === id; });
        if (!st) return Promise.reject(makeHttpError(404, '找不到指定師傅'));
        if (typeof patch.isDayOffToday === 'boolean') st.isDayOffToday = patch.isDayOffToday;
        if (typeof patch.startHour === 'string') st.startHour = patch.startHour;
        if (typeof patch.endHour === 'string') st.endHour = patch.endHour;
        commit(s);
        return Promise.resolve({ stylist: clone(st) });
      },

      getSlots: function (params) {
        var s = syncFromStorage();
        var svc = s.services.find(function (x) { return x.id === params.serviceId; });
        var slots = computeSlots(s, svc, params.stylistId || 'auto', params.date || getTodayISO(), params.excludeBookingId || null);
        return Promise.resolve({ slots: slots });
      },

      listCustomers: function () {
        var s = syncFromStorage();
        return Promise.resolve(clone(s.customers));
      },

      updateCustomer: function (id, patch) {
        var s = syncFromStorage();
        var cust = s.customers.find(function (c) { return c.id === id; });
        if (!cust) return Promise.reject(makeHttpError(404, '找不到指定顧客'));
        if (typeof patch.isVip === 'boolean') cust.isVip = patch.isVip;
        if (typeof patch.name === 'string' && patch.name.trim()) cust.name = patch.name.trim();
        commit(s);
        return Promise.resolve({ customer: clone(cust) });
      },

      exportCustomersCsv: function () {
        var s = syncFromStorage();
        var content = buildCsvContent(s);
        var filename = '沐光沙龍_顧客名單_' + formatDateCompactNoDash(getTodayISO()) + '.csv';
        return Promise.resolve({ blob: new Blob([content], { type: 'text/csv;charset=utf-8;' }), filename: filename });
      },

      resetDemo: function () {
        var fresh = createSeedData();
        commit(fresh);
        return Promise.resolve(clone(fresh));
      },

      clearDemoStorage: function () {
        try {
          localStorage.removeItem(STORAGE_KEY);
          dropLegacyDemoKeys();
        } catch (e) {}
        memoryStore = createSeedData();
        return Promise.resolve(clone(memoryStore));
      },

      sendMorningSchedulePush: function (stylistId) {
        var now = new Date();
        return Promise.resolve({
          ok: true,
          simulated: true,
          stylistId: stylistId,
          sentAt: pad2(now.getHours()) + ':' + pad2(now.getMinutes())
        });
      }
    };
  }

  /* ========================================================================
     真實 REST API 實作（串接 server/）
     ======================================================================== */
  function createApiAdapter(baseUrl) {
    var root = String(baseUrl || '').replace(/\/+$/, '');

    function request(path, options) {
      var opts = Object.assign({
        headers: { 'Content-Type': 'application/json' }
      }, options || {});
      return fetch(root + path, opts).then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            throw makeHttpError(res.status, body.error || body.message || ('連線請求失敗（' + res.status + '）'));
          });
        }
        return res.json();
      });
    }

    return {
      mode: 'api',
      storageKey: null,

      getHealth: function () {
        return request('/api/health');
      },

      bootstrap: function () {
        return Promise.all([
          request('/api/health'),
          request('/api/stylists'),
          request('/api/customers'),
          request('/api/bookings')
        ]).then(function (results) {
          var health = results[0];
          var stylistsRes = results[1];
          var customersRes = results[2];
          var bookingsRes = results[3];
          return {
            services: health.services || createSeedData().services,
            stylists: stylistsRes.stylists || stylistsRes,
            customers: customersRes.customers || customersRes,
            bookings: bookingsRes.bookings || bookingsRes,
            mode: 'api',
            lineConfigured: Boolean(health.lineConfigured)
          };
        });
      },

      listBookings: function (params) {
        var qs = new URLSearchParams();
        if (params && params.date) qs.set('date', params.date);
        if (params && params.phone) qs.set('phone', params.phone);
        var suffix = qs.toString() ? '?' + qs.toString() : '';
        return request('/api/bookings' + suffix).then(function (res) { return res.bookings || res; });
      },

      createBooking: function (payload) {
        return request('/api/bookings', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },

      updateBooking: function (id, patch) {
        return request('/api/bookings/' + encodeURIComponent(id), {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
      },

      cancelBooking: function (id, reason) {
        return request('/api/bookings/' + encodeURIComponent(id), {
          method: 'PATCH',
          body: JSON.stringify({ status: 'cancelled', cancelReason: reason || '顧客自行取消' })
        });
      },

      listStylists: function () {
        return request('/api/stylists').then(function (res) { return res.stylists || res; });
      },

      updateStylist: function (id, patch) {
        return request('/api/stylists/' + encodeURIComponent(id), {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
      },

      getSlots: function (params) {
        var qs = new URLSearchParams();
        if (params.date) qs.set('date', params.date);
        if (params.serviceId) qs.set('serviceId', params.serviceId);
        if (params.stylistId) qs.set('stylistId', params.stylistId);
        if (params.excludeBookingId) qs.set('excludeBookingId', params.excludeBookingId);
        return request('/api/slots?' + qs.toString());
      },

      listCustomers: function () {
        return request('/api/customers').then(function (res) { return res.customers || res; });
      },

      updateCustomer: function (id, patch) {
        return request('/api/customers/' + encodeURIComponent(id), {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
      },

      exportCustomersCsv: function () {
        var filename = '沐光沙龍_顧客名單_' + formatDateCompactNoDash(getTodayISO()) + '.csv';
        return fetch(root + '/api/customers/export.csv').then(function (res) {
          if (!res.ok) throw makeHttpError(res.status, '名單匯出失敗');
          return res.blob().then(function (blob) {
            return { blob: blob, filename: filename };
          });
        });
      },

      resetDemo: function () {
        return request('/api/demo/reset', { method: 'POST' });
      },

      sendMorningSchedulePush: function (stylistId) {
        return request('/api/line/push/morning', {
          method: 'POST',
          body: JSON.stringify({ stylistId: stylistId })
        });
      }
    };
  }

  var cfg = window.APP_CONFIG || {};
  var activeMode = cfg.API_MODE === 'api' ? 'api' : 'demo';
  var adapter = activeMode === 'api'
    ? createApiAdapter(cfg.API_BASE_URL)
    : createDemoAdapter();

  window.SalonDomain = {
    STATUS_META: STATUS_META,
    WEEKDAYS_TW: WEEKDAYS_TW,
    pad2: pad2,
    getTodayISO: getTodayISO,
    addDaysISO: addDaysISO,
    parseISODate: parseISODate,
    formatDateTW: formatDateTW,
    formatDateCompactNoDash: formatDateCompactNoDash,
    timeToMinutes: timeToMinutes,
    minutesToTime: minutesToTime,
    normalizePhone: normalizePhone,
    formatPhonePretty: formatPhonePretty,
    isStylistOffOnDate: isStylistOffOnDate,
    isBookingBlockingSlot: isBookingBlockingSlot,
    isRevenueCounting: isRevenueCounting,
    isSlotAvailableForStylist: isSlotAvailableForStylist,
    pickAutoStylist: pickAutoStylist,
    computeSlots: computeSlots,
    getCustomerComputedStats: getCustomerComputedStats,
    createSeedData: createSeedData
  };

  window.ApiClient = {
    getMode: function () { return adapter.mode; },
    getStorageKey: function () { return adapter.storageKey; },
    switchToDemoFallback: function () {
      adapter = createDemoAdapter();
      return adapter;
    },
    getHealth: function () { return adapter.getHealth(); },
    bootstrap: function () { return adapter.bootstrap(); },
    listBookings: function (p) { return adapter.listBookings(p); },
    createBooking: function (p) { return adapter.createBooking(p); },
    updateBooking: function (id, patch) { return adapter.updateBooking(id, patch); },
    cancelBooking: function (id, reason) { return adapter.cancelBooking(id, reason); },
    listStylists: function () { return adapter.listStylists(); },
    updateStylist: function (id, patch) { return adapter.updateStylist(id, patch); },
    getSlots: function (p) { return adapter.getSlots(p); },
    listCustomers: function () { return adapter.listCustomers(); },
    updateCustomer: function (id, patch) { return adapter.updateCustomer(id, patch); },
    exportCustomersCsv: function () { return adapter.exportCustomersCsv(); },
    resetDemo: function () { return adapter.resetDemo(); },
    clearDemoStorage: function () { return adapter.clearDemoStorage ? adapter.clearDemoStorage() : Promise.reject(new Error('目前模式不支援清除示範資料')); },
    sendMorningSchedulePush: function (id) { return adapter.sendMorningSchedulePush(id); }
  };
})();
