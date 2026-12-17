import { isDbConnected } from '../config/db.js';
import { Product } from '../models/Product.js';
import { findProductReviews } from '../repositories/userRepository.js';
import { isShopifyConfigured } from '../services/shopifyService.js';

const CATALOG = [
  {
    id: 'talbina-kesar-pista',
    title: 'Ruhani Talbina — Kesar Pista',
    subtitle: 'Saffron & Pistachio Barley Blend',
    category: 'Talbina Flavours',
    price: 349,
    originalPrice: 436,
    rating: 4.9,
    badge: 'Kesar Pista',
    freeGift: null,
    accentBg: '#FEF7E0',
    icon: 'nutrition-outline',
    includes: [
      'Roasted Organic Barley',
      'Kashmiri Kesar (Saffron)',
      'Crushed Pistachios & Honey',
    ],
    description:
      'Royal Sunnah Talbina infused with real saffron strands and crunchy pistachios for nourishing energy and calm digestion.',
  },
  {
    id: 'talbina-chocolate',
    title: 'Ruhani Talbina — Chocolate',
    subtitle: 'Rich Raw Cacao & Barley Blend',
    category: 'Talbina Flavours',
    price: 349,
    originalPrice: 436,
    rating: 4.8,
    badge: 'Chocolate',
    freeGift: null,
    accentBg: '#F3EAE4',
    icon: 'cafe-outline',
    includes: [
      'Roasted Organic Barley',
      'Natural Raw Cacao',
      'Wholesome Date Sweetness',
    ],
    description:
      'Smooth chocolate-flavoured Talbina crafted with natural cacao and barley — a family and kids favourite Sunnah breakfast.',
  },
  {
    id: 'talbina-milk-mawa',
    title: 'Ruhani Talbina — Milk Mawa',
    subtitle: 'Creamy Traditional Mawa Blend',
    category: 'Talbina Flavours',
    price: 349,
    originalPrice: 436,
    rating: 4.9,
    badge: 'Milk Mawa',
    freeGift: null,
    accentBg: '#F4F7F2',
    icon: 'ice-cream-outline',
    includes: [
      'Roasted Organic Barley',
      'Rich Traditional Milk Mawa',
      'Cardamom & Natural Honey',
    ],
    description:
      'Velvety Milk Mawa Talbina with classic desi richness and gentle Sunnah barley nutrition for daily strength.',
  },
  {
    id: 'talbina-strawberry',
    title: 'Ruhani Talbina — Strawberry',
    subtitle: 'Fruity Strawberry & Barley Blend',
    category: 'Talbina Flavours',
    price: 349,
    originalPrice: 436,
    rating: 4.8,
    badge: 'Strawberry',
    freeGift: null,
    accentBg: '#FCECEF',
    icon: 'heart-outline',
    includes: [
      'Roasted Organic Barley',
      'Real Strawberry Fruit Notes',
      'Natural Sunnah Nutrition',
    ],
    description:
      'Refreshing strawberry-infused Talbina blending fruity sweetness with wholesome roasted barley.',
  },
  {
    id: 'ruhani-hair-care-combo',
    title: 'Ruhani Hair Care Combo',
    subtitle: '1 Shampoo + 1 Hair Oil + 1 Comb FREE',
    category: 'Combos',
    price: 900,
    originalPrice: 1150,
    rating: 5.0,
    badge: 'Value Combo',
    freeGift: '1 Neem Comb FREE',
    accentBg: '#EAF5E8',
    icon: 'sparkles-outline',
    includes: [
      '1x Ruhani Golden Shampoo',
      '1x Ruhani Hair Oil',
      '1x Ruhani Neem Comb (FREE)',
    ],
    description:
      'Complete Sunnah & herbal hair care routine: one nourishing Shampoo, one pure Hair Oil, and one handcrafted Neem Comb absolutely FREE.',
  },
  {
    id: 'ruhani-neem-comb',
    title: 'Ruhani Neem Comb',
    subtitle: 'Pure Handcrafted Neem Wood Comb',
    category: 'Hair Care',
    price: 200,
    originalPrice: 250,
    rating: 4.9,
    badge: '100% Neem Wood',
    freeGift: null,
    accentBg: '#EEF5E9',
    icon: 'leaf-outline',
    includes: [
      '1x Pure Treated Neem Wood Comb',
      'Anti-Static & Scalp Friendly',
      'Helps Reduce Dandruff & Breakage',
    ],
    description:
      'Handcrafted natural neem wood comb that gently massages the scalp, distributes natural oils, and reduces static hair breakage.',
  },
  {
    id: 'ruhani-talbina-combo',
    title: 'Ruhani Talbina Combo (Pack of 4)',
    subtitle: 'All 4 Talbina Flavours Included',
    category: 'Combos',
    price: 1200,
    originalPrice: 1500,
    rating: 5.0,
    badge: '4-in-1 Combo',
    freeGift: '4 Flavours Pack',
    accentBg: '#FDF6DC',
    icon: 'gift-outline',
    includes: [
      '1x Kesar Pista Talbina',
      '1x Chocolate Talbina',
      '1x Milk Mawa Talbina',
      '1x Strawberry Talbina',
    ],
    description:
      'Complete Ruhani Talbina tasting & family pack featuring all 4 signature flavours: Kesar Pista, Chocolate, Milk Mawa, and Strawberry.',
  },
  {
    id: 'ruhani-hair-oil',
    title: 'Ruhani Hair Oil',
    subtitle: 'Herbal Anti-Hairfall & Root Care',
    category: 'Hair Care',
    price: 499,
    originalPrice: 599,
    rating: 4.9,
    badge: 'Herbal Oil',
    freeGift: null,
    accentBg: '#ECF4E6',
    icon: 'water-outline',
    includes: [
      'Cold-Pressed Kalonji & Amla',
      'Bhringraj & Coconut Infusion',
      'Strengthens Roots & Reduces Fall',
    ],
    description:
      'Nourishing Sunnah & herbal hair oil formulated to deeply condition the scalp, strengthen roots, and promote healthy hair growth.',
  },
  {
    id: 'ruhani-golden-shampoo',
    title: 'Ruhani Golden Shampoo',
    subtitle: 'Sulfate-Free Botanical Hair Wash',
    category: 'Hair Care',
    price: 399,
    originalPrice: 499,
    rating: 4.8,
    badge: 'Golden Care',
    freeGift: null,
    accentBg: '#FCF6DE',
    icon: 'sparkles-outline',
    includes: [
      'Kalonji, Sidr & Amla Extracts',
      'Paraben & Sulfate Free',
      'Gentle Daily Scalp Cleansing',
    ],
    description:
      'Gentle golden botanical shampoo enriched with natural herbs and Kalonji to cleanse the scalp while keeping hair soft and luminous.',
  },
  {
    id: 'ruhani-golden-soap',
    title: 'Ruhani Golden Soap',
    subtitle: 'Honey, Saffron & Olive Bath Bar',
    category: 'Skincare',
    price: 420,
    originalPrice: 525,
    rating: 4.8,
    badge: 'Handmade',
    freeGift: null,
    accentBg: '#FDF5DB',
    icon: 'sunny-outline',
    includes: [
      'Raw Wild Honey & Kesar',
      'Pure Olive Oil Base',
      'No Harsh Chemicals',
    ],
    description:
      'Handcrafted golden herbal soap made with pure honey, saffron, and olive oil for soft, radiant, naturally hydrated skin.',
  },
  {
    id: 'sunnahs-black-seeds-kalonji',
    title: 'Sunnahs Black Seeds (Kalonji)',
    subtitle: '100% Pure Nigella Sativa Seeds',
    category: 'Sunnah Essentials',
    price: 200,
    originalPrice: 400,
    rating: 5.0,
    badge: 'Pure Sunnah',
    freeGift: null,
    accentBg: '#EAEFE8',
    icon: 'ellipse-outline',
    includes: [
      '100% Unroasted Pure Kalonji Seeds',
      'Rich in Natural Thymoquinone',
      'Daily Immunity & Wellness',
    ],
    description:
      'Premium-grade pure Sunnah Black Seeds (Kalonji / Habbatul Barakah) carefully cleaned and packed to preserve natural potency.',
  },
];

export async function seedProducts() {
  if (!isDbConnected()) return;
  const ops = CATALOG.map((item, idx) => {
    const { rating, ...catalogFields } = item;
    return {
      updateOne: {
        filter: { id: item.id },
        update: {
          $set: { ...catalogFields, sortOrder: idx },
          $setOnInsert: { rating, reviewCount: 0 },
        },
        upsert: true,
      },
    };
  });
  await Product.bulkWrite(ops);
}

export async function getCatalogMap() {
  if (isDbConnected()) {
    const docs = await Product.find({}).sort({ sortOrder: 1 });
    if (docs.length > 0) {
      return new Map(docs.map((doc) => [doc.id, doc.toSafeJSON()]));
    }
  }
  return new Map(CATALOG.map((item) => [item.id, item]));
}

export async function listProducts(req, res) {
  try {
    const q = String(req.query?.q || '').trim().toLowerCase();
    const category = String(req.query?.category || '').trim();

    let items;
    if (isDbConnected()) {
      // Once Shopify is connected and has synced, list only Shopify products.
      // Old built-in products stay in the DB so past orders and links still resolve.
      const onlyShopify =
        isShopifyConfigured() &&
        (await Product.exists({ shopifyProductId: { $ne: null } }));
      const filter = onlyShopify ? { shopifyProductId: { $ne: null } } : {};
      const docs = await Product.find(filter).sort({ sortOrder: 1 });
      items = docs.map((doc) => doc.toSafeJSON());
    } else {
      items = CATALOG;
    }

    if (category && category !== 'All') {
      items = items.filter((p) => p.category === category);
    }
    if (q) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ ok: true, products: items });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load products.',
    });
  }
}

export async function getProductById(req, res) {
  try {
    let product = null;
    if (isDbConnected()) {
      const doc = await Product.findOne({ id: req.params.id });
      product = doc ? doc.toSafeJSON() : null;
    } else {
      product = CATALOG.find((p) => p.id === req.params.id) || null;
    }

    if (!product) {
      return res.status(404).json({ ok: false, error: 'Product not found.' });
    }
    return res.status(200).json({ ok: true, product });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load product.',
    });
  }
}

export async function listProductReviews(req, res) {
  try {
    const result = await findProductReviews(req.params.id);
    return res.status(200).json({ ok: true, ...result });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not load product reviews.',
    });
  }
}
