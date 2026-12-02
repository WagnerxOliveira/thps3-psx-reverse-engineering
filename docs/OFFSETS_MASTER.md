# Mapa Mestre de Offsets — THPS3 PS1 (`SLUS-01419`)

Índice unificado com **353 offsets binários verificados** abrangendo disco ISO9660/XA, `CD.WAD`, `SLUS_014.19`, fases 3D, skatistas, áudios XA, vídeos STR e todos os 237 Gaps.
Versão completa em máquina: [`data/offsets_master.json`](../data/offsets_master.json).

| Categoria | Arquivo Fonte | LBA | Offset Arquivo | RAM PS1 | Tamanho | Nome | Exemplo Decodificado |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `engine` | `SLUS-01419.img` | 23 | `0x0000D350` | `0x80010000` | 866,304 | ISO9660/XA Disc File: SLUS_014.19 | PS-X EXE........ |
| `engine` | `SLUS-01419.img` | 446 | `0x001001A0` | — | 20,056 | ISO9660/XA Disc File: CD.HED | 1.}.....8....H.& |
| `engine` | `SLUS-01419.img` | 456 | `0x00105D80` | — | 40,675,328 | ISO9660/XA Disc File: CD.WAD | BM8.......6...(. |
| `engine` | `SLUS-01419.img` | 20317 | `0x02D92670` | — | 66 | ISO9660/XA Disc File: SYSTEM.CNF | BOOT = cdrom:\SL |
| `video` | `SLUS-01419.img` | 20318 | `0x02D92FA0` | — | 31,477,760 | ISO9660/XA Disc File: INTRO.STR | `............;.. |
| `video` | `SLUS-01419.img` | 35688 | `0x0500CB80` | — | 3,276,800 | ISO9660/XA Disc File: ACTIV.STR | `............... |
| `video` | `SLUS-01419.img` | 37288 | `0x053A3780` | — | 6,193,152 | ISO9660/XA Disc File: LOGO.STR | `............... |
| `video` | `SLUS-01419.img` | 40312 | `0x05A6BE80` | — | 1,703,936 | ISO9660/XA Disc File: SHABA.STR | `............... |
| `audio` | `SLUS-01419.img` | 41144 | `0x05C49A80` | — | 264,110,080 | ISO9660/XA Disc File: COMPILED.XA | +**)+**)*)***)** |
| `video` | `SLUS-01419.img` | 170105 | `0x17D8D7B0` | — | 15,695,872 | ISO9660/XA Disc File: X/HAWK.STR | `............... |
| `video` | `SLUS-01419.img` | 177769 | `0x18EBE4B0` | — | 14,155,776 | ISO9660/XA Disc File: X/BAILS02.STR | `............... |
| `video` | `SLUS-01419.img` | 184681 | `0x19E3F4B0` | — | 15,990,784 | ISO9660/XA Disc File: X/BAM.STR | `...........t... |
| `video` | `SLUS-01419.img` | 192489 | `0x1AFC2CB0` | — | 15,843,328 | ISO9660/XA Disc File: X/CABALLER.STR | `............... |
| `video` | `SLUS-01419.img` | 200225 | `0x1C11CF30` | — | 15,990,784 | ISO9660/XA Disc File: X/CAMPBELL.STR | `............... |
| `video` | `SLUS-01419.img` | 208033 | `0x1D2A0730` | — | 15,990,784 | ISO9660/XA Disc File: X/GLIFBERG.STR | `............... |
| `video` | `SLUS-01419.img` | 215841 | `0x1E423F30` | — | 13,844,480 | ISO9660/XA Disc File: X/BAILS01.STR | `............... |
| `video` | `SLUS-01419.img` | 222601 | `0x1F34DAB0` | — | 15,695,872 | ISO9660/XA Disc File: X/KOSTON.STR | `............... |
| `video` | `SLUS-01419.img` | 230265 | `0x2047E7B0` | — | 15,990,784 | ISO9660/XA Disc File: X/LASEK.STR | `...........T... |
| `video` | `SLUS-01419.img` | 238073 | `0x21601FB0` | — | 15,695,872 | ISO9660/XA Disc File: X/MULLEN.STR | `............... |
| `video` | `SLUS-01419.img` | 245737 | `0x22732CB0` | — | 15,990,784 | ISO9660/XA Disc File: X/MUSKA.STR | `............... |
| `video` | `SLUS-01419.img` | 253545 | `0x238B64B0` | — | 15,695,872 | ISO9660/XA Disc File: X/REYNOLDS.STR | `............... |
| `video` | `SLUS-01419.img` | 261209 | `0x249E71B0` | — | 15,695,872 | ISO9660/XA Disc File: X/ROWLEY.STR | `............... |
| `video` | `SLUS-01419.img` | 268873 | `0x25B17EB0` | — | 15,843,328 | ISO9660/XA Disc File: X/STEAMER.STR | `............... |
| `video` | `SLUS-01419.img` | 276609 | `0x26C72130` | — | 15,695,872 | ISO9660/XA Disc File: X/THOMAS.STR | `...........@... |
| `audio` | `SLUS-01419.img` | 284273 | `0x27DA2E30` | — | 32,281,244 | ISO9660/XA Disc File: THPS.WAV | RIFF....WAVEfmt  |
| `level` | `CD.WAD/aafoun.psx` | 15732 | `0x1DD6000` | — | 391,696 | Level 3D Geometry: Foundry (aafoun.psx) | 650 objs, 11546 tris, 219.97m x 559.19m |
| `level` | `CD.WAD/aala.psx` | 15061 | `0x1C86800` | — | 420,012 | Level 3D Geometry: Los Angeles (aala.psx) | 573 objs, 11176 tris, 550.87m x 497.74m |
| `level` | `CD.WAD/aario.psx` | 17463 | `0x2137800` | — | 389,396 | Level 3D Geometry: Rio De Janeiro (aario.psx) | 666 objs, 10268 tris, 588.32m x 779.58m |
| `level` | `CD.WAD/aaburb.psx` | 13386 | `0x1941000` | — | 416,044 | Level 3D Geometry: Suburbia (aaburb.psx) | 478 objs, 11252 tris, 1265.13m x 1417.32m |
| `level` | `CD.WAD/aaair.psx` | 14466 | `0x1B5D000` | — | 413,036 | Level 3D Geometry: Airport (aaair.psx) | 624 objs, 11857 tris, 637.13m x 1128.77m |
| `level` | `CD.WAD/aaskil.psx` | 16881 | `0x2014800` | — | 395,484 | Level 3D Geometry: Skater Island (aaskil.psx) | 554 objs, 11280 tris, 850.93m x 558.09m |
| `level` | `CD.WAD/aacana.psx` | 13992 | `0x1A70000` | — | 389,412 | Level 3D Geometry: Canada (aacana.psx) | 516 objs, 10500 tris, 657.53m x 708.43m |
| `level` | `CD.WAD/aajap.psx` | 16304 | `0x1EF4000` | — | 398,224 | Level 3D Geometry: Tokyo (aajap.psx) | 762 objs, 9575 tris, 277.39m x 568.87m |
| `level` | `CD.WAD/aadnhl.psx` | 12837 | `0x182E800` | — | 400,072 | Level 3D Geometry: Downhill (aadnhl.psx) | 674 objs, 11032 tris, 407.33m x 1738.49m |
| `level` | `CD.WAD/skny.psx` | 17786 | `0x21D9000` | — | 421,484 | Level 3D Geometry: New York (Hidden/Bonus) (skny.psx) | 1218 objs, 9739 tris, 629.18m x 1158.28m |
| `level` | `CD.WAD/skhan.psx` | 1172 | `0x0166000` | — | 213,772 | Level 3D Geometry: Skateshop / Hangar (Frontend) (skhan.psx) | 470 objs, 5254 tris, 478.02m x 312.19m |
| `level` | `CD.WAD/sked1.psx` | 18377 | `0x2300800` | — | 202,720 | Level 3D Geometry: Create-A-Park Theme 1 (sked1.psx) | 151 objs, 7260 tris, 402.72m x 322.14m |
| `level` | `CD.WAD/sked2.psx` | 18648 | `0x2388000` | — | 202,576 | Level 3D Geometry: Create-A-Park Theme 2 (sked2.psx) | 151 objs, 7260 tris, 402.72m x 322.14m |
| `level` | `CD.WAD/sked3.psx` | 18950 | `0x241F000` | — | 202,600 | Level 3D Geometry: Create-A-Park Theme 3 (sked3.psx) | 151 objs, 7260 tris, 402.72m x 322.14m |
| `level` | `CD.WAD/sked4.psx` | 19246 | `0x24B3000` | — | 202,628 | Level 3D Geometry: Create-A-Park Theme 4 (sked4.psx) | 151 objs, 7260 tris, 402.72m x 322.14m |
| `skater` | `SLUS_014.19` | 359 | `0x0A829C` | `0x800B7A9C` | 340 | Skater Struct & Stats: Tony Hawk | Vert / Goofy / Stats=[7, 5, 2, 6, 8, 5, 3, 3, 6, 5] |
| `skater` | `SLUS_014.19` | 359 | `0x0A83F0` | `0x800B7BF0` | 340 | Skater Struct & Stats: Steve Caballero | All-Around / Goofy / Stats=[6, 5, 5, 6, 3, 5, 5, 6, 5, 4] |
| `skater` | `SLUS_014.19` | 359 | `0x0A8544` | `0x800B7D44` | 340 | Skater Struct & Stats: Kareem Campbell | Street / Regular / Stats=[7, 2, 6, 5, 8, 4, 5, 6, 2, 5] |
| `skater` | `SLUS_014.19` | 359 | `0x0A8698` | `0x800B7E98` | 340 | Skater Struct & Stats: Rune Glifberg | Vert / Regular / Stats=[7, 7, 5, 6, 5, 3, 4, 4, 6, 3] |
| `skater` | `SLUS_014.19` | 359 | `0x0A87EC` | `0x800B7FEC` | 340 | Skater Struct & Stats: Eric Koston | Street / Goofy / Stats=[4, 3, 7, 5, 4, 4, 7, 7, 3, 6] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8940` | `0x800B8140` | 340 | Skater Struct & Stats: Bucky Lasek | Vert / Regular / Stats=[7, 7, 3, 6, 7, 3, 5, 3, 7, 2] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8A94` | `0x800B8294` | 340 | Skater Struct & Stats: Rodney Mullen | Street / Regular / Stats=[2, 2, 6, 5, 8, 2, 8, 7, 2, 8] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8BE8` | `0x800B83E8` | 340 | Skater Struct & Stats: Chad Muska | Street / Regular / Stats=[4, 3, 8, 6, 4, 7, 5, 8, 3, 2] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8D3C` | `0x800B853C` | 340 | Skater Struct & Stats: Andrew Reynolds | Street / Regular / Stats=[4, 2, 8, 4, 5, 7, 5, 8, 4, 3] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8E90` | `0x800B8690` | 340 | Skater Struct & Stats: Geoff Rowley | Street / Regular / Stats=[6, 2, 6, 4, 5, 5, 4, 8, 7, 3] |
| `skater` | `SLUS_014.19` | 360 | `0x0A8FE4` | `0x800B87E4` | 340 | Skater Struct & Stats: Elissa Steamer | Street / Regular / Stats=[6, 4, 5, 5, 5, 4, 5, 6, 5, 5] |
| `skater` | `SLUS_014.19` | 361 | `0x0A9138` | `0x800B8938` | 340 | Skater Struct & Stats: Jamie Thomas | Street / Regular / Stats=[4, 3, 7, 6, 4, 8, 4, 7, 4, 3] |
| `skater` | `SLUS_014.19` | 361 | `0x0A928C` | `0x800B8A8C` | 340 | Skater Struct & Stats: Bam Margera | Street / Goofy / Stats=[4, 3, 7, 6, 4, 8, 4, 7, 4, 3] |
| `skater` | `SLUS_014.19` | 361 | `0x0A93E0` | `0x800B8BE0` | 340 | Skater Struct & Stats: Custom Skater 1 | Street / Regular / Stats=[5, 4, 5, 5, 4, 4, 4, 5, 4, 5] |
| `skater` | `SLUS_014.19` | 361 | `0x0A9534` | `0x800B8D34` | 340 | Skater Struct & Stats: Custom Skater 2 | Street / Regular / Stats=[5, 4, 5, 5, 4, 4, 4, 5, 4, 5] |
| `skater` | `SLUS_014.19` | 361 | `0x0A9688` | `0x800B8E88` | 340 | Skater Struct & Stats: Custom Skater 3 | Street / Regular / Stats=[5, 4, 5, 5, 4, 4, 4, 5, 4, 5] |
| `skater` | `SLUS_014.19` | 361 | `0x0A97DC` | `0x800B8FDC` | 340 | Skater Struct & Stats: Officer Dick | Street / Regular / Stats=[6, 6, 5, 7, 5, 4, 5, 4, 4, 4] |
| `skater` | `SLUS_014.19` | 362 | `0x0A9930` | `0x800B9130` | 340 | Skater Struct & Stats: Wolverine | Street / Regular / Stats=[5, 5, 4, 5, 4, 4, 4, 6, 6, 7] |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 18,385,964 | XA Stream: Foundry — Ambient Background | 121.6s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 33,441,452 | XA Stream: Los Angeles — Ambient Background | 221.17s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 22,772,780 | XA Stream: Rio De Janeiro — Ambient Background | 150.61s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 34,086,572 | XA Stream: Suburbia — Ambient Background | 225.44s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 18,482,732 | XA Stream: Airport — Ambient Background | 122.24s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 9,072,044 | XA Stream: Skater Island — Ambient Background (Quiet) | 60s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 29,635,244 | XA Stream: Canada — Ambient Background | 196s (ambience) |
| `audio` | `COMPILED.XA` | 41144 | `0x00000000` | — | 35,981,612 | XA Stream: Tokyo — Ambient Background | 237.97s (ambience) |
| `audio` | `COMPILED.XA` | 76840 | `0x05011500` | — | 22,772,780 | XA Stream: Downhill — Ambient Background | 150.61s (ambience) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 19,789,100 | XA Stream: Soundtrack Track #01 (Slot 16) | 130.88s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 29,409,452 | XA Stream: Soundtrack Track #02 (Slot 17) | 194.51s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 34,288,172 | XA Stream: Soundtrack Track #03 (Slot 18) | 226.77s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 28,393,388 | XA Stream: Soundtrack Track #04 (Slot 19) | 187.79s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 37,158,956 | XA Stream: Soundtrack Track #05 (Slot 20) | 245.76s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 26,611,244 | XA Stream: Soundtrack Track #06 (Slot 21) | 176s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 27,570,860 | XA Stream: Soundtrack Track #07 (Slot 22) | 182.35s (soundtrack) |
| `audio` | `COMPILED.XA` | 99432 | `0x082BE100` | — | 35,731,628 | XA Stream: Soundtrack Track #08 (Slot 23) | 236.32s (soundtrack) |
| `audio` | `COMPILED.XA` | 136296 | `0x0D56E100` | — | 34,078,508 | XA Stream: Soundtrack Track #09 (Slot 24) | 225.39s (soundtrack) |
| `audio` | `COMPILED.XA` | 136296 | `0x0D56E100` | — | 21,659,948 | XA Stream: Soundtrack Track #10 (Slot 25) | 143.25s (soundtrack) |
| `audio` | `COMPILED.XA` | 136296 | `0x0D56E100` | — | 24,933,932 | XA Stream: Soundtrack Track #11 (Slot 26) | 164.91s (soundtrack) |
| `audio` | `COMPILED.XA` | 136296 | `0x0D56E100` | — | 26,683,820 | XA Stream: Soundtrack Track #12 (Slot 27) | 176.48s (soundtrack) |
| `engine` | `SLUS_014.19` | 24 | `0x000800` | `0x80010000` | 864,256 | SLUS_014.19 Main Executable Load Range (.text + .rodata + .data) | SLUS_014.19 |
| `engine` | `SLUS_014.19` | 321 | `0x09500C` | `0x800A480C` | 164 | Entry Point _start (PC0) — BSS Zeroing, Heap & $gp Init | SLUS_014.19 (.text) |
| `engine` | `SLUS_014.19` | 115 | `0x02E6C4` | `0x8003DEC4` | 572 | Engine main() Entry Function | SLUS_014.19 (.text) |
| `engine` | `SLUS_014.19` | 413 | `0x0C34D0` | `0x800D2CD0` | 33,584 | MIPS Global Pointer ($gp) Anchor | SLUS_014.19 (.sdata/.sbss) |
| `engine` | `SYSTEM.CNF` | 0 | `0x000000` | `0x801FFF00` | 256 | Initial Stack Pointer ($sp) Top of 2 MiB RAM | Stack |
| `engine` | `SLUS_014.19` | 161 | `0x045344` | `0x80054B44` | 136 | FileIO_HashFilename (Shaba Left-Rotate CRC32 0xEDB88320) | FileIO (.text) |
| `engine` | `SLUS_014.19` | 161 | `0x0453CC` | `0x80054BCC` | 108 | FileIO_LoadFromWad(filename, allocFlags) | FileIO (.text) |
| `engine` | `SLUS_014.19` | 161 | `0x0454F4` | `0x80054CF4` | 432 | FileIO_FindInHed(filename) | FileIO (.text) |
| `engine` | `SLUS_014.19` | 32 | `0x004B2C` | `0x8001432C` | 188 | Tricks_LoadBin() — Parses tricks.bin 7-Section Header | Gameplay (.text) |
| `engine` | `SLUS_014.19` | 106 | `0x029D40` | `0x80039540` | 124 | XA_InitCompiledStream() — Opens \COMPILED.XA;1 | Audio (.text) |
| `engine` | `SLUS_014.19` | 106 | `0x029E5C` | `0x8003965C` | 440 | XA_PlayTrack(group, channel) | Audio (.text) |
| `engine` | `SLUS_014.19` | 107 | `0x02A044` | `0x80039844` | 244 | XA_SelectNextTrack(delta) — Music vs Level Ambience Switch | Audio (.text) |
| `engine` | `SLUS_014.19` | 359 | `0x0A829C` | `0x800B7A9C` | 6,120 | Master Skater Roster Table (18 x 340-byte structs) | Data Tables (.data) |
| `engine` | `SLUS_014.19` | 362 | `0x0A9C04` | `0x800B9404` | 3,720 | Master Level Configuration Table (10 x 372-byte structs) | Data Tables (.data) |
| `engine` | `SLUS_014.19` | 366 | `0x0ABC78` | `0x800BB478` | 128 | COMPILED.XA Track Sector-Chunk Length Matrix (4 groups x 8 channels) | Audio Tables (.data) |
| `engine` | `SLUS_014.19` | 370 | `0x0AD90C` | `0x800BD10C` | 3,192 | Master Gap Checklist Table (237 Gaps + 29 Category Separators, 12B/entry) | Data Tables (.data) |
| `engine` | `SLUS_014.19` | 411 | `0x0C2154` | `0x800D1954` | 4 | g_HeapBaseAddress | Global State |
| `engine` | `SLUS_014.19` | 411 | `0x0C2158` | `0x800D1958` | 4 | g_HeapTotalBytes | Global State |
| `engine` | `SLUS_014.19` | 418 | `0x0C5E64` | `0x800D5664` | 4 | g_MusicEnabled (0 = Level Ambience Only, 1 = Licensed Soundtrack) | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A28` | `0x800D6228` | 16 | g_XaGroupStartChunks ([0, 4462, 7286, 11894]) | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A38` | `0x800D6238` | 4 | g_CompiledXaBaseLba (Runtime = 41144) | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A50` | `0x800D6250` | 4 | g_XaCurrentGroup (0..3) | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A54` | `0x800D6254` | 4 | g_XaCurrentChannel (0..7) | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A7C` | `0x800D627C` | 4 | g_XaCurrentSectorLba | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6A78` | `0x800D6278` | 4 | g_XaEndSectorLba | Global State (Audio) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6B58` | `0x800D6358` | 4 | g_TricksBinHeapPtr | Global State (Gameplay) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6B60` | `0x800D6360` | 4 | g_CurrentLevelIndex (0=Foundry .. 8=Downhill, 9=Custom Park) | Global State (Gameplay) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DA4` | `0x800D65A4` | 4 | g_TricksSkaterOffsetsPtr (tricks.bin + 0x00AC) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DA8` | `0x800D65A8` | 4 | g_TricksAirMapPtr (tricks.bin + 0x2EC0) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DAC` | `0x800D65AC` | 4 | g_TricksGrindScriptsPtr (tricks.bin + 0x6BCC) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DB0` | `0x800D65B0` | 4 | g_TricksSpecialBufferPtr (tricks.bin + 0x7B04) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DB4` | `0x800D65B4` | 4 | g_TricksFlagsTablePtr (tricks.bin + 0x7F04) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DB8` | `0x800D65B8` | 4 | g_TricksSelectablePoolPtr (tricks.bin + 0x1926) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 420 | `0x0C6DBC` | `0x800D65BC` | 4 | g_TricksDefaultSlot0Ptr (tricks.bin + 0x00D0) | Global State (Tricks) |
| `engine` | `SLUS_014.19` | 422 | `0x0C7C30` | `0x800D7430` | 4 | g_CdHedHeapBufferPtr | Global State (FileIO) |
| `engine` | `SLUS_014.19` | 422 | `0x0C7C74` | `0x800D7474` | 4 | g_LastLoadedWadFileSize | Global State (FileIO) |
| `engine` | `SLUS_014.19` | 423 | `0x0C825C` | `0x800D7A5C` | 4 | g_CurrentGameModeOrSkaterSlot | Global State (Gameplay) |
| `gap` | `SLUS_014.19` | 370 | `0x0AD918` | `0x800BD118` | 12 | Gap [Los Angeles]: Flyin High! (250 pts) | id=1000, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD924` | `0x800BD124` | 12 | Gap [Los Angeles]: carwash (250 pts) | id=1001, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD930` | `0x800BD130` | 12 | Gap [Los Angeles]: Wrath of God! (500 pts) | id=1002, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD93C` | `0x800BD13C` | 12 | Gap [Los Angeles]: G Rated (1000 pts) | id=1003, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD948` | `0x800BD148` | 12 | Gap [Los Angeles]: Grass Jump (100 pts) | id=1004, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD954` | `0x800BD154` | 12 | Gap [Los Angeles]: Satisfying (200 pts) | id=1005, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD960` | `0x800BD160` | 12 | Gap [Los Angeles]: Cleared It! (200 pts) | id=1006, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD96C` | `0x800BD16C` | 12 | Gap [Los Angeles]: Tight Fit (200 pts) | id=1007, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD978` | `0x800BD178` | 12 | Gap [Los Angeles]: No Look Transfer (200 pts) | id=1008, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0AD990` | `0x800BD190` | 12 | Gap [Los Angeles]: Hops (250 pts) | id=1038, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD99C` | `0x800BD19C` | 12 | Gap [Los Angeles]: It Begins (250 pts) | id=1039, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9A8` | `0x800BD1A8` | 12 | Gap [Los Angeles]: Arise! (250 pts) | id=1040, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9B4` | `0x800BD1B4` | 12 | Gap [Los Angeles]: Large (250 pts) | id=1041, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9C0` | `0x800BD1C0` | 12 | Gap [Los Angeles]: Be Humble (250 pts) | id=1042, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9CC` | `0x800BD1CC` | 12 | Gap [Los Angeles]: Elevator Grind!! (250 pts) | id=1043, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9D8` | `0x800BD1D8` | 12 | Gap [Los Angeles]: Dubba Jump (250 pts) | id=1044, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9E4` | `0x800BD1E4` | 12 | Gap [Los Angeles]: Epic Jump (250 pts) | id=1045, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9F0` | `0x800BD1F0` | 12 | Gap [Los Angeles]: Nice Start (250 pts) | id=1046, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0AD9FC` | `0x800BD1FC` | 12 | Gap [Los Angeles]: Good Thinking (250 pts) | id=1047, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA08` | `0x800BD208` | 12 | Gap [Los Angeles]: Two Ways (250 pts) | id=1048, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA14` | `0x800BD214` | 12 | Gap [Los Angeles]: One Giant Leap (250 pts) | id=1049, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA20` | `0x800BD220` | 12 | Gap [Los Angeles]: Around And Down (250 pts) | id=1050, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA2C` | `0x800BD22C` | 12 | Gap [Los Angeles]: Grinding Down The Highway (1000 pts) | id=1051, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA38` | `0x800BD238` | 12 | Gap [Los Angeles]: Moving Up! (1000 pts) | id=1052, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA50` | `0x800BD250` | 12 | Gap [Los Angeles]: Get Up There! (500 pts) | id=1075, pts=500, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA68` | `0x800BD268` | 12 | Gap [Rio De Janeiro]: UP AND OVER (250 pts) | id=2400, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA74` | `0x800BD274` | 12 | Gap [Rio De Janeiro]: HYPER MONKEY (250 pts) | id=2401, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA80` | `0x800BD280` | 12 | Gap [Rio De Janeiro]: UNBELIEVABLE (250 pts) | id=2402, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA8C` | `0x800BD28C` | 12 | Gap [Rio De Janeiro]: OVERTIME (250 pts) | id=2403, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADA98` | `0x800BD298` | 12 | Gap [Rio De Janeiro]: TRIPLETIME (200 pts) | id=2405, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAA4` | `0x800BD2A4` | 12 | Gap [Rio De Janeiro]: LOOK ALIVE OUT THERE (250 pts) | id=2406, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAB0` | `0x800BD2B0` | 12 | Gap [Rio De Janeiro]: GOLDEN TIME (250 pts) | id=2407, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADABC` | `0x800BD2BC` | 12 | Gap [Rio De Janeiro]: IT IS NO DREAM (250 pts) | id=2408, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAC8` | `0x800BD2C8` | 12 | Gap [Rio De Janeiro]: TAKE THE FALL (500 pts) | id=2409, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAD4` | `0x800BD2D4` | 12 | Gap [Rio De Janeiro]: THE NOD (250 pts) | id=2410, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAEC` | `0x800BD2EC` | 12 | Gap [Rio De Janeiro]: LIKE NINJA (1000 pts) | id=2438, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADAF8` | `0x800BD2F8` | 12 | Gap [Rio De Janeiro]: LIKE A BUNNY (250 pts) | id=2439, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB04` | `0x800BD304` | 12 | Gap [Rio De Janeiro]: SALTY JERKY (250 pts) | id=2440, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB10` | `0x800BD310` | 12 | Gap [Rio De Janeiro]: OVER THE HUMPS (250 pts) | id=2441, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB1C` | `0x800BD31C` | 12 | Gap [Rio De Janeiro]: ROUND THE BEND (250 pts) | id=2442, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB28` | `0x800BD328` | 12 | Gap [Rio De Janeiro]: THE SKINNY (250 pts) | id=2443, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB34` | `0x800BD334` | 12 | Gap [Rio De Janeiro]: WORKING MONKEY (250 pts) | id=2444, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB40` | `0x800BD340` | 12 | Gap [Rio De Janeiro]: J-PO (250 pts) | id=2445, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB4C` | `0x800BD34C` | 12 | Gap [Rio De Janeiro]: CRACK SHOT (250 pts) | id=2446, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB58` | `0x800BD358` | 12 | Gap [Rio De Janeiro]: PITHY (250 pts) | id=2447, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB64` | `0x800BD364` | 12 | Gap [Rio De Janeiro]: PRODUCE THE POINTS (250 pts) | id=2448, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB70` | `0x800BD370` | 12 | Gap [Rio De Janeiro]: LEDGENDARY (250 pts) | id=2449, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB7C` | `0x800BD37C` | 12 | Gap [Rio De Janeiro]: WALL CRAWLER (250 pts) | id=2451, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB88` | `0x800BD388` | 12 | Gap [Rio De Janeiro]: MIND BENDER (250 pts) | id=2452, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADB94` | `0x800BD394` | 12 | Gap [Rio De Janeiro]: THE FEAR (250 pts) | id=2453, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBA0` | `0x800BD3A0` | 12 | Gap [Rio De Janeiro]: NEED A GAP (250 pts) | id=2454, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBAC` | `0x800BD3AC` | 12 | Gap [Rio De Janeiro]: JIMKATA! (250 pts) | id=2455, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBB8` | `0x800BD3B8` | 12 | Gap [Rio De Janeiro]: PEEPING TOM (250 pts) | id=2456, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBC4` | `0x800BD3C4` | 12 | Gap [Rio De Janeiro]: FAST LIKE SQUIRREL (250 pts) | id=2458, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBDC` | `0x800BD3DC` | 12 | Gap [Canada]: Kicker 2 Kicker (250 pts) | id=2000, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBE8` | `0x800BD3E8` | 12 | Gap [Canada]: Over the Pool (500 pts) | id=2001, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADBF4` | `0x800BD3F4` | 12 | Gap [Canada]: Billboard Gap (500 pts) | id=2002, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC00` | `0x800BD400` | 12 | Gap [Canada]: Quarterpipe Transfer (250 pts) | id=2004, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC0C` | `0x800BD40C` | 12 | Gap [Canada]: Roof 2 Roof (500 pts) | id=2005, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC18` | `0x800BD418` | 12 | Gap [Canada]: Over the Quarter (250 pts) | id=2006, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC24` | `0x800BD424` | 12 | Gap [Canada]: Over the Rails (1000 pts) | id=2007, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC30` | `0x800BD430` | 12 | Gap [Canada]: Parking Lot Rail Gap (250 pts) | id=2008, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC48` | `0x800BD448` | 12 | Gap [Canada]: Hell YEA! (1000 pts) | id=2038, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC54` | `0x800BD454` | 12 | Gap [Canada]: Crazy Fool (1000 pts) | id=2039, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC60` | `0x800BD460` | 12 | Gap [Canada]: The Tree (1000 pts) | id=2040, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC6C` | `0x800BD46C` | 12 | Gap [Canada]: BIG Grind Gap (500 pts) | id=2041, pts=500, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADC78` | `0x800BD478` | 12 | Gap [Canada]: Short Hop (2000 pts) | id=2042, pts=2000, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCB4` | `0x800BD4B4` | 12 | Gap [Suburbia]: ICE THE ICE CREAM MAN (250 pts) | id=2100, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCC0` | `0x800BD4C0` | 12 | Gap [Suburbia]: REAR ENTRY (500 pts) | id=2101, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCCC` | `0x800BD4CC` | 12 | Gap [Suburbia]: BACKYARD BUMP (100 pts) | id=2102, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCD8` | `0x800BD4D8` | 12 | Gap [Suburbia]: TRAILERPARK TRANSFER (100 pts) | id=2103, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCE4` | `0x800BD4E4` | 12 | Gap [Suburbia]: TRAILERPARK TRANSFER (1000 pts) | id=2104, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCF0` | `0x800BD4F0` | 12 | Gap [Suburbia]: TRAILERPARK TRANSFER (200 pts) | id=2105, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADCFC` | `0x800BD4FC` | 12 | Gap [Suburbia]: LINE LEAP (250 pts) | id=2106, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD08` | `0x800BD508` | 12 | Gap [Suburbia]: HICK HOP (250 pts) | id=2107, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD14` | `0x800BD514` | 12 | Gap [Suburbia]: PERFECTING YOUR SKILLS (250 pts) | id=2108, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD20` | `0x800BD520` | 12 | Gap [Suburbia]: 10 STAIR SET (250 pts) | id=2109, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD2C` | `0x800BD52C` | 12 | Gap [Suburbia]: OMFG!!! (250 pts) | id=2110, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD38` | `0x800BD538` | 12 | Gap [Suburbia]: OVER THE GREEN GAP (250 pts) | id=2111, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD44` | `0x800BD544` | 12 | Gap [Suburbia]: TRAILER TRASH (500 pts) | id=2112, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD50` | `0x800BD550` | 12 | Gap [Suburbia]: THE WEATHERVANE (150 pts) | id=2114, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD5C` | `0x800BD55C` | 12 | Gap [Suburbia]: BART'S GAP (150 pts) | id=2115, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD68` | `0x800BD568` | 12 | Gap [Suburbia]: ZEN MIND (150 pts) | id=2116, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD74` | `0x800BD574` | 12 | Gap [Suburbia]: INTO THE BOWL (150 pts) | id=2117, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD8C` | `0x800BD58C` | 12 | Gap [Suburbia]: ROOF SLIDE (250 pts) | id=2138, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADD98` | `0x800BD598` | 12 | Gap [Suburbia]: GRIND THE LINE (250 pts) | id=2139, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDA4` | `0x800BD5A4` | 12 | Gap [Suburbia]: GRIND THE LINE (250 pts) | id=2140, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDB0` | `0x800BD5B0` | 12 | Gap [Suburbia]: WELCOME TO SUBURBIA (250 pts) | id=2141, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDBC` | `0x800BD5BC` | 12 | Gap [Suburbia]: ALEX LIKES GRINDING (250 pts) | id=2142, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDD4` | `0x800BD5D4` | 12 | Gap [Skater Island]: Decked Out (250 pts) | id=2200, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDE0` | `0x800BD5E0` | 12 | Gap [Skater Island]: Channel Gap (500 pts) | id=2201, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDEC` | `0x800BD5EC` | 12 | Gap [Skater Island]: Big Mouth (100 pts) | id=2202, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADDF8` | `0x800BD5F8` | 12 | Gap [Skater Island]: Over and Out (100 pts) | id=2203, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE04` | `0x800BD604` | 12 | Gap [Skater Island]: Island Hop (1000 pts) | id=2204, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE10` | `0x800BD610` | 12 | Gap [Skater Island]: Hip To Hip (200 pts) | id=2205, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE1C` | `0x800BD61C` | 12 | Gap [Skater Island]: Doorway Damage (250 pts) | id=2206, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE28` | `0x800BD628` | 12 | Gap [Skater Island]: Roof To Roof Drop (250 pts) | id=2207, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE34` | `0x800BD634` | 12 | Gap [Skater Island]: Big Air (250 pts) | id=2208, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE40` | `0x800BD640` | 12 | Gap [Skater Island]: Easyway (250 pts) | id=2209, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE4C` | `0x800BD64C` | 12 | Gap [Skater Island]: Mix It Up (250 pts) | id=2210, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE58` | `0x800BD658` | 12 | Gap [Skater Island]: Corner Plunge (250 pts) | id=2211, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE64` | `0x800BD664` | 12 | Gap [Skater Island]: Giant Transfer (500 pts) | id=2212, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE70` | `0x800BD670` | 12 | Gap [Skater Island]: Micro Gap (150 pts) | id=2214, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE7C` | `0x800BD67C` | 12 | Gap [Skater Island]: Platform Air (150 pts) | id=2216, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE88` | `0x800BD688` | 12 | Gap [Skater Island]: Over The Rail (100 pts) | id=2217, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADE94` | `0x800BD694` | 12 | Gap [Skater Island]: Watch Yer Head (100 pts) | id=2218, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEA0` | `0x800BD6A0` | 12 | Gap [Skater Island]: Above The Bar (250 pts) | id=2219, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEAC` | `0x800BD6AC` | 12 | Gap [Skater Island]: Pyramid Scam (500 pts) | id=2220, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEB8` | `0x800BD6B8` | 12 | Gap [Skater Island]: No View (250 pts) | id=2221, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEC4` | `0x800BD6C4` | 12 | Gap [Skater Island]: Come Down (1000 pts) | id=2222, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADED0` | `0x800BD6D0` | 12 | Gap [Skater Island]: TheNextLevel (250 pts) | id=2223, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEDC` | `0x800BD6DC` | 12 | Gap [Skater Island]: BigDipper (500 pts) | id=2224, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADEF4` | `0x800BD6F4` | 12 | Gap [Skater Island]: Bench Hoppin (250 pts) | id=2238, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF00` | `0x800BD700` | 12 | Gap [Skater Island]: Bleacher Bash (250 pts) | id=2239, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF0C` | `0x800BD70C` | 12 | Gap [Skater Island]: Eagle Eye (250 pts) | id=2240, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF18` | `0x800BD718` | 12 | Gap [Skater Island]: Cola Fix (250 pts) | id=2241, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF24` | `0x800BD724` | 12 | Gap [Skater Island]: Wall Rail (250 pts) | id=2243, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF30` | `0x800BD730` | 12 | Gap [Skater Island]: NiceWoodwork (250 pts) | id=2244, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF3C` | `0x800BD73C` | 12 | Gap [Skater Island]: Live To Skate (250 pts) | id=2245, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF48` | `0x800BD748` | 12 | Gap [Skater Island]: Skate To Live (250 pts) | id=2246, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF54` | `0x800BD754` | 12 | Gap [Skater Island]: Nice Connection (250 pts) | id=2247, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF60` | `0x800BD760` | 12 | Gap [Skater Island]: Overhang Slap (250 pts) | id=2248, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF6C` | `0x800BD76C` | 12 | Gap [Skater Island]: Destroy The Deep End (250 pts) | id=2249, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF78` | `0x800BD778` | 12 | Gap [Skater Island]: Sick Style (250 pts) | id=2250, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF90` | `0x800BD790` | 12 | Gap [Airport]: Banana Gap (500 pts) | id=2301, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADF9C` | `0x800BD79C` | 12 | Gap [Airport]: Flight On Time (100 pts) | id=2302, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFA8` | `0x800BD7A8` | 12 | Gap [Airport]: Holy Pop (1000 pts) | id=2304, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFB4` | `0x800BD7B4` | 12 | Gap [Airport]: Mad Pop (200 pts) | id=2305, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFC0` | `0x800BD7C0` | 12 | Gap [Airport]: Block Hoppin (250 pts) | id=2306, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFCC` | `0x800BD7CC` | 12 | Gap [Airport]: Narrow Escape (250 pts) | id=2308, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFD8` | `0x800BD7D8` | 12 | Gap [Airport]: Secret Stash (250 pts) | id=2311, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFE4` | `0x800BD7E4` | 12 | Gap [Airport]: Toaster Pop (500 pts) | id=2312, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFF0` | `0x800BD7F0` | 12 | Gap [Airport]: Brace Yo Self (1000 pts) | id=2313, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 370 | `0x0ADFFC` | `0x800BD7FC` | 12 | Gap [Airport]: Bye Bye Knees (150 pts) | id=2314, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE008` | `0x800BD808` | 12 | Gap [Airport]: Over The Hump (150 pts) | id=2316, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE014` | `0x800BD814` | 12 | Gap [Airport]: Lost Luggage (100 pts) | id=2318, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE020` | `0x800BD820` | 12 | Gap [Airport]: No Refunds (250 pts) | id=2319, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE038` | `0x800BD838` | 12 | Gap [Airport]: Bump-N-Grind (250 pts) | id=2338, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE044` | `0x800BD844` | 12 | Gap [Airport]: Easy Grind (250 pts) | id=2339, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE050` | `0x800BD850` | 12 | Gap [Airport]: Monitor Stomp (250 pts) | id=2340, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE05C` | `0x800BD85C` | 12 | Gap [Airport]: Absolute Grind (250 pts) | id=2341, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE068` | `0x800BD868` | 12 | Gap [Airport]: Remain Calm (250 pts) | id=2342, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE074` | `0x800BD874` | 12 | Gap [Airport]: Don't Panic (250 pts) | id=2343, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE080` | `0x800BD880` | 12 | Gap [Airport]: Maintain (250 pts) | id=2344, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE08C` | `0x800BD88C` | 12 | Gap [Airport]: Progress (250 pts) | id=2345, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE098` | `0x800BD898` | 12 | Gap [Airport]: Commit (250 pts) | id=2346, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0A4` | `0x800BD8A4` | 12 | Gap [Airport]: Hey Get Down (250 pts) | id=2347, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0B0` | `0x800BD8B0` | 12 | Gap [Airport]: No Acro (250 pts) | id=2348, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0BC` | `0x800BD8BC` | 12 | Gap [Airport]: Freaky Flow (250 pts) | id=2349, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0C8` | `0x800BD8C8` | 12 | Gap [Airport]: Room Wrecka (250 pts) | id=2350, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0D4` | `0x800BD8D4` | 12 | Gap [Airport]: Good Control (250 pts) | id=2351, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0E0` | `0x800BD8E0` | 12 | Gap [Airport]: Skate Everything (250 pts) | id=2352, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0EC` | `0x800BD8EC` | 12 | Gap [Airport]: Plane Bash (250 pts) | id=2354, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE0F8` | `0x800BD8F8` | 12 | Gap [Airport]: Low End Theory (250 pts) | id=2355, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE110` | `0x800BD910` | 12 | Gap [Airport]: Nice Manny (1000 pts) | id=2362, pts=1000, cat=Manual |
| `gap` | `SLUS_014.19` | 371 | `0x0AE11C` | `0x800BD91C` | 12 | Gap [Airport]: Precision (500 pts) | id=2363, pts=500, cat=Manual |
| `gap` | `SLUS_014.19` | 371 | `0x0AE128` | `0x800BD928` | 12 | Gap [Airport]: On Point (1000 pts) | id=2364, pts=1000, cat=Manual |
| `gap` | `SLUS_014.19` | 371 | `0x0AE140` | `0x800BD940` | 12 | Gap [Foundry]: Over the Halfpipe (250 pts) | id=2500, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE14C` | `0x800BD94C` | 12 | Gap [Foundry]: Perfect Gap (500 pts) | id=2501, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE158` | `0x800BD958` | 12 | Gap [Foundry]: Second Story Air (100 pts) | id=2502, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE164` | `0x800BD964` | 12 | Gap [Foundry]: Channel Surfin (100 pts) | id=2503, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE170` | `0x800BD970` | 12 | Gap [Foundry]: Clear The Roller (1000 pts) | id=2504, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE17C` | `0x800BD97C` | 12 | Gap [Foundry]: Over The Flat (200 pts) | id=2505, pts=200, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE188` | `0x800BD988` | 12 | Gap [Foundry]: What are you doing here (1000 pts) | id=2506, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE194` | `0x800BD994` | 12 | Gap [Foundry]: Southside Air (250 pts) | id=2507, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1A0` | `0x800BD9A0` | 12 | Gap [Foundry]: Wedge Gap (250 pts) | id=2508, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1AC` | `0x800BD9AC` | 12 | Gap [Foundry]: Over the Hard way (500 pts) | id=2510, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1B8` | `0x800BD9B8` | 12 | Gap [Foundry]: Skillz Gap (750 pts) | id=2511, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1C4` | `0x800BD9C4` | 12 | Gap [Foundry]: Bubblin Brew (150 pts) | id=2514, pts=150, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1D0` | `0x800BD9D0` | 12 | Gap [Foundry]: High To Low (450 pts) | id=2515, pts=450, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1DC` | `0x800BD9DC` | 12 | Gap [Foundry]: Death Gap East (250 pts) | id=2516, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1E8` | `0x800BD9E8` | 12 | Gap [Foundry]: Death Gap West (100 pts) | id=2517, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE1F4` | `0x800BD9F4` | 12 | Gap [Foundry]: Gapman and Robin (500 pts) | id=2518, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE200` | `0x800BDA00` | 12 | Gap [Foundry]: Getting Higher (500 pts) | id=2519, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE218` | `0x800BDA18` | 12 | Gap [Foundry]: Knock The Bucket (250 pts) | id=2538, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE224` | `0x800BDA24` | 12 | Gap [Foundry]: Pipe-Hoppin' Grinder (250 pts) | id=2539, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE230` | `0x800BDA30` | 12 | Gap [Foundry]: Grind the Gap (250 pts) | id=2540, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE23C` | `0x800BDA3C` | 12 | Gap [Foundry]: Along the Handrail (250 pts) | id=2541, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE248` | `0x800BDA48` | 12 | Gap [Foundry]: Grind Away (250 pts) | id=2542, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE254` | `0x800BDA54` | 12 | Gap [Foundry]: Pipe Grind (250 pts) | id=2543, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE260` | `0x800BDA60` | 12 | Gap [Foundry]: High Ledge Grind (250 pts) | id=2544, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE26C` | `0x800BDA6C` | 12 | Gap [Foundry]: Board Burner (250 pts) | id=2545, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE278` | `0x800BDA78` | 12 | Gap [Foundry]: End To End (250 pts) | id=2546, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE284` | `0x800BDA84` | 12 | Gap [Foundry]: Going Forward (250 pts) | id=2547, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE290` | `0x800BDA90` | 12 | Gap [Foundry]: Comby Bear Style (415 pts) | id=2548, pts=415, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE29C` | `0x800BDA9C` | 12 | Gap [Foundry]: Phat Ledge (250 pts) | id=2549, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2A8` | `0x800BDAA8` | 12 | Gap [Foundry]: Workers Union (250 pts) | id=2550, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2B4` | `0x800BDAB4` | 12 | Gap [Foundry]: To the D-Tank (250 pts) | id=2551, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2C0` | `0x800BDAC0` | 12 | Gap [Foundry]: Go The Distance (250 pts) | id=2553, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2CC` | `0x800BDACC` | 12 | Gap [Foundry]: Catwalk Crawler (250 pts) | id=2554, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2D8` | `0x800BDAD8` | 12 | Gap [Foundry]: Triple Beam (250 pts) | id=2555, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2E4` | `0x800BDAE4` | 12 | Gap [Foundry]: Steppin' Up (350 pts) | id=2556, pts=350, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2F0` | `0x800BDAF0` | 12 | Gap [Foundry]: Tight-Pipe Grinder (250 pts) | id=2557, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE2FC` | `0x800BDAFC` | 12 | Gap [Foundry]: Eastside Rail Hoppin' (250 pts) | id=2558, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE308` | `0x800BDB08` | 12 | Gap [Foundry]: Westside Rail Hoppin' (250 pts) | id=2559, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE314` | `0x800BDB14` | 12 | Gap [Foundry]: Criss-Crossed (250 pts) | id=2560, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE320` | `0x800BDB20` | 12 | Gap [Foundry]: NICE (500 pts) | id=2561, pts=500, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE32C` | `0x800BDB2C` | 12 | Gap [Foundry]: Booya Gramma... Booya (5000 pts) | id=2562, pts=5000, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE338` | `0x800BDB38` | 12 | Gap [Foundry]: Gettin' Over (500 pts) | id=2563, pts=500, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE344` | `0x800BDB44` | 12 | Gap [Foundry]: The Proof is in the Gap (1000 pts) | id=2564, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE350` | `0x800BDB50` | 12 | Gap [Foundry]: Drop and Grind (1000 pts) | id=2565, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE35C` | `0x800BDB5C` | 12 | Gap [Foundry]: Tight! (1000 pts) | id=2566, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE368` | `0x800BDB68` | 12 | Gap [Foundry]: Shaba Style (1000 pts) | id=2567, pts=1000, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE374` | `0x800BDB74` | 12 | Gap [Foundry]: Proball (250 pts) | id=2568, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE380` | `0x800BDB80` | 12 | Gap [Foundry]: Saved by the Grind (250 pts) | id=2569, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE38C` | `0x800BDB8C` | 12 | Gap [Foundry]: World according to Gap (250 pts) | id=2570, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE398` | `0x800BDB98` | 12 | Gap [Foundry]: We Work Hard (250 pts) | id=2571, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3A4` | `0x800BDBA4` | 12 | Gap [Foundry]: We Play Hard (500 pts) | id=2572, pts=500, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3B0` | `0x800BDBB0` | 12 | Gap [Foundry]: Sweat (800 pts) | id=2573, pts=800, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3C8` | `0x800BDBC8` | 12 | Gap [Tokyo]: Sushi Zone SF (2500 pts) | id=2600, pts=2500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3D4` | `0x800BDBD4` | 12 | Gap [Tokyo]: Nap Gap (750 pts) | id=2602, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3E0` | `0x800BDBE0` | 12 | Gap [Tokyo]: Toi Toi (500 pts) | id=2603, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3EC` | `0x800BDBEC` | 12 | Gap [Tokyo]: High and Mighty (1000 pts) | id=2604, pts=1000, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE3F8` | `0x800BDBF8` | 12 | Gap [Tokyo]: Gapanese (700 pts) | id=2605, pts=700, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE404` | `0x800BDC04` | 12 | Gap [Tokyo]: Greasy (750 pts) | id=2606, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE410` | `0x800BDC10` | 12 | Gap [Tokyo]: Tranny Gap (750 pts) | id=2607, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE41C` | `0x800BDC1C` | 12 | Gap [Tokyo]: Heading for AO's (750 pts) | id=2610, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE428` | `0x800BDC28` | 12 | Gap [Tokyo]: Super Jet Pilot Go! (750 pts) | id=2611, pts=750, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE440` | `0x800BDC40` | 12 | Gap [Tokyo]: Interstellar Space Grind (750 pts) | id=2638, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE44C` | `0x800BDC4C` | 12 | Gap [Tokyo]: Scabby (750 pts) | id=2642, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE458` | `0x800BDC58` | 12 | Gap [Tokyo]: You Got Gap (750 pts) | id=2643, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE464` | `0x800BDC64` | 12 | Gap [Tokyo]: Tight (750 pts) | id=2644, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE470` | `0x800BDC70` | 12 | Gap [Tokyo]: Booya-Tight (750 pts) | id=2645, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE47C` | `0x800BDC7C` | 12 | Gap [Tokyo]: Keep it Going (750 pts) | id=2646, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE488` | `0x800BDC88` | 12 | Gap [Tokyo]: Gap for your Effort (750 pts) | id=2647, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE494` | `0x800BDC94` | 12 | Gap [Tokyo]: Ape Grind (750 pts) | id=2648, pts=750, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE4AC` | `0x800BDCAC` | 12 | Gap [Tokyo]: Through the hoops (1000 pts) | id=2662, pts=1000, cat=Manual |
| `gap` | `SLUS_014.19` | 371 | `0x0AE4D0` | `0x800BDCD0` | 12 | Gap [Tokyo]: Melissa's Gap (1000 pts) | id=2674, pts=1000, cat=Other |
| `gap` | `SLUS_014.19` | 371 | `0x0AE4DC` | `0x800BDCDC` | 12 | Gap [Tokyo]: That's what I'm Sayin' (1000 pts) | id=2675, pts=1000, cat=Other |
| `gap` | `SLUS_014.19` | 371 | `0x0AE4E8` | `0x800BDCE8` | 12 | Gap [Tokyo]: Kamikaze (2500 pts) | id=2678, pts=2500, cat=Other |
| `gap` | `SLUS_014.19` | 371 | `0x0AE500` | `0x800BDD00` | 12 | Gap [Downhill]: McCrank It (250 pts) | id=2800, pts=250, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE50C` | `0x800BDD0C` | 12 | Gap [Downhill]: 16 Stair Set (500 pts) | id=2801, pts=500, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE518` | `0x800BDD18` | 12 | Gap [Downhill]: 20 Stair Set (100 pts) | id=2802, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE524` | `0x800BDD24` | 12 | Gap [Downhill]: True Skater (100 pts) | id=2803, pts=100, cat=Air |
| `gap` | `SLUS_014.19` | 371 | `0x0AE53C` | `0x800BDD3C` | 12 | Gap [Downhill]: Just Like Real Life (250 pts) | id=2838, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE548` | `0x800BDD48` | 12 | Gap [Downhill]: Peace Be Still (250 pts) | id=2839, pts=250, cat=Grind |
| `gap` | `SLUS_014.19` | 371 | `0x0AE554` | `0x800BDD54` | 12 | Gap [Downhill]: Obvious Yet Difficult (250 pts) | id=2840, pts=250, cat=Grind |
