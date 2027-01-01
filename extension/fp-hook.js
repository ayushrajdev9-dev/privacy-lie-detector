(() => {
  if (window.__PLD_FP_HOOKED__) return;
  window.__PLD_FP_HOOKED__ = true;

  const counts = {};
  let timer = null;

  function record(api) {
    counts[api] = (counts[api] || 0) + 1;
    if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        window.postMessage(
          {
            source: 'pld-fp-hook',
            fingerprints: Object.entries(counts).map(([apiName, count]) => ({
              api: apiName,
              count
            }))
          },
          '*'
        );
      }, 600);
    }
  }

  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function (...args) {
    record('HTMLCanvasElement.toDataURL');
    return origToDataURL.apply(this, args);
  };

  const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...args) {
    if ((args[2] || 0) > 16 || (args[3] || 0) > 16) {
      record('Canvas2D.getImageData');
    }
    return origGetImageData.apply(this, args);
  };

  const OrigAC = window.AudioContext || window.webkitAudioContext;
  if (OrigAC && OrigAC.prototype.createOscillator) {
    const origOsc = OrigAC.prototype.createOscillator;
    OrigAC.prototype.createOscillator = function (...args) {
      record('AudioContext.createOscillator');
      return origOsc.apply(this, args);
    };
  }

  if (window.WebGLRenderingContext && WebGLRenderingContext.prototype.getParameter) {
    const origGetParam = WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter = function (param) {
      // UNMASKED_VENDOR_WEBGL (0x9245) / UNMASKED_RENDERER_WEBGL (0x9246)
      if (param === 0x9245 || param === 0x9246) {
        record('WebGL.unmaskedRenderer');
      }
      return origGetParam.apply(this, arguments);
    };
  }

  if (navigator.sendBeacon) {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) {
      record('navigator.sendBeacon');
      return origBeacon(url, data);
    };
  }
})();
