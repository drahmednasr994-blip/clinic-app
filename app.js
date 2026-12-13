(() => {
  "use strict";

  const WHATSAPP_NUMBER = "201114366426";
  const STORAGE_KEY = "daralsalam_appointments_v1";
  const CLINIC_NAME = "عيادة دار السلام البيطرية";
  const CLINIC_ADDRESS = "42 El-Hoda Street, Dar El-Salam, Cairo";

  const form = document.getElementById("bookingForm");
  const dateInput = document.getElementById("date");
  const timeSelect = document.getElementById("time");
  const formError = document.getElementById("formError");
  const appointmentsList = document.getElementById("appointmentsList");
  const emptyState = document.getElementById("emptyState");
  const toast = document.getElementById("toast");

  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  const toArabicDigits = value => String(value).replace(/\d/g, d => arabicDigits[Number(d)]);
  const pad = value => String(value).padStart(2, "0");

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 3400);
  }

  function getCairoNow() {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric", month: "2-digit", day: "2-digit",
      weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    const get = type => parts.find(part => part.type === type)?.value || "";
    return {
      date: `${get("year")}-${get("month")}-${get("day")}`,
      weekday: get("weekday"),
      hour: Number(get("hour")),
      minute: Number(get("minute")),
      minutes: Number(get("hour")) * 60 + Number(get("minute"))
    };
  }

  function updateOpenStatus() {
    const now = getCairoNow();
    const dot = document.getElementById("statusDot");
    const text = document.getElementById("statusText");
    const isFriday = now.weekday === "Fri";
    const isOpen = !isFriday && now.minutes >= 12 * 60 && now.minutes < 21 * 60;

    dot.classList.toggle("open", isOpen);
    dot.classList.toggle("closed", !isOpen);
    if (isFriday) {
      text.textContent = "النهاردة الجمعة — العيادة راحة";
    } else if (isOpen) {
      text.textContent = "مفتوح الآن · بنستقبلكم حتى ٩ مساءً";
    } else {
      text.textContent = "مغلق الآن · يوميًا من ١٢ ظهرًا إلى ٩ مساءً";
    }
  }

  function populateTimes() {
    for (let minutes = 12 * 60; minutes <= 20 * 60 + 30; minutes += 30) {
      const value = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
      const option = document.createElement("option");
      option.value = value;
      option.textContent = formatTime(value);
      timeSelect.appendChild(option);
    }
  }

  function formatTime(value) {
    const [hourText, minuteText] = String(value).split(":");
    const hour = Number(hourText);
    const suffix = hour >= 12 ? "م" : "ص";
    return `${toArabicDigits(hour % 12 || 12)}:${toArabicDigits(minuteText)} ${suffix}`;
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat("ar-EG", {
      weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(date);
  }

  function isFriday(dateValue) {
    return new Date(`${dateValue}T12:00:00`).getDay() === 5;
  }

  function showError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function getAppointments() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function saveAppointments(appointments) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    } catch {
      showToast("المتصفح منع حفظ الطلب على الجهاز");
    }
  }

  function makeId() {
    return globalThis.crypto?.randomUUID?.() || `booking-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function buildWhatsAppMessage(booking) {
    const pet = `${booking.petType}${booking.petName ? ` — ${booking.petName}` : ""}`;
    return [
      `طلب حجز موعد — ${CLINIC_NAME}`,
      "",
      `الاسم: ${booking.ownerName}`,
      `التليفون: ${booking.phone}`,
      `الحيوان: ${pet}`,
      `الخدمة: ${booking.service}`,
      `الموعد المفضل: ${formatDate(booking.date)} — ${formatTime(booking.time)}`,
      booking.notes ? `ملاحظات: ${booking.notes}` : "",
      "",
      "أرجو تأكيد الموعد من فضلكم. شكرًا."
    ].filter(Boolean).join("\n");
  }

  function whatsappUrl(message) {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  function openWhatsApp(message) {
    const url = whatsappUrl(message);
    const newWindow = window.open(url, "_blank", "noopener");
    if (!newWindow) window.location.href = url;
  }

  function renderAppointments() {
    const appointments = getAppointments().sort((a, b) =>
      `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)
    );

    emptyState.hidden = appointments.length > 0;
    appointmentsList.hidden = appointments.length === 0;

    appointmentsList.innerHTML = appointments.map(booking => {
      const pet = `${booking.petType}${booking.petName ? ` · ${booking.petName}` : ""}`;
      return `
        <article class="appointment-card" data-id="${escapeHTML(booking.id)}">
          <div class="appointment-main">
            <div class="appointment-top">
              <h3>${escapeHTML(booking.service)}</h3>
              <span class="pending-badge">في انتظار تأكيد العيادة</span>
            </div>
            <p class="appointment-meta">${escapeHTML(formatDate(booking.date))} · ${escapeHTML(formatTime(booking.time))}</p>
            <span class="appointment-pet">🐾 ${escapeHTML(pet)}</span>
          </div>
          <div class="appointment-actions">
            <button class="small-button primary-small" type="button" data-action="calendar">📅 للتقويم</button>
            <button class="small-button" type="button" data-action="followup">متابعة واتساب</button>
            <button class="small-button" type="button" data-action="resend">إعادة الإرسال</button>
            <button class="small-button danger" type="button" data-action="delete">حذف</button>
          </div>
        </article>`;
    }).join("");
  }

  function downloadCalendar(booking) {
    const [hour, minute] = booking.time.split(":").map(Number);
    const endTotal = hour * 60 + minute + 30;
    const endTime = `${pad(Math.floor(endTotal / 60))}:${pad(endTotal % 60)}`;
    const compactDate = booking.date.replaceAll("-", "");
    const start = `${compactDate}T${booking.time.replace(":", "")}00`;
    const end = `${compactDate}T${endTime.replace(":", "")}00`;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const description = `طلب موعد ${booking.service} — ${CLINIC_NAME}. يجب تأكيد الموعد من العيادة.`;

    const calendar = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Dar Al Salam Vet//Booking//AR",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${booking.id}@daralsalam-vet`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${CLINIC_NAME} — ${booking.service}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${CLINIC_ADDRESS}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob(["\ufeff", calendar], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dar-alsalam-${booking.date}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("اتفتح ملف التقويم — الموعد بعد تأكيد العيادة");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    showError("");

    if (!form.reportValidity()) return;

    const booking = {
      id: makeId(),
      ownerName: document.getElementById("ownerName").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      petType: document.getElementById("petType").value,
      petName: document.getElementById("petName").value.trim(),
      service: document.getElementById("service").value,
      date: dateInput.value,
      time: timeSelect.value,
      notes: document.getElementById("notes").value.trim(),
      createdAt: new Date().toISOString()
    };

    if (!booking.date || isFriday(booking.date)) {
      showError("الجمعة راحة. اختار يومًا آخر من فضلك.");
      return;
    }

    const now = getCairoNow();
    const selectedMinutes = Number(booking.time.slice(0, 2)) * 60 + Number(booking.time.slice(3));
    if (booking.date === now.date && selectedMinutes <= now.minutes) {
      showError("الوقت ده عدّى. اختار وقتًا قادمًا أو يومًا آخر.");
      return;
    }

    const appointments = getAppointments();
    appointments.push(booking);
    saveAppointments(appointments);
    renderAppointments();

    const message = buildWhatsAppMessage(booking);
    openWhatsApp(message);
    showToast("تم تجهيز الطلب وحفظه — ابعت الرسالة على واتساب");
    form.reset();
    showError("");
  });

  dateInput.addEventListener("change", () => {
    if (dateInput.value && isFriday(dateInput.value)) {
      showError("الجمعة راحة. اختار يومًا آخر من فضلك.");
    } else {
      showError("");
    }
  });
  form.addEventListener("input", () => showError(""));

  appointmentsList.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const card = button.closest("[data-id]");
    const appointments = getAppointments();
    const booking = appointments.find(item => item.id === card?.dataset.id);
    if (!booking) return;

    if (button.dataset.action === "calendar") {
      downloadCalendar(booking);
    } else if (button.dataset.action === "resend") {
      openWhatsApp(buildWhatsAppMessage(booking));
    } else if (button.dataset.action === "followup") {
      const pet = booking.petName || booking.petType;
      const message = `مرحبًا ${CLINIC_NAME}، أريد متابعة حالة ${pet} بعد زيارة يوم ${formatDate(booking.date)}.`;
      openWhatsApp(message);
    } else if (button.dataset.action === "delete") {
      if (window.confirm("تمسح الطلب ده من جهازك؟")) {
        saveAppointments(appointments.filter(item => item.id !== booking.id));
        renderAppointments();
        showToast("تم حذف الطلب");
      }
    }
  });

  // PWA install prompt
  let deferredInstallPrompt = null;
  const installDialog = document.getElementById("installDialog");
  const installButton = document.getElementById("installButton");

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });

  installButton.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } else if (typeof installDialog.showModal === "function") {
      installDialog.showModal();
    }
  });

  document.getElementById("closeDialog").addEventListener("click", () => installDialog.close());
  document.getElementById("understoodButton").addEventListener("click", () => installDialog.close());
  window.addEventListener("appinstalled", () => showToast("التطبيق اتثبت على جهازك ✅"));

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  const now = getCairoNow();
  dateInput.min = now.date;
  populateTimes();
  updateOpenStatus();
  renderAppointments();
  setInterval(updateOpenStatus, 60000);
})();