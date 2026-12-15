(function () {
  'use strict';

  var quickActions = [
    {id:'favourites', label:'Favourites', page:'Favourites', icon:'<path d="M20.8 8.6c0 4.3-8.8 10.1-8.8 10.1S3.2 12.9 3.2 8.6a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7Z"/>'},
    {id:'bookings', label:'Bookings', page:'Bookings', icon:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/>'},
    {id:'promotions', label:'Promotions', page:'Promotions', icon:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12m0-12c-6 0-8-2-6-5s6 1 6 5Zm0 0c6 0 8-2 6-5s-6 1-6 5Z"/>'},
    {id:'support', label:'Help & Support', page:'Support', icon:'<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12h2v6H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm16 0h-2v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2Zm0 6c0 2-2 3-6 3"/>'}
  ];
  var moreActions = [
    {id:'security', label:'Safety & security', page:'Security', icon:'<path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/>'},
    {id:'provider', label:'Provider terms', icon:'<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 12h6M9 16h6"/>'},
    {id:'about', label:'About', page:'About', icon:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'},
    {id:'update', label:'App updates', page:'Update', icon:'<path d="M12 16V4m0 0L7 9m5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'},
    {id:'bug', label:'Report bug', page:'Report bug', icon:'<path d="M8 8 6 6m10 2 2-2M7 12H4m16 0h-3M7 16l-2 2m12-2 2 2M9 7h6a3 3 0 0 1 3 3v6a6 6 0 0 1-12 0v-6a3 3 0 0 1 3-3Z"/><path d="M12 10v7"/>'},
    {id:'rate', label:'Rate ZuguRide', icon:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>'},
    {id:'terms', label:'Customer terms', icon:'<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 12h6M9 16h6"/>'},
    {id:'share', label:'Share ZuguRide', icon:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 11 6-4m-6 6 6 4"/>'},
    {id:'signout', label:'Sign out', icon:'<path d="M10 4H5v16h5m5-12 4 4-4 4m-6-4h10"/>'}
  ];
  var allActions = quickActions.concat(moreActions);
  function icon(markup) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + markup + '</svg>';
  }
  function tiles(items) {
    return items.map(function (item) {
      return '<button type="button" class="zr-sidebar-tile" data-action="' + item.id + '">' +
        '<span class="zr-sidebar-icon">' + icon(item.icon) + '</span><span>' + item.label.replace('&','&amp;') + '</span></button>';
    }).join('');
  }
  function runAction(id) {
    var item = allActions.find(function (entry) { return entry.id === id; });
    if (!item) return;
    if (item.page) return window.showZuguPage(item.page);
    if (id === 'provider') return window.showZuguPolicy('provider');
    if (id === 'terms') return window.showZuguPolicy('customer');
    if (id === 'rate') return window.rateZuguRide();
    if (id === 'share') return window.shareZuguRide();
    if (id === 'signout') return window.signOut();
  }
  function getSidebar() {
    var dialog = document.getElementById('zrSidebar');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'zrSidebar';
    dialog.className = 'zr-sidebar';
    dialog.setAttribute('aria-labelledby', 'zrSidebarTitle');
    dialog.innerHTML =
      '<div class="zr-sidebar-inner">' +
        '<header class="zr-sidebar-header"><div><span class="zr-sidebar-brand">Zugu<span>Ride</span></span><h2 id="zrSidebarTitle">Quick Actions</h2></div>' +
        '<button type="button" class="zr-sidebar-close" aria-label="Close sidebar" autofocus>' + icon('<path d="m6 6 12 12M18 6 6 18"/>') + '</button></header>' +
        '<nav aria-label="Sidebar">' +
        '<section aria-label="Quick Actions"><div class="zr-sidebar-grid">' + tiles(quickActions) + '</div></section>' +
        '<section class="zr-sidebar-more"><h2>More in ZuguRide</h2><div class="zr-sidebar-grid">' + tiles(moreActions) + '</div></section>' +
        '</nav></div>';
    document.body.appendChild(dialog);
    dialog.addEventListener('click', function (event) {
      var action = event.target.closest('button[data-action]');
      if (action && dialog.contains(action)) {
        dialog.close();
        runAction(action.dataset.action);
        return;
      }
      if (event.target.closest('.zr-sidebar-close')) {
        dialog.close();
        return;
      }
      if (event.target === dialog) {
        var bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      }
    });
    dialog.addEventListener('close', function () {
      document.querySelectorAll('[aria-controls="zrSidebar"]').forEach(function (button) {
        button.setAttribute('aria-expanded', 'false');
      });
    });
    return dialog;
  }
  window.openZuguSidebar = function () {
    var dialog = getSidebar();
    if (dialog.open) return;
    document.querySelectorAll('[aria-controls="zrSidebar"]').forEach(function (button) {
      button.setAttribute('aria-expanded', 'true');
    });
    dialog.showModal();
  };
  document.addEventListener('visibilitychange', function () {
    var dialog = document.getElementById('zrSidebar');
    if (document.hidden && dialog && dialog.open) dialog.close();
  });
})();
