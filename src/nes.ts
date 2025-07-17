/**
 * Main NES System Implementation
 * Coordinates CPU, PPU, Cartridge, and Input
 */

import { CPU6502, CPUState } from './cpu.ts';
import { PPU, PPUState } from './ppu.ts';
import { Cartridge } from './cartridge.ts';

export interface NESState {
    cpu: CPUState;
    ppu: PPUState;
    ram: Uint8Array;
    controllers: number[];
}

export class NES {
    private cpu: CPU6502;
    private ppu: PPU;
    private cartridge: Cartridge;
    
    // System RAM
    private ram: Uint8Array = new Uint8Array(0x0800); // 2KB
    
    // Controllers
    private controller1: number = 0;
    private controller2: number = 0;
    private controller1Shift: number = 0;
    private controller2Shift: number = 0;
    private controllerStrobe: boolean = false;
    
    // Timing
    private cycles: number = 0;
    private systemClockCounter: number = 0;
    
    // DMA
    private dmaPage: number = 0;
    private dmaAddr: number = 0;
    private dmaData: number = 0;
    private dmaTransfer: boolean = false;
    private dmaDummy: boolean = true;
    
    // Audio (simplified)
    private audioSampleTime: number = 0;
    private audioSampleRate: number = 44100;
    private audioTime: number = 0;
    
    // Control flags
    public running: boolean = false;
    public paused: boolean = false;

    constructor() {
        this.cpu = new CPU6502(
            (address: number) => this.cpuRead(address),
            (address: number, value: number) => this.cpuWrite(address, value)
        );
        this.ppu = new PPU();
        this.cartridge = new Cartridge();
        
        this.reset();
    }

    public loadCartridge(romData: Uint8Array): boolean {
        if (!this.cartridge.loadRom(romData)) {
            return false;
        }
        
        // Load CHR data into PPU
        this.ppu.loadCHRRom(this.cartridge.getCHRData());
        
        this.reset();
        return true;
    }

    public reset(): void {
        this.cpu.reset();
        this.ppu.reset();
        this.cartridge.reset();
        
        this.ram.fill(0);
        this.controller1 = 0;
        this.controller2 = 0;
        this.controller1Shift = 0;
        this.controller2Shift = 0;
        this.controllerStrobe = false;
        
        this.cycles = 0;
        this.systemClockCounter = 0;
        this.dmaTransfer = false;
        this.dmaDummy = true;
        
        this.audioTime = 0;
    }

    public step(): boolean {
        let nmiTriggered = false;
        
        // Clock PPU 3 times for every CPU cycle
        this.ppu.step();
        if (this.systemClockCounter % 3 === 0) {
            // Handle DMA
            if (this.dmaTransfer) {
                if (this.dmaDummy) {
                    // Dummy cycles for DMA
                    if (this.systemClockCounter % 2 === 1) {
                        this.dmaDummy = false;
                    }
                } else {
                    // Actual DMA transfer
                    if (this.systemClockCounter % 2 === 0) {
                        // Read cycle
                        this.dmaData = this.cpuRead((this.dmaPage << 8) | this.dmaAddr);
                    } else {
                        // Write cycle
                        this.ppu.oam[this.dmaAddr] = this.dmaData;
                        this.dmaAddr++;
                        
                        if (this.dmaAddr === 0x00) {
                            this.dmaTransfer = false;
                            this.dmaDummy = true;
                        }
                    }
                }
            } else {
                // Normal CPU operation
                this.cpu.step();
            }
        }
        
        // Check for PPU NMI
        if (this.ppu.step()) {
            nmiTriggered = true;
        }
        
        // Trigger NMI if requested
        if (nmiTriggered) {
            this.cpu.triggerNMI();
        }
        
        // Check for cartridge IRQ
        if (this.cartridge.irqState()) {
            this.cartridge.irqClear();
            this.cpu.triggerIRQ();
        }
        
        // PPU step again
        this.ppu.step();
        
        this.systemClockCounter++;
        
        // Audio timing (simplified)
        this.audioTime += 1.0 / 5369318.0; // NES master clock
        if (this.audioTime >= 1.0 / this.audioSampleRate) {
            this.audioTime -= 1.0 / this.audioSampleRate;
            this.audioSampleTime = this.audioTime;
        }
        
        return this.systemClockCounter % 3 === 0;
    }

    // CPU Bus
    private cpuRead(address: number): number {
        address &= 0xFFFF;
        
        if (address >= 0x0000 && address <= 0x1FFF) {
            // RAM (2KB, mirrored 4 times)
            return this.ram[address & 0x07FF];
        } else if (address >= 0x2000 && address <= 0x3FFF) {
            // PPU registers (8 bytes, mirrored)
            return this.ppu.readRegister(address);
        } else if (address === 0x4014) {
            // DMA register (write-only, returns 0)
            return 0;
        } else if (address === 0x4016) {
            // Controller 1
            const data = (this.controller1Shift & 0x80) > 0 ? 1 : 0;
            this.controller1Shift <<= 1;
            return data;
        } else if (address === 0x4017) {
            // Controller 2
            const data = (this.controller2Shift & 0x80) > 0 ? 1 : 0;
            this.controller2Shift <<= 1;
            return data;
        } else if (address >= 0x4000 && address <= 0x4017) {
            // APU registers (simplified - return 0)
            return 0;
        } else if (address >= 0x4018 && address <= 0x401F) {
            // APU and I/O functionality that is normally disabled
            return 0;
        } else if (address >= 0x4020 && address <= 0xFFFF) {
            // Cartridge space
            return this.cartridge.cpuRead(address);
        }
        
        return 0;
    }

    private cpuWrite(address: number, value: number): void {
        address &= 0xFFFF;
        value &= 0xFF;
        
        if (address >= 0x0000 && address <= 0x1FFF) {
            // RAM (2KB, mirrored 4 times)
            this.ram[address & 0x07FF] = value;
        } else if (address >= 0x2000 && address <= 0x3FFF) {
            // PPU registers (8 bytes, mirrored)
            this.ppu.writeRegister(address, value);
        } else if (address === 0x4014) {
            // DMA
            this.dmaPage = value;
            this.dmaAddr = 0x00;
            this.dmaTransfer = true;
        } else if (address === 0x4016) {
            // Controller strobe
            this.controllerStrobe = (value & 0x01) !== 0;
            if (this.controllerStrobe) {
                this.controller1Shift = this.controller1;
                this.controller2Shift = this.controller2;
            }
        } else if (address >= 0x4000 && address <= 0x4017) {
            // APU registers (simplified - ignore for now)
        } else if (address >= 0x4020 && address <= 0xFFFF) {
            // Cartridge space
            this.cartridge.cpuWrite(address, value);
        }
    }

    // Input handling
    public setController1(state: number): void {
        this.controller1 = state;
    }

    public setController2(state: number): void {
        this.controller2 = state;
    }

    // Get screen data
    public getScreenData(): Uint8Array {
        return this.ppu.getPixels();
    }

    // Run for one frame
    public runFrame(): void {
        if (this.paused || !this.running) {
            return;
        }
        
        let frameCycles = 0;
        const targetCycles = 29781; // Approximately one frame worth of cycles
        
        while (frameCycles < targetCycles) {
            this.step();
            frameCycles++;
        }
    }

    // Audio (simplified - no actual audio implementation)
    public getAudioSample(): number {
        return 0; // Silent for now
    }

    // System state
    public getCPUState(): CPUState {
        return this.cpu.getState();
    }

    public getPPUState(): PPUState {
        return this.ppu.getState();
    }

    public getSystemState(): NESState {
        return {
            cpu: this.cpu.getState(),
            ppu: this.ppu.getState(),
            ram: new Uint8Array(this.ram),
            controllers: [this.controller1, this.controller2]
        };
    }

    public setSystemState(state: NESState): void {
        this.cpu.setState(state.cpu);
        this.ppu.setState(state.ppu);
        this.ram.set(state.ram);
        this.controller1 = state.controllers[0];
        this.controller2 = state.controllers[1];
    }

    // Control methods
    public start(): void {
        this.running = true;
        this.paused = false;
    }

    public pause(): void {
        this.paused = !this.paused;
    }

    public stop(): void {
        this.running = false;
        this.paused = false;
        this.reset();
    }

    // Information methods
    public isRunning(): boolean {
        return this.running && !this.paused;
    }

    public isPaused(): boolean {
        return this.paused;
    }

    public hasCartridge(): boolean {
        return this.cartridge.isValid();
    }

    public getCartridgeInfo(): any {
        if (!this.cartridge.isValid()) {
            return null;
        }
        
        return {
            prgRomSize: this.cartridge.header.prgRomSize,
            chrRomSize: this.cartridge.header.chrRomSize,
            mapper: this.cartridge.header.mapper,
            mirroring: this.cartridge.getMirroring(),
            hasBattery: this.cartridge.header.hasBattery
        };
    }

    // Performance monitoring
    public getCycleCount(): number {
        return this.systemClockCounter;
    }

    public getFrameCount(): number {
        return this.ppu.frame;
    }
}

// Controller button mapping
export enum ControllerButton {
    A = 0x01,
    B = 0x02,
    SELECT = 0x04,
    START = 0x08,
    UP = 0x10,
    DOWN = 0x20,
    LEFT = 0x40,
    RIGHT = 0x80
}