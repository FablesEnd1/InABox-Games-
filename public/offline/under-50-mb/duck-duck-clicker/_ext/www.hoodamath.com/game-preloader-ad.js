// Hooda Math Game Preloader Ad v2 — start interstitial, 10s safety timeout, breakStatus logic, one retry
// Include in game.html: <script src="/offline/under-50-mb/duck-duck-clicker/_ext/www.hoodamath.com/game-preloader-ad.js"></script>

(function() {
    'use strict';

    // INTERCEPT AudioContext creation for Unity games
    let unityAudioContext = null;
    const OriginalAudioContext = window.AudioContext || window.webkitAudioContext;

    if (OriginalAudioContext) {
        window.AudioContext = window.webkitAudioContext = function(...args) {
            const ctx = new OriginalAudioContext(...args);
            unityAudioContext = ctx;
            return ctx;
        };
        window.AudioContext.prototype = OriginalAudioContext.prototype;
        window.webkitAudioContext.prototype = OriginalAudioContext.prototype;
    }

    const AD_TIMEOUT_MS = 10000;      // was 3000 — video on school Wi-Fi needs longer
    const RETRY_DELAY_MS = 1500;      // one retry if the first call comes back notReady / noAdPreloaded
    const MAX_RETRIES = 1;

    let adStarted = false;
    let gameStarted = false;
    let muteIntervalId = null;
    let isAdPlaying = false;
    let retries = 0;

    function log(msg, extra) {
        try { console.log('[HOODA] ' + msg, extra === undefined ? '' : extra); } catch (e) {}
    }

    // Mute all audio on this page (with continuous retry)
    function muteAllAudio(continuous = false) {
        if (muteIntervalId) {
            clearInterval(muteIntervalId);
            muteIntervalId = null;
        }

        const doMute = () => {
            document.querySelectorAll('audio, video').forEach(m => {
                m.volume = 0;
                m.muted = true;
            });

            const ruffleEl = document.querySelector('ruffle-object') || document.querySelector('ruffle-embed');
            if (ruffleEl) {
                ruffleEl.volume = 0;
            }

            if (window.C3Audio_DOMInterface && window.C3Audio_DOMInterface._audioContext) {
                const ctx = window.C3Audio_DOMInterface._audioContext;
                if (ctx.state === 'running') {
                    ctx.suspend();
                }
            }

            if (unityAudioContext && unityAudioContext.state === 'running') {
                unityAudioContext.suspend();
            }

            const vm = window.vm || window.scaffolding?.vm;
            if (vm && vm.runtime && vm.runtime.audioEngine) {
                const audioEngine = vm.runtime.audioEngine;
                if (audioEngine.audioContext && audioEngine.audioContext.state === 'running') {
                    audioEngine.audioContext.suspend();
                }
                if (audioEngine.inputNode && audioEngine.inputNode.gain) {
                    audioEngine.inputNode.gain.value = 0;
                }
            }

            for (let p in window) {
                try {
                    if (window[p] instanceof OriginalAudioContext) {
                        if (window[p].state === 'running') {
                            window[p].suspend();
                        }
                    }
                } catch(e) {}
            }
        };

        doMute();

        if (continuous) {
            muteIntervalId = setInterval(doMute, 50);
        } else {
            let attempts = 0;
            const maxAttempts = 20;
            muteIntervalId = setInterval(() => {
                attempts++;
                doMute();
                if (attempts >= maxAttempts) {
                    clearInterval(muteIntervalId);
                    muteIntervalId = null;
                }
            }, 100);
        }
    }

    // Unmute all audio
    function unmuteAllAudio() {
        if (muteIntervalId) {
            clearInterval(muteIntervalId);
            muteIntervalId = null;
        }

        document.querySelectorAll('audio, video').forEach(m => {
            m.volume = 1;
            m.muted = false;
        });

        const ruffleEl = document.querySelector('ruffle-object') || document.querySelector('ruffle-embed');
        if (ruffleEl) {
            ruffleEl.volume = 1;
        }

        if (window.C3Audio_DOMInterface && window.C3Audio_DOMInterface._audioContext) {
            window.C3Audio_DOMInterface._audioContext.resume();
        }

        if (unityAudioContext) {
            unityAudioContext.resume();
        }

        const vm = window.vm || window.scaffolding?.vm;
        if (vm && vm.runtime && vm.runtime.audioEngine) {
            const audioEngine = vm.runtime.audioEngine;
            if (audioEngine.audioContext) {
                audioEngine.audioContext.resume();
            }
            if (audioEngine.inputNode && audioEngine.inputNode.gain) {
                audioEngine.inputNode.gain.value = 1;
            }
        }

        for (let p in window) {
            try {
                if (window[p] instanceof OriginalAudioContext) {
                    window[p].resume();
                }
            } catch(e) {}
        }
    }

    // Check if we're in an iframe on a different domain
    function isEmbeddedOnOtherSite() {
        try {
            return window.self !== window.top &&
                   window.top.location.hostname !== 'www.hoodamath.com' &&
                   window.top.location.hostname !== 'hoodamath.com';
        } catch (e) {
            return window.self !== window.top;
        }
    }

    function isStandalonePage() {
        return window.self === window.top;
    }

    function isMobileOrSmallTablet() {
        const screenWidth = window.innerWidth || document.documentElement.clientWidth;
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;
        const isMobileUA = /android|webos|iphone|ipod|blackberry|iemobile|opera mini/i.test(userAgent.toLowerCase());
        const isIPad = /ipad/i.test(userAgent.toLowerCase()) ||
                       (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isSmallScreen = screenWidth <= 768;
        return (isMobileUA || isIPad) && isSmallScreen;
    }

    function getGameName() {
        const path = window.location.pathname;
        const match = path.match(/\/mobile\/games\/([^\/]+)\//);
        if (match) {
            return match[1].replace(/-/g, '');
        }
        return '';
    }

    function getGameImageURL() {
        const gameName = getGameName();
        if (gameName) {
            return `/offline/under-50-mb/duck-duck-clicker/_ext/www.hoodamath.com/large/${gameName}_300x225.jpg`;
        }
        return '';
    }

    function getMainSiteURL() {
        const gameName = getGameName();
        if (gameName) {
            return `/games/${gameName}.html`;
        }
        return window.location.pathname.replace(/\/mobile\/games\//, '/games/').replace(/game\.html$/, '.html');
    }

    function getCurrentMobileURL() {
        return window.location.href;
    }

    const embeddedOnOtherSite = isEmbeddedOnOtherSite();
    const standalone = isStandalonePage();
    const isMobile = isMobileOrSmallTablet();
    const inIframe = window.self !== window.top;

    // Only load AdSense if on hoodamath.com and not mobile in iframe
    if (!embeddedOnOtherSite && !(inIframe && isMobile)) {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adBreak = window.adConfig = function(o) {
            window.adsbygoogle.push(o);
        };

        var adSenseScript = document.createElement('script');
        adSenseScript.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
        adSenseScript.setAttribute('data-ad-client', 'ca-pub-6495588245871342');
        adSenseScript.setAttribute('data-ad-frequency-hint', '30s');
        adSenseScript.async = true;
        adSenseScript.crossOrigin = 'anonymous';

        adSenseScript.onload = function() {
            adConfig({
                preloadAdBreaks: 'on',
                sound: 'on',
                onReady: () => { log('H5 ads ready'); }
            });
        };

        document.head.appendChild(adSenseScript);
    }

    // Create draggable tab for standalone pages
    function createDraggableTab() {
        const tab = document.createElement('div');
        tab.id = 'hooda-nav-tab';
        tab.style.cssText = `
            position: fixed;
            left: 0;
            top: 50%;
            width: 80px;
            height: 80px;
            background: white;
            border-radius: 0 10px 10px 0;
            box-shadow: 2px 0 10px rgba(0,0,0,0.3);
            cursor: move;
            z-index: 10000000;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: left 0.2s;
            user-select: none;
            -webkit-user-select: none;
            touch-action: none;
        `;

        tab.innerHTML = `
            <div style="display: flex; align-items: center; pointer-events: none;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#19C614" style="margin-right: 5px;">
                    <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
                </svg>
                <img src="/offline/under-50-mb/duck-duck-clicker/_ext/www.hoodamath.com/hooda-guy-171x171.png"
                     style="width: 40px; height: 40px; border-radius: 5px;"
                     alt="Hooda Math">
            </div>
        `;

        let isDragging = false;
        let startY = 0;
        let currentTop = 20;
        let clickStartY = 0;
        let clickStartTime = 0;

        tab.style.top = currentTop + 'px';
        tab.style.transform = 'none';

        function handleStart(clientY) {
            isDragging = true;
            startY = clientY;
            clickStartY = clientY;
            clickStartTime = Date.now();
        }

        function handleMove(clientY) {
            if (!isDragging) return;
            const deltaY = clientY - startY;
            let newTop = currentTop + deltaY;
            const maxTop = window.innerHeight - tab.offsetHeight;
            newTop = Math.max(0, Math.min(newTop, maxTop));
            tab.style.top = newTop + 'px';
            tab.style.transform = 'none';
        }

        function handleEnd(clientY) {
            if (!isDragging) return;
            const deltaY = clientY - startY;
            let newTop = currentTop + deltaY;
            const maxTop = window.innerHeight - tab.offsetHeight;
            newTop = Math.max(0, Math.min(newTop, maxTop));
            currentTop = newTop;
            isDragging = false;

            const totalDeltaY = Math.abs(clientY - clickStartY);
            const deltaTime = Date.now() - clickStartTime;
            if (totalDeltaY < 10 && deltaTime < 300) {
                window.location.href = getMainSiteURL();
            }
        }

        tab.addEventListener('mousedown', (e) => {
            e.preventDefault();
            handleStart(e.clientY);
            const onMouseMove = (e) => handleMove(e.clientY);
            const onMouseUp = (e) => {
                handleEnd(e.clientY);
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
            };
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });

        tab.addEventListener('touchstart', (e) => {
            e.preventDefault();
            handleStart(e.touches[0].clientY);
        });

        tab.addEventListener('touchmove', (e) => {
            e.preventDefault();
            handleMove(e.touches[0].clientY);
        });

        tab.addEventListener('touchend', (e) => {
            e.preventDefault();
            handleEnd(e.changedTouches[0].clientY);
        });

        tab.addEventListener('mouseenter', () => {
            if (!isDragging) {
                tab.style.left = '-5px';
                tab.style.boxShadow = '3px 0 15px rgba(0,0,0,0.4)';
            }
        });

        tab.addEventListener('mouseleave', () => {
            if (!isDragging) {
                tab.style.left = '0';
                tab.style.boxShadow = '2px 0 10px rgba(0,0,0,0.3)';
            }
        });

        document.body.appendChild(tab);
    }

    // Create play button overlay
    function createOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'hooda-ad-overlay';

        const gameImageURL = getGameImageURL();
        const backgroundStyle = gameImageURL
        ? `background-image: url('${gameImageURL}'); background-size: cover; background-position: center; background-repeat: no-repeat;`
        : `background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);`;

        overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        ${backgroundStyle}
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 999999;
    `;

        const button = document.createElement('button');
        button.innerHTML = '&#9654; PLAY GAME';
        button.style.cssText = `
        background: #19C614;
        color: white;
        font-size: 48px;
        font-weight: bold;
        padding: 30px 60px;
        border: none;
        border-radius: 15px;
        cursor: pointer;
        box-shadow: 0 8px 0 #0F9210, 0 10px 20px rgba(0,0,0,0.3);
        transition: all 0.1s;
        touch-action: manipulation;
        -webkit-tap-highlight-color: rgba(0,0,0,0);
    `;

        button.onmouseover = () => {
            button.style.transform = 'translateY(-5px)';
            button.style.boxShadow = '0 13px 0 #0F9210, 0 15px 25px rgba(0,0,0,0.4)';
        };

        button.onmouseout = () => {
            button.style.transform = 'translateY(0)';
            button.style.boxShadow = '0 8px 0 #0F9210, 0 10px 20px rgba(0,0,0,0.3)';
        };

        button.onmousedown = () => {
            button.style.transform = 'translateY(4px)';
            button.style.boxShadow = '0 4px 0 #0F9210, 0 6px 15px rgba(0,0,0,0.3)';
        };

        const handlePlay = (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            // Mobile device in iframe - open new tab and mute with delay
            if (inIframe && isMobile) {
                window.open(getCurrentMobileURL(), '_blank');
                startGame();
                muteAllAudio(false);
                return;
            }

            // Desktop embedded on other sites - open new window
            if (embeddedOnOtherSite) {
                const link = document.createElement('a');
                link.href = 'https://www.hoodamath.com' + getMainSiteURL();
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                startGame();
                muteAllAudio(false);
            } else {
                // Desktop on hoodamath.com - show ad
                button.disabled = true;
                button.innerHTML = 'Loading...';
                button.style.background = '#666';
                showAd();
            }
        };

        button.addEventListener('touchstart', (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
        }, { capture: true, passive: false });

        button.addEventListener('touchend', handlePlay, { capture: true, passive: false });
        button.onclick = handlePlay;

        overlay.appendChild(button);
        document.body.appendChild(overlay);
    }

    // Remove overlay
    function removeOverlay() {
        const overlay = document.getElementById('hooda-ad-overlay');
        if (overlay) {
            overlay.style.display = 'none';
            overlay.remove();
        }

        // Spam events continuously for 3 seconds so the game picks up focus/size
        let count = 0;
        const spamInterval = setInterval(() => {
            window.dispatchEvent(new Event('resize'));
            window.dispatchEvent(new Event('focus'));
            document.body.click();
            const canvas = document.querySelector('canvas');
            if (canvas) {
                canvas.click();
            }
            count++;
            if (count >= 30) {
                clearInterval(spamInterval);
            }
        }, 100);
    }

    // Start the game exactly once
    function startGame(reason) {
        if (gameStarted) return;
        gameStarted = true;
        if (reason) log('starting game: ' + reason);
        removeOverlay();
        unmuteAllAudio();
    }

    // Show ad — 'start' interstitial (shown on the PLAY click), not 'reward'
    function showAd() {
        if (adStarted) return;
        adStarted = true;
        requestAd();
    }

    function requestAd() {
        if (typeof adBreak !== 'function') {
            startGame('adBreak not available');
            return;
        }

        // Safety net: if nothing happens in 10s, start the game
        const fallbackTimeout = setTimeout(() => {
            if (!gameStarted && !isAdPlaying) {
                startGame('timeout after ' + AD_TIMEOUT_MS + 'ms');
            }
        }, AD_TIMEOUT_MS);

        try {
            adBreak({
                type: 'start',
                name: 'game-start',
                beforeAd: () => {
                    clearTimeout(fallbackTimeout);
                    isAdPlaying = true;
                    muteAllAudio(true);   // game stays muted under the ad even if it already started
                    log('ad showing');
                },
                afterAd: () => {
                    isAdPlaying = false;
                    unmuteAllAudio();
                },
                adBreakDone: (placementInfo) => {
                    clearTimeout(fallbackTimeout);
                    isAdPlaying = false;
                    const status = placementInfo && placementInfo.breakStatus ? placementInfo.breakStatus : 'unknown';
                    log('breakStatus', status);

                    // First call not ready / nothing preloaded yet: wait and try once more
                    if ((status === 'notReady' || status === 'noAdPreloaded') && retries < MAX_RETRIES && !gameStarted) {
                        retries++;
                        log('retrying ad in ' + RETRY_DELAY_MS + 'ms');
                        setTimeout(requestAd, RETRY_DELAY_MS);
                        return;
                    }

                    startGame('breakStatus ' + status);
                }
            });
        } catch (error) {
            log('adBreak error', error);
            clearTimeout(fallbackTimeout);
            isAdPlaying = false;
            startGame('adBreak threw');
        }
    }

    // Initialize based on context
    window.addEventListener('load', () => {
        if (standalone) {
            createDraggableTab();
            createOverlay();
        } else {
            createOverlay();
        }
    });

})();
