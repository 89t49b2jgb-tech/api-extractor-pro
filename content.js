(function() {
  const origFetch = window.fetch;
  window.fetch = async function(...args) {
    const [resource, config] = args;
    const url = typeof resource === 'string' ? resource : resource.url;
    const method = (config && config.method) ? config.method.toUpperCase() : 'GET';
    const headers = (config && config.headers) ? config.headers : {};
    const body = (config && config.body) ? config.body : null;

    const response = await origFetch.apply(this, args);
    const clone = response.clone();
    clone.text().then(text => {
      window.postMessage({
        type: 'API_EXTRACTOR_CAPTURE',
        payload: { url, method, headers, body, response: text.slice(0, 3000), status: response.status }
      }, '*');
    }).catch(() => {});
    return response;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;

  XMLHttpRequest.prototype.open = function(method, url) {
    this._method = method.toUpperCase();
    this._url = url;
    this._headers = {};
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.setRequestHeader = function(header, value) {
    if (this._headers) this._headers[header] = value;
    return origSetHeader.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function(body) {
    this.addEventListener('load', function() {
      window.postMessage({
        type: 'API_EXTRACTOR_CAPTURE',
        payload: {
          url: this._url,
          method: this._method,
          headers: this._headers,
          body: body,
          response: (this.responseText || '').slice(0, 3000),
          status: this.status
        }
      }, '*');
    });
    return origSend.apply(this, arguments);
  };
})();
