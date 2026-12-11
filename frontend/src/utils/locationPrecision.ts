import { CaseItem, LocationPrecision } from '../types';

export function hasValidCoords<T extends { lat?: number | null; lng?: number | null }>(
  item: T
): item is T & { lat: number; lng: number } {
  return (
    typeof item?.lat === 'number' &&
    Number.isFinite(item.lat) &&
    typeof item?.lng === 'number' &&
    Number.isFinite(item.lng)
  );
}

export function getLocationPrecision(item: {
  lat?: number | null;
  lng?: number | null;
  locationPrecision?: LocationPrecision;
  section?: string;
  source?: string;
}): LocationPrecision {
  if (!hasValidCoords(item)) return 'unverified';
  if (item.locationPrecision === 'verified') return 'verified';
  if (item.locationPrecision === 'unverified') return 'unverified';
  return 'estimated';
}

export function canNavigateToCase(item: CaseItem): boolean {
  return hasValidCoords(item) && getLocationPrecision(item) === 'verified';
}
