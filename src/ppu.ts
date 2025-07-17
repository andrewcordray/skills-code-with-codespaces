/**
 * PPU (Picture Processing Unit) Implementation for NES Emulator
 * Handles rendering graphics to the screen
 */

export interface PPUState {
    v: number;      // Current VRAM address
    t: number;      // Temporary VRAM address
    x: number;      // Fine X scroll
    w: boolean;     // Write toggle
    scanline: number;
    cycle: number;
    frame: number;
}

export class PPU {
    // PPU Registers
    public ctrl: number = 0;      // $2000
    public mask: number = 0;      // $2001
    public status: number = 0;    // $2002
    public oamAddr: number = 0;   // $2003
    public oamData: number = 0;   // $2004
    public scroll: number = 0;    // $2005
    public addr: number = 0;      // $2006
    public data: number = 0;      // $2007

    // Internal state
    public v: number = 0;         // Current VRAM address
    public t: number = 0;         // Temporary VRAM address
    public x: number = 0;         // Fine X scroll
    public w: boolean = false;    // Write toggle

    // Timing
    public scanline: number = 0;
    public cycle: number = 0;
    public frame: number = 0;

    // Memory
    public vram: Uint8Array = new Uint8Array(0x4000);     // 16KB VRAM
    public oam: Uint8Array = new Uint8Array(256);         // Object Attribute Memory
    public paletteRam: Uint8Array = new Uint8Array(32);   // Palette RAM

    // Pattern tables (CHR ROM)
    public chrRom: Uint8Array | null = null;

    // Screen buffer
    public pixels: Uint8Array = new Uint8Array(256 * 240 * 4); // RGBA

    // Background shift registers
    private bgShiftPatternLo: number = 0;
    private bgShiftPatternHi: number = 0;
    private bgShiftAttribLo: number = 0;
    private bgShiftAttribHi: number = 0;

    // Background latches
    private bgNextTileId: number = 0;
    private bgNextTileAttrib: number = 0;
    private bgNextTileLsb: number = 0;
    private bgNextTileMsb: number = 0;

    // Sprite data
    private spriteShiftPatternLo: number[] = new Array(8).fill(0);
    private spriteShiftPatternHi: number[] = new Array(8).fill(0);
    private spritePositions: number[] = new Array(8).fill(0);
    private spritePriorities: number[] = new Array(8).fill(0);
    private spriteIndexes: number[] = new Array(8).fill(0);
    private spriteCount: number = 0;
    private sprite0HitPossible: boolean = false;
    private sprite0BeingRendered: boolean = false;

    // NES palette
    private static readonly PALETTE: number[] = [
        0x666666, 0x002A88, 0x1412A7, 0x3B00A4, 0x5C007E, 0x6E0040, 0x6C0600, 0x561D00,
        0x333500, 0x0B4800, 0x005200, 0x004F08, 0x00404D, 0x000000, 0x000000, 0x000000,
        0xADADAD, 0x155FD9, 0x4240FF, 0x7527FE, 0xA01ACC, 0xB71E7B, 0xB53120, 0x994E00,
        0x6B6D00, 0x388700, 0x0C9300, 0x008F32, 0x007C8D, 0x000000, 0x000000, 0x000000,
        0xFFFEFF, 0x64B0FF, 0x9290FF, 0xC676FF, 0xF36AFF, 0xFE6ECC, 0xFE8170, 0xEA9E22,
        0xBCBE00, 0x88D800, 0x5CE430, 0x45E082, 0x48CDDE, 0x4F4F4F, 0x000000, 0x000000,
        0xFFFEFF, 0xC0DFFF, 0xD3D2FF, 0xE8C8FF, 0xFBC2FF, 0xFEC4EA, 0xFECCC5, 0xF7D8A5,
        0xE4E594, 0xCFEF96, 0xBDF4AB, 0xB3F3CC, 0xB5EBF2, 0xB8B8B8, 0x000000, 0x000000
    ];

    constructor() {
        this.reset();
    }

    public reset(): void {
        this.ctrl = 0;
        this.mask = 0;
        this.status = 0;
        this.oamAddr = 0;
        this.v = 0;
        this.t = 0;
        this.x = 0;
        this.w = false;
        this.scanline = 0;
        this.cycle = 0;
        this.frame = 0;
        
        this.vram.fill(0);
        this.oam.fill(0);
        this.paletteRam.fill(0);
        this.pixels.fill(0);
    }

    public loadCHRRom(chrData: Uint8Array): void {
        this.chrRom = new Uint8Array(chrData);
    }

    // PPU Register access
    public readRegister(address: number): number {
        switch (address & 0x2007) {
            case 0x2002: // PPU Status
                const result = this.status;
                this.status &= 0x7F; // Clear VBlank flag
                this.w = false; // Reset write toggle
                return result;

            case 0x2004: // OAM Data
                return this.oam[this.oamAddr];

            case 0x2007: // PPU Data
                const data = this.readVRAM(this.v);
                this.v = (this.v + (this.getVRAMIncrement())) & 0x7FFF;
                return data;

            default:
                return 0;
        }
    }

    public writeRegister(address: number, value: number): void {
        switch (address & 0x2007) {
            case 0x2000: // PPU Control
                this.ctrl = value;
                this.t = (this.t & 0xF3FF) | ((value & 0x03) << 10);
                break;

            case 0x2001: // PPU Mask
                this.mask = value;
                break;

            case 0x2003: // OAM Address
                this.oamAddr = value;
                break;

            case 0x2004: // OAM Data
                this.oam[this.oamAddr] = value;
                this.oamAddr = (this.oamAddr + 1) & 0xFF;
                break;

            case 0x2005: // PPU Scroll
                if (!this.w) {
                    // First write (X)
                    this.t = (this.t & 0xFFE0) | ((value >> 3) & 0x1F);
                    this.x = value & 0x07;
                } else {
                    // Second write (Y)
                    this.t = (this.t & 0x8FFF) | ((value & 0x07) << 12);
                    this.t = (this.t & 0xFC1F) | ((value & 0xF8) << 2);
                }
                this.w = !this.w;
                break;

            case 0x2006: // PPU Address
                if (!this.w) {
                    // First write (high byte)
                    this.t = (this.t & 0x80FF) | ((value & 0x3F) << 8);
                } else {
                    // Second write (low byte)
                    this.t = (this.t & 0xFF00) | value;
                    this.v = this.t;
                }
                this.w = !this.w;
                break;

            case 0x2007: // PPU Data
                this.writeVRAM(this.v, value);
                this.v = (this.v + this.getVRAMIncrement()) & 0x7FFF;
                break;
        }
    }

    private getVRAMIncrement(): number {
        return (this.ctrl & 0x04) ? 32 : 1;
    }

    private readVRAM(address: number): number {
        address &= 0x3FFF;

        if (address < 0x2000) {
            // Pattern tables (CHR ROM)
            if (this.chrRom) {
                return this.chrRom[address];
            }
            return 0;
        } else if (address < 0x3F00) {
            // Name tables
            return this.vram[this.mirrorAddress(address)];
        } else {
            // Palette RAM
            address &= 0x1F;
            if (address === 0x10) address = 0x00;
            if (address === 0x14) address = 0x04;
            if (address === 0x18) address = 0x08;
            if (address === 0x1C) address = 0x0C;
            return this.paletteRam[address];
        }
    }

    private writeVRAM(address: number, value: number): void {
        address &= 0x3FFF;

        if (address < 0x2000) {
            // Pattern tables (CHR ROM) - usually read-only
            if (this.chrRom && address < this.chrRom.length) {
                // Some mappers allow writing to CHR ROM
                // For now, ignore writes
            }
        } else if (address < 0x3F00) {
            // Name tables
            this.vram[this.mirrorAddress(address)] = value;
        } else {
            // Palette RAM
            address &= 0x1F;
            if (address === 0x10) address = 0x00;
            if (address === 0x14) address = 0x04;
            if (address === 0x18) address = 0x08;
            if (address === 0x1C) address = 0x0C;
            this.paletteRam[address] = value;
        }
    }

    private mirrorAddress(address: number): number {
        // Simple horizontal mirroring for now
        // In a full emulator, this would depend on the cartridge mirroring mode
        address = (address - 0x2000) % 0x1000;
        if (address >= 0x800) {
            address -= 0x800;
        }
        return address;
    }

    // Main PPU step function
    public step(): boolean {
        let nmiTriggered = false;

        if (this.scanline >= -1 && this.scanline < 240) {
            // Visible scanlines and pre-render scanline

            if (this.scanline === 0 && this.cycle === 0) {
                // Idle cycle
                this.cycle = 1;
            }

            if (this.scanline === -1 && this.cycle === 1) {
                // Clear VBlank and sprite 0 hit flags
                this.status &= 0x9F;
                this.sprite0HitPossible = false;
                this.sprite0BeingRendered = false;
            }

            if ((this.cycle >= 2 && this.cycle < 258) || (this.cycle >= 321 && this.cycle < 338)) {
                this.updateShifters();

                switch ((this.cycle - 1) % 8) {
                    case 0:
                        this.loadBackgroundShifters();
                        this.bgNextTileId = this.readVRAM(0x2000 | (this.v & 0x0FFF));
                        break;
                    case 2:
                        this.bgNextTileAttrib = this.readVRAM(0x23C0 | (this.v & 0x0C00) | ((this.v >> 4) & 0x38) | ((this.v >> 2) & 0x07));
                        if ((this.v & 0x0040) !== 0) this.bgNextTileAttrib >>= 4;
                        if ((this.v & 0x0002) !== 0) this.bgNextTileAttrib >>= 2;
                        this.bgNextTileAttrib &= 0x03;
                        break;
                    case 4:
                        this.bgNextTileLsb = this.readVRAM(((this.ctrl & 0x10) << 8) + (this.bgNextTileId << 4) + ((this.v >> 12) & 0x07));
                        break;
                    case 6:
                        this.bgNextTileMsb = this.readVRAM(((this.ctrl & 0x10) << 8) + (this.bgNextTileId << 4) + ((this.v >> 12) & 0x07) + 8);
                        break;
                    case 7:
                        this.incrementScrollX();
                        break;
                }
            }

            if (this.cycle === 256) {
                this.incrementScrollY();
            }

            if (this.cycle === 257) {
                this.loadBackgroundShifters();
                this.transferAddressX();
            }

            if (this.cycle === 338 || this.cycle === 340) {
                this.bgNextTileId = this.readVRAM(0x2000 | (this.v & 0x0FFF));
            }

            if (this.scanline === -1 && this.cycle >= 280 && this.cycle < 305) {
                this.transferAddressY();
            }

            // Sprite evaluation and rendering
            if (this.cycle === 257 && this.scanline >= 0) {
                this.evaluateSprites();
            }
        }

        if (this.scanline === 240) {
            // Post-render scanline, do nothing
        }

        if (this.scanline >= 241 && this.scanline < 261) {
            if (this.scanline === 241 && this.cycle === 1) {
                // Enter VBlank
                this.status |= 0x80;
                if ((this.ctrl & 0x80) !== 0) {
                    nmiTriggered = true;
                }
            }
        }

        // Render pixel
        if (this.scanline >= 0 && this.scanline < 240 && this.cycle >= 1 && this.cycle < 257) {
            this.renderPixel();
        }

        // Advance timing
        this.cycle++;
        if (this.cycle >= 341) {
            this.cycle = 0;
            this.scanline++;
            if (this.scanline >= 261) {
                this.scanline = -1;
                this.frame++;
            }
        }

        return nmiTriggered;
    }

    private updateShifters(): void {
        if ((this.mask & 0x08) !== 0) {
            this.bgShiftPatternLo <<= 1;
            this.bgShiftPatternHi <<= 1;
            this.bgShiftAttribLo <<= 1;
            this.bgShiftAttribHi <<= 1;
        }

        if ((this.mask & 0x10) !== 0 && this.cycle >= 1 && this.cycle < 258) {
            for (let i = 0; i < this.spriteCount; i++) {
                if (this.spritePositions[i] > 0) {
                    this.spritePositions[i]--;
                } else {
                    this.spriteShiftPatternLo[i] <<= 1;
                    this.spriteShiftPatternHi[i] <<= 1;
                }
            }
        }
    }

    private loadBackgroundShifters(): void {
        this.bgShiftPatternLo = (this.bgShiftPatternLo & 0xFF00) | this.bgNextTileLsb;
        this.bgShiftPatternHi = (this.bgShiftPatternHi & 0xFF00) | this.bgNextTileMsb;
        this.bgShiftAttribLo = (this.bgShiftAttribLo & 0xFF00) | ((this.bgNextTileAttrib & 0x01) ? 0xFF : 0x00);
        this.bgShiftAttribHi = (this.bgShiftAttribHi & 0xFF00) | ((this.bgNextTileAttrib & 0x02) ? 0xFF : 0x00);
    }

    private incrementScrollX(): void {
        if ((this.mask & 0x18) !== 0) {
            if ((this.v & 0x001F) === 31) {
                this.v &= 0xFFE0;
                this.v ^= 0x0400;
            } else {
                this.v++;
            }
        }
    }

    private incrementScrollY(): void {
        if ((this.mask & 0x18) !== 0) {
            if ((this.v & 0x7000) !== 0x7000) {
                this.v += 0x1000;
            } else {
                this.v &= 0x8FFF;
                let y = (this.v & 0x03E0) >> 5;
                if (y === 29) {
                    y = 0;
                    this.v ^= 0x0800;
                } else if (y === 31) {
                    y = 0;
                } else {
                    y++;
                }
                this.v = (this.v & 0xFC1F) | (y << 5);
            }
        }
    }

    private transferAddressX(): void {
        if ((this.mask & 0x18) !== 0) {
            this.v = (this.v & 0xFBE0) | (this.t & 0x041F);
        }
    }

    private transferAddressY(): void {
        if ((this.mask & 0x18) !== 0) {
            this.v = (this.v & 0x041F) | (this.t & 0xFBE0);
        }
    }

    private evaluateSprites(): void {
        this.spriteCount = 0;
        this.sprite0HitPossible = false;

        for (let i = 0; i < 8; i++) {
            this.spriteShiftPatternLo[i] = 0;
            this.spriteShiftPatternHi[i] = 0;
        }

        let oamEntry = 0;
        while (oamEntry < 64 && this.spriteCount < 9) {
            const diff = this.scanline - this.oam[oamEntry * 4];
            if (diff >= 0 && diff < ((this.ctrl & 0x20) ? 16 : 8) && this.spriteCount < 8) {
                if (this.spriteCount < 8) {
                    if (oamEntry === 0) {
                        this.sprite0HitPossible = true;
                    }

                    this.spritePositions[this.spriteCount] = this.oam[oamEntry * 4 + 3];
                    this.spritePriorities[this.spriteCount] = (this.oam[oamEntry * 4 + 2] & 0x20) === 0 ? 1 : 0;
                    this.spriteIndexes[this.spriteCount] = oamEntry;

                    let spritePatternBitsLo: number, spritePatternBitsHi: number;
                    let spritePatternAddrLo: number, spritePatternAddrHi: number;

                    if ((this.ctrl & 0x20) === 0) {
                        // 8x8 sprites
                        if ((this.oam[oamEntry * 4 + 2] & 0x80) === 0) {
                            // Normal orientation
                            spritePatternAddrLo = ((this.ctrl & 0x08) << 9) | (this.oam[oamEntry * 4 + 1] << 4) | diff;
                        } else {
                            // Flipped vertically
                            spritePatternAddrLo = ((this.ctrl & 0x08) << 9) | (this.oam[oamEntry * 4 + 1] << 4) | (7 - diff);
                        }
                    } else {
                        // 8x16 sprites
                        if ((this.oam[oamEntry * 4 + 2] & 0x80) === 0) {
                            // Normal orientation
                            if (diff < 8) {
                                spritePatternAddrLo = ((this.oam[oamEntry * 4 + 1] & 0x01) << 12) | ((this.oam[oamEntry * 4 + 1] & 0xFE) << 4) | diff;
                            } else {
                                spritePatternAddrLo = ((this.oam[oamEntry * 4 + 1] & 0x01) << 12) | (((this.oam[oamEntry * 4 + 1] & 0xFE) + 1) << 4) | (diff - 8);
                            }
                        } else {
                            // Flipped vertically
                            if (diff < 8) {
                                spritePatternAddrLo = ((this.oam[oamEntry * 4 + 1] & 0x01) << 12) | (((this.oam[oamEntry * 4 + 1] & 0xFE) + 1) << 4) | (7 - diff);
                            } else {
                                spritePatternAddrLo = ((this.oam[oamEntry * 4 + 1] & 0x01) << 12) | ((this.oam[oamEntry * 4 + 1] & 0xFE) << 4) | (15 - diff);
                            }
                        }
                    }

                    spritePatternAddrHi = spritePatternAddrLo + 8;
                    spritePatternBitsLo = this.readVRAM(spritePatternAddrLo);
                    spritePatternBitsHi = this.readVRAM(spritePatternAddrHi);

                    if ((this.oam[oamEntry * 4 + 2] & 0x40) !== 0) {
                        // Flip horizontally
                        spritePatternBitsLo = this.flipByte(spritePatternBitsLo);
                        spritePatternBitsHi = this.flipByte(spritePatternBitsHi);
                    }

                    this.spriteShiftPatternLo[this.spriteCount] = spritePatternBitsLo;
                    this.spriteShiftPatternHi[this.spriteCount] = spritePatternBitsHi;
                }
                this.spriteCount++;
            }
            oamEntry++;
        }

        if (this.spriteCount >= 8) {
            this.status |= 0x20; // Set sprite overflow flag
        }
    }

    private flipByte(b: number): number {
        b = (b & 0xF0) >> 4 | (b & 0x0F) << 4;
        b = (b & 0xCC) >> 2 | (b & 0x33) << 2;
        b = (b & 0xAA) >> 1 | (b & 0x55) << 1;
        return b;
    }

    private renderPixel(): void {
        let bgPixel = 0, bgPalette = 0;
        let fgPixel = 0, fgPalette = 0, fgPriority = 0;

        // Background
        if ((this.mask & 0x08) !== 0) {
            if ((this.mask & 0x02) !== 0 || this.cycle >= 9) {
                const bitMux = 0x8000 >> this.x;
                const p0Pixel = (this.bgShiftPatternLo & bitMux) > 0 ? 1 : 0;
                const p1Pixel = (this.bgShiftPatternHi & bitMux) > 0 ? 1 : 0;
                bgPixel = (p1Pixel << 1) | p0Pixel;

                const bgPal0 = (this.bgShiftAttribLo & bitMux) > 0 ? 1 : 0;
                const bgPal1 = (this.bgShiftAttribHi & bitMux) > 0 ? 1 : 0;
                bgPalette = (bgPal1 << 1) | bgPal0;
            }
        }

        // Sprites
        if ((this.mask & 0x10) !== 0) {
            if ((this.mask & 0x04) !== 0 || this.cycle >= 9) {
                this.sprite0BeingRendered = false;

                for (let i = 0; i < this.spriteCount && i < 8; i++) {
                    if (this.spritePositions[i] === 0) {
                        const fgPixelLo = (this.spriteShiftPatternLo[i] & 0x80) > 0 ? 1 : 0;
                        const fgPixelHi = (this.spriteShiftPatternHi[i] & 0x80) > 0 ? 1 : 0;
                        fgPixel = (fgPixelHi << 1) | fgPixelLo;

                        fgPalette = (this.oam[this.spriteIndexes[i] * 4 + 2] & 0x03) + 0x04;
                        fgPriority = this.spritePriorities[i];

                        if (fgPixel !== 0) {
                            if (this.spriteIndexes[i] === 0) {
                                this.sprite0BeingRendered = true;
                            }
                            break;
                        }
                    }
                }
            }
        }

        // Combine background and sprite pixels
        let pixel = 0, palette = 0;

        if (bgPixel === 0 && fgPixel === 0) {
            pixel = 0;
            palette = 0;
        } else if (bgPixel === 0 && fgPixel > 0) {
            pixel = fgPixel;
            palette = fgPalette;
        } else if (bgPixel > 0 && fgPixel === 0) {
            pixel = bgPixel;
            palette = bgPalette;
        } else if (bgPixel > 0 && fgPixel > 0) {
            if (fgPriority !== 0) {
                pixel = fgPixel;
                palette = fgPalette;
            } else {
                pixel = bgPixel;
                palette = bgPalette;
            }

            if (this.sprite0HitPossible && this.sprite0BeingRendered) {
                if ((this.mask & 0x18) === 0x18) {
                    if (!((this.mask & 0x06) === 0x06 && this.cycle >= 1 && this.cycle < 9)) {
                        this.status |= 0x40; // Set sprite 0 hit flag
                    }
                }
            }
        }

        // Get color from palette
        const colorIndex = this.readVRAM(0x3F00 + (palette << 2) + pixel) & 0x3F;
        const color = PPU.PALETTE[colorIndex];

        // Set pixel in buffer
        const pixelIndex = ((this.scanline * 256) + (this.cycle - 1)) * 4;
        if (pixelIndex >= 0 && pixelIndex < this.pixels.length - 3) {
            this.pixels[pixelIndex] = (color >> 16) & 0xFF;     // R
            this.pixels[pixelIndex + 1] = (color >> 8) & 0xFF;  // G
            this.pixels[pixelIndex + 2] = color & 0xFF;         // B
            this.pixels[pixelIndex + 3] = 255;                  // A
        }
    }

    public getPixels(): Uint8Array {
        return this.pixels;
    }

    public getState(): PPUState {
        return {
            v: this.v,
            t: this.t,
            x: this.x,
            w: this.w,
            scanline: this.scanline,
            cycle: this.cycle,
            frame: this.frame
        };
    }

    public setState(state: PPUState): void {
        this.v = state.v;
        this.t = state.t;
        this.x = state.x;
        this.w = state.w;
        this.scanline = state.scanline;
        this.cycle = state.cycle;
        this.frame = state.frame;
    }
}