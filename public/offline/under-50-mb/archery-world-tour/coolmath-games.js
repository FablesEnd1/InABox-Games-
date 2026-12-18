/*
    DETECT BROWSER
 */
navigator.sayswho = (function() {
    var ua = navigator.userAgent,
        tem,
        M = ua.match(/(opera|chrome|safari|firefox|msie|trident(?=\/))\/?\s*(\d+)/i) || [];
    if (/trident/i.test(M[1])) {
        tem = /\brv[ :]+(\d+)/g.exec(ua) || [];
        return 'IE ' + (tem[1] || '');
    }
    if (M[1] === 'Chrome') {
        tem = ua.match(/\b(OPR|Edge)\/(\d+)/);
        if (tem != null) return tem.slice(1).join(' ').replace('OPR', 'Opera');
    }
    M = M[2] ? [M[1], M[2]] : [navigator.appName, navigator.appVersion, '-?'];
    if ((tem = ua.match(/version\/(\d+)/i)) != null) M.splice(1, 1, tem[1]);
    return M.join(' ');
})();

/*
    UNLOCK ALL LEVELS
 */
!function(a, b) {

    var self = this;

    self[a] = {

        storageKeyName: "unlockAllLevels",
        enabled: false,

        init: function() {
            this.update();
        },

        update: function() {
            this.enabled = window.famobi.localStorage.getItem(this.storageKeyName) === "true";
        },

        isEnabled: function() {
            return this.enabled;
        },

        setEnabled: function(isEnabled) {
            window.famobi.localStorage.setItem(this.storageKeyName, !!isEnabled);
            this.update();
        }
    };

}('famobi_unlock', window);

window.unlockAllLevels = function() {

    window.famobi_unlock.setEnabled(true);

    // RESTART!!
    // restart game / reload iframe
    var iframe = window.parent.document.getElementById('html5game');
    if(iframe) {
        iframe.src = iframe.src;
    }

    // restart game / iframe
    window.top.postMessage({
        scope: window.famobi_gameID,
        event: 'reload_iframe'
    }, "*");
};