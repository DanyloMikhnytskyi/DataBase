import { NextRequest, NextResponse } from 'next/server';
import { prisma, StoreCategory } from '@tgtg/database';
import { calculateDistanceKm } from '@/lib/geo';
import { getAuthUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Геолокація користувача
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');
    const radiusParam = searchParams.get('radius'); // у км
    const categoryParam = searchParams.get('category');
    const availableOnlyParam = searchParams.get('availableOnly') === 'true';

    const userLat = latParam ? parseFloat(latParam) : null;
    const userLng = lngParam ? parseFloat(lngParam) : null;
    const maxRadiusKm = radiusParam ? parseFloat(radiusParam) : 50;

    // Валідація категорії
    let categoryFilter: StoreCategory | undefined;
    if (categoryParam && Object.values(StoreCategory).includes(categoryParam as StoreCategory)) {
      categoryFilter = categoryParam as StoreCategory;
    }

    // Запит магазинів з активними сюрприз-пакетами
    const now = new Date();
    const stores = await prisma.store.findMany({
      where: {
        ...(categoryFilter ? { category: categoryFilter } : {}),
      },
      include: {
        surpriseBags: {
          where: {
            isActive: true,
            pickupEndTime: {
              gt: now,
            },
          },
          orderBy: {
            discountedPrice: 'asc',
          },
        },
      },
    });

    // Обрані заклади — лише якщо є валідний токен (без нього isFavorite = false)
    const auth = getAuthUser(request);
    const favoriteIds = new Set<string>();
    if (auth) {
      const favorites = await prisma.favorite.findMany({
        where: { userId: auth.userId },
        select: { storeId: true },
      });
      favorites.forEach((f) => favoriteIds.add(f.storeId));
    }

    // Обробка дистанції та формування фінальної відповіді
    let results = stores.map((store) => {
      let distanceKm: number | null = null;
      if (userLat !== null && userLng !== null) {
        distanceKm = calculateDistanceKm(
          userLat,
          userLng,
          store.latitude,
          store.longitude
        );
      }

      const totalBagsAvailable = store.surpriseBags.reduce(
        (acc, bag) => acc + bag.quantityAvailable,
        0
      );

      return {
        id: store.id,
        name: store.name,
        description: store.description,
        logoUrl: store.logoUrl,
        coverUrl: store.coverUrl,
        address: store.address,
        latitude: store.latitude,
        longitude: store.longitude,
        rating: store.rating,
        category: store.category,
        isFavorite: favoriteIds.has(store.id),
        distanceKm,
        totalBagsAvailable,
        surpriseBags: store.surpriseBags.map((bag) => ({
          id: bag.id,
          title: bag.title,
          description: bag.description,
          originalPrice: Number(bag.originalPrice),
          discountedPrice: Number(bag.discountedPrice),
          quantityAvailable: bag.quantityAvailable,
          pickupStartTime: bag.pickupStartTime,
          pickupEndTime: bag.pickupEndTime,
          isActive: bag.isActive,
        })),
      };
    });

    // Фільтрація за доступністю пакетів
    if (availableOnlyParam) {
      results = results.filter((s) => s.totalBagsAvailable > 0);
    }

    // Фільтрація за радіусом (якщо передані координати)
    if (userLat !== null && userLng !== null) {
      results = results.filter(
        (s) => s.distanceKm !== null && s.distanceKm <= maxRadiusKm
      );
      // Сортування за близькістю
      results.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    }

    return NextResponse.json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    console.error('Error in GET /api/stores:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Nie udało się pobrać listy lokali',
      },
      { status: 500 }
    );
  }
}
