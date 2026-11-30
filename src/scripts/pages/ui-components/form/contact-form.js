import { t } from "@/i18n/ui.js";

export function initValidatedContactForm(selector = "[data-contact-form]") {
  const form = document.querySelector(selector);
  const fieldset = form?.querySelector("fieldset");
  if (!fieldset) return;

  const fields = Array.from(form.querySelectorAll("[data-validate]"));
  const submitButton = form.querySelector("[data-submit-button]");
  const status = form.querySelector("[data-form-status]");

  const messages = {
    name: t("demoForm.name"),
    email: t("demoForm.email"),
    topic: t("demoForm.topic"),
    message: t("demoForm.message"),
  };

  const setError = (field, message = "") => {
    const error = form.querySelector(`#${field.id}-error`);
    field.setAttribute("aria-invalid", message ? "true" : "false");
    if (error) error.textContent = message;
  };

  const getMessage = (field) => {
    const key = field.dataset.validate;
    const value = field.value.trim();
    if (field.required && !value) return messages[key] || t("demoForm.required");
    if (field.type === "email" && !field.validity.valid) return messages.email;
    if (field.minLength > 0 && value.length < field.minLength) return messages[key];
    return "";
  };

  const validateField = (field) => {
    const message = getMessage(field);
    setError(field, message);
    return !message;
  };

  fields.forEach((field) => {
    field.addEventListener("input", () => validateField(field));
    field.addEventListener("blur", () => validateField(field));
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const isValid = fields.map(validateField).every(Boolean);
    if (!isValid) {
      fields.find((field) => field.getAttribute("aria-invalid") === "true")?.focus();
      if (status) status.textContent = t("demoForm.checkFields");
      return;
    }

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.dataset.originalText = submitButton.textContent;
      submitButton.textContent = t("demoForm.sending");
    }
    if (status) status.textContent = t("demoForm.ready");

    window.setTimeout(() => {
      if (status) status.textContent = t("demoForm.done");
      form.reset();
      fields.forEach((field) => setError(field));
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = submitButton.dataset.originalText || t("demoForm.submit");
      }
    }, 700);
  });

  fieldset.disabled = false;
}
