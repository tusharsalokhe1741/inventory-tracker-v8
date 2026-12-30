## Few-glass readability and 700ms timing

- General opening animations run at 700ms.
- Search bar animation runs at 1000ms.
- Glass effect is reduced: surfaces are almost solid, card blur is 3px, sidebar/topbar/profile/search/modal blur is 8px, and inner buttons/inputs have no backdrop blur.
- Muted text contrast is stronger so text stays visible on cards, tables, search and profile panel.

## Final palette and timing update

- Emerald and Emerald Night use the supplied palette: #0B1D17, #0F3D36, #0F685B, #1CA88A, #7FE0C7 and #CFF5EA.
- Midnight Dark replaces the orange Sunset Clay theme.
- General opening animations run at 1000ms.
- Search bar animation runs at 1200ms.

# StockFlow — Inventory & Warehouse Management

StockFlow is a multi-file inventory and warehouse management website built with HTML, CSS and JavaScript modules. It runs directly on GitHub Pages. Firebase is optional for multi-device sync.

## Project structure

```text
StockFlow/
├── index.html
├── README.md
├── firestore.rules
├── sample-products.csv
├── assets/
│   └── logo.svg
├── css/
│   ├── styles.css
│   └── animations.css
├── images/
└── js/
    ├── app.js
    ├── pages.js
    ├── forms.js
    ├── store.js
    ├── seed.js
    ├── ui.js
    ├── utils.js
    ├── firebase-config.js
    └── firebase-sync.js
```

## Important: how to open this project

Do not open the ZIP file inside VS Code. VS Code cannot edit a ZIP or TAR.GZ archive.

1. Download `StockFlow.zip`.
2. Right-click the ZIP file in Downloads.
3. Click **Extract All**.
4. Open the extracted `StockFlow` folder.
5. In VS Code, click **File → Open Folder**.
6. Select the extracted `StockFlow` folder.
7. Now you will see `index.html`, `css` and `js` folders in the left sidebar.

To preview locally, use the VS Code **Live Server** extension and open `index.html` with Live Server. JavaScript modules should be served through Live Server or GitHub Pages.

## How to upload on GitHub and see the website

1. Extract `StockFlow.zip` first.
2. Open the extracted `StockFlow` folder.
3. Create a new GitHub repository, for example `stockflow`.
4. On the repository page, click **Add file → Upload files**.
5. Select **all files and folders inside the extracted StockFlow folder**.
6. Do not upload only the outer folder. `index.html` must be visible at the root of the GitHub repository.
7. Click **Commit changes**.
8. Open repository **Settings → Pages**.
9. Under **Build and deployment**, select **Deploy from a branch**.
10. Select branch `main` and folder `/ (root)`, then click **Save**.
11. Wait 1 to 3 minutes. GitHub will show your live website link.

Correct repository root:

```text
index.html
css/
js/
assets/
README.md
```

Wrong repository root:

```text
StockFlow/
  index.html
```

If the second structure happens, the website link becomes `/stockflow/StockFlow/` instead of opening directly.

## Included modules

- Dashboard with stock, value, low stock, charts and recent activity
- Products with unique SKU, barcode, category, brand, prices, photo and CSV import/export
- Stock In, Stock Out and physical stock adjustment
- Immutable stock movement history
- Purchase orders with draft, ordered, partial receiving and received status
- Sales orders with confirmation, fulfilment, payment status and printable invoice
- Suppliers with purchase history and totals
- Multiple warehouses and atomic stock transfer
- Notifications for low stock, out of stock, purchase and transfer events
- Reports for stock, purchases, sales, movements, valuation, suppliers, warehouses and profitability
- Light and dark theme
- Premium spring animations inspired by recipe-social-network-v5 and Full-Stack-Blog-With-Auth-V5
- Mobile responsive layout with bottom navigation
- Hidden Admin Panel inside **Settings → Developer Options → Admin Panel**

## Themes, icons and smoother motion

- **Forest**: natural pine, moss, sage and bark on warm ivory. Less green, more forest.
- **Forest Night**: deep pine dark theme with moss and bark accents.
- **Ocean Mist**: teal, seafoam and sand.
- **Sunset Clay**: clay, apricot and plum on warm cream.
- Theme picker is available in the profile panel and Settings. The top palette button cycles themes.
- Icons are a consistent SVG icon set with icon chips in sidebar, topbar, profile, search, dashboard stats and mobile nav.
- Main openings use slower 1000ms to 1500ms spring motion: page, hero, search sheet, profile, modal and theme change.
- Theme palette variables drive buttons, active pills, avatar, badges, charts, donut, progress, tables, inputs, search, modal, toast and focus rings.

## Professional design system

StockFlow uses the same design language as the Recipe Social and Full-Stack Blog websites:

- Forest soft green colour palette with low saturation glass panels
- Fraunces serif display font for logo, hero and headings
- Manrope font for clean professional UI text
- Floating glass sidebar and top pill bar with Search, Alerts, profile, Settings and Create
- Ctrl K command search sheet opening from the top with quick chips and staggered results
- Dashboard hero panel with big serif headline, pill search, quick chips, stats and live status
- Profile panel opens from the avatar pill
- Admin Panel is hidden inside Settings, then Developer Options, then Admin Panel

## Animation system

StockFlow now uses the same motion direction as the reference blog and recipe websites:

- Tab opening uses an outgoing settle animation, then the new page springs in with card, table row and list cascade
- Sidebar and mobile floating pill navigation use animated active pills and icon pop
- Searchbar starts as a glass pill, expands smoothly, and results spring down with staggered items
- Profile panel opens from the avatar with few-glass blur and staggered menu items
- Settings cards slide in from opposite sides and the Admin Panel entry has hover motion
- Theme switching uses a circular reveal from the theme button when the browser supports View Transitions
- Modal and create panels open like spring sheets and close smoothly instead of disappearing instantly
- Motion mainly uses transform and opacity for smooth 120Hz and 144Hz displays

## Stock logic

- Creating a purchase order does not increase stock.
- Receiving purchase goods increases stock.
- Partial receiving keeps the remaining quantity pending.
- Creating or confirming a sales order does not deduct stock.
- Fulfilling a sales order deducts stock from the selected warehouse.
- Insufficient stock blocks sales fulfilment and stock out.
- Warehouse transfer updates source and destination together.
- Inventory value uses weighted average cost.
- Every stock change creates a movement record.

## Data saving

By default, StockFlow works in **local mode**. Data is saved in the browser using local storage. This is perfect for testing on GitHub Pages.

For the same live data on phone and computer, connect Firebase:

1. Create a Firebase project.
2. Enable **Cloud Firestore**.
3. Add a **Web App** in Firebase project settings.
4. Copy the public Firebase config.
5. Paste it in `js/firebase-config.js`.
6. Publish the rules from `firestore.rules` in Firestore Rules.
7. Upload the changed file again on GitHub.

Never paste your Google password, OTP or private service account key in this project.

## Admin Panel security note

The hidden Admin Panel password is a frontend lock. If the GitHub repository is public, anyone can read the JavaScript code. For a real shop, use a private repository or add Firebase Authentication before sharing the website publicly.

## Demo data

Demo data is clearly labelled and includes products, suppliers, warehouses, purchases and sales. You can reset demo data or clear all business data from the hidden Admin Panel.

## CSV import format

Use `sample-products.csv` as the format:

```csv
name,sku,category,brand,purchasePrice,sellingPrice,minStock,unit
Wireless Mouse,ELEC-MOU-001,Electronics,Nova,650,995,15,pcs
```

Duplicate SKUs are skipped during import.
