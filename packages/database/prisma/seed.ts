import {
  PrismaClient,
  StoreCategory,
  UserRole,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@prisma/client';
import { hashPassword } from '../src/password';

const prisma = new PrismaClient();

// Сьогоднішня дата з вказаним часом за Варшавою (Europe/Warsaw), як момент часу UTC.
// Зсув (+1 взимку, +2 влітку) беремо з Intl, щоб не залежати від часового поясу комп'ютера.
function warsawToday(hours: number, minutes: number): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const offset = get('timeZoneName').replace('GMT', '') || '+00:00';
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return new Date(`${get('year')}-${get('month')}-${get('day')}T${hh}:${mm}:00${offset}`);
}

async function main() {
  console.log('🌱 Початок наповнення бази даних тестовими даними...');

  // Очищення старих даних у зворотному порядку залежностей:
  // Payment посилається на Order (Restrict), тож оплати видаляємо першими
  await prisma.payment.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.favorite.deleteMany({});
  await prisma.surpriseBag.deleteMany({});
  await prisma.store.deleteMany({});
  await prisma.user.deleteMany({});

  // 1. Створення користувачів (демо-пароль однаковий для обох акаунтів; у базі лише його хеш)
  const demoPasswordHash = await hashPassword('demo1234');

  const customerUser = await prisma.user.create({
    data: {
      id: 'usr_customer_1',
      email: 'customer@tgtg.local',
      passwordHash: demoPasswordHash,
      name: 'Jakub Nowak',
      phone: '+48501234567',
      role: UserRole.CUSTOMER,
      latitude: 51.1100, // Rynek, Wrocław
      longitude: 17.0320,
    },
  });

  const ownerUser = await prisma.user.create({
    data: {
      id: 'usr_owner_1',
      email: 'owner@tgtg.local',
      passwordHash: demoPasswordHash,
      name: 'Anna Kowalska (Właściciel)',
      phone: '+48602876543',
      role: UserRole.STORE_OWNER,
      latitude: 51.1095,
      longitude: 17.0310,
    },
  });

  console.log('✅ Створено користувачів');

  // 2. Створення закладів
  // Вікна видачі рахуємо від моменту запуску сіду, щоб демо працювало в будь-який час доби
  const now = new Date();
  const at = (hoursFromNow: number) => new Date(now.getTime() + hoursFromNow * 60 * 60 * 1000);

  // Пакет «готовий зараз»: вікно почалось 30 хв тому і триває ще 3 години
  const readyNowStart = at(-0.5);
  const readyNowEnd = at(3);
  // Пізніше сьогодні
  const laterTodayStart = at(4);
  const laterTodayEnd = at(6);
  // Завтра
  const tomorrowStart = at(20);
  const tomorrowEnd = at(22);

  const store1 = await prisma.store.create({
    data: {
      id: 'str_bakery_1',
      name: 'Piekarnia Pod Aniołem',
      description: 'Rzemieślnicza piekarnia w centrum Wrocławia: świeże pieczywo, drożdżówki i croissanty na słodko i słono.',
      logoUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80',
      address: 'ul. Świdnicka 24, 50-068 Wrocław',
      latitude: 51.1067,
      longitude: 17.0295,
      rating: 4.8,
      category: StoreCategory.BAKERY,
      ownerId: ownerUser.id,
      surpriseBags: {
        create: [
          {
            id: 'bag_bakery_mix',
            title: 'Paczka niespodzianka: Świeże wypieki dnia',
            description: '3-4 rodzaje croissantów, bułek lub drożdżówek upieczonych dziś rano.',
            originalPrice: 45.0,
            discountedPrice: 15.0,
            quantityAvailable: 4,
            pickupStartTime: readyNowStart,
            pickupEndTime: readyNowEnd,
            isActive: true,
          },
          {
            // Вчорашній пакет: потрібен лише для історії (замовлення COLLECTED).
            // Було 3 пакети: 1 забрали, решта не продана — вікно минуло, залишок 0.
            id: 'bag_bakery_yesterday',
            title: 'Paczka niespodzianka: Wieczorne wypieki',
            description: 'Croissanty i bułki, które zostały na koniec dnia.',
            originalPrice: 42.0,
            discountedPrice: 14.0,
            quantityAvailable: 0,
            pickupStartTime: at(-26),
            pickupEndTime: at(-23),
            isActive: false,
          },
        ],
      },
    },
  });

  const store2 = await prisma.store.create({
    data: {
      id: 'str_supermarket_1',
      name: 'Delikatesy Ruska 12',
      description: 'Delikatesy z produktami premium: własna kuchnia, sery, wędliny i gotowe dania na wynos.',
      logoUrl: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1000&q=80',
      address: 'ul. Ruska 12, 50-079 Wrocław',
      latitude: 51.1128,
      longitude: 17.0267,
      rating: 4.7,
      category: StoreCategory.SUPERMARKET,
      ownerId: ownerUser.id,
      surpriseBags: {
        create: [
          {
            id: 'bag_supermarket_lunch',
            title: 'Paczka niespodzianka: Dania gotowe i sałatki',
            description: 'Zestaw gotowych dań dnia od szefów kuchni, których termin przydatności upływa jutro.',
            originalPrice: 60.0,
            discountedPrice: 20.0,
            quantityAvailable: 6,
            pickupStartTime: laterTodayStart,
            pickupEndTime: laterTodayEnd,
            isActive: true,
          },
        ],
      },
    },
  });

  const store3 = await prisma.store.create({
    data: {
      id: 'str_cafe_1',
      name: 'Kawiarnia Kuźnicza 7',
      description: 'Kawa speciality, domowe ciasta i świeże kanapki w sercu Wrocławia.',
      logoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1000&q=80',
      address: 'ul. Kuźnicza 7, 50-138 Wrocław',
      latitude: 51.1131,
      longitude: 17.0356,
      rating: 4.9,
      category: StoreCategory.CAFE,
      ownerId: ownerUser.id,
      surpriseBags: {
        create: [
          {
            id: 'bag_cafe_desserts',
            title: 'Paczka niespodzianka: Desery i kanapki',
            description: 'Sernik lub tarta oraz świeża kanapka dnia.',
            originalPrice: 50.0,
            discountedPrice: 18.0,
            quantityAvailable: 2,
            pickupStartTime: tomorrowStart,
            pickupEndTime: tomorrowEnd,
            isActive: true,
          },
        ],
      },
    },
  });

  // Заклад, з якого демо-клієнт уже купив пакет (історія + обране одночасно).
  // Вікно видачі — сьогодні 13:00–22:30 за часом Варшави.
  const sushiPickupStart = warsawToday(13, 0);
  const sushiPickupEnd = warsawToday(22, 30);

  const store4 = await prisma.store.create({
    data: {
      id: 'str_sushi_1',
      name: 'Sushi HUB - Sokolnicza',
      description:
        'Sushi bar przy Sokolniczej. Jeśli nie możesz nas znaleźć - zadzwoń proszę pod numer 790 307 309. ' +
        'Czas odbioru paczki może być nieco wydłużony, prosimy o cierpliwość 😊',
      logoUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=300&q=80',
      coverUrl: 'https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=1000&q=80',
      address: 'Sokolnicza 7/17, 53-671 Wrocław',
      latitude: 51.1135,
      longitude: 17.0205,
      rating: 4.9,
      category: StoreCategory.RESTAURANT,
      ownerId: ownerUser.id,
      surpriseBags: {
        create: [
          {
            // Було 5 пакетів, один уже видано демо-клієнту -> залишок 4
            id: 'bag_sushi_philadelphia',
            title: 'Zestaw Philadelphia 26 szt.',
            description:
              'Philadelphia łosoś lub tuńczyk surowy 8 szt., Philadelphia łosoś lub tuńczyk grillowany 8 szt., ' +
              'futomak Philadelphia łosoś lub tuńczyk 10 szt.',
            originalPrice: 225.0,
            discountedPrice: 74.3,
            quantityAvailable: 4,
            pickupStartTime: sushiPickupStart,
            pickupEndTime: sushiPickupEnd,
            isActive: true,
          },
        ],
      },
    },
  });

  console.log('✅ Створено магазини та сюрприз-пакети');

  // 3. Улюблені заклади
  await prisma.favorite.create({
    data: {
      userId: customerUser.id,
      storeId: store1.id,
    },
  });
  await prisma.favorite.create({
    data: {
      userId: customerUser.id,
      storeId: store4.id,
    },
  });

  // 4. Замовлення. Залишок quantityAvailable узгоджений з ними:
  //    bag_bakery_mix: було 5, одне оплачене замовлення -> лишилось 4.
  //    bag_bakery_yesterday: було 3, одне видане -> решта не продана, залишок 0.

  // 4.1. PAID на пакет «готовий зараз» — на ньому можна показати видачу (collect)
  const paidOrder = await prisma.order.create({
    data: {
      userId: customerUser.id,
      bagId: 'bag_bakery_mix',
      quantity: 1,
      totalPrice: 15.0,
      status: OrderStatus.PAID,
      pickupCode: 'TGTG-4HW9PD',
    },
  });
  await prisma.payment.create({
    data: {
      orderId: paidOrder.id,
      amount: 15.0,
      method: PaymentMethod.CARD,
      status: PaymentStatus.SUCCEEDED,
      paidAt: at(-1),
    },
  });

  // 4.2. COLLECTED — для історії замовлень
  const collectedOrder = await prisma.order.create({
    data: {
      userId: customerUser.id,
      bagId: 'bag_bakery_yesterday',
      quantity: 1,
      totalPrice: 14.0,
      status: OrderStatus.COLLECTED,
      pickupCode: 'TGTG-2MXE8R',
      createdAt: at(-30),
    },
  });
  await prisma.payment.create({
    data: {
      orderId: collectedOrder.id,
      amount: 14.0,
      method: PaymentMethod.APPLE_PAY,
      status: PaymentStatus.SUCCEEDED,
      paidAt: at(-29),
    },
  });

  // 4.3. COLLECTED сьогодні — пакет Sushi HUB (заклад водночас в обраному)
  // Замовлення зроблене о 13:30, якщо цей час уже минув, інакше — 5 хвилин тому
  const sushiOrderedAt = new Date(
    Math.min(sushiPickupStart.getTime() + 30 * 60 * 1000, now.getTime() - 5 * 60 * 1000)
  );
  const sushiOrder = await prisma.order.create({
    data: {
      userId: customerUser.id,
      bagId: 'bag_sushi_philadelphia',
      quantity: 1,
      totalPrice: 74.3,
      status: OrderStatus.COLLECTED,
      pickupCode: 'TGTG-8SHB26',
      createdAt: sushiOrderedAt,
    },
  });
  await prisma.payment.create({
    data: {
      orderId: sushiOrder.id,
      amount: 74.3,
      method: PaymentMethod.CARD,
      status: PaymentStatus.SUCCEEDED,
      paidAt: sushiOrderedAt,
    },
  });

  console.log('✅ Створено улюблені, оплачене та видане замовлення');
  console.log('🎉 Наповнення успішно завершено!');
  console.log('   Демо-акаунти: customer@tgtg.local / owner@tgtg.local, пароль demo1234');
}

main()
  .catch((e) => {
    console.error('Помилка сідінгу:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
