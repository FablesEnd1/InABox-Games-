/* ===============================
 * GAME PAGE SCRIPT
 * =============================== */

/* ===== CONFIG FROM BLADE ===== */
const {
  width,
  height,
  url
} = window.GAME_CONFIG || {};

const ratio = width / height;

/* ===== DOM ELEMENTS ===== */
const cpmLeft = document.getElementById("cpm_left");
const cpmRight = document.getElementById("cpm_right");
const webglContent = document.getElementById("webgl-content");
const mainContent = document.getElementById("main-content");
const rotatePop = document.getElementById("rotate-screen-pop");

/* ===== STATE ===== */
let rotateCloseClicked = false;
let playNowClicked = false;
let adsenseBlocked = false;

const AD_COOLDOWN = 90 * 1000;
let lastAdTime = 0;
let hasAdbreak = false;

/* ===== DOM READY ===== */
document.addEventListener("DOMContentLoaded", () => {
  if (cpmLeft) cpmLeft.style.visibility = "visible";
  if (cpmRight) cpmRight.style.visibility = "visible";

  updateUI();
  window.addEventListener("resize", updateUI);

  pushAd();
  setInterval(pushAd, 90 * 1000);
});

/* ===== UI ===== */
function updateUI() {
  if (!webglContent) return;

  const width = webglContent.offsetWidth;
  const height = webglContent.offsetHeight;

  const top = height / 2 - 300 + 50;
  const space = window.innerWidth / 2 - width / 2 - 160 - 30;

  if (cpmLeft && cpmRight) {
    cpmLeft.style.display = space > 0 ? "block" : "none";
    cpmRight.style.display = space > 0 ? "block" : "none";

    if (space > 0) {
      Object.assign(cpmLeft.style, {
        top: top + "px",
        left: space + "px",
        position: "absolute",
      });

      Object.assign(cpmRight.style, {
        top: top + "px",
        right: space + "px",
        position: "absolute",
      });
    }
  }

  updateRotatePop();
}

/* ===== GAME START ===== */
function playNow() {
  const container = document.getElementById("frame-container");
  const loadingIcon = document.getElementById("loading-icon");
  if (!container) return;

  const iframe = document.createElement("iframe");
  iframe.id = "main-iframe";
  iframe.src = url;
  iframe.scrolling = "no";
  iframe.tabIndex = 0; // QUAN TRỌNG: cho phép focus
  iframe.allow = "autoplay; fullscreen";

  container.appendChild(iframe);

  const infoItems = document.getElementById("info-items");
  if (infoItems) infoItems.style.display = "none";
  if (loadingIcon) loadingIcon.style.display = "block";

  playNowClicked = true;
  updateRotatePop();
}

/* ===== ROTATE SCREEN ===== */
function closeRotatePop() {
  if (!rotatePop) return;
  rotatePop.style.display = "none";
  rotateCloseClicked = true;
}

function isPortraitFunc() {
  return window.matchMedia("(orientation: portrait)").matches;
}

function updateRotatePop() {
  if (!rotatePop) return;
  if (!playNowClicked || rotateCloseClicked) return;

  const isPortrait = isPortraitFunc();

  if (
    (isPortrait && ratio > 1 && window.innerWidth <= 768) ||
    (!isPortrait && ratio < 1 && window.innerHeight <= 768)
  ) {
    rotatePop.style.display = "flex";
  } else {
    rotatePop.style.display = "none";
  }
}

/* ===== ADSENSE INTERSTITIAL (CUSTOM BOX) ===== */
function showAdsenseAd() {
  const adBox = document.getElementById("box-interstitialAd");
  if (!adBox) return;

  adBox.style.display = "flex";

  (window.adsbygoogle = window.adsbygoogle || []).push({
    element: document.getElementById("interstitialAd"),
  });

  const closeBtn = document.getElementById("close-game-ad");
  if (!closeBtn) return;

  let seconds = 3;
  closeBtn.textContent = seconds;

  const timer = setInterval(() => {
    seconds--;

    if (seconds > 0) {
      closeBtn.textContent = seconds;
    } else {
      clearInterval(timer);
      closeBtn.textContent = "✕";
      closeBtn.style.cursor = "pointer";

      closeBtn.addEventListener(
        "click",
        () => {
          if (isAdsenseLoaded("interstitialAd")) {
            lastAdTime = Date.now();
          }

          adBox.style.display = "none";
          resetAd("interstitialAd");
          focusMainFrame();
        },
        { once: true }
      );
    }
  }, 1000);
}

/* ===== GOOGLE AD BREAK ===== */
function showAdsenseAdBreak() {
  hasAdbreak = false;

  adBreak({
    type: "start",
    name: "game_break",
    beforeAd,
    afterAd,
    adBreakDone: breakDone,
  });
}

function beforeAd() {
  console.log("beforeAd");
}

function afterAd() {
  console.log("afterAd");
  lastAdTime = Date.now();
  hasAdbreak = true;
}

function breakDone() {
  console.log("breakDone");

  if (!hasAdbreak) {
    showAdsenseAd();
  }

  focusMainFrame();
}

/* ===== PUSH DISPLAY ADS ===== */
function pushAd() {
  if (pivsi()) return;
  if (cpmLeft && cpmLeft.style.display === "block") {
    resetAd("displayAd1");
    resetAd("displayAd2");

    (window.adsbygoogle = window.adsbygoogle || []).push({
      element: document.getElementById("displayAd1"),
    });

    (window.adsbygoogle = window.adsbygoogle || []).push({
      element: document.getElementById("displayAd2"),
    });
  }
}

/* ===== RESET ADS ===== */
function resetAd(insId) {
  const adEl = document.getElementById(insId);
  if (!adEl) return;

  while (adEl.firstChild) {
    adEl.removeChild(adEl.firstChild);
  }

  const keepAttrs = [
    "id",
    "class",
    "data-ad-client",
    "data-ad-slot",
    "data-adtest",
    "style",
  ];

  Array.from(adEl.attributes).forEach((attr) => {
    if (!keepAttrs.includes(attr.name)) {
      adEl.removeAttribute(attr.name);
    }
  });
}

/* ===== COMMERCIAL BREAK FROM IFRAME ===== */
window.addEventListener("message", (event) => {
  if (event.data && event.data.type === "commercialBreak") {
    commercialBreak();
  }
});

function commercialBreak() {
  if (pivsi()) return;
  if (Date.now() - lastAdTime < AD_COOLDOWN) return;
  showAdsenseAdBreak();
}

/* ===== ADSENSE CHECK ===== */
function isAdsenseLoaded(id) {
  const ad = document.getElementById(id);
  if (!ad) return false;

  const iframe = ad.querySelector("iframe");
  return !!iframe;
}

/* ===== FOCUS GAME IFRAME ===== */
function focusMainFrame() {
  const iframe = document.getElementById("main-iframe");
  if (!iframe) return;

  iframe.focus({ preventScroll: true });
}

/* ===== CPMSTAR PLACEHOLDER ===== */
function cpmstarAPI(options) {
  // reserved
}

function pivsi(){
  return localStorage.getItem("pivsi") !== null;
}