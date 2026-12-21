(function () {
  'use strict';

  const header = document.querySelector('header');
  const pageTitle = header.querySelector('.page-title');

  // タイトルが折り返されても、リンク先の見出しがヘッダーに隠れないようにする。
  function updateHeaderHeight() {
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  }
  updateHeaderHeight();
  new ResizeObserver(updateHeaderHeight).observe(header);

  // スクロール後だけ href="" を付け、別タブでも同じページの先頭を開けるようにする。
  function updateTitleLink() {
    pageTitle.toggleAttribute('href', window.scrollY > 0);
  }
  updateTitleLink();
  window.addEventListener('scroll', updateTitleLink);
  window.addEventListener('pageshow', updateTitleLink);
  pageTitle.addEventListener('click', (event) => {
    if (!pageTitle.hasAttribute('href') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.hash = '';
    if (url.href !== location.href) {
      history.replaceState(history.state, '', url);
    }
    window.scrollTo({ top: 0 });
  });
})();
