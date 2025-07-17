# Testing the NES Emulator

## Sample ROM for Testing

Since we cannot distribute copyrighted ROM files, here are some options for testing the emulator:

### 1. Homebrew ROMs (Legal and Free)

**NesDev Test ROMs:**
- Download from: https://github.com/christopherpow/nes-test-roms
- These are public domain test ROMs specifically for emulator testing

**Popular Homebrew Games:**
- **STREEMERZ**: A free homebrew platformer
- **Blade Buster**: Action game
- **Project Blue**: Adventure game

### 2. Creating a Simple Test ROM

Here's a minimal 6502 assembly program that creates a simple test ROM:

```assembly
.segment "HEADER"
  .byte "NES", $1a    ; iNES header
  .byte $01           ; 1x 16KB PRG ROM
  .byte $01           ; 1x 8KB CHR ROM
  .byte $00           ; Horizontal mirroring
  .byte $00           ; No special features

.segment "VECTORS"
  .word $0000         ; NMI vector
  .word reset         ; Reset vector
  .word $0000         ; IRQ vector

.segment "CODE"
reset:
  ; Initialize PPU
  lda #%10010000      ; Enable NMI, sprites from Pattern Table 0
  sta $2000
  
  lda #%00011110      ; Enable sprites and background
  sta $2001
  
infinite:
  jmp infinite        ; Loop forever

.segment "CHARS"
  ; Simple 8x8 character data
  .byte $00,$00,$00,$00,$00,$00,$00,$00  ; Space
  .byte $18,$24,$66,$66,$66,$24,$18,$00  ; Diamond shape
  ; ... more character data
```

### 3. Testing Procedure

1. **Load the ROM**: Use the file picker to select a .nes file
2. **Check Console**: Look for ROM information in browser console
3. **Test Controls**: Use keyboard or on-screen controls
4. **Monitor CPU**: Watch the CPU state panel for activity

### 4. Expected Behavior

**For NROM (Mapper 0) ROMs:**
- Should load without errors
- CPU should start executing from reset vector
- Basic graphics should render

**For Other Mappers:**
- May work with limited functionality
- Some advanced features might not work

### 5. Troubleshooting

**ROM Won't Load:**
- Check file is valid .nes format
- Look at browser console for error messages
- Ensure file size is reasonable (< 1MB for most games)

**No Graphics:**
- Check if CHR ROM is present
- Verify PPU initialization
- Some ROMs need specific timing

**Controls Don't Work:**
- Try both keyboard and on-screen controls
- Check browser console for input events
- Some games require specific button sequences

### 6. Debug Features

The emulator includes several debug features:

- **CPU State Display**: Shows current registers and flags
- **Console Logging**: ROM information and errors
- **Step Mode**: Single-step through instructions (via browser console)

Use `emulatorUI.step()` in browser console for single-step debugging.

### 7. Browser Compatibility

**Recommended Browsers:**
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

**Required Features:**
- ES2020 support
- Canvas 2D rendering
- File API
- Web Workers (for future optimization)

### 8. Performance Notes

- The emulator runs at ~60 FPS on modern hardware
- CPU-intensive games may affect performance
- Mobile devices may experience slower rendering