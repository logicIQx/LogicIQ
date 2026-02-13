# Logic.IQ Browser Extensions

## Chrome Extension

### Installation (Developer Mode)
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `/app/extension/chrome` folder
5. The Logic.IQ icon will appear in your toolbar

### Features
- **Side Panel**: Click the extension icon to open the side panel
- **Quick Scan**: Analyze the current page or any URL/text
- **Multiple Tools**: Domain checker, crypto verifier, dark web scanner
- **Context Menu**: Right-click links or selected text to scan

---

## Safari Extension

### Installation
Safari extensions require building with Xcode. Follow these steps:

1. **Prerequisites**:
   - macOS with Xcode installed
   - Apple Developer account (for signing)

2. **Convert to Safari**:
   ```bash
   xcrun safari-web-extension-converter /path/to/safari
   ```

3. **Build & Install**:
   - Open the generated Xcode project
   - Sign with your developer certificate
   - Build and run
   - Enable in Safari Preferences > Extensions

---

## API Endpoints Used

The extension connects to the Logic.IQ backend API:
- `POST /api/auth/login` - User authentication
- `POST /api/auth/register` - User registration
- `GET /api/auth/me` - Get current user
- `POST /api/tools/domain-check` - Domain verification
- `POST /api/tools/crypto-check` - Crypto address analysis
- `POST /api/tools/darkweb-check` - Dark web threat scan
- `POST /api/tools/email-verify` - Email validation

---

## Customization

To connect to a different backend, update the `API_BASE` constant in:
- `background.js`
- `sidepanel.js`

