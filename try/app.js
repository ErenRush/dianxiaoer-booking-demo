(function () {
  "use strict";

  let SERVICES = [];
  let ADDONS = [];
  let STYLISTS = [];

  const DEMO_DATES = [];

  function refreshDemoDates() {
    const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const parts = today.split("-").map(Number);
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    DEMO_DATES.length = 0;
    const days = SCHEDULE.days;
    const closedOffset = SCHEDULE.closedDayOffset;
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + i));
      DEMO_DATES.push({ date: d.toISOString().slice(0, 10), weekday: weekdays[d.getUTCDay()], closed: i === closedOffset });
    }
  }

  let TIME_SLOTS = [];
  let SCHEDULE = { days: 6, closedDayOffset: 1, timeSlots: [] };
  let INITIAL_PETS = [];
  let INITIAL_BOOKINGS = [];
  let QUICK_FILL = null;

  const SPECIES_LABELS = { dog: "狗", cat: "貓" };
  const COAT_LABELS = { short: "短毛", medium: "中長毛", long: "長毛" };
  const GENDER_LABELS = { male: "公", female: "母", unknown: "不確定" };
  const NEUTERED_LABELS = { yes: "已結紮", no: "未結紮", unknown: "不確定" };

  function buildInitialPets() {
    return INITIAL_PETS.map((pet) => Object.assign({}, pet));
  }

  function buildInitialBookings() {
    return INITIAL_BOOKINGS.map((booking) => {
      const day = DEMO_DATES[booking.dayOffset] || DEMO_DATES[0];
      const pet = INITIAL_PETS.find((item) => item.id === booking.petId) || null;
      return {
        id: booking.id,
        code: booking.code,
        serviceName: booking.serviceName,
        addonNames: (booking.addonNames || []).slice(),
        durationMin: safeDuration(booking.durationMin, 60),
        stylistName: booking.stylistName,
        date: day.date,
        weekday: day.weekday,
        startTime: booking.startTime,
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        note: booking.note,
        status: booking.status,
        pet: pet ? Object.assign({}, pet) : null,
      };
    });
  }

  let state = null;



  function createFreshState() {
    return {
      tab: "book",
      step: 1,
      selectedServiceId: null,
      selectedAddonIds: [],
      selectedStylistId: "sty_any",
      selectedDate: DEMO_DATES[0].date,
      selectedTime: null,
      pets: buildInitialPets(),
      bookings: buildInitialBookings(),
      modalBookingId: null,
    };
  }

  function $(id) {
    return document.getElementById(id);
  }

  function safeDuration(value, fallback) {
    const n = typeof value === "number" ? value : Number(value);
    if (Number.isInteger(n) && n > 0 && n <= 24 * 60) return n;
    return fallback;
  }


  function keepPhrases(value) {
    return escapeHtml(value)
      .replace(/（單項範例）/g, '<span class="nowrap-phrase">（單項範例）</span>')
      .replace(/（範例）/g, '<span class="nowrap-phrase">（範例）</span>')
      .replace(/分鐘）/g, '<span class="nowrap-phrase">分鐘）</span>')
      .replace(/([^<>]+?)(<span class="nowrap-phrase">（(?:單項)?範例）<\/span>)/g, '<span class="nowrap-phrase">$1</span>$2');
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showAlert(msg, type) {
    const el = $("globalAlert");
    el.textContent = msg;
    el.className = "alert " + (type === "error" ? "alert-error" : "alert-success");
    el.classList.remove("hidden");
  }

  function clearAlert() {
    $("globalAlert").classList.add("hidden");
  }

  function computePetAge(pet) {
    if (!pet) return null;
    if (pet.birthYm && /^\d{4}-(0[1-9]|1[0-2])$/.test(pet.birthYm)) {
      const parts = pet.birthYm.split("-").map(Number);
      const todayParts = DEMO_DATES[0].date.split("-").map(Number);
      const months = (todayParts[0] - parts[0]) * 12 + (todayParts[1] - parts[1]);
      return Math.max(0, Math.round((months / 12) * 10) / 10);
    }
    if (pet.ageYears !== null && pet.ageYears !== undefined && pet.ageYears !== "" && Number.isFinite(Number(pet.ageYears))) {
      return Math.round(Number(pet.ageYears) * 10) / 10;
    }
    return null;
  }

  function getSeniorBadgeHtml(pet) {
    const age = computePetAge(pet);
    if (age === null) return "";
    if (age > 7) return '<span class="pet-senior-badge pet-senior-red">高齡紅標（&gt;7歲）</span>';
    if (age > 5) return '<span class="pet-senior-badge pet-senior-yellow">熟齡黃標（&gt;5歲）</span>';
    return "";
  }

  function formatPetSummaryText(pet) {
    if (!pet || !pet.name) return "";
    const parts = [];
    if (SPECIES_LABELS[pet.species]) parts.push(SPECIES_LABELS[pet.species]);
    if (pet.breed) parts.push(pet.breed);
    if (COAT_LABELS[pet.coatLength]) parts.push(COAT_LABELS[pet.coatLength]);
    if (pet.sizeWeight) parts.push(pet.sizeWeight);
    if (GENDER_LABELS[pet.gender]) parts.push("性別：" + GENDER_LABELS[pet.gender]);
    if (NEUTERED_LABELS[pet.neutered]) parts.push("結紮：" + NEUTERED_LABELS[pet.neutered]);
    const age = computePetAge(pet);
    if (age !== null) parts.push(age + " 歲");
    return pet.name + (parts.length ? "（" + parts.join("・") + "）" : "");
  }

  function switchTab(tabName) {
    state.tab = tabName;
    clearAlert();
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    ["book", "my", "admin"].forEach((t) => {
      $("tab-" + t).classList.toggle("hidden", t !== tabName);
    });
    if (tabName === "my") renderMyBookings();
    if (tabName === "admin") renderAdminPreview();
  }

  function setStep(stepNum) {
    state.step = stepNum;
    clearAlert();
    document.querySelectorAll(".step-item").forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle("active", n === stepNum);
      li.classList.toggle("done", n < stepNum);
    });
    [1, 2, 3, 4].forEach((n) => {
      $("step" + n + "Card").classList.toggle("hidden", n !== stepNum);
    });
    if (stepNum === 2) renderStep2();
    if (stepNum === 3) renderStep3();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function renderStep1() {
    const mainWrap = $("mainServiceList");
    mainWrap.innerHTML = SERVICES.map((svc) => {
      const sel = state.selectedServiceId === svc.id;
      return (
        '<button type="button" class="service-card' + (sel ? " selected" : "") + '" data-service-id="' + escapeHtml(svc.id) + '">' +
          '<div class="service-card-top">' +
            '<span class="service-name">' + keepPhrases(svc.name) + "</span>" +
            '<span class="service-dur">約 ' + escapeHtml(safeDuration(svc.durationMin, 60)) + " 分鐘</span>" +
          "</div>" +
          '<p class="service-desc">' + escapeHtml(svc.desc) + "</p>" +
        "</button>"
      );
    }).join("");

    mainWrap.querySelectorAll(".service-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedServiceId = btn.dataset.serviceId;
        renderStep1();
      });
    });

    const addonWrap = $("addonServiceList");
    addonWrap.innerHTML = ADDONS.map((ad) => {
      const checked = state.selectedAddonIds.includes(ad.id);
      return (
        '<label class="addon-row">' +
          '<span class="addon-left">' +
            '<input type="checkbox" data-addon-id="' + escapeHtml(ad.id) + '"' + (checked ? " checked" : "") + " />" +
            "<span>" + keepPhrases(ad.name) + "</span>" +
          "</span>" +
          '<span class="service-dur">+' + escapeHtml(safeDuration(ad.durationMin, 15)) + " 分鐘</span>" +
        "</label>"
      );
    }).join("");

    addonWrap.querySelectorAll("input[type=checkbox]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const id = cb.dataset.addonId;
        if (cb.checked) {
          if (!state.selectedAddonIds.includes(id)) state.selectedAddonIds.push(id);
        } else {
          state.selectedAddonIds = state.selectedAddonIds.filter((x) => x !== id);
        }
        updateStep1Summary();
      });
    });

    updateStep1Summary();
  }

  function getSelectedServiceBundle() {
    const svc = SERVICES.find((s) => s.id === state.selectedServiceId) || null;
    const addons = ADDONS.filter((a) => state.selectedAddonIds.includes(a.id));
    const totalMin = (svc ? safeDuration(svc.durationMin, 60) : 0) + addons.reduce((acc, a) => acc + safeDuration(a.durationMin, 15), 0);
    return { svc, addons, totalMin };
  }

  function updateStep1Summary() {
    const { svc, addons, totalMin } = getSelectedServiceBundle();
    const summaryEl = $("step1Summary");
    const nextBtn = $("toStep2Btn");
    if (!svc) {
      summaryEl.textContent = "尚未選擇主要服務";
      nextBtn.disabled = true;
      return;
    }
    const addonTxt = addons.length ? " ＋ 加購：" + addons.map((a) => a.name).join("、") : "";
    summaryEl.textContent = "已選擇：" + svc.name + addonTxt + "（總計約 " + totalMin + " 分鐘）";
    nextBtn.disabled = false;
  }

  function renderStep2() {
    const stySel = $("stylistSelect");
    stySel.innerHTML = STYLISTS.map((st) =>
      '<option value="' + escapeHtml(st.id) + '"' + (st.id === state.selectedStylistId ? " selected" : "") + ">" +
        escapeHtml(st.name + (st.title ? "｜" + st.title : "")) + "</option>"
    ).join("");

    const { svc, addons, totalMin } = getSelectedServiceBundle();
    const addonNote = addons.length ? " ＋ 加購：" + addons.map((a) => a.name).join("、") : "";
    $("selectedServiceSummary").textContent = svc ? "已選擇：" + svc.name + addonNote + "（總計約 " + totalMin + " 分鐘）" : "";

    $("dateInput").value = state.selectedDate || "";
    const day = DEMO_DATES.find((d) => d.date === state.selectedDate);
    const hint = $("slotStatusHint");
    const slotWrap = $("slotGrid");

    if (!state.selectedDate) {
      state.selectedTime = null;
      hint.textContent = "請選擇日期查詢即時空檔";
      slotWrap.innerHTML = "";
      $("toStep3Btn").disabled = true;
      return;
    }

    const bookedTimes = state.bookings
      .filter((b) => b.status === "confirmed" && b.date === state.selectedDate)
      .map((b) => b.startTime);
    const available = !day || day.closed ? [] : TIME_SLOTS.filter((t) => !bookedTimes.includes(t));

    if (!available.length) {
      state.selectedTime = null;
      slotWrap.innerHTML = "";
      hint.textContent = "這一天目前沒有符合所選服務總時間的空檔，請換一天看看";
      $("toStep3Btn").disabled = true;
      return;
    }

    if (state.selectedTime && !available.includes(state.selectedTime)) state.selectedTime = null;
    hint.textContent = "尚有 " + available.length + " 個可預約時段：";
    slotWrap.innerHTML = TIME_SLOTS.map((t) => {
      const taken = bookedTimes.includes(t);
      const sel = !taken && state.selectedTime === t;
      return (
        '<button type="button" class="slot-btn' + (sel ? " selected" : "") + '" data-time="' + escapeHtml(t) + '"' + (taken ? " disabled" : "") + ">" +
          escapeHtml(t) +
        "</button>"
      );
    }).join("");

    slotWrap.querySelectorAll(".slot-btn:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        slotWrap.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        state.selectedTime = btn.dataset.time;
        $("toStep3Btn").disabled = false;
      });
    });

    $("toStep3Btn").disabled = !state.selectedTime;
  }

  function renderStep3() {
    const { svc, addons, totalMin } = getSelectedServiceBundle();
    const sty = STYLISTS.find((s) => s.id === state.selectedStylistId) || STYLISTS[0];
    const stylistLabel = sty.id === "sty_any" ? "不指定（系統自動安排）" : sty.name;
    $("step3Recap").innerHTML =
      "<dt>服務項目</dt><dd>" + escapeHtml(svc ? svc.name : "") + "</dd>" +
      (addons.length ? "<dt>加購項目</dt><dd>" + escapeHtml(addons.map((a) => a.name).join("、")) + "</dd>" : "") +
      "<dt>服務人員</dt><dd>" + escapeHtml(stylistLabel) + "</dd>" +
      "<dt>預約時間</dt><dd>" + escapeHtml(state.selectedDate) + " " + escapeHtml(state.selectedTime) + keepPhrases("（總計約 " + safeDuration(totalMin, 60) + " 分鐘）") + "</dd>";

    const petSel = $("petSelectInput");
    const prevVal = petSel.value;
    petSel.innerHTML =
      '<option value="">不指定／新增毛孩</option>' +
      state.pets.map((p) => '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(formatPetSummaryText(p)) + "</option>").join("");
    if (prevVal && state.pets.some((p) => p.id === prevVal)) {
      petSel.value = prevVal;
    }
    syncNewPetVisibility();
  }

  function syncNewPetVisibility() {
    const hasExisting = Boolean($("petSelectInput").value);
    $("newPetFields").classList.toggle("hidden", hasExisting);
    $("newPetNoteField").classList.toggle("hidden", hasExisting);
  }

  function currentTaiwanDate() {
    return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  function syncDemoDates() {
    if (DEMO_DATES[0].date !== currentTaiwanDate()) {
      refreshDemoDates();
      applyDemoDateRange();
    }
  }

  function displayPhone(bk) {
    return bk.customerPhone ? "示範電話" : "";
  }

  function clearPetNameError() {
    $("newPetNameError").textContent = "";
    $("newPetNameError").classList.add("hidden");
    $("newPetNameInput").removeAttribute("aria-invalid");
  }

  const QUICK_FILL_FIELDS = [
    "customerNameInput", "customerPhoneInput", "petSelectInput",
    "newPetNameInput", "newPetSpeciesInput", "newPetBreedInput",
    "newPetCoatLengthInput", "newPetSizeWeightInput", "newPetGenderInput",
    "newPetNeuteredInput", "newPetBirthYmInput", "newPetAgeYearsInput",
    "newPetAllergiesInput", "newPetTemperamentInput", "newPetServiceNoteInput",
    "bookingNoteInput"
  ];

  function hideQuickFillConfirm() {
    $("quickFillConfirm").classList.add("hidden");
    $("quickFillBtn").setAttribute("aria-expanded", "false");
  }

  function clearQuickFill() {
    hideQuickFillConfirm();
    $("quickFillStatus").textContent = "";
  }

  function applyQuickFill() {
    const today = currentTaiwanDate().split("-").map(Number);
    const birthYm = (today[0] - QUICK_FILL.birthYearsAgo) + "-" + String(today[1]).padStart(2, "0");
    const values = {
      customerNameInput: QUICK_FILL.customerName,
      customerPhoneInput: QUICK_FILL.customerPhone,
      petSelectInput: "",
      newPetNameInput: QUICK_FILL.petName,
      newPetSpeciesInput: QUICK_FILL.species,
      newPetBreedInput: QUICK_FILL.breed,
      newPetCoatLengthInput: QUICK_FILL.coatLength,
      newPetSizeWeightInput: QUICK_FILL.sizeWeight,
      newPetGenderInput: QUICK_FILL.gender,
      newPetNeuteredInput: QUICK_FILL.neutered,
      newPetBirthYmInput: birthYm,
      newPetAgeYearsInput: QUICK_FILL.ageYears,
      newPetAllergiesInput: QUICK_FILL.allergies,
      newPetTemperamentInput: QUICK_FILL.temperament,
      newPetServiceNoteInput: QUICK_FILL.serviceNote,
      bookingNoteInput: QUICK_FILL.note
    };
    Object.keys(values).forEach((id) => {
      $(id).value = values[id];
    });
    syncNewPetVisibility();
    clearPetNameError();
    clearAlert();
    hideQuickFillConfirm();
    const agreed = $("privacyAgreeCheckbox").checked;
    $("quickFillStatus").innerHTML = agreed
      ? "已填入示範資料。"
      : '已填入示範資料，請閱讀個人資料告知後，自行勾選<span class="nowrap-phrase">同意。</span>';
  }

  function handleBookingSubmit(ev) {
    ev.preventDefault();
    clearAlert();
    clearPetNameError();

    const today = currentTaiwanDate();
    if (state.selectedDate && state.selectedDate < today) {
      state.selectedDate = "";
      state.selectedTime = null;
      refreshDemoDates();
      applyDemoDateRange();
      setStep(2);
      showAlert("所選日期已經過去，請重新選擇預約日期與時段。", "error");
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return;
    }
    syncDemoDates();

    const customerName = $("customerNameInput").value.trim();
    const customerPhone = $("customerPhoneInput").value.trim();
    if (!customerName) {
      showAlert("請輸入您的稱呼。", "error");
      $("customerNameInput").focus();
      return;
    }
    if (!/^09\d{8}$/.test(customerPhone)) {
      showAlert("請輸入正確的台灣手機號碼（09 開頭共 10 碼）。", "error");
      $("customerPhoneInput").focus();
      return;
    }
    if (!$("privacyAgreeCheckbox").checked) {
      showAlert("請先勾選同意個人資料蒐集與跨境雲端處理說明。", "error");
      $("privacyAgreeCheckbox").focus();
      return;
    }

    let chosenPet = null;
    const pickedPetId = $("petSelectInput").value;
    if (pickedPetId) {
      chosenPet = state.pets.find((p) => p.id === pickedPetId) || null;
    } else {
      const pName = $("newPetNameInput").value.trim();
      if (pName) {
        chosenPet = {
          id: "pet_demo_" + (state.pets.length + 1),
          name: pName.slice(0, 40),
          species: $("newPetSpeciesInput").value,
          breed: $("newPetBreedInput").value.trim().slice(0, 40),
          coatLength: $("newPetCoatLengthInput").value,
          sizeWeight: $("newPetSizeWeightInput").value.trim().slice(0, 40),
          gender: $("newPetGenderInput").value,
          neutered: $("newPetNeuteredInput").value,
          birthYm: $("newPetBirthYmInput").value || null,
          ageYears: $("newPetAgeYearsInput").value !== "" ? Number($("newPetAgeYearsInput").value) : null,
          allergies: $("newPetAllergiesInput").value.trim().slice(0, 200),
          temperament: $("newPetTemperamentInput").value.trim().slice(0, 200),
          serviceNote: $("newPetServiceNoteInput").value.trim().slice(0, 200),
        };
        state.pets.push(chosenPet);
      } else {
        const petFieldIds = [
          "newPetSpeciesInput", "newPetBreedInput", "newPetCoatLengthInput",
          "newPetSizeWeightInput", "newPetGenderInput", "newPetNeuteredInput",
          "newPetBirthYmInput", "newPetAgeYearsInput", "newPetAllergiesInput",
          "newPetTemperamentInput", "newPetServiceNoteInput"
        ];
        if (petFieldIds.some((id) => String($(id).value || "").trim() !== "")) {
          const input = $("newPetNameInput");
          const err = $("newPetNameError");
          err.textContent = "請輸入毛孩名稱；若不想提供毛孩資料，請清除已填寫的毛孩欄位。";
          err.classList.remove("hidden");
          input.setAttribute("aria-invalid", "true");
          input.scrollIntoView({ block: "center", behavior: "auto" });
          input.focus({ preventScroll: true });
          return;
        }
      }
    }

    const day = DEMO_DATES.find((d) => d.date === state.selectedDate);
    const occupied = state.bookings.some((b) => b.status === "confirmed" && b.date === state.selectedDate && b.startTime === state.selectedTime);
    if (!day || day.closed || !state.selectedTime || occupied) {
      state.selectedTime = null;
      setStep(2);
      showAlert("請重新選擇預約日期與時段。", "error");
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return;
    }

    const { svc, addons, totalMin } = getSelectedServiceBundle();
    const sty = STYLISTS.find((s) => s.id === state.selectedStylistId) || STYLISTS[0];
    const dateObj = DEMO_DATES.find((d) => d.date === state.selectedDate);
    const code = "DEMO-" + String(state.bookings.length + 1).padStart(3, "0");

    const newBk = {
      id: "bk_" + Date.now(),
      code: code,
      serviceName: svc.name,
      addonNames: addons.map((a) => a.name),
      durationMin: totalMin,
      stylistName: sty.id === "sty_any" ? "小安" : sty.name,
      date: state.selectedDate,
      weekday: dateObj ? dateObj.weekday : "",
      startTime: state.selectedTime,
      customerName: customerName,
      customerPhone: customerPhone,
      note: $("bookingNoteInput").value.trim().slice(0, 200),
      status: "confirmed",
      pet: chosenPet,
    };

    state.bookings.unshift(newBk);
    updateMyCountBadge();
    renderStep4(newBk);
    setStep(4);
  }

  function renderStep4(bk) {
    const rows = [
      ["示範單號", bk.code],
      ["預約項目", bk.serviceName + (bk.addonNames.length ? "（加購：" + bk.addonNames.join("、") + "）" : "") + "（約 " + bk.durationMin + " 分鐘）"],
      ["預約時間", formatDateWithWeekday(bk.date) + " " + bk.startTime],
      ["店家／美容師", "毛毛示範店 · " + bk.stylistName],
      ["聯絡人與電話", bk.customerName + " · " + displayPhone(bk)],
    ];
    if (bk.pet && bk.pet.name) {
      rows.push(["毛孩資料卡", formatPetSummaryText(bk.pet)]);
      if (bk.pet.allergies) rows.push(["過敏／病史", bk.pet.allergies]);
      if (bk.pet.temperament) rows.push(["個性與注意事項", bk.pet.temperament]);
    } else {
      rows.push(["毛孩資料卡", "未填寫（全部選填，不填也可完成預約）"]);
    }
    if (bk.note) rows.push(["備註需求", bk.note]);

    $("bookingConfirmSummary").innerHTML = rows.map((r) =>
      '<div class="confirm-row"><span class="confirm-label">' + escapeHtml(r[0]) + '</span><span class="confirm-val">' + escapeHtml(r[1]) + "</span></div>"
    ).join("");
  }

  function updateMyCountBadge() {
    const activeCount = state.bookings.filter((b) => b.status === "confirmed").length;
    $("myBookingCount").textContent = String(activeCount);
  }

  function formatAdminPetSummaryHtml(pet) {
    const parts = [];
    if (SPECIES_LABELS[pet.species]) parts.push(SPECIES_LABELS[pet.species]);
    if (COAT_LABELS[pet.coatLength]) parts.push(COAT_LABELS[pet.coatLength]);
    if (pet.sizeWeight) parts.push(pet.sizeWeight);
    if (GENDER_LABELS[pet.gender]) parts.push("性別：" + GENDER_LABELS[pet.gender]);
    if (NEUTERED_LABELS[pet.neutered]) parts.push("結紮：" + NEUTERED_LABELS[pet.neutered]);
    const age = computePetAge(pet);
    if (age !== null) parts.push(age + " 歲");
    if (pet.allergies) parts.push("過敏／病史：" + pet.allergies);
    if (pet.temperament) parts.push("個性與注意事項：" + pet.temperament);
    return escapeHtml(pet.name || "毛孩") +
      (pet.breed ? "（" + escapeHtml(pet.breed) + "）" : "") +
      (parts.length ? "｜" + escapeHtml(parts.join("｜")) : "") +
      getSeniorBadgeHtml(pet);
  }

  function formatDateWithWeekday(dateStr) {
    const parts = dateStr.split("-");
    const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return parts[0] + "/" + parts[1] + "/" + parts[2] + "（" + ["日", "一", "二", "三", "四", "五", "六"][d.getUTCDay()] + "）";
  }

  function renderBookingCardHtml(bk, isAdmin) {
    const active = bk.status === "confirmed";
    const statusText = active ? "已確認" : "已取消";
    let petHtml = '<p class="item-meta">毛孩資料卡：未填寫</p>';
    if (bk.pet && bk.pet.name) {
      if (isAdmin) {
        petHtml = '<p class="item-meta"><strong>毛孩：</strong>' + formatAdminPetSummaryHtml(bk.pet) + "</p>";
      } else {
        petHtml =
          '<p class="item-meta">🐾 毛孩：' + escapeHtml(formatPetSummaryText(bk.pet)) + "</p>" +
          (bk.pet.allergies ? '<p class="item-meta">過敏／病史：' + escapeHtml(bk.pet.allergies) + "</p>" : "") +
          (bk.pet.temperament ? '<p class="item-meta">個性與注意事項：' + escapeHtml(bk.pet.temperament) + "</p>" : "");
      }
    }

    return (
      '<article class="item-card">' +
        '<div class="item-header">' +
          '<h3 class="item-title">' + escapeHtml(bk.serviceName) + "</h3>" +
          '<span class="badge ' + (active ? "badge-confirmed" : "badge-cancelled") + '">' + statusText + "</span>" +
        "</div>" +
        '<p class="item-meta">時間：' + escapeHtml(formatDateWithWeekday(bk.date)) + " " + escapeHtml(bk.startTime) + keepPhrases("（約 " + safeDuration(bk.durationMin, 60) + " 分鐘）") + "</p>" +
        '<p class="item-meta">' + (isAdmin ? "服務人員：" : "美容師：") + escapeHtml(bk.stylistName) + (isAdmin ? "｜飼主：" + escapeHtml(bk.customerName) + "（" + escapeHtml(displayPhone(bk)) + "）" : "") + "</p>" +
        petHtml +
        '<div class="btn-row mt-10">' +
          '<button type="button" class="btn btn-outline btn-sm btn-detail" data-id="' + escapeHtml(bk.id) + '">檢視詳情</button>' +
          (active
            ? '<button type="button" class="btn btn-secondary btn-sm btn-reschedule" data-id="' + escapeHtml(bk.id) + '">改期</button>' +
              '<button type="button" class="btn btn-danger-outline btn-sm btn-cancel" data-id="' + escapeHtml(bk.id) + '">取消預約</button>'
            : "") +
        "</div>" +
      "</article>"
    );
  }

  function bindBookingCardActions(container) {
    container.querySelectorAll(".btn-detail").forEach((btn) => {
      btn.addEventListener("click", () => openDetailModal(btn.dataset.id));
    });
    container.querySelectorAll(".btn-reschedule").forEach((btn) => {
      btn.addEventListener("click", () => openRescheduleModal(btn.dataset.id));
    });
    container.querySelectorAll(".btn-cancel").forEach((btn) => {
      btn.addEventListener("click", () => openCancelModal(btn.dataset.id));
    });
  }

  function renderMyBookings() {
    const active = state.bookings.filter((b) => b.status === "confirmed");
    const cancelled = state.bookings.filter((b) => b.status !== "confirmed");

    const activeEl = $("myActiveList");
    activeEl.innerHTML = active.length
      ? active.map((b) => renderBookingCardHtml(b, false)).join("")
      : '<p class="card-desc">目前沒有進行中的示範預約，請切換到「線上預約」體驗。</p>';
    bindBookingCardActions(activeEl);

    const wrap = $("myCancelledWrap");
    $("myCancelledCount").textContent = String(cancelled.length);
    wrap.classList.toggle("hidden", cancelled.length === 0);
    const cancelEl = $("myCancelledList");
    cancelEl.innerHTML = cancelled.map((b) => renderBookingCardHtml(b, false)).join("");
    bindBookingCardActions(cancelEl);
  }

  function renderAdminPreview() {
    const active = state.bookings.filter((b) => b.status === "confirmed");
    const cancelled = state.bookings.filter((b) => b.status !== "confirmed");

    const activeEl = $("adminBookingList");
    activeEl.innerHTML = active.length
      ? active.map((b) => renderBookingCardHtml(b, true)).join("")
      : '<p class="card-desc">目前沒有進行中的示範預約。</p>';
    bindBookingCardActions(activeEl);

    const wrap = $("adminCancelledWrap");
    $("adminCancelledCount").textContent = String(cancelled.length);
    wrap.classList.toggle("hidden", cancelled.length === 0);
    const cancelEl = $("adminCancelledList");
    cancelEl.innerHTML = cancelled.map((b) => renderBookingCardHtml(b, true)).join("");
    bindBookingCardActions(cancelEl);
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  function openDetailModal(bookingId) {
    const bk = state.bookings.find((b) => b.id === bookingId);
    if (!bk) return;
    const rows = [
      ["示範單號", bk.code],
      ["狀態", bk.status === "confirmed" ? "已確認" : "已取消"],
      ["服務項目", bk.serviceName + (bk.addonNames.length ? "（加購：" + bk.addonNames.join("、") + "）" : "")],
      ["預計時長", "約 " + bk.durationMin + " 分鐘"],
      ["預約時間", formatDateWithWeekday(bk.date) + " " + bk.startTime],
      ["服務人員", bk.stylistName],
      ["飼主稱呼", bk.customerName],
      ["聯絡手機", displayPhone(bk)],
    ];
    if (bk.pet && bk.pet.name) {
      rows.push(["毛孩名稱", bk.pet.name]);
      rows.push(["犬貓", SPECIES_LABELS[bk.pet.species] || "未填"]);
      rows.push(["品種", bk.pet.breed || "未填"]);
      rows.push(["毛長", COAT_LABELS[bk.pet.coatLength] || "未填"]);
      rows.push(["體型／體重", bk.pet.sizeWeight || "未填"]);
      rows.push(["性別", GENDER_LABELS[bk.pet.gender] || "未填"]);
      rows.push(["是否結紮", NEUTERED_LABELS[bk.pet.neutered] || "未填"]);
      const age = computePetAge(bk.pet);
      rows.push(["年齡", age !== null ? age + " 歲" : "未填"]);
      rows.push(["過敏／病史", bk.pet.allergies || "未填"]);
      rows.push(["個性與注意事項", bk.pet.temperament || "未填"]);
      rows.push(["毛孩服務備註", bk.pet.serviceNote || "未填"]);
    }
    if (bk.note) rows.push(["備註需求", bk.note]);

    $("detailModalBody").innerHTML =
      '<div class="confirm-summary">' +
      rows.map((r) => '<div class="confirm-row"><span class="confirm-label">' + escapeHtml(r[0]) + '</span><span class="confirm-val">' + escapeHtml(r[1]) + "</span></div>").join("") +
      "</div>" +
      '<p class="field-hint mt-10">線上填寫僅供預約溝通，不取代店內紙本或當面簽名確認之服務紀錄。</p>';
    openModal("detailModal");
  }

  function getRescheduleTakenTimes(date) {
    return state.bookings
      .filter((b) => b.status === "confirmed" && b.date === date)
      .map((b) => b.startTime);
  }

  function openRescheduleModal(bookingId) {
    const bk = state.bookings.find((b) => b.id === bookingId);
    if (!bk) return;
    state.modalBookingId = bookingId;
    $("rescheduleTargetText").textContent = "目前預約：" + bk.serviceName + "（" + bk.date + " " + bk.startTime + "）";
    syncDemoDates();
    $("rescheduleDateError").classList.add("hidden");
    $("rescheduleDateError").textContent = "";
    $("rescheduleDateInput").value = bk.date;
    $("confirmRescheduleBtn").disabled = true;
    openModal("rescheduleModal");
    loadRescheduleSlots();
  }

  function loadRescheduleSlots() {
    const bk = state.bookings.find((b) => b.id === state.modalBookingId);
    if (!bk) return;
    const date = $("rescheduleDateInput").value;
    const list = $("rescheduleSlotList");
    state.rescheduleSelectedTime = "";
    $("confirmRescheduleBtn").disabled = true;
    const day = DEMO_DATES.find((d) => d.date === date);
    const taken = getRescheduleTakenTimes(date);
    if (!day || day.closed || !TIME_SLOTS.some((t) => !taken.includes(t))) {
      list.innerHTML = '<div class="item-meta">該日無可改期空檔</div>';
      return;
    }
    const slots = TIME_SLOTS.filter((t) => !taken.includes(t));
    list.innerHTML = slots
      .map((t) => '<button type="button" class="slot-btn" data-time="' + escapeHtml(t) + '">' + escapeHtml(t) + "</button>")
      .join("");
    list.querySelectorAll(".slot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        list.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        state.rescheduleSelectedTime = btn.dataset.time;
        $("confirmRescheduleBtn").disabled = false;
      });
    });
  }

  function openCancelModal(bookingId) {
    const bk = state.bookings.find((b) => b.id === bookingId);
    if (!bk) return;
    state.modalBookingId = bookingId;
    $("cancelTargetText").textContent = bk.serviceName + "｜" + bk.date + "（週" + bk.weekday + "）" + bk.startTime + "｜美容師：" + bk.stylistName;
    openModal("cancelModal");
  }

  function applyDemoDateRange() {
    const first = DEMO_DATES[0];
    const last = DEMO_DATES[DEMO_DATES.length - 1];
    const closed = DEMO_DATES.find((d) => d.closed);
    ["dateInput", "rescheduleDateInput"].forEach((id) => {
      $(id).min = first.date;
      $(id).max = last.date;
    });
    $("dateInput").value = state.selectedDate;
    $("demoDateHint").textContent = "示範日期為 " + first.date + " 至 " + last.date + "，" + closed.date + "（週" + closed.weekday + "）為示範公休。公休日為示範設定，正式系統由店家自訂。";
  }

  function resetAllDemo() {
    clearPetNameError();
    refreshDemoDates();
    state = createFreshState();
    applyDemoDateRange();
    $("bookingForm").reset();
    updateMyCountBadge();
    renderStep1();
    setStep(1);
    switchTab("book");
    showAlert("已還原為初始示範假資料。", "success");
  }

  function init() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    $("stylistSelect").addEventListener("change", (e) => {
      state.selectedStylistId = e.target.value;
      state.selectedTime = null;
      renderStep2();
    });
    $("dateInput").addEventListener("change", (e) => {
      state.selectedDate = e.target.value;
      state.selectedTime = null;
      renderStep2();
    });
    $("toStep2Btn").addEventListener("click", () => setStep(2));
    $("backToStep1Btn").addEventListener("click", () => setStep(1));
    $("toStep3Btn").addEventListener("click", () => {
      const day = DEMO_DATES.find((d) => d.date === state.selectedDate);
      if (day && !day.closed && state.selectedTime) setStep(3);
    });
    $("backToStep2Btn").addEventListener("click", () => setStep(2));
    $("petSelectInput").addEventListener("change", syncNewPetVisibility);
    $("bookingForm").addEventListener("submit", handleBookingSubmit);
    $("newPetNameInput").addEventListener("input", () => {
      if ($("newPetNameInput").value.trim()) clearPetNameError();
    });
    $("petSelectInput").addEventListener("change", clearPetNameError);
    $("bookingForm").addEventListener("reset", clearPetNameError);
    $("quickFillBtn").addEventListener("click", () => {
      const hasContent = QUICK_FILL_FIELDS.some((id) => String($(id).value || "").length > 0);
      if (hasContent) {
        $("quickFillStatus").textContent = "";
        $("quickFillConfirm").classList.remove("hidden");
        $("quickFillBtn").setAttribute("aria-expanded", "true");
        $("quickFillNo").focus({ preventScroll: true });
        $("quickFillConfirm").scrollIntoView({ block: "nearest", behavior: "auto" });
        return;
      }
      applyQuickFill();
      $("quickFillBtn").focus({ preventScroll: true });
    });
    $("quickFillYes").addEventListener("click", () => {
      applyQuickFill();
      $("quickFillBtn").focus({ preventScroll: true });
    });
    $("quickFillNo").addEventListener("click", () => {
      hideQuickFillConfirm();
      $("quickFillBtn").focus({ preventScroll: true });
    });
    $("quickFillConfirm").addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        hideQuickFillConfirm();
        $("quickFillBtn").focus({ preventScroll: true });
      }
    });
    $("bookingForm").addEventListener("reset", clearQuickFill);
    $("bookingForm").addEventListener("submit", hideQuickFillConfirm);
    $("goMyBookingsBtn").addEventListener("click", () => switchTab("my"));
    $("bookAnotherBtn").addEventListener("click", () => {
      state.selectedServiceId = null;
      state.selectedAddonIds = [];
      state.selectedTime = null;
      $("bookingForm").reset();
      renderStep1();
      setStep(1);
    });
    $("resetDemoBtn").addEventListener("click", resetAllDemo);

    $("rescheduleDateInput").addEventListener("change", () => {
      syncDemoDates();
      $("rescheduleDateError").classList.add("hidden");
      loadRescheduleSlots();
    });
    $("confirmRescheduleBtn").addEventListener("click", () => {
      const bk = state.bookings.find((b) => b.id === state.modalBookingId);
      if (!bk || bk.status !== "confirmed") return;
      const newDate = $("rescheduleDateInput").value;
      if (newDate && newDate < currentTaiwanDate()) {
        syncDemoDates();
        $("rescheduleDateInput").value = "";
        loadRescheduleSlots();
        $("rescheduleDateError").textContent = "所選日期已經過去，請重新選擇改期日期與時段。";
        $("rescheduleDateError").classList.remove("hidden");
        $("rescheduleDateInput").focus();
        return;
      }
      if (DEMO_DATES[0].date !== currentTaiwanDate()) {
        syncDemoDates();
        const updated = DEMO_DATES.find((d) => d.date === newDate);
        if (!updated || updated.closed) {
          loadRescheduleSlots();
          $("rescheduleDateError").textContent = "日期已更新，請重新選擇改期日期與時段。";
          $("rescheduleDateError").classList.remove("hidden");
          return;
        }
      }
      const dateObj = DEMO_DATES.find((d) => d.date === newDate);
      const time = state.rescheduleSelectedTime;
      if (!dateObj || dateObj.closed || !time || !TIME_SLOTS.includes(time) || getRescheduleTakenTimes(newDate).includes(time)) {
        loadRescheduleSlots();
        return;
      }
      bk.date = newDate;
      bk.weekday = dateObj.weekday;
      bk.startTime = time;
      state.rescheduleSelectedTime = "";
      closeModal("rescheduleModal");
      if (state.tab === "my") renderMyBookings();
      if (state.tab === "admin") renderAdminPreview();
      showAlert("改期成功，已鎖定新時段並釋放原時段。", "success");
    });

    $("confirmCancelBtn").addEventListener("click", () => {
      const bk = state.bookings.find((b) => b.id === state.modalBookingId);
      if (bk) bk.status = "cancelled";
      closeModal("cancelModal");
      updateMyCountBadge();
      if (state.tab === "my") renderMyBookings();
      if (state.tab === "admin") renderAdminPreview();
      showAlert("已取消該筆示範預約並移入折疊區。", "success");
    });

    applyDemoDateRange();
    updateMyCountBadge();
    renderStep1();
  }


  const LOAD_ERROR = "示範資料暫時無法載入，請重新整理再試";
  let savedMainHtml = null;

  function setDemoControlsEnabled(enabled) {
    ["resetDemoBtn"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.disabled = !enabled;
      el.hidden = !enabled;
    });
    document.querySelectorAll('.tab-btn[data-tab="my"], .tab-btn[data-tab="admin"]').forEach((el) => {
      el.disabled = !enabled;
      el.hidden = !enabled;
    });
  }

  function showLoading() {
    const main = document.querySelector("main");
    if (!main) return;
    if (savedMainHtml === null) savedMainHtml = main.innerHTML;
    main.textContent = "";
    const p = document.createElement("p");
    p.className = "card";
    p.id = "demoLoadingNotice";
    p.setAttribute("role", "status");
    p.textContent = "示範資料載入中…";
    main.appendChild(p);
    setDemoControlsEnabled(false);
  }

  function showLoadError() {
    const main = document.querySelector("main");
    if (!main) return;
    main.textContent = "";
    const box = document.createElement("div");
    box.className = "card";
    box.setAttribute("role", "alert");
    const p = document.createElement("p");
    p.textContent = LOAD_ERROR;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "reloadDemoBtn";
    button.className = "btn btn-primary reload-demo-btn";
    button.textContent = "重新載入";
    button.addEventListener("click", () => window.location.reload());
    box.appendChild(p);
    box.appendChild(button);
    main.appendChild(box);
    setDemoControlsEnabled(false);
  }

  async function readJson(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { credentials: "omit", mode: "same-origin", cache: "no-cache", signal: controller.signal });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const text = await response.text();
      if (text.length > 200000) throw new Error("資料檔過大");
      return JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
  }

  function applyVariant(data) {
    if (!data || data.schemaVersion !== 1 || !Array.isArray(data.services)) throw new Error("資料格式不正確");
    SERVICES = data.services;
    ADDONS = data.addons || [];
    STYLISTS = data.staff || [];
    SCHEDULE = data.schedule;
    TIME_SLOTS = data.schedule.timeSlots.slice();
    INITIAL_PETS = data.pets || [];
    INITIAL_BOOKINGS = data.initialBookings || [];
    QUICK_FILL = data.quickFill;
    if (data.phonePlaceholder) $("customerPhoneInput").placeholder = data.phonePlaceholder;
    if (data.shop) {
      if (data.shop.pageTitle) document.title = data.shop.pageTitle;
      const title = document.querySelector(".brand-title");
      const sub = document.querySelector(".brand-sub");
      const mark = document.querySelector(".brand-mark");
      if (title && data.shop.name) title.textContent = data.shop.name;
      if (sub && data.shop.subtitle) sub.textContent = data.shop.subtitle;
      if (mark && data.shop.mark) mark.textContent = data.shop.mark;
    }
    refreshDemoDates();
    state = createFreshState();
  }

  function renderSwitcher(index, currentId) {
    const published = (index.variants || []).filter((item) => item && item.id && item.status === "published");
    if (published.length < 2) return;
    const banner = document.querySelector(".demo-banner");
    const bar = document.createElement("div");
    bar.className = "variant-switcher";
    bar.id = "variantSwitcher";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "variant-switcher-btn";
    button.id = "variantSwitcherBtn";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "variantPanel");
    const current = published.find((item) => item.id === currentId) || published[0];
    const left = document.createElement("span");
    left.textContent = "正在試玩：" + current.label;
    const right = document.createElement("span");
    right.textContent = "更換樣態";
    button.appendChild(left);
    button.appendChild(right);

    const panel = document.createElement("div");
    panel.className = "variant-panel hidden";
    panel.id = "variantPanel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "選擇試玩樣態");
    const grid = document.createElement("div");
    grid.className = "variant-grid";
    published.forEach((item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "variant-card" + (item.id === current.id ? " selected" : "");
      card.dataset.variantId = item.id;
      const name = document.createElement("strong");
      name.textContent = item.label;
      const desc = document.createElement("span");
      desc.textContent = item.description || "";
      card.appendChild(name);
      card.appendChild(desc);
      card.addEventListener("click", () => {
        if (item.id === current.id) {
          closePanel();
          return;
        }
        const url = new URL(window.location.href);
        url.searchParams.set("v", item.id);
        window.location.assign(url.toString());
      });
      grid.appendChild(card);
    });
    panel.appendChild(grid);
    bar.appendChild(button);
    bar.appendChild(panel);
    banner.insertAdjacentElement("afterend", bar);

    function closePanel() {
      panel.classList.add("hidden");
      button.setAttribute("aria-expanded", "false");
    }
    button.addEventListener("click", () => {
      const open = panel.classList.contains("hidden");
      panel.classList.toggle("hidden", !open);
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePanel();
    });
  }

  async function boot() {
    showLoading();
    try {
      const index = await readJson("./variants/index.json");
      const published = Array.isArray(index.variants) ? index.variants.filter((item) => item && typeof item.id === "string" && item.status === "published") : [];
      if (!published.length) throw new Error("沒有樣態");
      const requested = new URLSearchParams(window.location.search).get("v");
      const known = published.some((item) => item.id === requested);
      const chosen = known ? requested : (published.some((item) => item.id === index.defaultId) ? index.defaultId : published[0].id);
      const entry = published.find((item) => item.id === chosen);
      const hash = entry && entry.contentHash ? "?h=" + encodeURIComponent(entry.contentHash) : "";
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(chosen) || chosen === "index") throw new Error("樣態代碼不正確");
      const data = await readJson("./variants/" + chosen + ".json" + hash);
      if (data.id !== chosen) throw new Error("樣態不符");
      const main = document.querySelector("main");
      if (main && savedMainHtml !== null) main.innerHTML = savedMainHtml;
      applyVariant(data);
      renderSwitcher(index, chosen);
      setDemoControlsEnabled(true);
      init();
    } catch (error) {
      showLoadError();
    }
  }

  boot();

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
