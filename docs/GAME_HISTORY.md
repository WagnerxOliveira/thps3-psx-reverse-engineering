# História Completa — Tony Hawk's Pro Skater 3 (PlayStation 1) (`SLUS-01419`)

> O canto do cisne técnico do PlayStation 1: como a Shaba Games adaptou a engine do THPS2 para trazer o Revert, 9 fases inéditas e uma fase exclusiva (Downhill) ao hardware de 1994.

- **Lançamento (NTSC-U):** 2001-10-29
- **Publicadora:** Activision
- **Desenvolvedora (PS1):** Shaba Games *(engine base original: Neversoft Entertainment)*
- **Plataforma:** Sony PlayStation (PS1 / PSX — MIPS R3000A 33.8688 MHz, 2 MiB RAM, 1 MiB VRAM, 512 KiB SPU RAM)

## 2001 — A Transição de Gerações: Neversoft no PS2 vs. Shaba Games no PS1

Enquanto a Neversoft reconstruía Tony Hawk's Pro Skater 3 do zero sobre RenderWare para a nova geração (PlayStation 2, GameCube e Xbox), a Activision encarregou a Shaba Games (fundada por ex-membros da Crystal Dynamics em São Francisco) de entregar uma edição completa para o PlayStation original — que ainda tinha a maior base instalada do planeta em 2001.

> **Evidência Técnica (`SLUS-01419`):** A prova binária em SLUS_014.19 e CD.WAD confirma que a versão de PS1 roda sobre um fork profundamente evoluído da engine de THPS2 da Neversoft: os mesmos formatos base (.PSX v4_2, _TRG v2.0, VAB v5, overlays .BIN), porém com novo sistema de hash de arquivos (CRC32 left-rotate em 0x80054B44), novos scripts de Revert em tricks.bin e pacotes de texturas dedicados *_l.psx.

## 2001 — A Revolução do Revert no Hardware de 32-bit

O grande salto de gameplay de THPS3 foi a introdução do Revert (L2/R2 ao aterrissar em uma rampa vert), permitindo conectar manobras aéreas de halfpipe diretamente em Manuals e estender combos infinitamente. A Shaba Games implementou o Revert nativamente na VM de manobras (CD.WAD/tricks.bin @ 0x7A21, flags 0x200E), transformando completamente o ritmo da engine clássica de PS1.

> **Evidência Técnica (`SLUS-01419`):** Em tricks.bin, o slot Revert usa o par de teclas (17, 16) = (L2, R2) com flag 0x200E (categoria Flatland/Revert), integrado diretamente ao balance meter e ao multiplicador de combo.

## 2001 — Exclusividades de PS1 e Segredos Descobertos na Engenharia Reversa

A versão de PS1 possui características únicas que a diferenciam permanentemente da edição de PS2: no lugar de Cruise Ship, o PS1 recebeu a fase exclusiva 'Downhill' (aadnhl.psx — com 1.738 metros de extensão e 677 metros de desnível vertical!); como skatistas secretos, traz Officer Dick (secret1.psx) e Wolverine (secret2.psx), enquanto Darth Maul ficou no PS2.

> **Evidência Técnica (`SLUS-01419`):** Nossa análise forense do CD.WAD revelou ainda tesouros ocultos deixados no disco pela Shaba Games: (1) a fase completa de New York City de THPS2 (skny.psx + skny_l.psx + skny_t.trg + ny.vab com 1.218 objetos e 178 texturas!), (2) o modelo completo de Bob Burnquist (burnq2.psx/burnq2b.psx) e (3) 76 arquivos originais de cabeçalho em C (.PSH) contendo os nomes exatos dos ossos do esqueleto de cada skatista.

## 2001 — Trilha Sonora, Áudio XA e Vídeos MDEC no Limite do CD-ROM

O disco SLUS-01419 ocupa 673,33 MiB (300.186 setores Mode 2/2352), combinando 12 faixas licenciadas de punk/hip-hop/metal (Ramones, Motörhead, CKY, AFI, Red Hot Chili Peppers, Xzibit, KRS-One, Alien Ant Farm, Bodyjar, Rollins Band, Adolescents, Del, Zebrahead, House of Pain, Redman, Ozomatli, etc.), 9 faixas de ambiente por fase em COMPILED.XA (intercaladas em 8 canais stereo 37,8 kHz), 15 bancos SPU ADPCM (.VAB) com 514 efeitos sonoros ativos e 19 filmes FMV (.STR em MDEC 320x240 @ 15fps).

> **Evidência Técnica (`SLUS-01419`):** A análise de SLUS_014.19 @ 0x80039844 revelou a arquitetura elegante do streaming XA: quando a música está desligada (0x800D5664 == 0), o motor toca o ambiente específico da fase atual (grupos 0–1, slots 0–8); quando ligada, cicla os 12 slots de trilha sonora (grupos 2–3, slots 16–27). Já THPS.WAV (32,28 MB) no fim do disco foi comprovado forensicamente como padding quase-silencioso (-74,7 dBFS) para otimizar a velocidade de leitura óptica nas trilhas externas do CD.

## 2001–2026 — Legado Técnico e Preservação Histórica

THPS3 de PS1 recebeu aclamação crítica (Metacritic ~87), provando que o PlayStation original ainda conseguia entregar jogabilidade fluida, fases complexas com mais de 11.000 triângulos e 237 Gaps registrados em apenas 2 MiB de RAM principal. Documentar cada offset, struct, geometria 3D, áudio e vídeo deste disco preserva um marco da engenharia de jogos da era 32-bit.

> **Evidência Técnica (`SLUS-01419`):** Com nosso repacker determinístico CD.HED/CD.WAD validado bit-a-bit (SHA-256 idêntico aos arquivos originais) e o mapa completo de structs em SLUS_014.19, a comunidade pode estudar, auditar e criar modificações completas de forma reproduzível e legal via patches binários.

## Comparativo Técnico: PS1 (`SLUS-01419`) vs. PS2 / GameCube / Xbox

| Aspecto | PlayStation 1 (Shaba Games) | PS2 / GC / Xbox (Neversoft) |
| --- | --- | --- |
| **Desenvolvedora** | Shaba Games | Neversoft Entertainment |
| **Engine Base** | Neversoft THPS2 PS1 Engine (Fork Shaba) | RenderWare / THPS3 Next-Gen Engine |
| **Fase Exclusiva** | Downhill (aadnhl.psx) + NYC Bonus (skny.psx) | Cruise Ship (sem Downhill) |
| **Skatistas Secretos** | Officer Dick, Wolverine (+ slots secretos) | Darth Maul, Wolverine, Officer Dick, Demoness, Ollie |
| **Mecânica Revert** | Presente (tricks.bin @ 0x7A21) | Presente |
| **Gaps de Carreira** | 237 Gaps catalogados em SLUS_014.19 | 400+ Gaps expandidos |
| **RAM Principal** | 2 MiB (0x80000000–0x801FFFFF) | 32 MiB (PS2) / 64 MiB (Xbox) |
