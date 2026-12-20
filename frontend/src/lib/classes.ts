export type ClassKey = 'Unripe' | 'Half_Ripe' | 'Ripe' | 'Overripe'

export const CLASS_ORDER: ClassKey[] = ['Unripe', 'Half_Ripe', 'Ripe', 'Overripe']

export const CLASS_META: Record<
  ClassKey,
  { id: string; color: string; lite: string; ink: string; cue: string; hint: string }
> = {
  Unripe: {
    id: 'Mentah',
    color: '#438D46',
    lite: '#8FD487',
    ink: '#fff',
    cue: 'Kulit hijau pekat dan keras.',
    hint: 'Belum siap dimakan. Simpan di suhu ruang beberapa hari.',
  },
  Half_Ripe: {
    id: 'Setengah matang',
    color: '#A6BC48',
    lite: '#C6DB6A',
    ink: '#182019',
    cue: 'Hijau mulai menguning, daging masih padat.',
    hint: 'Hampir siap. Cocok untuk olahan yang butuh tekstur padat.',
  },
  Ripe: {
    id: 'Matang',
    color: '#EAC044',
    lite: '#F4D56B',
    ink: '#182019',
    cue: 'Kuning merata, manis, tekstur lembut.',
    hint: 'Waktu terbaik untuk dimakan langsung.',
  },
  Overripe: {
    id: 'Terlalu matang',
    color: '#95613D',
    lite: '#D49A6A',
    ink: '#fff',
    cue: 'Bintik cokelat luas, kulit mulai gelap dan lunak.',
    hint: 'Masih bisa dipakai untuk kue atau smoothie.',
  },
}
