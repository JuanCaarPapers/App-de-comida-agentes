// ─── Categories ──────────────────────────────────────────────────────────────
export const categories = [
  { id: 'all',          label: 'Todos',         emoji: '🍽️' },
  { id: 'italiana',     label: 'Italiana',      emoji: '🍝' },
  { id: 'japonesa',     label: 'Japonesa',      emoji: '🍣' },
  { id: 'mexicana',     label: 'Mexicana',      emoji: '🌮' },
  { id: 'hamburguesas', label: 'Hamburguesas',  emoji: '🍔' },
  { id: 'mediterranea', label: 'Mediterránea',  emoji: '🫒' },
  { id: 'saludable',    label: 'Saludable',     emoji: '🥗' },
  { id: 'postres',      label: 'Postres',       emoji: '🍰' },
];

// ─── Restaurants ─────────────────────────────────────────────────────────────
export const restaurants = [
  {
    id: 'r_00001',
    name: 'Trattoria del Arno',
    category: 'italiana',
    categoryLabel: 'Italiana',
    rating: 4.8,
    deliveryTime: '25–35 min',
    deliveryFee: 1.50,
    minOrder: 15,
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1400&q=85',
    description: 'Auténtica cocina italiana de la Toscana. Pastas frescas, risottos y antipasti preparados con ingredientes importados directamente de Italia.',
    tags: ['Sin gluten', 'Vino selecto', 'Terraza'],
    featured: true,
  },
  {
    id: 'r_00002',
    name: 'Sakura Omakase',
    category: 'japonesa',
    categoryLabel: 'Japonesa',
    rating: 4.9,
    deliveryTime: '30–45 min',
    deliveryFee: 2.00,
    minOrder: 25,
    image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=1400&q=85',
    description: 'Sushi premium y cocina japonesa contemporánea. El chef selecciona cada día los mejores ingredientes del mercado.',
    tags: ['Premium', 'Omakase', 'Sake'],
    featured: true,
  },
  {
    id: 'r_00003',
    name: 'El Rincón de Oaxaca',
    category: 'mexicana',
    categoryLabel: 'Mexicana',
    rating: 4.7,
    deliveryTime: '20–30 min',
    deliveryFee: 1.20,
    minOrder: 12,
    image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=1400&q=85',
    description: 'Sabores auténticos de Oaxaca. Mole negro, tlayudas y mezcal artesanal traídos directamente del corazón de México.',
    tags: ['Picante', 'Vegano', 'Mezcal'],
    featured: true,
  },
  {
    id: 'r_00004',
    name: 'The Craft Burger Lab',
    category: 'hamburguesas',
    categoryLabel: 'Hamburguesas',
    rating: 4.6,
    deliveryTime: '15–25 min',
    deliveryFee: 0.99,
    minOrder: 10,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1400&q=85',
    description: 'Hamburguesas artesanales con carne Wagyu y brioche casero. Cada burger es una obra de ingeniería culinaria.',
    tags: ['Wagyu', 'Sin conservantes', 'Craft Beer'],
    featured: false,
  },
  {
    id: 'r_00005',
    name: 'Levante Mezze Bar',
    category: 'mediterranea',
    categoryLabel: 'Mediterránea',
    rating: 4.7,
    deliveryTime: '25–40 min',
    deliveryFee: 1.80,
    minOrder: 18,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1400&q=85',
    description: 'Cocina del Mediterráneo oriental. Hummus, falafel, shawarma y kebbeh preparados con recetas familiares transmitidas por generaciones.',
    tags: ['Halal', 'Vegano', 'Sin lactosa'],
    featured: false,
  },
  {
    id: 'r_00006',
    name: 'Verde Vital Kitchen',
    category: 'saludable',
    categoryLabel: 'Saludable',
    rating: 4.5,
    deliveryTime: '20–30 min',
    deliveryFee: 1.50,
    minOrder: 14,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80',
    heroImage: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=1400&q=85',
    description: 'Nutrición sin compromisos. Bowls, ensaladas y batidos preparados al momento con ingredientes orgánicos de temporada.',
    tags: ['Orgánico', 'Vegano', 'Sin gluten'],
    featured: false,
  },
];

// ─── Dishes by restaurant ────────────────────────────────────────────────────
export const dishesByRestaurant = {
  'r_00001': {
    categories: ['Antipasti', 'Pasta', 'Risotto', 'Postres'],
    dishes: [
      { id: 'd_001', name: 'Carpaccio di Manzo', category: 'Antipasti', price: 14.50, description: 'Láminas de ternera con rúcula, parmesano y trufa negra', image: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&q=80', calories: 310, tags: ['Sin gluten'] },
      { id: 'd_002', name: 'Bruschetta al Pomodoro', category: 'Antipasti', price: 8.90, description: 'Pan toscano tostado, tomate San Marzano y albahaca fresca', image: 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=400&q=80', calories: 240, tags: [] },
      { id: 'd_003', name: 'Tagliatelle al Ragù', category: 'Pasta', price: 17.50, description: 'Pasta fresca al huevo con ragù de ternera y cerdo 6h de cocción', image: 'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=400&q=80', calories: 680, tags: [], featured: true },
      { id: 'd_004', name: 'Pappardelle al Tartufo', category: 'Pasta', price: 22.00, description: 'Pasta ancha con mantequilla de trufa negra y parmesano 24 meses', image: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400&q=80', calories: 720, tags: ['Sin gluten opcional'] },
      { id: 'd_005', name: 'Risotto ai Funghi Porcini', category: 'Risotto', price: 19.00, description: 'Arroz Carnaroli con boletus, vino blanco y mantecatura al parmesano', image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=400&q=80', calories: 590, tags: [], featured: true },
      { id: 'd_006', name: 'Tiramisù della Nonna', category: 'Postres', price: 8.50, description: 'Receta original con mascarpone, Marsala y cacao Valrhona', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&q=80', calories: 420, tags: [] },
    ],
  },
  'r_00002': {
    categories: ['Nigiris', 'Rolls', 'Sashimi', 'Ramen'],
    dishes: [
      { id: 'd_007', name: 'Omakase 12 piezas', category: 'Nigiris', price: 48.00, description: 'Selección del chef de 12 nigiris premium según disponibilidad del mercado', image: 'https://images.unsplash.com/photo-1617196034183-421b4040ed20?w=400&q=80', calories: 520, tags: ['Sin gluten'], featured: true },
      { id: 'd_008', name: 'Sashimi de Atún Bluefin', category: 'Sashimi', price: 32.00, description: '8 láminas de atún de almadraba, wasabi fresco y jengibre encurtido', image: 'https://images.unsplash.com/photo-1534482421-64566f976cfa?w=400&q=80', calories: 310, tags: ['Sin gluten'] },
      { id: 'd_009', name: 'Dragon Roll', category: 'Rolls', price: 18.50, description: 'Langostino tempura, aguacate, anguila glaseada y tobiko naranja', image: 'https://images.unsplash.com/photo-1553621042-f6e147245754?w=400&q=80', calories: 480, tags: [] },
      { id: 'd_010', name: 'Tonkotsu Ramen', category: 'Ramen', price: 16.00, description: 'Caldo de cerdo 18h, charsiu, nori, huevo marinado y bambú', image: 'https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=400&q=80', calories: 780, tags: [], featured: true },
    ],
  },
  'r_00003': {
    categories: ['Antojitos', 'Tacos', 'Platos fuertes', 'Bebidas'],
    dishes: [
      { id: 'd_011', name: 'Tlayuda con Tasajo', category: 'Platos fuertes', price: 16.50, description: 'Tortilla tostada con frijoles negros, tasajo oaxaqueño y quesillo', image: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=400&q=80', calories: 620, tags: [], featured: true },
      { id: 'd_012', name: 'Tacos de Barbacoa x3', category: 'Tacos', price: 12.00, description: 'Tortilla de maíz azul, barbacoa de borrego, cilantro y salsa verde', image: 'https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=400&q=80', calories: 450, tags: [] },
      { id: 'd_013', name: 'Mole Negro con Pavo', category: 'Platos fuertes', price: 19.00, description: 'Mole negro oaxaqueño (receta de 36 ingredientes) sobre pavo de rancho', image: 'https://images.unsplash.com/photo-1574484284002-952d92456975?w=400&q=80', calories: 740, tags: [], featured: true },
      { id: 'd_014', name: 'Memelitas de Frijol', category: 'Antojitos', price: 8.50, description: 'Masa de maíz con frijoles, salsa roja, crema y queso fresco', image: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=400&q=80', calories: 380, tags: ['Vegetariano'] },
    ],
  },
  'r_00004': {
    categories: ['Burgers', 'Extras', 'Bebidas'],
    dishes: [
      { id: 'd_015', name: 'Wagyu Double Smash', category: 'Burgers', price: 22.00, description: 'Doble Wagyu smash, queso American vintage, pepinillo encurtido y salsa secreta', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', calories: 890, tags: [], featured: true },
      { id: 'd_016', name: 'Truffle Mushroom', category: 'Burgers', price: 18.50, description: 'Ternera Aberdeen, brie fundido, setas salteadas y mayonesa de trufa', image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&q=80', calories: 760, tags: [] },
      { id: 'd_017', name: 'Patatas Thick Cut', category: 'Extras', price: 5.90, description: 'Patatas gruesas con piel, sal de Maldon y ketchup de tomate asado', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80', calories: 420, tags: ['Vegano'] },
    ],
  },
  'r_00005': {
    categories: ['Mezze', 'Principales', 'Postres'],
    dishes: [
      { id: 'd_018', name: 'Bandeja Mezze Premium', category: 'Mezze', price: 24.00, description: 'Hummus, mutabbal, falafel, kibbeh y pan pita recién horneado', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80', calories: 680, tags: ['Vegano', 'Sin gluten'], featured: true },
      { id: 'd_019', name: 'Shawarma de Cordero', category: 'Principales', price: 14.50, description: 'Pierna de cordero asada en roti, salsa tahini y ensalada de col morada', image: 'https://images.unsplash.com/photo-1561651823-34feb02250e4?w=400&q=80', calories: 620, tags: ['Halal'] },
    ],
  },
  'r_00006': {
    categories: ['Bowls', 'Ensaladas', 'Smoothies'],
    dishes: [
      { id: 'd_020', name: 'Açaí Power Bowl', category: 'Bowls', price: 13.50, description: 'Base de açaí, granola artesanal, frutas del bosque, semillas y miel de abeja', image: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?w=400&q=80', calories: 390, tags: ['Vegano', 'Sin gluten'], featured: true },
      { id: 'd_021', name: 'Buddha Bowl Mediterráneo', category: 'Bowls', price: 14.00, description: 'Quinoa, garbanzos asados, aguacate, tomates secos y tahini de limón', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&q=80', calories: 480, tags: ['Vegano'] },
      { id: 'd_022', name: 'Green Warrior Smoothie', category: 'Smoothies', price: 7.50, description: 'Espinaca baby, jengibre, manzana verde, limón y leche de almendras', image: 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?w=400&q=80', calories: 180, tags: ['Vegano', 'Sin gluten'] },
    ],
  },
};

// ─── Featured / Imperdibles ──────────────────────────────────────────────────
export const featuredDishes = [
  {
    id: 'f_001',
    name: 'Tagliatelle al Ragù',
    restaurantName: 'Trattoria del Arno',
    restaurantId: 'r_00001',
    price: 17.50,
    image: 'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=600&q=80',
    tag: 'Imperdible',
  },
  {
    id: 'f_002',
    name: 'Wagyu Double Smash',
    restaurantName: 'The Craft Burger Lab',
    restaurantId: 'r_00004',
    price: 22.00,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80',
    tag: '⭐ Top rated',
  },
  {
    id: 'f_003',
    name: 'Omakase 12 piezas',
    restaurantName: 'Sakura Omakase',
    restaurantId: 'r_00002',
    price: 48.00,
    image: 'https://images.unsplash.com/photo-1617196034183-421b4040ed20?w=600&q=80',
    tag: 'Premium',
  },
];

// ─── Demo order IDs (from seed data) ────────────────────────────────────────
export const demoOrderIds = [
  { id: 'o_000000001', label: 'Pedido #000000001 — Trattoria del Arno' },
  { id: 'o_000000002', label: 'Pedido #000000002 — Sakura Omakase' },
  { id: 'o_000000003', label: 'Pedido #000000003 — El Rincón de Oaxaca' },
  { id: 'o_000000004', label: 'Pedido #000000004 — The Craft Burger Lab' },
  { id: 'o_000000005', label: 'Pedido #000000005 — Levante Mezze Bar' },
];

export const claimCategories = [
  { id: 'pedido_incompleto',   label: 'Pedido incompleto',       emoji: '📦', description: 'Faltan artículos o la cantidad es incorrecta' },
  { id: 'comida_en_mal_estado', label: 'Comida en mal estado',   emoji: '🚨', description: 'El producto llegó en malas condiciones' },
  { id: 'pedido_equivocado',   label: 'Pedido equivocado',       emoji: '❌', description: 'Recibí un pedido que no era el mío' },
  { id: 'problema_sanitario',  label: 'Problema sanitario',      emoji: '⚕️', description: 'Posible riesgo para la salud — prioridad alta' },
  { id: 'retraso_excesivo',    label: 'Retraso excesivo',        emoji: '⏱️', description: 'El pedido llegó muy tarde' },
  { id: 'otro',                label: 'Otro motivo',             emoji: '💬', description: 'Describe el problema en detalle' },
];
