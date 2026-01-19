# Cookie History Tracker - Chrome Extension

A Chrome extension that tracks and displays complete history of cookie changes in real-time.

## Features

- **Real-time Cookie Tracking**: Monitors all cookie changes (create, modify, delete)
- **DevTools Panel**: Dedicated "Cookie History" panel in Chrome DevTools
- **Sidebar Overlay**: Quick access via sidebar panel on the right side
- **Filter & Search**: Filter cookie history by name or domain
- **Export**: Export history to CSV for analysis
- **Persistent Storage**: History is saved across browser sessions

## Installation

### From Source

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" in the top right corner
3. Click "Load unpacked"
4. Select the `cookie-history-extension` folder
5. The extension is now installed!

### How to Use

1. **Open DevTools Panel**:
   - Press `F12` or `Ctrl+Shift+I` to open DevTools
   - Look for the "Cookie History" tab in the DevTools tabs

2. **Open Sidebar Overlay**:
   - Click the extension icon in the toolbar
   - Click "Open Sidebar Overlay"
   - Or right-click anywhere and select "Cookie History"

3. **View Changes**:
   - Navigate to any website
   - Interact with the site (login, set preferences, etc.)
   - Watch cookie changes appear in real-time in the panel/sidebar

## File Structure

```
cookie-history-extension/
├── manifest.json          # Extension manifest (Manifest V3)
├── background.js          # Background service worker
├── devtools.html          # DevTools page
├── devtools.js            # DevTools panel creation
├── panel.html             # DevTools panel HTML
├── panel.js               # DevTools panel logic
├── sidebar.html           # Sidebar overlay HTML
├── sidebar.js             # Sidebar overlay logic
├── popup.html             # Extension popup HTML
├── popup.js               # Extension popup logic
├── styles/
│   ├── panel.css         # Panel styles
│   └── sidebar.css       # Sidebar styles
├── icons/
│   ├── icon-16.svg       # 16x16 icon
│   ├── icon-48.svg       # 48x48 icon
│   └── icon-128.svg      # 128x128 icon
└── README.md             # This file
```

## API Reference

### chrome.cookies.onChanged

The extension uses the `chrome.cookies.onChanged` event to listen for all cookie changes:

```javascript
chrome.cookies.onChanged.addListener((changeInfo) => {
  // changeInfo.cookie - The cookie object
  // changeInfo.cause - Reason for the change
  // changeInfo.removed - Boolean if cookie was deleted
});
```

### Change Causes

- `explicit` - Cookie set or removed by JavaScript
- `overwrite` - Cookie overwritten with new value
- `expired` - Cookie expired naturally
- `evicted` - Cookie removed due to garbage collection
- `expired_overwrite` - Cookie overwritten with past expiration

## Storage

- Uses `chrome.storage.local` for persistence
- Stores up to 1000 most recent changes
- Data stays local - no external servers

## Permissions

- `cookies` - Read and monitor cookie changes
- `storage` - Persist history data
- `activeTab` - Access current tab information
- `sidePanel` - Enable sidebar overlay feature
- `<all_urls>` - Track cookies on all websites

## Troubleshooting

### Panel not showing in DevTools?

1. Make sure the extension is loaded correctly
2. Close and reopen DevTools
3. Try pressing `Ctrl+P` in DevTools and type "Cookie"

### Not seeing cookie changes?

1. Check that you have the required permissions
2. Refresh the page after making changes
3. Some cookies (HttpOnly) might not be visible to JavaScript

### Sidebar not opening?

1. Check that `sidePanel` permission is enabled
2. Try clicking the extension icon first
3. Refresh the page

## Development

### Testing Changes

1. Make your changes to the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Test in a new tab

### Building for Production

1. Replace SVG icons with proper PNG versions (16x16, 48x48, 128x128)
2. Update manifest.json to use PNG icons
3. Test thoroughly across different websites

## Privacy

- All data is stored locally in Chrome storage
- No data is sent to any external servers
- User can clear history at any time
- Transparent about all tracked changes

## License

MIT License - Feel free to modify and distribute.
