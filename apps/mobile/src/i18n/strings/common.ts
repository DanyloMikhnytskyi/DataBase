const en = {
  'common.today': 'Today', 'common.tomorrow': 'Tomorrow',
  'common.back': 'Back', 'common.cancel': 'Cancel', 'common.ok': 'OK',
  'common.retry': 'Try again', 'common.loading': 'Loading…', 'common.error': 'Error',
  'status.RESERVED': 'Reserved', 'status.PAID': 'Paid', 'status.COLLECTED': 'Collected', 'status.CANCELLED': 'Cancelled',
  'tabs.discover': 'Discover', 'tabs.browse': 'Browse', 'tabs.favourites': 'Favourites', 'tabs.profile': 'Profile',
  'nav.storeDetails': 'Store details', 'nav.yourOrder': 'Your order',
  'error.network': 'Could not connect to the server', 'error.server': 'Server error ({status})', 'error.load': 'Could not load data',
  'error.action': 'Could not complete the action', 'error.collectTitle': 'Could not collect',
  'error.collect': 'Collection error', 'error.favourite': 'Could not update favourites',
  'settings.language': 'Language', 'lang.en': 'English', 'lang.pl': 'Polski',
} satisfies Record<string, string>;

const pl: Record<keyof typeof en, string> = {
  'common.today': 'Dzisiaj', 'common.tomorrow': 'Jutro',
  'common.back': 'Wstecz', 'common.cancel': 'Anuluj', 'common.ok': 'OK',
  'common.retry': 'Spróbuj ponownie', 'common.loading': 'Ładowanie…', 'common.error': 'Błąd',
  'status.RESERVED': 'Zarezerwowane', 'status.PAID': 'Opłacone', 'status.COLLECTED': 'Odebrane', 'status.CANCELLED': 'Anulowane',
  'tabs.discover': 'Odkrywaj', 'tabs.browse': 'Przeglądaj', 'tabs.favourites': 'Ulubione', 'tabs.profile': 'Profil',
  'nav.storeDetails': 'Szczegóły lokalu', 'nav.yourOrder': 'Twoje zamówienie',
  'error.network': 'Nie udało się połączyć z serwerem', 'error.server': 'Błąd serwera ({status})', 'error.load': 'Nie udało się wczytać danych',
  'error.action': 'Nie udało się wykonać akcji', 'error.collectTitle': 'Nie udało się odebrać',
  'error.collect': 'Błąd odbioru', 'error.favourite': 'Nie udało się zmienić ulubionych',
  'settings.language': 'Język', 'lang.en': 'English', 'lang.pl': 'Polski',
};

export default { en, pl };
