(() => {
  "use strict";

  const copyButton = document.getElementById("copy-hash");
  const hashNode = document.getElementById("sha256");
  const status = document.getElementById("copy-status");

  if (!copyButton || !hashNode || !status) {
    return;
  }

  const browserNote = document.getElementById("browser-note");
  const userAgent = navigator.userAgent || "";
  const inAppBrowser = /MicroMessenger|WeChat|Weibo|QQ\/|DingTalk|AlipayClient|FBAN|FBAV|Instagram|Line\//i.test(userAgent);

  if (browserNote && inAppBrowser) {
    browserNote.hidden = false;
  }

  let resetTimer;

  async function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(hashNode);
    selection.removeAllRanges();
    selection.addRange(range);
    const copied = document.execCommand("copy");
    selection.removeAllRanges();
    if (!copied) {
      throw new Error("Copy command failed");
    }
  }

  copyButton.addEventListener("click", async () => {
    const checksum = hashNode.textContent.trim();
    window.clearTimeout(resetTimer);

    try {
      await writeClipboard(checksum);
      copyButton.classList.add("is-copied");
      copyButton.setAttribute("aria-label", "SHA-256 checksum copied");
      copyButton.title = "Copied";
      status.textContent = "Copied";
      resetTimer = window.setTimeout(() => {
        copyButton.classList.remove("is-copied");
        copyButton.setAttribute("aria-label", "Copy SHA-256 checksum");
        copyButton.title = "Copy SHA-256 checksum";
        status.textContent = "";
      }, 2200);
    } catch (error) {
      status.textContent = "Select the checksum to copy it manually.";
    }
  });
})();
