import type {
  Product,
  ProductSection,
  ProductSizeOption,
  ProductType,
  ProductVariant,
} from '../types/store';

export interface ResolvedVariantOption {
  productType: ProductType;
  variant: ProductVariant | null;
  available: boolean;
  extra: number;
}

export function getOptionImages(
  option?: { image?: string | null; images?: string[] } | null
): string[] {
  if (!option) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  if (Array.isArray(option.images)) {
    for (const raw of option.images) {
      const clean = typeof raw === 'string' ? raw.trim() : '';
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
  }
  const legacy = typeof option.image === 'string' ? option.image.trim() : '';
  if (legacy && !seen.has(legacy)) {
    out.unshift(legacy);
  }
  return out;
}

export function getOptionPrimaryImage(
  option?: { image?: string | null; images?: string[] } | null
): string | undefined {
  return getOptionImages(option)[0];
}

export function getOrderedSectionTypes(
  productTypes: ProductType[],
  section: ProductSection
): ProductType[] {
  return productTypes
    .filter((pt) => pt.section === section && pt.active)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export function getOrderedMugTypes(productTypes: ProductType[]): ProductType[] {
  return getOrderedSectionTypes(productTypes, 'mugs');
}

export function getProductVariants(product?: Pick<Product, 'variants'> | null): ProductVariant[] {
  if (!product || !Array.isArray(product.variants)) return [];
  return product.variants.filter((v) => Boolean(v && v.type_id));
}

export function getProductTypeOptions(
  product: Pick<Product, 'section' | 'variants'> | undefined | null,
  productTypes: ProductType[]
): ResolvedVariantOption[] {
  if (!product || !product.section) return [];
  const orderedTypes = getOrderedSectionTypes(productTypes, product.section);
  const variants = getProductVariants(product);
  const variantMap = new Map<string, ProductVariant>();
  for (const v of variants) {
    if (!variantMap.has(v.type_id)) {
      variantMap.set(v.type_id, v);
    }
  }

  return orderedTypes.map((pt) => {
    const v = variantMap.get(pt.id) || null;
    const available = Boolean(v && v.in_stock !== false);
    const extra = v ? Math.max(0, Number(v.extra) || 0) : 0;
    return {
      productType: pt,
      variant: v,
      available,
      extra,
    };
  });
}

export function getAvailableProductVariants(
  product: Pick<Product, 'section' | 'variants'> | undefined | null,
  productTypes: ProductType[]
): ResolvedVariantOption[] {
  return getProductTypeOptions(product, productTypes).filter((opt) => opt.available);
}

export const getMugTypeOptions = getProductTypeOptions;
export const getAvailableMugVariants = getAvailableProductVariants;

function normalizeSizeOptions(rawSizes?: ProductSizeOption[] | null): ProductSizeOption[] {
  if (!Array.isArray(rawSizes)) return [];
  return rawSizes
    .filter((s) => Boolean(s && typeof s.name === 'string' && s.name.trim()))
    .map((s) => {
      const imgs = getOptionImages(s);
      return {
        name: s.name.trim(),
        extra: Math.max(0, Number(s.extra) || 0),
        in_stock: s.in_stock !== false,
        image: imgs[0] || null,
        images: imgs,
      };
    })
    .sort((a, b) => a.extra - b.extra);
}

function resolveVariantForSizes(
  product: Pick<Product, 'variants'> | undefined | null,
  variantOrTypeId?: ProductVariant | string | null
): ProductVariant | null {
  if (!variantOrTypeId) return null;
  if (typeof variantOrTypeId === 'string') {
    return getProductVariants(product).find((v) => v.type_id === variantOrTypeId) || null;
  }
  return variantOrTypeId;
}

export function getProductSizeOptions(
  product: Pick<Product, 'section' | 'sizes' | 'variants'> | undefined | null,
  variantOrTypeId?: ProductVariant | string | null
): ProductSizeOption[] {
  if (!product) return [];
  const variant = resolveVariantForSizes(product, variantOrTypeId);
  if (variant && Array.isArray(variant.sizes)) {
    const customSizes = normalizeSizeOptions(variant.sizes);
    if (customSizes.length > 0) {
      return customSizes;
    }
  }
  return normalizeSizeOptions(product.sizes);
}

export function getAvailableProductSizes(
  product: Pick<Product, 'section' | 'sizes' | 'variants'> | undefined | null,
  variantOrTypeId?: ProductVariant | string | null
): ProductSizeOption[] {
  return getProductSizeOptions(product, variantOrTypeId).filter((s) => s.in_stock !== false);
}

export function getDefaultProductSize(
  availableSizes: ProductSizeOption[]
): ProductSizeOption | null {
  if (!Array.isArray(availableSizes) || availableSizes.length === 0) return null;
  let best = availableSizes[0];
  let bestExtra = Math.max(0, Number(best.extra) || 0);
  for (let i = 1; i < availableSizes.length; i += 1) {
    const candidate = availableSizes[i];
    const candidateExtra = Math.max(0, Number(candidate.extra) || 0);
    if (candidateExtra < bestExtra) {
      best = candidate;
      bestExtra = candidateExtra;
    }
  }
  return best;
}

export function productMatchesTypeFilter(
  product: Pick<Product, 'product_type_id' | 'variants'>,
  typeId: string
): boolean {
  if (!typeId) return true;
  if (product.product_type_id === typeId) return true;
  return getProductVariants(product).some((v) => v.type_id === typeId);
}

export function productMatchesSizeFilter(
  product: Pick<Product, 'section' | 'sizes' | 'variants'>,
  sizeName: string
): boolean {
  if (!sizeName) return true;
  const target = sizeName.trim().toLowerCase();
  if (getProductSizeOptions(product).some((s) => s.name.toLowerCase() === target)) {
    return true;
  }
  return getProductVariants(product).some((v) =>
    normalizeSizeOptions(v.sizes).some((s) => s.name.toLowerCase() === target)
  );
}

export function shuffleStableByKey<T extends { id: string }>(
  items: T[],
  seed: number
): T[] {
  if (items.length <= 1) return items;
  const baseSeed = Math.floor(seed * 0x7fffffff) ^ 2166136261;
  const score = (id: string): number => {
    let h = baseSeed;
    for (let i = 0; i < id.length; i += 1) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  return items.slice().sort((a, b) => score(a.id) - score(b.id));
}
