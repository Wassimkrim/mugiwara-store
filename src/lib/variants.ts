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

export function getProductSizeOptions(
  product: Pick<Product, 'section' | 'sizes'> | undefined | null
): ProductSizeOption[] {
  if (!product || !Array.isArray(product.sizes)) return [];
  return product.sizes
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
    });
}

export function getAvailableProductSizes(
  product: Pick<Product, 'section' | 'sizes'> | undefined | null
): ProductSizeOption[] {
  return getProductSizeOptions(product).filter((s) => s.in_stock !== false);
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
  product: Pick<Product, 'section' | 'sizes'>,
  sizeName: string
): boolean {
  if (!sizeName) return true;
  const target = sizeName.trim().toLowerCase();
  return getProductSizeOptions(product).some((s) => s.name.toLowerCase() === target);
}
