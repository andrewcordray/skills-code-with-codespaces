/**
 * 6502 CPU Implementation for NES Emulator
 * Based on the MOS Technology 6502 processor used in the NES
 */

export interface CPUState {
    A: number;      // Accumulator
    X: number;      // X Index Register
    Y: number;      // Y Index Register
    SP: number;     // Stack Pointer
    PC: number;     // Program Counter
    flags: number;  // Status Flags
}

export enum CPUFlags {
    CARRY = 0x01,
    ZERO = 0x02,
    INTERRUPT_DISABLE = 0x04,
    DECIMAL = 0x08,
    BREAK = 0x10,
    UNUSED = 0x20,
    OVERFLOW = 0x40,
    NEGATIVE = 0x80
}

export class CPU6502 {
    // Registers
    public A: number = 0;      // Accumulator
    public X: number = 0;      // X Index Register
    public Y: number = 0;      // Y Index Register
    public SP: number = 0xFD;  // Stack Pointer
    public PC: number = 0;     // Program Counter
    public flags: number = 0x24; // Status Flags (with unused bit set)

    // Memory interface
    private memory: Uint8Array;
    private readMemory: (address: number) => number;
    private writeMemory: (address: number, value: number) => void;

    // Cycle counting
    public cycles: number = 0;
    private remainingCycles: number = 0;

    constructor(
        readMemory: (address: number) => number,
        writeMemory: (address: number, value: number) => void
    ) {
        this.readMemory = readMemory;
        this.writeMemory = writeMemory;
        this.memory = new Uint8Array(0x10000); // 64KB address space
    }

    public reset(): void {
        this.A = 0;
        this.X = 0;
        this.Y = 0;
        this.SP = 0xFD;
        this.flags = 0x24;
        
        // Read reset vector
        const low = this.readMemory(0xFFFC);
        const high = this.readMemory(0xFFFD);
        this.PC = (high << 8) | low;
        
        this.cycles = 0;
        this.remainingCycles = 8; // Reset takes 8 cycles
    }

    public step(): number {
        if (this.remainingCycles > 0) {
            this.remainingCycles--;
            this.cycles++;
            return 1;
        }

        const opcode = this.readMemory(this.PC);
        this.PC = (this.PC + 1) & 0xFFFF;

        const initialCycles = this.cycles;
        this.executeInstruction(opcode);
        
        return this.cycles - initialCycles;
    }

    private executeInstruction(opcode: number): void {
        switch (opcode) {
            // LDA - Load Accumulator
            case 0xA9: this.LDA_immediate(); break;
            case 0xA5: this.LDA_zeropage(); break;
            case 0xB5: this.LDA_zeropage_x(); break;
            case 0xAD: this.LDA_absolute(); break;
            case 0xBD: this.LDA_absolute_x(); break;
            case 0xB9: this.LDA_absolute_y(); break;
            case 0xA1: this.LDA_indirect_x(); break;
            case 0xB1: this.LDA_indirect_y(); break;

            // LDX - Load X Register
            case 0xA2: this.LDX_immediate(); break;
            case 0xA6: this.LDX_zeropage(); break;
            case 0xB6: this.LDX_zeropage_y(); break;
            case 0xAE: this.LDX_absolute(); break;
            case 0xBE: this.LDX_absolute_y(); break;

            // LDY - Load Y Register
            case 0xA0: this.LDY_immediate(); break;
            case 0xA4: this.LDY_zeropage(); break;
            case 0xB4: this.LDY_zeropage_x(); break;
            case 0xAC: this.LDY_absolute(); break;
            case 0xBC: this.LDY_absolute_x(); break;

            // STA - Store Accumulator
            case 0x85: this.STA_zeropage(); break;
            case 0x95: this.STA_zeropage_x(); break;
            case 0x8D: this.STA_absolute(); break;
            case 0x9D: this.STA_absolute_x(); break;
            case 0x99: this.STA_absolute_y(); break;
            case 0x81: this.STA_indirect_x(); break;
            case 0x91: this.STA_indirect_y(); break;

            // Transfer instructions
            case 0xAA: this.TAX(); break;
            case 0x8A: this.TXA(); break;
            case 0xA8: this.TAY(); break;
            case 0x98: this.TYA(); break;
            case 0xBA: this.TSX(); break;
            case 0x9A: this.TXS(); break;

            // Stack operations
            case 0x48: this.PHA(); break;
            case 0x68: this.PLA(); break;
            case 0x08: this.PHP(); break;
            case 0x28: this.PLP(); break;

            // Arithmetic
            case 0x69: this.ADC_immediate(); break;
            case 0x65: this.ADC_zeropage(); break;
            case 0x75: this.ADC_zeropage_x(); break;
            case 0x6D: this.ADC_absolute(); break;
            case 0x7D: this.ADC_absolute_x(); break;
            case 0x79: this.ADC_absolute_y(); break;
            case 0x61: this.ADC_indirect_x(); break;
            case 0x71: this.ADC_indirect_y(); break;

            case 0xE9: this.SBC_immediate(); break;
            case 0xE5: this.SBC_zeropage(); break;
            case 0xF5: this.SBC_zeropage_x(); break;
            case 0xED: this.SBC_absolute(); break;
            case 0xFD: this.SBC_absolute_x(); break;
            case 0xF9: this.SBC_absolute_y(); break;
            case 0xE1: this.SBC_indirect_x(); break;
            case 0xF1: this.SBC_indirect_y(); break;

            // Logical operations
            case 0x29: this.AND_immediate(); break;
            case 0x25: this.AND_zeropage(); break;
            case 0x35: this.AND_zeropage_x(); break;
            case 0x2D: this.AND_absolute(); break;
            case 0x3D: this.AND_absolute_x(); break;
            case 0x39: this.AND_absolute_y(); break;
            case 0x21: this.AND_indirect_x(); break;
            case 0x31: this.AND_indirect_y(); break;

            case 0x09: this.ORA_immediate(); break;
            case 0x05: this.ORA_zeropage(); break;
            case 0x15: this.ORA_zeropage_x(); break;
            case 0x0D: this.ORA_absolute(); break;
            case 0x1D: this.ORA_absolute_x(); break;
            case 0x19: this.ORA_absolute_y(); break;
            case 0x01: this.ORA_indirect_x(); break;
            case 0x11: this.ORA_indirect_y(); break;

            case 0x49: this.EOR_immediate(); break;
            case 0x45: this.EOR_zeropage(); break;
            case 0x55: this.EOR_zeropage_x(); break;
            case 0x4D: this.EOR_absolute(); break;
            case 0x5D: this.EOR_absolute_x(); break;
            case 0x59: this.EOR_absolute_y(); break;
            case 0x41: this.EOR_indirect_x(); break;
            case 0x51: this.EOR_indirect_y(); break;

            // Compare operations
            case 0xC9: this.CMP_immediate(); break;
            case 0xC5: this.CMP_zeropage(); break;
            case 0xD5: this.CMP_zeropage_x(); break;
            case 0xCD: this.CMP_absolute(); break;
            case 0xDD: this.CMP_absolute_x(); break;
            case 0xD9: this.CMP_absolute_y(); break;
            case 0xC1: this.CMP_indirect_x(); break;
            case 0xD1: this.CMP_indirect_y(); break;

            case 0xE0: this.CPX_immediate(); break;
            case 0xE4: this.CPX_zeropage(); break;
            case 0xEC: this.CPX_absolute(); break;

            case 0xC0: this.CPY_immediate(); break;
            case 0xC4: this.CPY_zeropage(); break;
            case 0xCC: this.CPY_absolute(); break;

            // Increment/Decrement
            case 0xE6: this.INC_zeropage(); break;
            case 0xF6: this.INC_zeropage_x(); break;
            case 0xEE: this.INC_absolute(); break;
            case 0xFE: this.INC_absolute_x(); break;
            case 0xE8: this.INX(); break;
            case 0xC8: this.INY(); break;

            case 0xC6: this.DEC_zeropage(); break;
            case 0xD6: this.DEC_zeropage_x(); break;
            case 0xCE: this.DEC_absolute(); break;
            case 0xDE: this.DEC_absolute_x(); break;
            case 0xCA: this.DEX(); break;
            case 0x88: this.DEY(); break;

            // Shifts and rotates
            case 0x0A: this.ASL_accumulator(); break;
            case 0x06: this.ASL_zeropage(); break;
            case 0x16: this.ASL_zeropage_x(); break;
            case 0x0E: this.ASL_absolute(); break;
            case 0x1E: this.ASL_absolute_x(); break;

            case 0x4A: this.LSR_accumulator(); break;
            case 0x46: this.LSR_zeropage(); break;
            case 0x56: this.LSR_zeropage_x(); break;
            case 0x4E: this.LSR_absolute(); break;
            case 0x5E: this.LSR_absolute_x(); break;

            case 0x2A: this.ROL_accumulator(); break;
            case 0x26: this.ROL_zeropage(); break;
            case 0x36: this.ROL_zeropage_x(); break;
            case 0x2E: this.ROL_absolute(); break;
            case 0x3E: this.ROL_absolute_x(); break;

            case 0x6A: this.ROR_accumulator(); break;
            case 0x66: this.ROR_zeropage(); break;
            case 0x76: this.ROR_zeropage_x(); break;
            case 0x6E: this.ROR_absolute(); break;
            case 0x7E: this.ROR_absolute_x(); break;

            // Jumps and calls
            case 0x4C: this.JMP_absolute(); break;
            case 0x6C: this.JMP_indirect(); break;
            case 0x20: this.JSR(); break;
            case 0x60: this.RTS(); break;

            // Branches
            case 0x10: this.BPL(); break;
            case 0x30: this.BMI(); break;
            case 0x50: this.BVC(); break;
            case 0x70: this.BVS(); break;
            case 0x90: this.BCC(); break;
            case 0xB0: this.BCS(); break;
            case 0xD0: this.BNE(); break;
            case 0xF0: this.BEQ(); break;

            // Flag operations
            case 0x18: this.CLC(); break;
            case 0x38: this.SEC(); break;
            case 0x58: this.CLI(); break;
            case 0x78: this.SEI(); break;
            case 0xB8: this.CLV(); break;
            case 0xD8: this.CLD(); break;
            case 0xF8: this.SED(); break;

            // System
            case 0xEA: this.NOP(); break;
            case 0x00: this.BRK(); break;
            case 0x40: this.RTI(); break;

            // Test operations
            case 0x24: this.BIT_zeropage(); break;
            case 0x2C: this.BIT_absolute(); break;

            default:
                console.warn(`Unknown opcode: 0x${opcode.toString(16).padStart(2, '0')}`);
                this.cycles += 2; // Default to 2 cycles for unknown opcodes
                break;
        }
    }

    // Helper methods for addressing modes
    private getImmediateValue(): number {
        const value = this.readMemory(this.PC);
        this.PC = (this.PC + 1) & 0xFFFF;
        return value;
    }

    private getZeropageAddress(): number {
        const address = this.readMemory(this.PC);
        this.PC = (this.PC + 1) & 0xFFFF;
        return address;
    }

    private getAbsoluteAddress(): number {
        const low = this.readMemory(this.PC);
        const high = this.readMemory(this.PC + 1);
        this.PC = (this.PC + 2) & 0xFFFF;
        return (high << 8) | low;
    }

    private getIndirectXAddress(): number {
        const base = this.readMemory(this.PC);
        this.PC = (this.PC + 1) & 0xFFFF;
        const effectiveAddr = (base + this.X) & 0xFF;
        const low = this.readMemory(effectiveAddr);
        const high = this.readMemory((effectiveAddr + 1) & 0xFF);
        return (high << 8) | low;
    }

    private getIndirectYAddress(): number {
        const base = this.readMemory(this.PC);
        this.PC = (this.PC + 1) & 0xFFFF;
        const low = this.readMemory(base);
        const high = this.readMemory((base + 1) & 0xFF);
        const baseAddr = (high << 8) | low;
        return (baseAddr + this.Y) & 0xFFFF;
    }

    // Flag operations
    private setFlag(flag: CPUFlags, value: boolean): void {
        if (value) {
            this.flags |= flag;
        } else {
            this.flags &= ~flag;
        }
    }

    private getFlag(flag: CPUFlags): boolean {
        return (this.flags & flag) !== 0;
    }

    private updateZeroAndNegativeFlags(value: number): void {
        this.setFlag(CPUFlags.ZERO, value === 0);
        this.setFlag(CPUFlags.NEGATIVE, (value & 0x80) !== 0);
    }

    // Stack operations
    private pushByte(value: number): void {
        this.writeMemory(0x0100 + this.SP, value);
        this.SP = (this.SP - 1) & 0xFF;
    }

    private popByte(): number {
        this.SP = (this.SP + 1) & 0xFF;
        return this.readMemory(0x0100 + this.SP);
    }

    private pushWord(value: number): void {
        this.pushByte((value >> 8) & 0xFF);
        this.pushByte(value & 0xFF);
    }

    private popWord(): number {
        const low = this.popByte();
        const high = this.popByte();
        return (high << 8) | low;
    }

    // Instruction implementations (showing key ones, others follow similar patterns)
    
    // Load instructions
    private LDA_immediate(): void {
        this.A = this.getImmediateValue();
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 2;
    }

    private LDA_zeropage(): void {
        const address = this.getZeropageAddress();
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 3;
    }

    private LDA_absolute(): void {
        const address = this.getAbsoluteAddress();
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 4;
    }

    private LDA_zeropage_x(): void {
        const address = (this.getZeropageAddress() + this.X) & 0xFF;
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 4;
    }

    private LDA_absolute_x(): void {
        const baseAddress = this.getAbsoluteAddress();
        const address = (baseAddress + this.X) & 0xFFFF;
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 4;
        // Add extra cycle if page boundary crossed
        if ((baseAddress & 0xFF00) !== (address & 0xFF00)) {
            this.cycles++;
        }
    }

    private LDA_absolute_y(): void {
        const baseAddress = this.getAbsoluteAddress();
        const address = (baseAddress + this.Y) & 0xFFFF;
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 4;
        // Add extra cycle if page boundary crossed
        if ((baseAddress & 0xFF00) !== (address & 0xFF00)) {
            this.cycles++;
        }
    }

    private LDA_indirect_x(): void {
        const address = this.getIndirectXAddress();
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 6;
    }

    private LDA_indirect_y(): void {
        const baseAddress = this.getIndirectYAddress();
        const address = baseAddress & 0xFFFF;
        this.A = this.readMemory(address);
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 5;
        // Add extra cycle if page boundary crossed
        if ((baseAddress & 0xFF00) !== (address & 0xFF00)) {
            this.cycles++;
        }
    }

    // Continue with other instruction implementations...
    // [Additional instruction implementations would follow the same pattern]
    
    // For brevity, I'll implement a few key ones. The full implementation would include all 6502 instructions.

    private NOP(): void {
        this.cycles += 2;
    }

    private BRK(): void {
        this.PC = (this.PC + 1) & 0xFFFF;
        this.pushWord(this.PC);
        this.pushByte(this.flags | CPUFlags.BREAK);
        this.setFlag(CPUFlags.INTERRUPT_DISABLE, true);
        const low = this.readMemory(0xFFFE);
        const high = this.readMemory(0xFFFF);
        this.PC = (high << 8) | low;
        this.cycles += 7;
    }

    // Transfer instructions
    private TAX(): void {
        this.X = this.A;
        this.updateZeroAndNegativeFlags(this.X);
        this.cycles += 2;
    }

    private TXA(): void {
        this.A = this.X;
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 2;
    }

    private TAY(): void {
        this.Y = this.A;
        this.updateZeroAndNegativeFlags(this.Y);
        this.cycles += 2;
    }

    private TYA(): void {
        this.A = this.Y;
        this.updateZeroAndNegativeFlags(this.A);
        this.cycles += 2;
    }

    private TSX(): void {
        this.X = this.SP;
        this.updateZeroAndNegativeFlags(this.X);
        this.cycles += 2;
    }

    private TXS(): void {
        this.SP = this.X;
        this.cycles += 2;
    }

    // Additional instruction implementations would go here...
    // For a complete emulator, all 6502 instructions need to be implemented
    
    // Stub implementations for remaining instructions
    private LDX_immediate(): void { this.X = this.getImmediateValue(); this.updateZeroAndNegativeFlags(this.X); this.cycles += 2; }
    private LDX_zeropage(): void { const addr = this.getZeropageAddress(); this.X = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.X); this.cycles += 3; }
    private LDX_zeropage_y(): void { const addr = (this.getZeropageAddress() + this.Y) & 0xFF; this.X = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.X); this.cycles += 4; }
    private LDX_absolute(): void { const addr = this.getAbsoluteAddress(); this.X = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.X); this.cycles += 4; }
    private LDX_absolute_y(): void { const addr = (this.getAbsoluteAddress() + this.Y) & 0xFFFF; this.X = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.X); this.cycles += 4; }
    
    private LDY_immediate(): void { this.Y = this.getImmediateValue(); this.updateZeroAndNegativeFlags(this.Y); this.cycles += 2; }
    private LDY_zeropage(): void { const addr = this.getZeropageAddress(); this.Y = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.Y); this.cycles += 3; }
    private LDY_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; this.Y = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.Y); this.cycles += 4; }
    private LDY_absolute(): void { const addr = this.getAbsoluteAddress(); this.Y = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.Y); this.cycles += 4; }
    private LDY_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; this.Y = this.readMemory(addr); this.updateZeroAndNegativeFlags(this.Y); this.cycles += 4; }

    // Store instructions
    private STA_zeropage(): void { const addr = this.getZeropageAddress(); this.writeMemory(addr, this.A); this.cycles += 3; }
    private STA_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; this.writeMemory(addr, this.A); this.cycles += 4; }
    private STA_absolute(): void { const addr = this.getAbsoluteAddress(); this.writeMemory(addr, this.A); this.cycles += 4; }
    private STA_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; this.writeMemory(addr, this.A); this.cycles += 5; }
    private STA_absolute_y(): void { const addr = (this.getAbsoluteAddress() + this.Y) & 0xFFFF; this.writeMemory(addr, this.A); this.cycles += 5; }
    private STA_indirect_x(): void { const addr = this.getIndirectXAddress(); this.writeMemory(addr, this.A); this.cycles += 6; }
    private STA_indirect_y(): void { const addr = this.getIndirectYAddress(); this.writeMemory(addr, this.A); this.cycles += 6; }

    // Stack operations
    private PHA(): void { this.pushByte(this.A); this.cycles += 3; }
    private PLA(): void { this.A = this.popByte(); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private PHP(): void { this.pushByte(this.flags | CPUFlags.BREAK); this.cycles += 3; }
    private PLP(): void { this.flags = this.popByte() & ~CPUFlags.BREAK | CPUFlags.UNUSED; this.cycles += 4; }

    // Arithmetic operations - simplified implementations
    private ADC_immediate(): void { this.performADC(this.getImmediateValue()); this.cycles += 2; }
    private ADC_zeropage(): void { this.performADC(this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private ADC_zeropage_x(): void { this.performADC(this.readMemory((this.getZeropageAddress() + this.X) & 0xFF)); this.cycles += 4; }
    private ADC_absolute(): void { this.performADC(this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }
    private ADC_absolute_x(): void { this.performADC(this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF)); this.cycles += 4; }
    private ADC_absolute_y(): void { this.performADC(this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF)); this.cycles += 4; }
    private ADC_indirect_x(): void { this.performADC(this.readMemory(this.getIndirectXAddress())); this.cycles += 6; }
    private ADC_indirect_y(): void { this.performADC(this.readMemory(this.getIndirectYAddress())); this.cycles += 5; }

    private performADC(operand: number): void {
        const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0;
        const result = this.A + operand + carry;
        
        this.setFlag(CPUFlags.CARRY, result > 0xFF);
        this.setFlag(CPUFlags.OVERFLOW, ((this.A ^ result) & (operand ^ result) & 0x80) !== 0);
        
        this.A = result & 0xFF;
        this.updateZeroAndNegativeFlags(this.A);
    }

    private SBC_immediate(): void { this.performSBC(this.getImmediateValue()); this.cycles += 2; }
    private SBC_zeropage(): void { this.performSBC(this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private SBC_zeropage_x(): void { this.performSBC(this.readMemory((this.getZeropageAddress() + this.X) & 0xFF)); this.cycles += 4; }
    private SBC_absolute(): void { this.performSBC(this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }
    private SBC_absolute_x(): void { this.performSBC(this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF)); this.cycles += 4; }
    private SBC_absolute_y(): void { this.performSBC(this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF)); this.cycles += 4; }
    private SBC_indirect_x(): void { this.performSBC(this.readMemory(this.getIndirectXAddress())); this.cycles += 6; }
    private SBC_indirect_y(): void { this.performSBC(this.readMemory(this.getIndirectYAddress())); this.cycles += 5; }

    private performSBC(operand: number): void {
        this.performADC(operand ^ 0xFF);
    }

    // Logical operations
    private AND_immediate(): void { this.A &= this.getImmediateValue(); this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private AND_zeropage(): void { this.A &= this.readMemory(this.getZeropageAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 3; }
    private AND_zeropage_x(): void { this.A &= this.readMemory((this.getZeropageAddress() + this.X) & 0xFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private AND_absolute(): void { this.A &= this.readMemory(this.getAbsoluteAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private AND_absolute_x(): void { this.A &= this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private AND_absolute_y(): void { this.A &= this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private AND_indirect_x(): void { this.A &= this.readMemory(this.getIndirectXAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 6; }
    private AND_indirect_y(): void { this.A &= this.readMemory(this.getIndirectYAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 5; }

    private ORA_immediate(): void { this.A |= this.getImmediateValue(); this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private ORA_zeropage(): void { this.A |= this.readMemory(this.getZeropageAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 3; }
    private ORA_zeropage_x(): void { this.A |= this.readMemory((this.getZeropageAddress() + this.X) & 0xFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private ORA_absolute(): void { this.A |= this.readMemory(this.getAbsoluteAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private ORA_absolute_x(): void { this.A |= this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private ORA_absolute_y(): void { this.A |= this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private ORA_indirect_x(): void { this.A |= this.readMemory(this.getIndirectXAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 6; }
    private ORA_indirect_y(): void { this.A |= this.readMemory(this.getIndirectYAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 5; }

    private EOR_immediate(): void { this.A ^= this.getImmediateValue(); this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private EOR_zeropage(): void { this.A ^= this.readMemory(this.getZeropageAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 3; }
    private EOR_zeropage_x(): void { this.A ^= this.readMemory((this.getZeropageAddress() + this.X) & 0xFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private EOR_absolute(): void { this.A ^= this.readMemory(this.getAbsoluteAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private EOR_absolute_x(): void { this.A ^= this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private EOR_absolute_y(): void { this.A ^= this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF); this.updateZeroAndNegativeFlags(this.A); this.cycles += 4; }
    private EOR_indirect_x(): void { this.A ^= this.readMemory(this.getIndirectXAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 6; }
    private EOR_indirect_y(): void { this.A ^= this.readMemory(this.getIndirectYAddress()); this.updateZeroAndNegativeFlags(this.A); this.cycles += 5; }

    // Compare operations
    private CMP_immediate(): void { this.performCompare(this.A, this.getImmediateValue()); this.cycles += 2; }
    private CMP_zeropage(): void { this.performCompare(this.A, this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private CMP_zeropage_x(): void { this.performCompare(this.A, this.readMemory((this.getZeropageAddress() + this.X) & 0xFF)); this.cycles += 4; }
    private CMP_absolute(): void { this.performCompare(this.A, this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }
    private CMP_absolute_x(): void { this.performCompare(this.A, this.readMemory((this.getAbsoluteAddress() + this.X) & 0xFFFF)); this.cycles += 4; }
    private CMP_absolute_y(): void { this.performCompare(this.A, this.readMemory((this.getAbsoluteAddress() + this.Y) & 0xFFFF)); this.cycles += 4; }
    private CMP_indirect_x(): void { this.performCompare(this.A, this.readMemory(this.getIndirectXAddress())); this.cycles += 6; }
    private CMP_indirect_y(): void { this.performCompare(this.A, this.readMemory(this.getIndirectYAddress())); this.cycles += 5; }

    private CPX_immediate(): void { this.performCompare(this.X, this.getImmediateValue()); this.cycles += 2; }
    private CPX_zeropage(): void { this.performCompare(this.X, this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private CPX_absolute(): void { this.performCompare(this.X, this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }

    private CPY_immediate(): void { this.performCompare(this.Y, this.getImmediateValue()); this.cycles += 2; }
    private CPY_zeropage(): void { this.performCompare(this.Y, this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private CPY_absolute(): void { this.performCompare(this.Y, this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }

    private performCompare(register: number, operand: number): void {
        const result = register - operand;
        this.setFlag(CPUFlags.CARRY, register >= operand);
        this.updateZeroAndNegativeFlags(result & 0xFF);
    }

    // Increment/Decrement operations (simplified implementations)
    private INC_zeropage(): void { const addr = this.getZeropageAddress(); const val = (this.readMemory(addr) + 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private INC_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; const val = (this.readMemory(addr) + 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private INC_absolute(): void { const addr = this.getAbsoluteAddress(); const val = (this.readMemory(addr) + 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private INC_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; const val = (this.readMemory(addr) + 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }
    private INX(): void { this.X = (this.X + 1) & 0xFF; this.updateZeroAndNegativeFlags(this.X); this.cycles += 2; }
    private INY(): void { this.Y = (this.Y + 1) & 0xFF; this.updateZeroAndNegativeFlags(this.Y); this.cycles += 2; }

    private DEC_zeropage(): void { const addr = this.getZeropageAddress(); const val = (this.readMemory(addr) - 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private DEC_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; const val = (this.readMemory(addr) - 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private DEC_absolute(): void { const addr = this.getAbsoluteAddress(); const val = (this.readMemory(addr) - 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private DEC_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; const val = (this.readMemory(addr) - 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }
    private DEX(): void { this.X = (this.X - 1) & 0xFF; this.updateZeroAndNegativeFlags(this.X); this.cycles += 2; }
    private DEY(): void { this.Y = (this.Y - 1) & 0xFF; this.updateZeroAndNegativeFlags(this.Y); this.cycles += 2; }

    // Shift operations (simplified implementations)
    private ASL_accumulator(): void { this.setFlag(CPUFlags.CARRY, (this.A & 0x80) !== 0); this.A = (this.A << 1) & 0xFF; this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private ASL_zeropage(): void { const addr = this.getZeropageAddress(); let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = (val << 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private ASL_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = (val << 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ASL_absolute(): void { const addr = this.getAbsoluteAddress(); let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = (val << 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ASL_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = (val << 1) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }

    private LSR_accumulator(): void { this.setFlag(CPUFlags.CARRY, (this.A & 0x01) !== 0); this.A = this.A >> 1; this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private LSR_zeropage(): void { const addr = this.getZeropageAddress(); let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = val >> 1; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private LSR_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = val >> 1; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private LSR_absolute(): void { const addr = this.getAbsoluteAddress(); let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = val >> 1; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private LSR_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; let val = this.readMemory(addr); this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = val >> 1; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }

    private ROL_accumulator(): void { const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0; this.setFlag(CPUFlags.CARRY, (this.A & 0x80) !== 0); this.A = ((this.A << 1) | carry) & 0xFF; this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private ROL_zeropage(): void { const addr = this.getZeropageAddress(); let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = ((val << 1) | carry) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private ROL_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = ((val << 1) | carry) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ROL_absolute(): void { const addr = this.getAbsoluteAddress(); let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = ((val << 1) | carry) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ROL_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 1 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x80) !== 0); val = ((val << 1) | carry) & 0xFF; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }

    private ROR_accumulator(): void { const carry = this.getFlag(CPUFlags.CARRY) ? 0x80 : 0; this.setFlag(CPUFlags.CARRY, (this.A & 0x01) !== 0); this.A = (this.A >> 1) | carry; this.updateZeroAndNegativeFlags(this.A); this.cycles += 2; }
    private ROR_zeropage(): void { const addr = this.getZeropageAddress(); let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 0x80 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = (val >> 1) | carry; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 5; }
    private ROR_zeropage_x(): void { const addr = (this.getZeropageAddress() + this.X) & 0xFF; let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 0x80 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = (val >> 1) | carry; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ROR_absolute(): void { const addr = this.getAbsoluteAddress(); let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 0x80 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = (val >> 1) | carry; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 6; }
    private ROR_absolute_x(): void { const addr = (this.getAbsoluteAddress() + this.X) & 0xFFFF; let val = this.readMemory(addr); const carry = this.getFlag(CPUFlags.CARRY) ? 0x80 : 0; this.setFlag(CPUFlags.CARRY, (val & 0x01) !== 0); val = (val >> 1) | carry; this.writeMemory(addr, val); this.updateZeroAndNegativeFlags(val); this.cycles += 7; }

    // Jump and call operations
    private JMP_absolute(): void { this.PC = this.getAbsoluteAddress(); this.cycles += 3; }
    private JMP_indirect(): void { const addr = this.getAbsoluteAddress(); const low = this.readMemory(addr); const high = this.readMemory((addr & 0xFF00) | ((addr + 1) & 0xFF)); this.PC = (high << 8) | low; this.cycles += 5; }
    private JSR(): void { const addr = this.getAbsoluteAddress(); this.pushWord((this.PC - 1) & 0xFFFF); this.PC = addr; this.cycles += 6; }
    private RTS(): void { this.PC = (this.popWord() + 1) & 0xFFFF; this.cycles += 6; }

    // Branch operations
    private BPL(): void { this.branch(!this.getFlag(CPUFlags.NEGATIVE)); }
    private BMI(): void { this.branch(this.getFlag(CPUFlags.NEGATIVE)); }
    private BVC(): void { this.branch(!this.getFlag(CPUFlags.OVERFLOW)); }
    private BVS(): void { this.branch(this.getFlag(CPUFlags.OVERFLOW)); }
    private BCC(): void { this.branch(!this.getFlag(CPUFlags.CARRY)); }
    private BCS(): void { this.branch(this.getFlag(CPUFlags.CARRY)); }
    private BNE(): void { this.branch(!this.getFlag(CPUFlags.ZERO)); }
    private BEQ(): void { this.branch(this.getFlag(CPUFlags.ZERO)); }

    private branch(condition: boolean): void {
        const offset = this.getImmediateValue();
        this.cycles += 2;
        
        if (condition) {
            const oldPC = this.PC;
            this.PC = (this.PC + (offset > 127 ? offset - 256 : offset)) & 0xFFFF;
            this.cycles++; // Branch taken
            
            // Page boundary crossed
            if ((oldPC & 0xFF00) !== (this.PC & 0xFF00)) {
                this.cycles++;
            }
        }
    }

    // Flag operations
    private CLC(): void { this.setFlag(CPUFlags.CARRY, false); this.cycles += 2; }
    private SEC(): void { this.setFlag(CPUFlags.CARRY, true); this.cycles += 2; }
    private CLI(): void { this.setFlag(CPUFlags.INTERRUPT_DISABLE, false); this.cycles += 2; }
    private SEI(): void { this.setFlag(CPUFlags.INTERRUPT_DISABLE, true); this.cycles += 2; }
    private CLV(): void { this.setFlag(CPUFlags.OVERFLOW, false); this.cycles += 2; }
    private CLD(): void { this.setFlag(CPUFlags.DECIMAL, false); this.cycles += 2; }
    private SED(): void { this.setFlag(CPUFlags.DECIMAL, true); this.cycles += 2; }

    // Interrupt handling
    private RTI(): void {
        this.flags = this.popByte() & ~CPUFlags.BREAK | CPUFlags.UNUSED;
        this.PC = this.popWord();
        this.cycles += 6;
    }

    // Test operations
    private BIT_zeropage(): void { this.performBIT(this.readMemory(this.getZeropageAddress())); this.cycles += 3; }
    private BIT_absolute(): void { this.performBIT(this.readMemory(this.getAbsoluteAddress())); this.cycles += 4; }

    private performBIT(operand: number): void {
        const result = this.A & operand;
        this.setFlag(CPUFlags.ZERO, result === 0);
        this.setFlag(CPUFlags.NEGATIVE, (operand & 0x80) !== 0);
        this.setFlag(CPUFlags.OVERFLOW, (operand & 0x40) !== 0);
    }

    // Public interface for emulator
    public getState(): CPUState {
        return {
            A: this.A,
            X: this.X,
            Y: this.Y,
            SP: this.SP,
            PC: this.PC,
            flags: this.flags
        };
    }

    public setState(state: CPUState): void {
        this.A = state.A;
        this.X = state.X;
        this.Y = state.Y;
        this.SP = state.SP;
        this.PC = state.PC;
        this.flags = state.flags;
    }

    // Interrupt handling
    public triggerNMI(): void {
        this.pushWord(this.PC);
        this.pushByte(this.flags & ~CPUFlags.BREAK);
        this.setFlag(CPUFlags.INTERRUPT_DISABLE, true);
        const low = this.readMemory(0xFFFA);
        const high = this.readMemory(0xFFFB);
        this.PC = (high << 8) | low;
        this.cycles += 7;
    }

    public triggerIRQ(): void {
        if (!this.getFlag(CPUFlags.INTERRUPT_DISABLE)) {
            this.pushWord(this.PC);
            this.pushByte(this.flags & ~CPUFlags.BREAK);
            this.setFlag(CPUFlags.INTERRUPT_DISABLE, true);
            const low = this.readMemory(0xFFFE);
            const high = this.readMemory(0xFFFF);
            this.PC = (high << 8) | low;
            this.cycles += 7;
        }
    }
}