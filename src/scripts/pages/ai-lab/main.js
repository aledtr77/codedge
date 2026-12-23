import "@/scripts/pages/portfolio/main.js";
import "@/styles/components/playground.css";
import "@/styles/pages/ai-lab/index.css";
import { t } from "@/i18n/ui.js";

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;
  let message = "code.copied";
  try {
    await navigator.clipboard.writeText(button.parentElement.querySelector("code").textContent);
  } catch {
    message = "code.copyFailed";
  }
  button.textContent = t(message);
  setTimeout(() => { button.textContent = t("playground.copy"); }, 1800);
});
