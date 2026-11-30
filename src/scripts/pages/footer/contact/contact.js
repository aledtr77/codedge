import { t } from "@/i18n/ui.js";
// Contact form module. Works with EmailJS from either the CDN
// (window.emailjs) or the npm package (@emailjs/browser).

let _initialized = false;
let _submitHandler = null;
let _emailjs = null;

async function ensureEmailjs() {
  if (_emailjs) return _emailjs;

  // CDN first
  if (typeof window !== "undefined" && window.emailjs) {
    _emailjs = window.emailjs;
    return _emailjs;
  }

  // Fall back to the npm package via dynamic import
  try {
    const mod = await import("@emailjs/browser");
    _emailjs = mod.default || mod;
    return _emailjs;
  } catch (err) {
    console.warn(
      "[contatti] emailjs non disponibile (CDN mancante e @emailjs/browser non installato).",
      err
    );
    _emailjs = null;
    return null;
  }
}

export async function initContactForm({
  userId,
  serviceId = "service_7629q4n",
  templateId = "template_6gwohrk",
  formSelector = "#contact-form",
  feedbackSelector = "#feedback",
  submitBtnSelector = "button[type='submit']",
  honeypotFieldName = "website",
  minimumFillMs = 3000,
  cooldownMs = 60000,
  cooldownStorageKey = "codedge:contact-form:last-send",
} = {}) {
  if (_initialized) return;
  const form = document.querySelector(formSelector);
  const fields = form?.querySelector("fieldset");
  const button = form?.querySelector(submitBtnSelector);
  if (!fields || !button) return;
  _initialized = true;

  const feedback = document.querySelector(feedbackSelector);
  const initTime = performance.now();

  let feedbackKey;
  let feedbackParams;
  function renderFeedback() {
    if (feedback && feedbackKey) feedback.textContent = t(feedbackKey, feedbackParams);
  }

  function showFeedback(key, params) {
    feedbackKey = key;
    feedbackParams = params;
    renderFeedback();
  }

  window.addEventListener("codedge:lang-changed", renderFeedback);

  const emailjs = await ensureEmailjs();
  try {
    if (!userId || !emailjs) throw new Error("Missing EmailJS configuration");
    emailjs.init(userId);
  } catch (error) {
    console.warn("[contatti] EmailJS non disponibile.", error);
    showFeedback("form.unavailable");
    return;
  }

  function getCooldownRemaining() {
    try {
      const lastSentAt = Number(localStorage.getItem(cooldownStorageKey) || 0);
      if (!lastSentAt) return 0;
      return Math.max(0, lastSentAt + cooldownMs - Date.now());
    } catch {
      return 0;
    }
  }

  function setCooldown() {
    try {
      localStorage.setItem(cooldownStorageKey, String(Date.now()));
    } catch {
      // The form still works when storage is disabled.
    }
  }

  _submitHandler = async function (event) {
    event.preventDefault();
    if (button.disabled) return;

    const requiredFields = Array.from(form.querySelectorAll("[required]"));
    const emptyField = requiredFields.find((field) => !field.value.trim());
    if (emptyField) {
      emptyField.focus();
      showFeedback("form.requiredFields");
      return;
    }

    const data = new FormData(form);
    if (String(data.get(honeypotFieldName) || "").trim()) {
      showFeedback("form.sendError");
      return;
    }

    if (performance.now() - initTime < minimumFillMs) {
      showFeedback("form.tooFast");
      return;
    }

    const cooldownRemaining = getCooldownRemaining();
    if (cooldownRemaining > 0) {
      showFeedback("form.cooldown", { seconds: Math.ceil(cooldownRemaining / 1000) });
      return;
    }

    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    showFeedback("form.sending");

    const formEntries = Object.fromEntries(data);
    delete formEntries[honeypotFieldName];

    const name = data.get("nome") || data.get("name") || "";
    const subject = data.get("oggetto") || data.get("subject") || "";
    const templateParams = {
      contatto: name,
      name,
      email: data.get("email") || "",
      oggetto: subject,
      subject,
      message: data.get("messaggio") || data.get("message") || "",
      form: formEntries,
    };

    try {
      await emailjs.send(serviceId, templateId, templateParams);
      setCooldown();
      form.reset();
      showFeedback("form.sent");
    } catch (error) {
      console.error("[contatti] send error:", error);
      showFeedback("form.sendError");
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  };

  form.addEventListener("submit", _submitHandler);
  fields.disabled = false;

  // Return a destroyer so the binding can be torn down (useful under HMR)
  return {
    destroy() {
      fields.disabled = true;
      form.removeEventListener("submit", _submitHandler);
      window.removeEventListener("codedge:lang-changed", renderFeedback);
      _submitHandler = null;
      if (feedback) feedback.textContent = "";
      _initialized = false;
    },
  };
}
