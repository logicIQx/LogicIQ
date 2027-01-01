# Logic.IQ Browser Extensions

These folders contain Manifest V3 side-panel extensions for Chrome and a Safari scaffold. They call the Logic.IQ backend API.

By default they point at `http://localhost:8000/api`. Change `API_BASE` in `background.js` and `sidepanel.js`, and update `host_permissions` in `manifest.json`, if your API is hosted elsewhere.

## Chrome

1. Start the backend on port 8000.
2. Open `chrome://extensions/`.
3. Enable Developer mode.
4. Click **Load unpacked** and select `extension/chrome`.
5. Click the Logic.IQ icon to open the side panel.

## Safari

Safari extensions must be wrapped with Xcode:

```bash
xcrun safari-web-extension-converter extension/safari
```

The Safari folder is a source scaffold. It is not a signed, installable Safari app by itself.

## API endpoints used

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `POST /api/tools/domain-check`
- `POST /api/tools/crypto-check`
- `POST /api/tools/darkweb-check`
- `POST /api/tools/email-verify`
