/**
 * Обчислення відстані між двома географічними точками за формулою Гаверсинуса (Haversine formula).
 * @param lat1 Широта першої точки
 * @param lon1 Довгота першої точки
 * @param lat2 Широта другої точки
 * @param lon2 Довгота другої точки
 * @returns Відстань у кілометрах (округлена до 1 знака після коми)
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Радіус Землі в км
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
      Math.cos(deg2rad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10;
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}
