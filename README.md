# PhotoSheet — Passport Photo Studio

A free, client-side passport photo generator. Upload a portrait, configure the layout, and download a print-ready A4 sheet — no backend, no signups, no data stored.

---

## Features

- **5 standard sizes** — 35×45mm (India/UK/EU), 51×51mm (US/Canada), 40×60mm (Visa), 35×35mm, 25×35mm
- **1–32 photos** per A4 sheet
- **Up to 600 DPI** output for professional press quality
- **PNG or JPEG** download
- **Cut guides** between photos for easy trimming
- **100% private** — all processing runs in the browser, nothing is uploaded

---

## Project Structure

```
passport-photo-studio/
├── index.html          Main page
├── css/
│   └── style.css       All styles
├── js/
│   ├── generator.js    Canvas layout & drawing engine
│   └── app.js          UI state management
├── assets/
│   └── favicon.svg     Site icon
└── README.md
```

---

## Local Development

No build step required. Just open `index.html` in any modern browser.

For a local server (avoids some browser restrictions):

```bash
# Python 3
python3 -m http.server 3000

# Node.js (npx)
npx serve .

# Or use VS Code Live Server extension
```

Then visit `http://localhost:3000`.

---

## Deployment

### Netlify (recommended — drag & drop)
1. Go to [netlify.com](https://netlify.com) → New site from drag & drop
2. Drag the entire `passport-photo-studio/` folder into the deploy area
3. Done — your site is live

### Vercel
```bash
npm i -g vercel
cd passport-photo-studio
vercel
```

### GitHub Pages
1. Push the folder to a GitHub repository
2. Go to Settings → Pages → Source: `main` branch, root folder
3. Your site will be at `https://yourusername.github.io/repo-name/`

### Any static host (Cloudflare Pages, Firebase Hosting, S3, etc.)
Upload all files preserving the folder structure. No server-side processing required.

---

## Customization

### Add a new photo size
In `index.html`, add an `<option>` to `#sizeSelect`:
```html
<option value="WIDTHxHEIGHT">Width × Height mm — Description</option>
```

### Change default count
In `app.js`, find `countInput.value = '8'` and change to your preferred default.

### Add a watermark / studio branding
In `generator.js`, find the `drawFooter()` function and update the text string. You can replace `photosheet.app` with your own brand name.

### Change fonts
In `index.html`, update the Google Fonts `<link>` tag. In `style.css`, update the `--font-sans` and `--font-serif` CSS variables.

---

## Browser Support

Works in all modern browsers (Chrome, Firefox, Safari, Edge). Requires Canvas API support — available in any browser released after 2015.

---

## License

MIT — free to use, modify, and deploy commercially.
