chrome.devtools.panels.create(
  'Cookie History',
  'icons/icon-16.svg',
  'panel.html',
  (panel) => {
    console.log('Cookie History panel created successfully');
  }
);

chrome.devtools.panels.elements.createSidebarPane(
  'Cookie History',
  (sidebar) => {
    sidebar.setPage('sidebar.html');
    sidebar.setHeight('8ex');
  }
);
