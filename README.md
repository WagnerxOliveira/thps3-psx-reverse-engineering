# Tony Hawk's Pro Skater 3 (PS1 / `SLUS-01419`) — Engenharia Reversa Total, Modding & Plataforma Web

![Platform](https://img.shields.io/badge/Platform-PlayStation%201%20(PSX)-00E5FF?style=for-the-badge)
![Disc ID](https://img.shields.io/badge/Disc%20ID-SLUS--01419%20(NTSC--U)-FFB020?style=for-the-badge)
![Engine](https://img.shields.io/badge/Developer-Shaba%20Games%20%2F%20Neversoft%20PS1%20Engine-FF3366?style=for-the-badge)
![Status](https://img.shields.io/badge/Clean--Room-Zero%20ROM%20%2F%20Zero%20BIOS-10B981?style=for-the-badge)

> **Página Web em Produção (Vercel):** **[https://thps3-psx-reverse-engineering.vercel.app](https://thps3-psx-reverse-engineering.vercel.app)**  
> **CDN de Mídia (Cloud Firebase):** `https://thps3-psx-re-vault.web.app/media/` (535 áudios MP3 + 19 vídeos MP4 com CORS & streaming `Range`)  
> **Vault Privado Master (Google Drive):** `THPS3-PSX-SLUS01419-Vault` (`wagneroliveira2395@gmail.com` — acesso restrito ao proprietário)

Documentação técnica definitiva, pipelines determinísticos de extração/reconstrução (modding) e plataforma web interativa com **Emulador PlayStation 1 no navegador (Desktop & Mobile)** para ***Tony Hawk's Pro Skater 3* (PlayStation 1, NTSC-U, `SLUS-01419`)**, desenvolvido pela **Shaba Games** (2001) sobre o fork evoluído da engine PS1 de THPS2 da **Neversoft**.

---

## Sumário

1. [Arquitetura Completa do Projeto](#arquitetura-completa-do-projeto)
2. [Inventário Verificado de Tudo que Foi Extraído](#inventário-verificado-de-tudo-que-foi-extraído)
3. [História Completa do Jogo (`SLUS-01419`)](#história-completa-do-jogo-slus-01419)
4. [Descobertas Forenses & Conteúdo Oculto no Disco](#descobertas-forenses--conteúdo-oculto-no-disco)
5. [Mapa de Memória PS1 & Principais Offsets](#mapa-de-memória-ps1--principais-offsets)
6. [Engenharia Reversa para Modificação Total (Modding)](#engenharia-reversa-para-modificação-total-modding)
7. [Aplicação Web, Emulador Mobile & Cloud Firebase / Google Drive](#aplicação-web-emulador-mobile--cloud-firebase--google-drive)
8. [Como Reproduzir a Extração Localmente](#como-reproduzir-a-extração-localmente)
9. [Aviso Legal & Preservação Clean-Room](#aviso-legal--preservação-clean-room)

---

## Arquitetura Completa do Projeto

```mermaid
flowchart LR
    DISC["Disco Local SLUS-01419 (img.ecm + ccd + sub)"] --> UNECM["tools/re/unecm.mjs (Bit-Exact EDC 0x5741495b)"]
    UNECM --> ISO["ISO9660/XA 2352B Mapper (300.186 setores)"]
    ISO --> WAD["CD.HED/CD.WAD Cracker (Hash 0x80054B44, 1.671 assets)"]
    ISO --> AUDIO["XA ADPCM (21 faixas) + 15 VAB SPU (514 SFX)"]
    ISO --> VIDEO["19 STR FMVs (FFmpeg psxstr MDEC + XA -> MP4)"]
    WAD --> GEO["35 Modelos 3D .PSX v4_2 -> glTF 2.0 .GLB + 15 Blueprints"]
    WAD --> GAME["SLUS_014.19 MIPS + tricks.bin + 14 TRGs -> JSON/CSV/SYM/CHT"]

    GAME --> GH["GitHub Repo Clean-Room (Scripts, Docs, JSON, Web App)"]
    AUDIO --> FB["Google Cloud Firebase (Auth, Firestore Saves, Storage CORS)"]
    VIDEO --> FB
    GEO --> VERCEL["App Web no Vercel (Emulador PS1 WASM + Three.js 3D + Exploradores)"]
    FB --> VERCEL
    UNECM -. "Backup Masters + CHD Privado" .-> GDRIVE["Google Drive Vault (wagneroliveira2395@gmail.com)"]
```

---

## Inventário Verificado de Tudo que Foi Extraído

Todos os números abaixo foram comprovados diretamente dos bytes de `SLUS-01419` e validados por scripts automatizados (`docs/validation_reports/`):

| Domínio | Quantidade Exata | Formato / Evidência | Catálogo no Repositório |
| --- | ---: | --- | --- |
| **Disco Bruto Mode 2/2352** | `300.186` setores (`706.037.472` B) | ECM EDC `0x5741495b`, SHA-256 `412d988e...`, 25 arquivos ISO9660/XA, 0 setores órfãos | [`data/disc_map.json`](data/disc_map.json) / [`.csv`](data/disc_map.csv) |
| **Container `CD.WAD` + `CD.HED`** | `1.671` arquivos (`40.675.328` B) | Hash proprietário Shaba (`0x80054B44`), **round-trip SHA-256 bit-a-bit idêntico** | [`data/wad_index.json`](data/wad_index.json) |
| **Áudios & Efeitos Especiais** | **`535` áudios reproduzíveis** | `12` faixas licenciadas OST (`COMPILED.XA` slots 16–27) + `9` ambientes por fase (slots 0–8) + `514` SFX SPU ADPCM de 15 bancos `.VAB` (`535/535` aprovados no `ffprobe`) | [`data/audio_catalog.json`](data/audio_catalog.json) / [`.csv`](data/audio_catalog.csv) |
| **Vídeos FMV (`.STR`)** | **`19` vídeos completos** | `INTRO.STR`, 3 logos (`ACTIV`, `LOGO`, `SHABA`), 13 Pro Videos (`X/*.STR`) e 2 Bails (`320×240 @ 15fps`, MDEC + XA sincronizados, `19/19` aprovados no `ffprobe`) | [`data/video_catalog.json`](data/video_catalog.json) / [`.csv`](data/video_catalog.csv) |
| **Geometria 3D & Dimensões** | **`35` modelos `.glb` texturizados + `15` plantas 2D** | 15 fases (incluindo `Downhill` exclusiva e `New York` oculta), 17 skatistas com CLUTs embutidos, `sk2def` coletáveis/decks, `boombox` e `barrel` (`100%` validados no `trimesh`) | [`data/levels_geometry.json`](data/levels_geometry.json) / [`data/models_3d_catalog.json`](data/models_3d_catalog.json) |
| **Gaps de Carreira** | **`237` Gaps oficiais** | Tabela `SLUS_014.19 @ 0x800BD10C` mapeada 1:1 por fase via `LevelDef+0x78` (Foundry 52, Skater Island 35, Airport 33, Rio 29, LA 25, Suburbia 22, Tokyo 21, Canada 13, Downhill 7) | [`data/gaps.json`](data/gaps.json) / [`.csv`](data/gaps.csv) |
| **Personagens (Skatistas)** | **`18` skatistas** | 13 profissionais, 3 slots Create-A-Skater e 2 secretos (`Officer Dick`, `Wolverine`), com os 10 atributos iniciais, base, estilo, decks e bio (`SLUS_014.19 @ 0x800B7A9C`, stride `340 B`) | [`data/skaters.json`](data/skaters.json) |
| **Manobras & Especiais** | **`175` manobras (`89` especiais)** | VM bytecode `CD.WAD/tricks.bin` (opcodes `0x0B` nome, `0x0A` pontuação base, combos PS1 e loadouts por skatista) | [`data/tricks.json`](data/tricks.json) / [`data/specials.json`](data/specials.json) |
| **Coletáveis (XYZ 3D)** | **`110` coletáveis** | `S-K-A-T-E` (6×5), 6 Secret Tapes, 54 Stat Points, 8 Hidden Decks, 7 Goal Pickups e 5 tokens NY extraídos dos nós Type 5 de todos os 14 arquivos `_TRG` | [`data/collectibles.json`](data/collectibles.json) / [`.csv`](data/collectibles.csv) |
| **Pistas Pré-Prontas (CAP)** | **`50` pistas** | Todos os 50 arquivos `.PRK` (`magic 0x00004E25`) + nomes de `CDParks.txt` | [`data/premade_parks.json`](data/premade_parks.json) |
| **Mapa de Memória PS1** | **`43` símbolos/regiões** | RAM `0x80000000–0x801FFFFF`, Scratchpad `0x1F800000`, funções MIPS desassembladas, `$gp=0x800D2CD0` + arquivos `.sym` e `.cht` | [`docs/MEMORY_MAP.md`](docs/MEMORY_MAP.md) / [`data/SLUS_014.19.sym`](data/SLUS_014.19.sym) |
| **Tabela Mestre de Offsets** | **`353` offsets binários** | Provas hexadecimais completas de disco, arquivo, archive e RAM | [`docs/OFFSETS_MASTER.md`](docs/OFFSETS_MASTER.md) / [`data/offsets_master.json`](data/offsets_master.json) |

---

## História Completa do Jogo (`SLUS-01419`)

Lançado em **29 de outubro de 2001** pela Activision, *Tony Hawk's Pro Skater 3* para PlayStation 1 foi desenvolvido pela **Shaba Games** (enquanto a Neversoft produzia as versões de PS2/GameCube/Xbox em RenderWare). A Shaba evoluiu profundamente a engine PS1 do THPS2 para introduzir o **Revert** (`tricks.bin @ 0x7A21`), adaptar as 8 fases principais ao orçamento de 2 MiB de RAM do console de 1994 e criar a fase exclusiva de PS1 **Downhill** (`aadnhl.psx`, com 1.738 metros de extensão e 677 metros de desnível vertical!).

Leia a história editorial completa e o comparativo técnico PS1 vs. PS2 em **[`docs/GAME_HISTORY.md`](docs/GAME_HISTORY.md)**.

---

## Descobertas Forenses & Conteúdo Oculto no Disco

1. **Fase Oculta Completa de New York City (`skny.psx` + `skny_l.psx` + `skny_t.trg` + `ny.vab`):** Uma fase completa herdada do THPS2 com **1.218 objetos**, **9.739 triângulos**, **178 texturas**, 52 efeitos sonoros e 5 coletáveis permanece intacta dentro do `CD.WAD`!
2. **Modelo de Bob Burnquist (`burnq2.psx` / `burnq2b.psx`):** Mesmo fora do elenco jogável final de THPS3 PS1, seus modelos 3D completos e cabeçalhos `.PSH` permanecem no `CD.WAD`.
3. **76 Cabeçalhos Originais em C (`.PSH`) com Hierarquia Óssea:** A Shaba Games empacotou os arquivos `#define *_PELVIS` originais de esqueleto de cada skatista dentro do `CD.WAD`.
4. **Prova Matemática sobre `THPS.WAV` (32,28 MB):** Todas as 16.140.600 amostras PCM foram auditadas (`min=-256`, `max=255`, `RMS=6.03` / `-74.7 dBFS`), provando tratar-se de dummy padding quase silencioso para acelerar a leitura óptica nas trilhas externas do CD-ROM.
5. **Switch Dinâmico de `COMPILED.XA` (`0x80039844`):** Quando `g_MusicEnabled` (`0x800D5664`) é `0`, o motor toca os 9 ambientes por fase (grupos 0–1, slots 0–8 via `g_CurrentLevelIndex` em `0x800D6360`); quando é `1`, cicla as 12 músicas licenciadas da trilha sonora (grupos 2–3, slots 16–27).

---

## Mapa de Memória PS1 & Principais Offsets

| Endereço RAM PS1 | Offset `SLUS_014.19` | Tipo | Descrição |
| --- | --- | --- | --- |
| `0x80010000` | `0x000800` | `PS-X EXE` | Endereço de carga de `SLUS_014.19` (`864.256` bytes) |
| `0x800A480C` | `0x09500C` | `PC0` | Entry point `_start` (zera `.bss`, configura `$gp = 0x800D2CD0`, inicializa Heap `0x800E2824`) |
| `0x80054B44` | `0x045344` | `MIPS Func` | `FileIO_HashFilename` (CRC32 left-rotate `0xEDB88320` do `CD.HED`) |
| `0x80054BCC` | `0x0453CC` | `MIPS Func` | `FileIO_LoadFromWad` |
| `0x8001432C` | `0x004B2C` | `MIPS Func` | `Tricks_LoadBin` (popula ponteiros `0x800D65A4..0x800D65BC`) |
| `0x8003965C` | `0x029E5C` | `MIPS Func` | `XA_PlayTrack(group, channel)` |
| `0x800B7A9C` | `0x0A829C` | `SkaterDef[18]` | Tabela mestre de 18 skatistas (`340 B` cada; 10 stats em `+0x128`) |
| `0x800B9404` | `0x0A9C04` | `LevelDef[10]` | Tabela mestre de fases (`372 B` cada; metas High/Pro/Sick e `[gap_min, gap_max]` em `+0x78`) |
| `0x800BB478` | `0x0ABC78` | `uint32[4][8]` | Matriz de duração das faixas de `COMPILED.XA` |
| `0x800BD10C` | `0x0AD90C` | `GapDef[266]` | Tabela mestre de todos os 237 Gaps + 29 separadores (`12 B` cada) |
| `0x800D5664` | `0x0C5E64` | `uint32_bool` | `g_MusicEnabled` (`0` = Ambiente da fase, `1` = Trilha sonora) |
| `0x800D6360` | `0x0C6B60` | `int32_le` | `g_CurrentLevelIndex` (`0=Foundry` .. `8=Downhill`) |

Consulte o mapa completo em **[`docs/MEMORY_MAP.md`](docs/MEMORY_MAP.md)** e **[`docs/OFFSETS_MASTER.md`](docs/OFFSETS_MASTER.md)**.

---

## Engenharia Reversa para Modificação Total (Modding)

O guia técnico completo passo a passo para modificar áudios, vídeos, fases 3D, texturas, stats, manobras, especiais, gaps, coletáveis e gerar patches legais (`.xdelta`/`.ppf`) está em **[`docs/MODDING_GUIDE.md`](docs/MODDING_GUIDE.md)**.

---

## Aplicação Web, Emulador Mobile & Cloud Firebase / Google Drive

A aplicação web em `web/` (Next.js App Router + TypeScript + Tailwind CSS + Three.js + Firebase SDK + EmulatorJS PS1 WASM) entrega:
- **Emulador PlayStation 1 no Topo da Página:**
  - Auto-rotação responsiva no celular quando o usuário gira a tela;
  - Botão **Tela Cheia (`⛶`)** com API nativa + fallback imersivo `100dvw × 100dvh` para iOS Safari;
  - **Cadeado Discreto Transparente (`🔒`)** travando orientação (`ScreenOrientation API`), brilho (`Wake Lock API`) e scroll/zoom acidental durante o jogo;
  - Botões **SAVE** e **LOAD** discretos e **100% transparentes** no topo do emulador com persistência instantânea em IndexedDB + sincronização em nuvem no **Google Cloud Firebase** (Auth + Firestore + Cloud Storage com regras auditadas em `firestore.rules` e `storage.rules`) + exportação `.state` para backup no **Google Drive**.
- **8 Módulos Interativos de Engenharia Reversa:** Áudio Player com waveform & download (535 faixas), Galeria de Vídeos STR (19 MP4s), Visualizador 3D WebGL Three.js (35 `.glb` + 15 blueprints CAD + tabela de dimensões), Catálogo de 237 Gaps, Perfil dos 18 Skatistas com gráfico radar + 175 Manobras/89 Especiais com botões PS1, Mapa de 110 Coletáveis XYZ, Explorador de Memória RAM/Offsets com `.sym`/`.cht` e História/Modding.

---

## Como Reproduzir a Extração Localmente

Com sua cópia legal do disco `SLUS-01419` (`.img.ecm`, `.ccd`, `.sub`) na raiz do projeto:

```bash
# 1. Descomprimir ECM -> work/SLUS-01419.img (bit-exact EDC 0x5741495b)
node tools/re/unecm.mjs

# 2. Mapear ISO9660/XA + auditar .sub
python tools/re/iso_xa_mapper.py

# 3. Extrair core, quebrar hashes CD.HED (1.671 assets) e testar modding round-trip
python tools/re/phase2_inspect.py
node tools/re/phase2_fast_resolve_wad.mjs
python tools/re/wad_repacker.py

# 4. Extrair todos os 535 áudios/SFX e 19 vídeos STR
node tools/re/phase3_extract_audio.mjs
python tools/re/phase3_encode_and_validate.py
python tools/re/phase4_extract_videos.py

# 5. Extrair toda geometria 3D (.glb/.obj/blueprints), gameplay, memória & offsets
python tools/re/phase5_extract_3d.py
python tools/re/phase6_extract_all.py
python tools/re/phase6_generate_docs.py
```

---

## Aviso Legal & Preservação Clean-Room

Este repositório adota estritamente o modelo **Clean-Room**: **nenhuma ROM, imagem de disco (`.img`/`.ecm`/`.bin`/`.iso`/`.chd`) ou BIOS proprietária da Sony é hospedada ou distribuída neste repositório GitHub**. Todos os nomes, marcas e ativos originais de *Tony Hawk's Pro Skater 3* pertencem à Activision / Neversoft / Shaba Games e respectivos detentores de direitos autorais; o projeto tem finalidade educacional, científica e de preservação histórica.
