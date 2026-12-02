# Mapa Completo de Memória PS1 (`0x80000000–0x801FFFFF`) — THPS3 (`SLUS-01419`)

Total de regiões e símbolos verificados: **43** (`$gp = 0x800D2CD0`, `t_addr = 0x80010000`, `PC0 = 0x800A480C`).
Exportações prontas para debuggers: [`data/SLUS_014.19.sym`](../data/SLUS_014.19.sym) (PCSX-Redux / NO$PSX) e [`data/SLUS_014.19.cht`](../data/SLUS_014.19.cht) (DuckStation).

| Endereço RAM | Fim | Tamanho | Região | Tipo | Nome / Descrição | Status |
| --- | --- | ---: | --- | --- | --- | --- |
| `0x80000000` | `0x8000FFFF` | 65,536 B | BIOS/Kernel | `region` | **PlayStation 1 Kernel & Exception Vectors** — 64 KiB Sony PS1 BIOS Kernel, A0/B0/C0 syscall jump tables, TCB/Event blocks (TCB=4, EVENT=10 from SYSTEM.CNF). | `binary_parsed` |
| `0x80010000` | `0x800E2FFF` | 864,256 B | SLUS_014.19 | `psx_exe_load` | **SLUS_014.19 Main Executable Load Range (.text + .rodata + .data)** — Verified from PS-X EXE header at offset 0x18 (t_addr=0x80010000, t_size=0x000D3000). | `binary_parsed` |
| `0x800A480C` | `0x800A48B0` | 164 B | SLUS_014.19 (.text) | `mips_func` | **Entry Point _start (PC0) — BSS Zeroing, Heap & $gp Init** — Clears BSS 0x800D8830..0x800E2824, sets $gp=0x800D2CD0, initializes heap at 0x800E2824, calls main (0x8003DEC4). | `disasm_xref` |
| `0x8003DEC4` | `0x8003E100` | 572 B | SLUS_014.19 (.text) | `mips_func` | **Engine main() Entry Function** — Invoked directly by _start (0x800A48A8: jal 0x8003dec4). | `disasm_xref` |
| `0x800D2CD0` | `0x800DAFFF` | 33,584 B | SLUS_014.19 (.sdata/.sbss) | `register_base` | **MIPS Global Pointer ($gp) Anchor** — Loaded at 0x800A4888 (lui $gp, 0x800d; addiu $gp, $gp, 0x2cd0). All $gp-relative globals resolve relative to 0x800D2CD0. | `disasm_xref` |
| `0x800D8830` | `0x800E2823` | 40,948 B | SLUS_014.19 (.bss) | `bss_region` | **Zero-Initialized Global State (.bss)** — Zeroed at boot by 0x800A480C..0x800A4828. | `disasm_xref` |
| `0x800E2824` | `0x801F7FFF` | 1,136,604 B | Dynamic Heap | `heap` | **Main Dynamic Memory Heap (Level PSX, TRG, Overlays, Tricks)** — Heap start pointer stored at 0x800D1954; heap size stored at 0x800D1958 by _start. | `disasm_xref` |
| `0x801FFF00` | `0x801FFFFF` | 256 B | Stack | `stack_ptr` | **Initial Stack Pointer ($sp) Top of 2 MiB RAM** — SYSTEM.CNF sets STACK = 801FFF00; PS-X EXE header sets s_addr = 0x801FFFF0. | `binary_parsed` |
| `0x1F800000` | `0x1F8003FF` | 1,024 B | Scratchpad SRAM | `sram` | **Fast 1 KiB D-Cache Scratchpad (GTE/Matrix Temp Buffers)** — Zero-wait-state 1024-byte fast RAM used by PS1 GTE projection & OT sorting. | `binary_parsed` |
| `0x80054B44` | `0x80054BCB` | 136 B | FileIO (.text) | `mips_func` | **FileIO_HashFilename (Shaba Left-Rotate CRC32 0xEDB88320)** — Hashes ASCII filenames (lowercase folded) into 32-bit CD.HED keys using bit-rotate-left + poly 0xEDB88320. | `disasm_xref` |
| `0x80054BCC` | `0x80054C37` | 108 B | FileIO (.text) | `mips_func` | **FileIO_LoadFromWad(filename, allocFlags)** — Looks up hash in CD.HED via 0x80054CF4, allocates heap buffer, reads 2048-byte aligned payload from CD.WAD. | `disasm_xref` |
| `0x80054CF4` | `0x80054EA3` | 432 B | FileIO (.text) | `mips_func` | **FileIO_FindInHed(filename)** — Iterates 12-byte CD.HED entries at g_CdHedPtr (0x800D7430), returning sector-aligned size. | `disasm_xref` |
| `0x8001432C` | `0x800143E7` | 188 B | Gameplay (.text) | `mips_func` | **Tricks_LoadBin() — Parses tricks.bin 7-Section Header** — Loads CD.WAD/tricks.bin and populates global trick section pointers 0x800D65A4..0x800D65BC. | `disasm_xref` |
| `0x80039540` | `0x800395BB` | 124 B | Audio (.text) | `mips_func` | **XA_InitCompiledStream() — Opens \COMPILED.XA;1** — Locates COMPILED.XA LBA (41144) on disc via CdSearchFile and stores base LBA at 0x800D6238. | `disasm_xref` |
| `0x8003965C` | `0x80039813` | 440 B | Audio (.text) | `mips_func` | **XA_PlayTrack(group, channel)** — Starts CD-XA streaming for given group (0..3) and channel (0..7) using start table 0x800D6228 and length table 0x800BB478. | `disasm_xref` |
| `0x80039844` | `0x80039937` | 244 B | Audio (.text) | `mips_func` | **XA_SelectNextTrack(delta) — Music vs Level Ambience Switch** — When g_MusicEnabled (0x800D5664)==0 plays level ambience (slots 0..8 via g_CurrentLevelIndex); when ==1 cycles slots 16..27 (12 OST tracks). | `disasm_xref` |
| `0x800B7A9C` | `0x800B9283` | 6,120 B | Data Tables (.data) | `struct_array[18]` | **Master Skater Roster Table (18 x 340-byte structs)** — Contains model names, 8 decks, 10 starting stats (+296..+305), style (+306), stance (+307), portrait BMP (+308), bio pointer (+312). | `binary_parsed` |
| `0x800B9404` | `0x800BA28B` | 3,720 B | Data Tables (.data) | `struct_array[10]` | **Master Level Configuration Table (10 x 372-byte structs)** — Contains level name, location, VAB code, TRG name, High/Pro/Sick score thresholds (e.g. 10000/25000/75000), menu preview BMPs. | `binary_parsed` |
| `0x800BB478` | `0x800BB4F7` | 128 B | Audio Tables (.data) | `uint32[4][8]` | **COMPILED.XA Track Sector-Chunk Length Matrix (4 groups x 8 channels)** — Each entry is length in 8-sector interleaved chunks (0xFFFFFFFF = unused channel). | `binary_parsed` |
| `0x800BD10C` | `0x800BDD83` | 3,192 B | Data Tables (.data) | `struct_array[266]` | **Master Gap Checklist Table (237 Gaps + 29 Category Separators, 12B/entry)** — Struct { uint16 gap_id; uint16 points; char* name_ptr; uint32 flags; }. Terminated by gap_id=0xFFFF. | `binary_parsed` |
| `0x800D1954` | `0x800D1957` | 4 B | Global State | `uint32_ptr` | **g_HeapBaseAddress** — Written by _start at 0x800A487C (= 0x800E2824). | `disasm_xref` |
| `0x800D1958` | `0x800D195B` | 4 B | Global State | `uint32_le` | **g_HeapTotalBytes** — Written by _start at 0x800A4870. | `disasm_xref` |
| `0x800D5664` | `0x800D5667` | 4 B | Global State (Audio) | `uint32_bool` | **g_MusicEnabled (0 = Level Ambience Only, 1 = Licensed Soundtrack)** — Checked at 0x80039854 in XA_SelectNextTrack. | `disasm_xref` |
| `0x800D6228` | `0x800D6237` | 16 B | Global State (Audio) | `uint32[4]` | **g_XaGroupStartChunks ([0, 4462, 7286, 11894])** — Resolved via $gp + 0x3558. Multiply by 8 to get relative sector offsets inside COMPILED.XA. | `binary_parsed` |
| `0x800D6238` | `0x800D623B` | 4 B | Global State (Audio) | `uint32_le` | **g_CompiledXaBaseLba (Runtime = 41144)** — Resolved via $gp + 0x3568. Populated by XA_InitCompiledStream. | `disasm_xref` |
| `0x800D6250` | `0x800D6253` | 4 B | Global State (Audio) | `uint32_le` | **g_XaCurrentGroup (0..3)** — Resolved via $gp + 0x3580. Set at 0x80039678. | `disasm_xref` |
| `0x800D6254` | `0x800D6257` | 4 B | Global State (Audio) | `uint32_le` | **g_XaCurrentChannel (0..7)** — Resolved via $gp + 0x3584. Set at 0x8003967C. | `disasm_xref` |
| `0x800D627C` | `0x800D627F` | 4 B | Global State (Audio) | `uint32_le` | **g_XaCurrentSectorLba** — Resolved via $gp + 0x35AC. | `disasm_xref` |
| `0x800D6278` | `0x800D627B` | 4 B | Global State (Audio) | `uint32_le` | **g_XaEndSectorLba** — Resolved via $gp + 0x35A8. | `disasm_xref` |
| `0x800D6358` | `0x800D635B` | 4 B | Global State (Gameplay) | `uint32_ptr` | **g_TricksBinHeapPtr** — Heap pointer to loaded CD.WAD/tricks.bin (set at 0x80014364). | `disasm_xref` |
| `0x800D6360` | `0x800D6363` | 4 B | Global State (Gameplay) | `int32_le` | **g_CurrentLevelIndex (0=Foundry .. 8=Downhill, 9=Custom Park)** — 90 direct xrefs across SLUS_014.19 (including 0x80039868, 0x8001FFE8, 0x80034FE0). | `disasm_xref` |
| `0x800D65A4` | `0x800D65A7` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksSkaterOffsetsPtr (tricks.bin + 0x00AC)** — Populated at 0x8001437C. | `disasm_xref` |
| `0x800D65A8` | `0x800D65AB` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksAirMapPtr (tricks.bin + 0x2EC0)** — Populated at 0x8001438C. | `disasm_xref` |
| `0x800D65AC` | `0x800D65AF` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksGrindScriptsPtr (tricks.bin + 0x6BCC)** — Populated at 0x8001439C. | `disasm_xref` |
| `0x800D65B0` | `0x800D65B3` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksSpecialBufferPtr (tricks.bin + 0x7B04)** — Populated at 0x800143AC. | `disasm_xref` |
| `0x800D65B4` | `0x800D65B7` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksFlagsTablePtr (tricks.bin + 0x7F04)** — Populated at 0x800143BC. | `disasm_xref` |
| `0x800D65B8` | `0x800D65BB` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksSelectablePoolPtr (tricks.bin + 0x1926)** — Populated at 0x800143CC. | `disasm_xref` |
| `0x800D65BC` | `0x800D65BF` | 4 B | Global State (Tricks) | `uint32_ptr` | **g_TricksDefaultSlot0Ptr (tricks.bin + 0x00D0)** — Populated at 0x800143D4. | `disasm_xref` |
| `0x800D7430` | `0x800D7433` | 4 B | Global State (FileIO) | `uint32_ptr` | **g_CdHedHeapBufferPtr** — Resolved via $gp + 0x4760. Points to loaded 20,056-byte CD.HED index in RAM. | `disasm_xref` |
| `0x800D7474` | `0x800D7477` | 4 B | Global State (FileIO) | `uint32_le` | **g_LastLoadedWadFileSize** — Resolved via $gp + 0x47A4. | `disasm_xref` |
| `0x800D8910` | `0x800D8913` | 4 B | Global State (FileIO) | `uint32_le` | **g_CdWadBaseLba (Runtime = 456)** — Resolved via $gp + 0x5C40 (.bss). Populated at 0x80054CE4. | `disasm_xref` |
| `0x800D7A5C` | `0x800D7A5F` | 4 B | Global State (Gameplay) | `int32_le` | **g_CurrentGameModeOrSkaterSlot** — Referenced at 0x8003970C to index 17-byte mode descriptor array at 0x800BF7D8. | `disasm_xref` |
| `0x800E2824` | `0x801F7FFF` | 0 B | Runtime Objects (Heap) | `dynamic_heap_object` | **Dynamic Skater CBruce/Skater Physics Instance (Score, Combo, Special, XYZ, Balance)** — Allocated dynamically on the PS1 heap per level load (exact pointer varies by level geometry footprint; locate via pointer chain from global skater array in .bss 0x800D8830..0x800E2823 during live emulation). | `static_pending_runtime` |
