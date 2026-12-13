// Titik masuk pengemasan: salin aset permainan ke folder keluaran,
// lalu susun berkas dossier dari aset yang sama persis.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const akarRepo: string = import.meta.dirname;
const folderKeluar: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const sumberGame = join(akarRepo, "game");
const sumberTangkapan = join(akarRepo, "screenshots");
const tujuanGame = join(folderKeluar, "game");
const tujuanTangkapan = join(folderKeluar, "screenshots");

mkdirSync(folderKeluar, { recursive: true });
cpSync(sumberGame, tujuanGame, { recursive: true });
cpSync(sumberTangkapan, tujuanTangkapan, { recursive: true });

// Batas-batas gerbang penilaian untuk dossier permainan ini.
const batasDossier = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// Dossier dibangun dari folder keluaran yang baru saja diisi,
// sama seperti yang akan diperiksa penilai.
const hasilDossier: unknown = await buildDossier(folderKeluar, batasDossier);

let isiDossier: string | Uint8Array;
if (typeof hasilDossier === "string" || hasilDossier instanceof Uint8Array) {
  isiDossier = hasilDossier;
} else {
  isiDossier = JSON.stringify(hasilDossier);
}

writeFileSync(join(folderKeluar, "dossier.json"), isiDossier);
