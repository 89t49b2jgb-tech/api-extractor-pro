window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.type !== 'API_EXTRACTOR_CAPTURE') return;
  chrome.runtime.sendMessage({ action: 'save_api', data: event.data.payload });
});
