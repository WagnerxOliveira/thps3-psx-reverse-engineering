# Guia Completo de Engenharia Reversa & Modificação Total — *Tony Hawk's Pro Skater 3* (PS1 / `SLUS-01419`)

Este documento detalha, com base exclusivamente em evidências binárias extraídas de `SLUS-01419`, **como funciona cada subsistema do jogo e como modificar absolutamente todos os seus aspectos** de forma reproduzível e não destrutiva.

---

## 1. Arquitetura do Disco (`SLUS-01419`)

| Arquivo no Disco | LBA | Setores | Modo | Tamanho | Função |
| --- | --- | ---: | --- | ---: | --- |
| `SLUS_014.19` | `23..445` | 423 | Mode 2 Form 1 | 866.304 B | Executável principal MIPS R3000A (`t_addr=0x80010000`, `PC0=0x800A480C`, `$gp=0x800D2CD0`) |
| `CD.HED` | `446..455` | 10 | Mode 2 Form 1 | 20.056 B | Tabela de índice do `CD.WAD`: 1.671 registros × 12 bytes (`hash`, `offset`, `size`) + terminador `0x00000000` |
| `CD.WAD` | `456..20316` | 19.861 | Mode 2 Form 1 | 40.675.328 B | Container mestre de todos os 1.671 assets do jogo, alinhados a 2.048 bytes (mínimo 1 setor até para arquivos de 0 B) |
| `SYSTEM.CNF` | `20317` | 1 | Mode 2 Form 1 | 66 B | Manifesto de boot PSX (`BOOT = cdrom:\SLUS_014.19;1`, `STACK = 801FFF00`) |
| `INTRO.STR`, `ACTIV.STR`, `LOGO.STR`, `SHABA.STR` + 15× `X/*.STR` | `20318..41143`, `170105..284272` | 135.094 | Form 1 + Form 2 | ~276 MB | 19 vídeos FMV em MDEC (`320×240 @ 15fps`) intercalados com áudio XA ADPCM |
| `COMPILED.XA` | `41144..170103` | 128.960 | Mode 2 Form 2 | 264.110.080 B | 21 streams XA stereo 37,8 kHz (9 ambientes por fase + 12 músicas licenciadas da trilha) em 4 grupos × 8 canais |
| `THPS.WAV` | `284273..300035` | 15.763 | Mode 2 Form 1 | 32.281.244 B | Padding quase-silencioso (`RMS=6.03`, `-74.7 dBFS`) para otimização de leitura nas bordas externas do CD |

---

## 2. Algoritmo Proprietário de Hash do `CD.HED` (Shaba Games @ `0x80054B44`)

Para adicionar, substituir ou localizar qualquer arquivo dentro de `CD.WAD`, o motor calcula o hash de 32 bits do nome do arquivo em minúsculas usando uma variante customizada de CRC-32 com **rotação à esquerda (`rol 1`)** e polinômio `0xEDB88320`:

```python
def thps3_hed_hash(name: str) -> int:
    crc = 0xFFFFFFFF
    for ch in name.encode("latin1"):
        if 0x41 <= ch <= 0x5A:
            ch += 0x20
        idx = (ch ^ crc) & 0xFF
        for _ in range(8):
            crc = ((crc << 1) | (crc >> 31)) & 0xFFFFFFFF
            if idx & 1:
                crc ^= 0xEDB88320
            idx >>= 1
    return crc
```

### Reempacotamento Bit-a-Bit (`tools/re/wad_repacker.py`)
Nosso script `tools/re/wad_repacker.py` foi validado em round-trip completo gerando **SHA-256 100% idêntico** ao `CD.HED` (`33454323...`) e `CD.WAD` (`3885d6e5...`) originais. Regra crítica descoberta: cada entrada ocupa `max(2048, ceil(size / 2048) * 2048)` bytes no `CD.WAD` (inclusive `ny.sfx`, de 0 bytes, que ocupa 2.048 bytes).

---

## 3. Receituário de Modificação por Subsistema

### 3.1. Modificar Personagens, Atributos (Stats) e Decks (`SLUS_014.19 @ 0x800B7A9C`)
- **Tabela:** 18 registros contíguos de **340 bytes** (`0x800B7A9C`..`0x800B9283`, file offset `0x0A829C`).
- **Layout interno de cada skatista:**
  - `+0x00..+0x17`: ponteiros de modelos `.psx` (`normal`, `_L`, `alt`, `alt_L`, `secret`, `secret_L`)
  - `+0x20..+0x27`: ponteiro Nome Completo e Nome Curto
  - `+0x28..+0x127`: 8 registros de Decks (32 bytes cada: ponteiro `.bmp` da prancha + ponteiro nome do deck)
  - `+0x128..+0x131` (10 bytes `uint8`): **Stats iniciais** (`Air`, `Hangtime`, `Ollie`, `Speed`, `Spin`, `Landing`, `Switch`, `Rail Balance`, `Lip Balance`, `Manual` — valores de `1` a `10`)
  - `+0x132`: Estilo (`0=Vert`, `1=Street`, `2=All-Around`)
  - `+0x133`: Base/Stance (`0=Regular`, `1=Goofy`)
  - `+0x134`: ponteiro retrato (`s2face*.bmp`)
  - `+0x138`: ponteiro array de linhas da Bio
  - `+0x13C`: `uint32` `unlocked_by_default` (`1` = liberado, `0` = secreto — alterar para `1` em Officer Dick `0x800B8FDC+0x13C` e Wolverine `0x800B9130+0x13C` desbloqueia ambos de fábrica!)

### 3.2. Modificar Manobras, Pontuações e Especiais (`CD.WAD/tricks.bin`)
- **Cabeçalho:** 7 offsets `uint16` (`0x00AC`, `0x2EC0`, `0x6BCC`, `0x7B04`, `0x7F04`, `0x1926`, `0x00D0`).
- **Loadout por Skatista (`0x00AC`):** 18 ponteiros `uint16` (1 por skatista). Cada slot usa `[uint16 key_count, uint16 keys..., uint16 bytecode_offset, uint16 flags]`.
  - Bit `0x8000` = Special Trick; `0x4000` = Lip; `0x2000` = Manual/Revert; `0x0800` = Grind.
- **Bytecode da Manobra:** opcode `0x0B` + string ASCII `\0` = nome exibido; opcode `0x0A` + `uint16` = **pontuação base**. Alterar o `uint16` após `0x0A` muda instantaneamente a pontuação de qualquer manobra ou especial; após editar `tricks.bin`, reempacote com `wad_repacker.py`.

### 3.3. Modificar Fases, Objetivos, Pontuações e Gaps (`SLUS_014.19 @ 0x800B9404` & `0x800BD10C`)
- **Tabela de Fases (`0x800B9404`, 10 × 372 bytes):**
  - `+0x18`, `+0x1C`, `+0x20`: `uint32` metas **High Score**, **Pro Score** e **Sick Score** (ex.: Foundry `10000 / 25000 / 75000`).
  - `+0x78`, `+0x7C`: `uint32` intervalo `[gap_id_min, gap_id_max]` da fase (ex.: Foundry `2500..2599`, Los Angeles `1000..1099`, Downhill `2800..2899`).
- **Tabela Mestre de Gaps (`0x800BD10C..0x800BDD83`, 12 bytes/entrada):**
  - Struct `{ uint16 gap_id; uint16 points; char* name_ptr; uint32 flags; }`. Permite editar a pontuação, nome ou flags de qualquer um dos 237 Gaps.
- **Scripts de Fase (`CD.WAD/*_t.trg`, formato `_TRG v2.0`):**
  - Contém nós `Type 5` (coletáveis `S-K-A-T-E`, Secret Tape, Stat Points, Decks com `int32 x, y, z` em `+8..+19`), `Type 6/10` (Rails), `Type 8` (Spawns) e `Type 15` (gatilhos/scripts de gap e objetivos).

### 3.4. Modificar Geometria 3D e Texturas (`CD.WAD/*.psx` + `*_l.psx`)
- **Formato `.PSX v4_2`:** `ver=0x0004`, `magic=0x0002`, `meta_off`, `num_objs`, tabela de objetos (`36 B/obj`, posição `int32 / 4096`), malhas com vértices `int16`, normais `int16`, faces (flags `0x0010` = triângulo, `0x0800` = cor Gouraud indexada via chunk `'RGBs'`), seguido após `0xFFFFFFFF` por `num_objs * 4` hashes de objetos, hashes de textura, paletas CLUT 4bpp (`36 B`) / 8bpp (`516 B`) em `ABGR1555` e bitmaps.
- Para trocar uma textura de fase sem alterar tamanho: substitua os pixels/CLUT dentro de `*_l.psx` e reempacote `CD.WAD`.

### 3.5. Modificar Áudio (`COMPILED.XA` & `CD.WAD/*.vab` / `*.sfx`)
- **Trilha Sonora & Ambiente (`COMPILED.XA`):** 4 grupos intercalados de 8 canais (`37.800 Hz`, Stereo, 4-bit CD-XA ADPCM).
  - Ao substituir uma faixa, atualize a duração em chunks de 8 setores na matriz `0x800BB478` (`SLUS_014.19`, file offset `0x0ABC78`) e os offsets de grupo em `0x800D6228` (`0x0C6A28`).
- **Efeitos Sonoros (`.VAB` + `.SFX`):** Codifique o novo WAV mono para PS1 SPU ADPCM (blocos de 16 bytes), substitua o VAG no banco `.VAB` atualizando a VAG Offset Table (`size / 8`), ajuste a frequência de reprodução (`pitch = round(sr * 4096 / 44100)`) no `.SFX` correspondente e reempacote `CD.WAD`.

### 3.6. Modificar Vídeos FMV (`*.STR`)
- Codifique o vídeo alvo em `320×240 @ 15fps` MDEC + XA ADPCM (`psxmc` / `jPSXdec` / `mkpsxiso` Mode 2 Form 1/2), substitua o `.STR` mantendo ou reconstruindo a ISO com `mkpsxiso`.

### 3.7. Reconstrução de ISO & Distribuição Legal de Mods
1. Reempacote ativos modificados com `python tools/re/wad_repacker.py`.
2. Reconstrua a imagem Mode 2/2352 preservando atributos XA em `COMPILED.XA` e nos 19 `.STR` usando `mkpsxiso` (manifesto XML com `type="mixed"` / `type="xa"` para streams Form 2).
3. **Nunca distribua a ISO modificada completa.** Gere um patch binário diferencial (`.xdelta` ou `.ppf` ou JSON hunk patch como em `build/mod_test/slus_test_patch.json`) para que cada usuário aplique o mod legalmente sobre sua própria cópia de `SLUS-01419`.
