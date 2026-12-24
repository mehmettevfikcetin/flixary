/** own: kendi listende, other: başkasının profilinde kullanılan ifade. */
export const STATUSES = [
  { value: 'watching', own: 'İzliyorum', other: 'İzliyor' },
  { value: 'planned', own: 'İzleyeceğim', other: 'İzleyecek' },
  { value: 'completed', own: 'İzledim', other: 'İzledi' },
  { value: 'onhold', own: 'Ara verdim', other: 'Ara verdi' },
  { value: 'dropped', own: 'Bıraktım', other: 'Bıraktı' },
];

export const statusLabel = (value, whose = 'own') =>
  STATUSES.find((s) => s.value === value)?.[whose] ?? '';
