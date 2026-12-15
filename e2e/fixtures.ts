import { test as base } from "@playwright/test";

/**
 * `test` with the Next.js dev-tools badge hidden. In the phone layout the badge sits on top
 * of the Home tab and catches clicks meant for the app. It only exists in `next dev`.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      const hide = () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(style);
      };
      if (document.head) hide();
      else document.addEventListener("DOMContentLoaded", hide);
    });
    await provide(page);
  },
});

export { expect } from "@playwright/test";
