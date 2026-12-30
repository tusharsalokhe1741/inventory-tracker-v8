import { daysAgo } from './utils.js';

const productRows = [
  // name, sku, barcode, category, brand, purchase ₹, selling ₹, min, unit, supplierId, main stock, city stock
  ['Wireless Mouse M220','ELEC-MOU-220','890100000137','Electronics','Nova',650,995,15,'pcs',3,84,22],
  ['USB-C Fast Charger 25W','ELEC-CHG-25W','890100000274','Electronics','Nova',420,699,20,'pcs',3,140,35],
  ['Bluetooth Speaker Mini','ELEC-SPK-MIN','890100000411','Electronics','SoundWave',1150,1799,10,'pcs',3,46,12],
  ['Mechanical Keyboard K87','ELEC-KEY-K87','890100000548','Electronics','KeyForge',2400,3499,8,'pcs',3,27,6],
  ['LED Bulb 9W (Pack of 4)','ELEC-LED-9W4','890100000685','Electronics','BrightLite',310,499,25,'packs',1,210,48],
  ['Basmati Rice 5kg','GROC-RIC-5KG','890100000822','Grocery','GoldenGrain',480,625,20,'bags',2,96,30],
  ['Cold-Pressed Groundnut Oil 1L','GROC-OIL-1L','890100000959','Grocery','FarmPure',210,299,24,'bottles',2,132,0],
  ['Organic Honey 500g','GROC-HON-500','890100001096','Grocery','BeeNatural',260,399,12,'jars',2,9,4],
  ['Whole Wheat Atta 10kg','GROC-ATT-10K','890100001233','Grocery','GoldenGrain',390,495,15,'bags',2,58,18],
  ['Instant Coffee 200g','GROC-COF-200','890100001370','Grocery','BrewHouse',340,475,18,'jars',2,73,21],
  ['Non-Stick Tawa 28cm','HOME-TAW-28','890100001507','Home & Living','KitchenPro',520,849,10,'pcs',4,39,11],
  ['Cotton Bedsheet Double','HOME-BED-DBL','890100001644','Home & Living','SoftNest',690,1099,12,'pcs',4,44,9],
  ['Steel Water Bottle 1L','HOME-BOT-1L','890100001781','Home & Living','SteelCraft',280,449,20,'pcs',4,118,26],
  ['Scented Candle Set of 3','HOME-CAN-003','890100001918','Home & Living','GlowNest',240,399,15,'sets',4,7,3],
  ['Storage Box 30L','HOME-STO-30L','890100002055','Home & Living','HomeKart',350,549,10,'pcs',4,52,14],
  ['Herbal Shampoo 340ml','CARE-SHA-340','890100002192','Personal Care','HerbGlow',165,249,30,'bottles',1,164,40],
  ['Vitamin C Face Serum 30ml','CARE-SER-30','890100002329','Personal Care','GlowLab',390,649,15,'pcs',1,61,17],
  ['Sunscreen SPF 50 100g','CARE-SUN-100','890100002466','Personal Care','SunShield',275,425,20,'tubes',1,88,0],
  ['Handwash Refill 750ml','CARE-HND-750','890100002603','Personal Care','CleanPlus',120,189,25,'packs',1,145,38],
  ['Electric Toothbrush','CARE-TOO-ELC','890100002740','Personal Care','DentaCare',890,1399,10,'pcs',3,33,8],
  ['AA Batteries (Pack of 8)','ELEC-BAT-AA8','890100002877','Electronics','PowerCell',180,299,30,'packs',3,0,0],
  ['Masala Tea 500g','GROC-TEA-500','890100003014','Grocery','ChaiPoint',230,340,16,'packs',2,67,19]
];

function orderTotal(items, discount = 0, taxRate = 18) {
  const subtotal = items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * taxRate / 100);
  return { subtotal, tax, total: taxable + tax };
}

export function createSeedState() {
  const products = productRows.map((row, index) => ({
    id: index + 1,
    name: row[0], sku: row[1], barcode: row[2], category: row[3], brand: row[4],
    description: 'Demo product. Edit or archive it when you add your real catalogue.',
    purchasePrice: row[5] * 100, sellingPrice: row[6] * 100, minStock: row[7],
    unit: row[8], supplierId: row[9], status: 'active', image: '', createdAt: daysAgo(150 - index)
  }));

  const inventory = [];
  const movements = [];
  let movementId = 1;
  productRows.forEach((row, index) => {
    const productId = index + 1;
    [[1, row[10]], [2, row[11]]].forEach(([warehouseId, qty]) => {
      if (qty <= 0) return;
      inventory.push({ productId, warehouseId, qty, wac: row[5] * 100 });
      movements.push({
        id: movementId++, productId, warehouseId,
        type: warehouseId === 1 ? 'stock_in' : 'transfer_in',
        qty, before: 0, after: qty, unitCost: row[5] * 100,
        reference: 'DEMO-OPENING', reason: 'Demo opening stock', createdAt: daysAgo(44 - warehouseId)
      });
    });
  });

  const purchaseSpecs = [
    [3, 'received', 150, [[1,60],[2,100]]],
    [2, 'received', 120, [[6,80],[9,50]]],
    [1, 'received', 90, [[16,120],[18,90]]],
    [4, 'received', 60, [[11,40],[13,90]]],
    [3, 'partially_received', 20, [[4,30,15],[21,80,40]]],
    [2, 'ordered', 3, [[8,60,0],[22,70,0]]]
  ];
  let purchaseItemId = 1;
  const purchases = purchaseSpecs.map(([supplierId, status, age, lines], index) => {
    const items = lines.map(([productId, qty, receivedQty]) => ({
      id: purchaseItemId++, productId, qty,
      receivedQty: receivedQty ?? qty,
      unitPrice: products[productId - 1].purchasePrice
    }));
    const totals = orderTotal(items);
    return {
      id: index + 1, supplierId, status, expectedDate: '', notes: 'Demo purchase order',
      discount: 0, tax: totals.tax, total: totals.total, createdAt: daysAgo(age), items
    };
  });

  const saleSpecs = [
    ['Meera Joshi','fulfilled','paid',150,[[1,12],[5,20]]],
    ['Cafe Aroma','fulfilled','paid',120,[[10,24],[22,30]]],
    ['Rahul Verma','fulfilled','paid',90,[[17,18],[18,25]]],
    ['Hotel Sunrise','fulfilled','partial',60,[[6,20],[7,36]]],
    ['Anita Desai','fulfilled','paid',30,[[2,30],[13,22]]],
    ['OfficeHub Coworking','fulfilled','paid',6,[[4,8],[1,15]]],
    ['Kiran Patel','confirmed','pending',2,[[3,6],[20,4]]]
  ];
  let saleItemId = 1;
  const sales = saleSpecs.map(([customerName, status, paymentStatus, age, lines], index) => {
    const items = lines.map(([productId, qty]) => ({
      id: saleItemId++, productId, qty,
      unitPrice: products[productId - 1].sellingPrice
    }));
    const totals = orderTotal(items);
    return {
      id: index + 1, customerName, phone: '+91 98111 22334', email: '', warehouseId: 1,
      status, paymentMethod: 'UPI', paymentStatus, discount: 0,
      tax: totals.tax, total: totals.total, notes: 'Demo sales order',
      createdAt: daysAgo(age), items
    };
  });

  return {
    version: 1,
    settings: {
      businessName: 'StockFlow Business', adminName: 'Admin', email: '', phone: '', address: '',
      currency: 'INR', taxRate: 18, defaultWarehouseId: 1, lowStockAlerts: true, theme: 'emerald'
    },
    categories: ['Electronics','Grocery','Home & Living','Personal Care'].map((name, i) => ({ id: i + 1, name, archived: false })),
    products,
    suppliers: [
      { id:1,name:'Apex Distributors',company:'Apex Trading Co.',phone:'+91 9810000000',email:'orders@apextradingco.in',address:'Industrial Estate, Phase 1',gst:'27AAEC1000F1Z5',contact:'Rohan Mehta',notes:'Demo supplier',status:'active',createdAt:daysAgo(150) },
      { id:2,name:'FreshMart Wholesale',company:'FreshMart Foods Ltd',phone:'+91 9810111111',email:'orders@freshmartfoodsltd.in',address:'Industrial Estate, Phase 2',gst:'27AAEC1001F1Z5',contact:'Priya Nair',notes:'Demo supplier',status:'active',createdAt:daysAgo(150) },
      { id:3,name:'Nova Electronics Supply',company:'NovaTech India',phone:'+91 9810222222',email:'orders@novatechindia.in',address:'Industrial Estate, Phase 3',gst:'27AAEC1002F1Z5',contact:'Arjun Shah',notes:'Demo supplier',status:'active',createdAt:daysAgo(150) },
      { id:4,name:'HomeKart Sourcing',company:'HomeKart Retail Group',phone:'+91 9810333333',email:'orders@homekartretailgroup.in',address:'Industrial Estate, Phase 4',gst:'27AAEC1003F1Z5',contact:'Sana Khan',notes:'Demo supplier',status:'active',createdAt:daysAgo(150) }
    ],
    warehouses: [
      { id:1,name:'Main Warehouse',code:'WH-MAIN',address:'Plot 14, MIDC Industrial Area',contact:'Warehouse Desk',phone:'+91 98200 11223',email:'',description:'Demo primary storage',status:'active' },
      { id:2,name:'City Store Backroom',code:'WH-CITY',address:'22 Linking Road',contact:'Store Team',phone:'+91 98200 44556',email:'',description:'Demo retail backroom',status:'active' }
    ],
    inventory,
    movements: movements.reverse(),
    purchases,
    sales,
    transfers: [],
    notifications: [
      { id:1,kind:'low',title:'Low stock: Organic Honey 500g',body:'GROC-HON-500 is below its minimum level. (Demo alert)',refType:'product',refId:8,isRead:false,createdAt:daysAgo(1) },
      { id:2,kind:'out',title:'Out of stock: AA Batteries (Pack of 8)',body:'ELEC-BAT-AA8 has reached zero stock. (Demo alert)',refType:'product',refId:21,isRead:false,createdAt:daysAgo(1) },
      { id:3,kind:'info',title:'Purchase ordered: PO-6',body:'Demo order awaiting delivery from FreshMart Wholesale.',refType:'purchase',refId:6,isRead:false,createdAt:daysAgo(1) }
    ],
    activity: [
      { id:1,event:'Demo data loaded',detail:'22 products, 4 suppliers, 2 warehouses (demo)',createdAt:new Date().toISOString() }
    ],
    next: {
      category:5, product:23, supplier:5, warehouse:3, movement:movementId,
      purchase:7, purchaseItem:purchaseItemId, sale:8, saleItem:saleItemId,
      transfer:1, notification:4, activity:2
    }
  };
}

export function createEmptyState() {
  const seed = createSeedState();
  return {
    ...seed,
    categories: [], products: [], suppliers: [], warehouses: [], inventory: [],
    movements: [], purchases: [], sales: [], transfers: [], notifications: [],
    activity: [{ id:1,event:'Data cleared',detail:'All business records were cleared from Admin Panel',createdAt:new Date().toISOString() }],
    settings: { ...seed.settings, defaultWarehouseId: null },
    next: { category:1,product:1,supplier:1,warehouse:1,movement:1,purchase:1,purchaseItem:1,sale:1,saleItem:1,transfer:1,notification:1,activity:2 }
  };
}
