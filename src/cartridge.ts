/**
 * Cartridge Implementation for NES Emulator
 * Handles loading and parsing of .nes ROM files
 */

export interface CartridgeHeader {
    prgRomSize: number;
    chrRomSize: number;
    mapper: number;
    mirroring: number;
    hasBattery: boolean;
    hasTrainer: boolean;
    fourScreen: boolean;
}

export enum MirroringType {
    HORIZONTAL = 0,
    VERTICAL = 1,
    FOUR_SCREEN = 2
}

export class Cartridge {
    public header: CartridgeHeader;
    public prgRom: Uint8Array;
    public chrRom: Uint8Array;
    public prgRam: Uint8Array;
    public trainer: Uint8Array | null = null;

    private mapper: Mapper;
    private valid: boolean = false;

    constructor() {
        this.header = {
            prgRomSize: 0,
            chrRomSize: 0,
            mapper: 0,
            mirroring: 0,
            hasBattery: false,
            hasTrainer: false,
            fourScreen: false
        };
        this.prgRom = new Uint8Array(0);
        this.chrRom = new Uint8Array(0);
        this.prgRam = new Uint8Array(0x2000); // 8KB PRG RAM
        this.mapper = new Mapper0(this);
    }

    public loadRom(romData: Uint8Array): boolean {
        if (romData.length < 16) {
            console.error('ROM file too small');
            return false;
        }

        // Check for "NES" magic bytes and 0x1A
        if (romData[0] !== 0x4E || romData[1] !== 0x45 || romData[2] !== 0x53 || romData[3] !== 0x1A) {
            console.error('Invalid NES ROM header');
            return false;
        }

        // Parse header
        this.header.prgRomSize = romData[4] * 16384; // 16KB units
        this.header.chrRomSize = romData[5] * 8192;  // 8KB units
        
        const flags6 = romData[6];
        const flags7 = romData[7];
        
        this.header.mirroring = (flags6 & 0x01);
        this.header.hasBattery = (flags6 & 0x02) !== 0;
        this.header.hasTrainer = (flags6 & 0x04) !== 0;
        this.header.fourScreen = (flags6 & 0x08) !== 0;
        
        this.header.mapper = (flags6 >> 4) | (flags7 & 0xF0);

        console.log(`ROM Info:
            PRG ROM: ${this.header.prgRomSize / 1024}KB
            CHR ROM: ${this.header.chrRomSize / 1024}KB
            Mapper: ${this.header.mapper}
            Mirroring: ${this.header.fourScreen ? 'Four-screen' : this.header.mirroring ? 'Vertical' : 'Horizontal'}
            Battery: ${this.header.hasBattery}
            Trainer: ${this.header.hasTrainer}`);

        let offset = 16;

        // Skip trainer if present
        if (this.header.hasTrainer) {
            this.trainer = new Uint8Array(romData.slice(offset, offset + 512));
            offset += 512;
        }

        // Load PRG ROM
        if (this.header.prgRomSize > 0) {
            this.prgRom = new Uint8Array(romData.slice(offset, offset + this.header.prgRomSize));
            offset += this.header.prgRomSize;
        }

        // Load CHR ROM (or create CHR RAM if size is 0)
        if (this.header.chrRomSize > 0) {
            this.chrRom = new Uint8Array(romData.slice(offset, offset + this.header.chrRomSize));
        } else {
            this.chrRom = new Uint8Array(0x2000); // 8KB CHR RAM
        }

        // Initialize mapper
        this.initializeMapper();

        this.valid = true;
        return true;
    }

    private initializeMapper(): void {
        switch (this.header.mapper) {
            case 0:
                this.mapper = new Mapper0(this);
                break;
            case 1:
                this.mapper = new Mapper1(this);
                break;
            case 2:
                this.mapper = new Mapper2(this);
                break;
            case 3:
                this.mapper = new Mapper3(this);
                break;
            default:
                console.warn(`Mapper ${this.header.mapper} not implemented, using NROM (0)`);
                this.mapper = new Mapper0(this);
                break;
        }
    }

    public cpuRead(address: number): number {
        return this.mapper.cpuRead(address);
    }

    public cpuWrite(address: number, value: number): void {
        this.mapper.cpuWrite(address, value);
    }

    public ppuRead(address: number): number {
        return this.mapper.ppuRead(address);
    }

    public ppuWrite(address: number, value: number): void {
        this.mapper.ppuWrite(address, value);
    }

    public getMirroring(): MirroringType {
        if (this.header.fourScreen) {
            return MirroringType.FOUR_SCREEN;
        }
        return this.header.mirroring === 0 ? MirroringType.HORIZONTAL : MirroringType.VERTICAL;
    }

    public isValid(): boolean {
        return this.valid;
    }

    public getCHRData(): Uint8Array {
        return this.chrRom;
    }

    public reset(): void {
        this.mapper.reset();
    }

    public irqState(): boolean {
        return this.mapper.irqState();
    }

    public irqClear(): void {
        this.mapper.irqClear();
    }

    public scanline(): void {
        this.mapper.scanline();
    }
}

// Base Mapper class
abstract class Mapper {
    protected cartridge: Cartridge;

    constructor(cartridge: Cartridge) {
        this.cartridge = cartridge;
    }

    abstract cpuRead(address: number): number;
    abstract cpuWrite(address: number, value: number): void;
    abstract ppuRead(address: number): number;
    abstract ppuWrite(address: number, value: number): void;
    abstract reset(): void;

    public irqState(): boolean {
        return false;
    }

    public irqClear(): void {
        // Default implementation - do nothing
    }

    public scanline(): void {
        // Default implementation - do nothing
    }
}

// Mapper 0 - NROM
class Mapper0 extends Mapper {
    constructor(cartridge: Cartridge) {
        super(cartridge);
    }

    public cpuRead(address: number): number {
        if (address >= 0x6000 && address <= 0x7FFF) {
            // PRG RAM
            return this.cartridge.prgRam[address - 0x6000];
        } else if (address >= 0x8000 && address <= 0xFFFF) {
            // PRG ROM
            const prgAddress = address - 0x8000;
            if (this.cartridge.header.prgRomSize === 16384) {
                // 16KB: Mirror the upper half
                return this.cartridge.prgRom[prgAddress % 16384];
            } else {
                // 32KB: Direct mapping
                return this.cartridge.prgRom[prgAddress];
            }
        }
        return 0;
    }

    public cpuWrite(address: number, value: number): void {
        if (address >= 0x6000 && address <= 0x7FFF) {
            // PRG RAM
            this.cartridge.prgRam[address - 0x6000] = value;
        }
        // NROM has no mapper registers
    }

    public ppuRead(address: number): number {
        if (address <= 0x1FFF) {
            return this.cartridge.chrRom[address];
        }
        return 0;
    }

    public ppuWrite(address: number, value: number): void {
        if (address <= 0x1FFF && this.cartridge.header.chrRomSize === 0) {
            // CHR RAM
            this.cartridge.chrRom[address] = value;
        }
    }

    public reset(): void {
        // Nothing to reset for NROM
    }
}

// Mapper 1 - MMC1 (SxROM)
class Mapper1 extends Mapper {
    private shiftRegister: number = 0x10;
    private writeCount: number = 0;
    private control: number = 0x1C;
    private chrBank0: number = 0;
    private chrBank1: number = 0;
    private prgBank: number = 0;

    constructor(cartridge: Cartridge) {
        super(cartridge);
    }

    public cpuRead(address: number): number {
        if (address >= 0x6000 && address <= 0x7FFF) {
            return this.cartridge.prgRam[address - 0x6000];
        } else if (address >= 0x8000 && address <= 0xFFFF) {
            const prgMode = (this.control >> 2) & 0x03;
            let bank = 0;
            
            if (prgMode === 0 || prgMode === 1) {
                // 32KB mode
                bank = (this.prgBank >> 1) * 32768;
            } else if (prgMode === 2) {
                // Fix first bank at 0x8000, switch 16KB bank at 0xC000
                if (address < 0xC000) {
                    bank = 0;
                } else {
                    bank = this.prgBank * 16384;
                }
            } else {
                // Fix last bank at 0xC000, switch 16KB bank at 0x8000
                if (address < 0xC000) {
                    bank = this.prgBank * 16384;
                } else {
                    bank = (this.cartridge.header.prgRomSize / 16384 - 1) * 16384;
                }
            }
            
            return this.cartridge.prgRom[bank + (address & 0x3FFF)];
        }
        return 0;
    }

    public cpuWrite(address: number, value: number): void {
        if (address >= 0x6000 && address <= 0x7FFF) {
            this.cartridge.prgRam[address - 0x6000] = value;
        } else if (address >= 0x8000 && address <= 0xFFFF) {
            if ((value & 0x80) !== 0) {
                // Reset
                this.shiftRegister = 0x10;
                this.writeCount = 0;
                this.control |= 0x0C;
            } else {
                this.shiftRegister = (this.shiftRegister >> 1) | ((value & 0x01) << 4);
                this.writeCount++;
                
                if (this.writeCount === 5) {
                    const reg = (address >> 13) & 0x03;
                    const data = this.shiftRegister;
                    
                    switch (reg) {
                        case 0: // Control
                            this.control = data;
                            break;
                        case 1: // CHR bank 0
                            this.chrBank0 = data;
                            break;
                        case 2: // CHR bank 1
                            this.chrBank1 = data;
                            break;
                        case 3: // PRG bank
                            this.prgBank = data & 0x0F;
                            break;
                    }
                    
                    this.shiftRegister = 0x10;
                    this.writeCount = 0;
                }
            }
        }
    }

    public ppuRead(address: number): number {
        if (address <= 0x1FFF) {
            if (this.cartridge.header.chrRomSize === 0) {
                return this.cartridge.chrRom[address];
            }
            
            const chrMode = (this.control >> 4) & 0x01;
            let bank = 0;
            
            if (chrMode === 0) {
                // 8KB mode
                bank = (this.chrBank0 >> 1) * 8192;
            } else {
                // 4KB mode
                if (address < 0x1000) {
                    bank = this.chrBank0 * 4096;
                } else {
                    bank = this.chrBank1 * 4096;
                }
            }
            
            return this.cartridge.chrRom[bank + (address & (chrMode === 0 ? 0x1FFF : 0x0FFF))];
        }
        return 0;
    }

    public ppuWrite(address: number, value: number): void {
        if (address <= 0x1FFF && this.cartridge.header.chrRomSize === 0) {
            this.cartridge.chrRom[address] = value;
        }
    }

    public reset(): void {
        this.shiftRegister = 0x10;
        this.writeCount = 0;
        this.control = 0x1C;
        this.chrBank0 = 0;
        this.chrBank1 = 0;
        this.prgBank = 0;
    }
}

// Mapper 2 - UxROM
class Mapper2 extends Mapper {
    private bankSelect: number = 0;

    constructor(cartridge: Cartridge) {
        super(cartridge);
    }

    public cpuRead(address: number): number {
        if (address >= 0x8000 && address <= 0xBFFF) {
            // Switchable 16KB bank
            const bank = this.bankSelect * 16384;
            return this.cartridge.prgRom[bank + (address - 0x8000)];
        } else if (address >= 0xC000 && address <= 0xFFFF) {
            // Fixed last 16KB bank
            const bank = (this.cartridge.header.prgRomSize / 16384 - 1) * 16384;
            return this.cartridge.prgRom[bank + (address - 0xC000)];
        }
        return 0;
    }

    public cpuWrite(address: number, value: number): void {
        if (address >= 0x8000 && address <= 0xFFFF) {
            this.bankSelect = value & 0x0F;
        }
    }

    public ppuRead(address: number): number {
        if (address <= 0x1FFF) {
            return this.cartridge.chrRom[address];
        }
        return 0;
    }

    public ppuWrite(address: number, value: number): void {
        if (address <= 0x1FFF && this.cartridge.header.chrRomSize === 0) {
            this.cartridge.chrRom[address] = value;
        }
    }

    public reset(): void {
        this.bankSelect = 0;
    }
}

// Mapper 3 - CNROM
class Mapper3 extends Mapper {
    private bankSelect: number = 0;

    constructor(cartridge: Cartridge) {
        super(cartridge);
    }

    public cpuRead(address: number): number {
        if (address >= 0x8000 && address <= 0xFFFF) {
            const prgAddress = address - 0x8000;
            if (this.cartridge.header.prgRomSize === 16384) {
                return this.cartridge.prgRom[prgAddress % 16384];
            } else {
                return this.cartridge.prgRom[prgAddress];
            }
        }
        return 0;
    }

    public cpuWrite(address: number, value: number): void {
        if (address >= 0x8000 && address <= 0xFFFF) {
            this.bankSelect = value & 0x03;
        }
    }

    public ppuRead(address: number): number {
        if (address <= 0x1FFF) {
            const bank = this.bankSelect * 8192;
            return this.cartridge.chrRom[bank + address];
        }
        return 0;
    }

    public ppuWrite(address: number, value: number): void {
        // CNROM doesn't allow CHR writes
    }

    public reset(): void {
        this.bankSelect = 0;
    }
}