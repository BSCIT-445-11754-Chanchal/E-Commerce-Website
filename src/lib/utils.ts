import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

/**
 * Get GST rate as decimal (e.g., 0.18 for 18%)
 * Fetches from Admin Settings, defaults to 18%
 * 
 * @param taxRateFromSettings - Tax rate from store settings as string (e.g., '18')
 * @returns GST rate as decimal (e.g., 0.18)
 */
export function getGstRate(taxRateFromSettings?: string | null): number {
  if (!taxRateFromSettings) return 0.18; // Default to 18%
  const rate = parseFloat(taxRateFromSettings);
  return isNaN(rate) ? 0.18 : rate / 100;
}

/**
 * Get GST percentage for display (e.g., 18 for 18%)
 * 
 * @param taxRateFromSettings - Tax rate from store settings as string (e.g., '18')
 * @returns GST percentage (e.g., 18)
 */
export function getGstPercentage(taxRateFromSettings?: string | null): number {
  if (!taxRateFromSettings) return 18; // Default to 18%
  const rate = parseFloat(taxRateFromSettings);
  return isNaN(rate) ? 18 : rate;
}

/**
 * DEPRECATED: Legacy function kept for backward compatibility
 * Calculate GST-exclusive (base) price from GST-inclusive price
 */
export function calculateBasePrice(gstInclusivePrice: number): number {
  return Math.round((gstInclusivePrice / 1.18) * 100) / 100;
}

/**
 * DEPRECATED: Legacy function kept for backward compatibility
 * Calculate GST-inclusive price from GST-exclusive base price
 */
export function calculateGstInclusivePrice(basePrice: number): number {
  return Math.round(basePrice * 1.18 * 100) / 100;
}

/**
 * DEPRECATED: Legacy function kept for backward compatibility
 * Calculate GST amount from base price
 */
export function calculateGstAmount(basePrice: number): number {
  return Math.round(basePrice * 0.18 * 100) / 100;
}

/**
 * DEPRECATED: Legacy function kept for backward compatibility
 * Extract GST amount from GST-inclusive price
 */
export function extractGstAmount(gstInclusivePrice: number): number {
  const basePrice = calculateBasePrice(gstInclusivePrice);
  return Math.round((gstInclusivePrice - basePrice) * 100) / 100;
}

/**
 * DEPRECATED: Legacy interface for backward compatibility
 * Get pricing breakdown for display
 */
export interface PricingBreakdown {
  basePrice: number;
  gstAmount: number;
  totalPrice: number;
}

/**
 * DEPRECATED: Legacy function for backward compatibility
 */
export function getPricingBreakdown(gstInclusivePrice: number): PricingBreakdown {
  const basePrice = calculateBasePrice(gstInclusivePrice);
  const gstAmount = calculateGstAmount(basePrice);
  return {
    basePrice,
    gstAmount,
    totalPrice: gstInclusivePrice,
  };
}

/**
 * Format price with GST information for display
 * Example: ₹5,000 (includes 18% GST)
 * 
 * @param price - The display price (which includes GST)
 * @param gstPercentage - GST percentage from Admin Settings
 * @returns Formatted string with GST info
 */
export function formatPriceWithGst(price: number, gstPercentage?: number): string {
  const gst = gstPercentage || 18;
  return `${formatPrice(price)} (includes ${gst}% GST)`;
}

/**
 * Store settings for shipping configuration
 * NOTE: base_shipping_rate REMOVED - all shipping calculated based on distance only
 */
export interface ShippingSettings {
  free_shipping_threshold: number;
  distance_free_radius: number;
  shipping_per_km_rate: number;
}

/**
 * Shipping zone type with all required properties
 * NOTE: base_rate REMOVED - shipping is calculated only on distance after threshold check
 */
export interface ShippingZone {
  id?: string;
  name?: string;
  free_shipping_threshold: number | null;
  distance_free_radius?: number;
  per_km_rate?: number;
  max_shipping_distance?: number;
  is_active: boolean;
}

/**
 * Detailed shipping breakdown for order display
 * NOTE: base_rate REMOVED - only distance-based charges apply
 */
export interface ShippingBreakdown {
  distance_km: number;
  distance_free_radius: number;
  distance_charged: number;
  per_km_rate: number;
  distance_charge: number;
  is_free_shipping: boolean;
  order_value: number;
  free_shipping_threshold: number;
  total_shipping_charge: number;
}

/**
 * Calculate shipping amount with distance-based logic
 * Uses dynamic thresholds from admin-configured shipping zones
 * 
 * ✓ FREE DELIVERY LOGIC (Strict):
 * Free delivery applies ONLY when BOTH conditions are met:
 * 1. Order value >= free_shipping_threshold (from admin settings)
 * 2. Delivery distance <= distance_free_radius (e.g., 5 km)
 * 
 * ✗ If ANY condition fails:
 * - No shipping amount shown on cart page
 * - Show: "Shipping charges will be calculated at checkout"
 * - At checkout: Calculate based on distance × per_km_rate
 * 
 * NOTE: Base rate concept completely removed
 * 
 * @param cartTotal - The subtotal of the cart
 * @param distance - Delivery distance in kilometers (default: 0)
 * @param shippingZones - Array of shipping zones from admin settings
 * @returns Object with shipping amount and breakdown details
 */
export function calculateShippingAmount(
  cartTotal: number,
  distance: number = 0,
  shippingZones?: ShippingZone[]
): { amount: number; breakdown: ShippingBreakdown | null } {
  // Default settings (hardcoded fallback if no zone exists)
  const defaults: ShippingSettings = {
    free_shipping_threshold: 10000,
    distance_free_radius: 5,
    shipping_per_km_rate: 50,
  };

  // Use defaults as starting point
  let settings: ShippingSettings = defaults;

  // Override with active shipping zone values from admin settings
  if (shippingZones && shippingZones.length > 0) {
    const activeZone = shippingZones.find(zone => zone.is_active);
    if (activeZone) {
      settings = {
        free_shipping_threshold: activeZone.free_shipping_threshold ?? defaults.free_shipping_threshold,
        distance_free_radius: activeZone.distance_free_radius ?? defaults.distance_free_radius,
        shipping_per_km_rate: activeZone.per_km_rate ?? defaults.shipping_per_km_rate,
      };
    }
  }

  // Ensure distance doesn't exceed max_shipping_distance if set
  let actualDistance = distance;
  if (shippingZones && shippingZones.length > 0) {
    const activeZone = shippingZones.find(zone => zone.is_active);
    if (activeZone && activeZone.max_shipping_distance) {
      actualDistance = Math.min(distance, activeZone.max_shipping_distance);
    }
  }

  let totalShippingCharge = 0;
  let distanceCharge = 0;
  const distanceCharged = Math.max(0, actualDistance - settings.distance_free_radius);
  let isFreeShipping = false;

  // ✓ FREE DELIVERY: Both conditions must be met
  // 1. cartTotal >= free_shipping_threshold
  // 2. actualDistance <= distance_free_radius
  if (
    settings.free_shipping_threshold &&
    settings.free_shipping_threshold > 0 &&
    cartTotal >= settings.free_shipping_threshold &&
    actualDistance <= settings.distance_free_radius
  ) {
    // ✓ FREE SHIPPING: Both conditions met
    totalShippingCharge = 0;
    distanceCharge = 0;
    isFreeShipping = true;
  } else if (distance > 0) {
    // Distance entered: calculate charges based on distance
    if (actualDistance > settings.distance_free_radius) {
      distanceCharge = distanceCharged * settings.shipping_per_km_rate;
      totalShippingCharge = distanceCharge;
    }
    isFreeShipping = false;
  } else {
    // No distance entered yet: default to no charge (will calculate at checkout)
    // Don't set isFreeShipping = true unless threshold AND distance conditions are met
    totalShippingCharge = 0;
    isFreeShipping = false;
  }

  const breakdown: ShippingBreakdown = {
    distance_km: actualDistance,
    distance_free_radius: settings.distance_free_radius,
    distance_charged: distanceCharged,
    per_km_rate: settings.shipping_per_km_rate,
    distance_charge: distanceCharge,
    is_free_shipping: isFreeShipping,
    order_value: cartTotal,
    free_shipping_threshold: settings.free_shipping_threshold,
    total_shipping_charge: totalShippingCharge,
  };

  return {
    amount: totalShippingCharge,
    breakdown,
  };
}

/**
 * Legacy wrapper for backward compatibility
 * Returns just the shipping amount (number)
 * Used in components that haven't been updated yet
 */
export function calculateShippingAmountLegacy(
  cartTotal: number,
  shippingZones?: ShippingZone[],
  shippingSettings?: ShippingSettings
): number {
  const result = calculateShippingAmount(cartTotal, 0, shippingZones);
  return result.amount;
}
