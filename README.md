# Menuju 340

Latihan untuk GRE® General Test, dengan pembahasan dalam bahasa Indonesia.

Buka situsnya: <https://ridsonap.is-a.dev/menuju-340/>

Namanya dari skor tertinggi: 170 Verbal ditambah 170 Quant.

## Isinya

| Halaman | Yang bisa dikerjakan |
|---|---|
| Tes | Dua tes lengkap, masing-masing satu esai dan 54 soal, dengan jumlah soal dan waktu seperti tes asli. Section 2 sedang atau sulit, tergantung hasil Section 1. |
| Latihan | 160 soal, 80 Verbal dan 80 Quant, yang dipilih menurut jenisnya. Pembahasan muncul begitu jawaban diperiksa. |
| Kesalahan | Soal yang salah kembali sampai dijawab benar dua kali. |
| Kosakata | 320 kata dalam 32 kelompok makna, diulang setelah 1, 3, 7, 16, 35, lalu 90 hari. |
| Esai | 10 topik, 30 menit, lalu dinilai sendiri dengan lima kriteria. |
| Kemajuan | Estimasi dari tes ke tes, ketepatan dan waktu per jenis soal, dan cadangan data. |

Tema terang dan gelap mengikuti perangkat dan bisa diganti. Tidak ada akun: semua catatan tersimpan di browser.

## Seberapa bisa dipercaya

- Skornya estimasi. ETS tidak menerbitkan tabel konversi, jadi hitungannya memakai satu contoh grafik dari kumpulan studi ETS. Halaman [Tentang](https://ridsonap.is-a.dev/menuju-340/#/tentang) memuat sumber dan batasnya.
- Semua soal ditulis oleh AI (Claude) dan belum pernah diujikan ke banyak orang.
- Kunci Quant dihitung ulang oleh program terpisah di `tests/quant-keys.test.mjs`.
- Soal Verbal baru dikerjakan ulang oleh AI yang sama tanpa melihat kuncinya. Belum ada penulis soal profesional yang memeriksanya.
- Untuk tahu skor yang sebenarnya, kerjakan [POWERPREP Online](https://www.ets.org/gre/test-takers/general-test/prepare/powerprep.html) dari ETS. Dua tesnya gratis.

## Menjalankan di komputer sendiri

Perlu Node.js 24.2 atau lebih baru. Berkas di repo ini langsung menjadi situsnya, tanpa proses build.

```sh
npm start                             # http://127.0.0.1:8340
npm test                              # logic, question bank and recomputed keys
npm install && npm run test:browser   # the whole site in the installed Google Chrome
```

## Mengubah soal

Soal ada di `bank/`: `pack-a.json` dan `pack-b.json` untuk tes, `drills-verbal.json` dan `drills-quant.json` untuk latihan, `words.json`, dan `essays.json`. Setelah mengubahnya, jalankan `npm test`. Tesnya menolak antara lain soal yang tidak lengkap, kunci Quant yang tidak cocok dengan hitungan, dan jawaban benar yang menonjol karena panjangnya.

Soal Verbal bisa dikerjakan ulang oleh model AI lain yang tidak diberi kuncinya. `SOLVER` adalah perintah yang menerima pertanyaan sebagai argumen terakhir dan mencetak jawabannya:

```sh
SOLVER=perintahmu node tools/blind-check.mjs bank/pack-a.json bank/pack-b.json bank/drills-verbal.json
```

## Lisensi

Kode dan bank soal di repo ini memakai [lisensi MIT](LICENSE). Pustaka di `vendor/` dan huruf di `fonts/` tetap memakai lisensinya masing-masing.

## Merek dan karya orang lain

GRE® is a registered trademark of ETS. This product is not endorsed or approved by ETS.

Situs ini memakai [Preact](https://preactjs.com) (MIT), [htm](https://github.com/developit/htm) (Apache 2.0), serta huruf [Public Sans](https://public-sans.digital.gov) dan [STIX Two](https://www.stixfonts.org) (SIL Open Font License 1.1). Teks lisensinya ada di `vendor/` dan `fonts/`.
