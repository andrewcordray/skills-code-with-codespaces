/**
 * Main entry point for NES Emulator
 * Handles UI interaction and emulator lifecycle
 */

import { NES, ControllerButton } from './nes.ts';

class NESEmulatorUI {
    private nes: NES;
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private imageData: ImageData;
    private animationFrameId: number | null = null;
    
    // UI Elements
    private romFileInput: HTMLInputElement;
    private loadRomButton: HTMLButtonElement;
    private resetButton: HTMLButtonElement;
    private pauseButton: HTMLButtonElement;
    
    // Status display elements
    private cpuPcElement: HTMLElement;
    private cpuAElement: HTMLElement;
    private cpuXElement: HTMLElement;
    private cpuYElement: HTMLElement;
    private cpuSpElement: HTMLElement;
    private cpuFlagsElement: HTMLElement;
    private emulatorStatusElement: HTMLElement;
    
    // Controller state
    private controllerState: number = 0;
    private keyboardMapping: { [key: string]: number } = {
        'ArrowUp': ControllerButton.UP,
        'ArrowDown': ControllerButton.DOWN,
        'ArrowLeft': ControllerButton.LEFT,
        'ArrowRight': ControllerButton.RIGHT,
        'KeyZ': ControllerButton.A,
        'KeyX': ControllerButton.B,
        'Enter': ControllerButton.START,
        'Space': ControllerButton.SELECT
    };

    constructor() {
        this.nes = new NES();
        this.canvas = document.getElementById('nes-screen') as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
        this.imageData = this.ctx.createImageData(256, 240);
        
        this.initializeUI();
        this.setupEventListeners();
        this.updateStatus();
    }

    private initializeUI(): void {
        // Get UI elements
        this.romFileInput = document.getElementById('rom-file') as HTMLInputElement;
        this.loadRomButton = document.getElementById('load-rom') as HTMLButtonElement;
        this.resetButton = document.getElementById('reset') as HTMLButtonElement;
        this.pauseButton = document.getElementById('pause') as HTMLButtonElement;
        
        // Status elements
        this.cpuPcElement = document.getElementById('cpu-pc')!;
        this.cpuAElement = document.getElementById('cpu-a')!;
        this.cpuXElement = document.getElementById('cpu-x')!;
        this.cpuYElement = document.getElementById('cpu-y')!;
        this.cpuSpElement = document.getElementById('cpu-sp')!;
        this.cpuFlagsElement = document.getElementById('cpu-flags')!;
        this.emulatorStatusElement = document.getElementById('emulator-status')!;
        
        // Set initial button states
        this.resetButton.disabled = true;
        this.pauseButton.disabled = true;
    }

    private setupEventListeners(): void {
        // File loading
        this.loadRomButton.addEventListener('click', () => this.loadROM());
        this.romFileInput.addEventListener('change', () => {
            this.loadRomButton.disabled = !this.romFileInput.files?.length;
        });
        
        // Control buttons
        this.resetButton.addEventListener('click', () => this.reset());
        this.pauseButton.addEventListener('click', () => this.pause());
        
        // Keyboard input
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        // Prevent default behavior for game keys
        document.addEventListener('keydown', (e) => {
            if (this.keyboardMapping[e.code]) {
                e.preventDefault();
            }
        });
        
        // Controller buttons (for touch/mouse)
        this.setupControllerButtons();
    }

    private setupControllerButtons(): void {
        const buttons = document.querySelectorAll('[data-key]');
        buttons.forEach(button => {
            const key = button.getAttribute('data-key');
            if (!key) return;
            
            let buttonValue = 0;
            switch (key) {
                case 'up': buttonValue = ControllerButton.UP; break;
                case 'down': buttonValue = ControllerButton.DOWN; break;
                case 'left': buttonValue = ControllerButton.LEFT; break;
                case 'right': buttonValue = ControllerButton.RIGHT; break;
                case 'a': buttonValue = ControllerButton.A; break;
                case 'b': buttonValue = ControllerButton.B; break;
                case 'start': buttonValue = ControllerButton.START; break;
                case 'select': buttonValue = ControllerButton.SELECT; break;
            }
            
            button.addEventListener('mousedown', () => {
                this.controllerState |= buttonValue;
                this.nes.setController1(this.controllerState);
            });
            
            button.addEventListener('mouseup', () => {
                this.controllerState &= ~buttonValue;
                this.nes.setController1(this.controllerState);
            });
            
            button.addEventListener('mouseleave', () => {
                this.controllerState &= ~buttonValue;
                this.nes.setController1(this.controllerState);
            });
            
            // Touch events
            button.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.controllerState |= buttonValue;
                this.nes.setController1(this.controllerState);
            });
            
            button.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.controllerState &= ~buttonValue;
                this.nes.setController1(this.controllerState);
            });
        });
    }

    private handleKeyDown(event: KeyboardEvent): void {
        const buttonValue = this.keyboardMapping[event.code];
        if (buttonValue) {
            this.controllerState |= buttonValue;
            this.nes.setController1(this.controllerState);
        }
    }

    private handleKeyUp(event: KeyboardEvent): void {
        const buttonValue = this.keyboardMapping[event.code];
        if (buttonValue) {
            this.controllerState &= ~buttonValue;
            this.nes.setController1(this.controllerState);
        }
    }

    private async loadROM(): Promise<void> {
        const file = this.romFileInput.files?.[0];
        if (!file) {
            alert('Please select a ROM file');
            return;
        }
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const romData = new Uint8Array(arrayBuffer);
            
            if (this.nes.loadCartridge(romData)) {
                this.emulatorStatusElement.textContent = 'ROM Loaded';
                this.resetButton.disabled = false;
                this.pauseButton.disabled = false;
                this.start();
                
                const cartridgeInfo = this.nes.getCartridgeInfo();
                console.log('Cartridge Info:', cartridgeInfo);
            } else {
                alert('Failed to load ROM. Please check if it\'s a valid .nes file.');
                this.emulatorStatusElement.textContent = 'Load Failed';
            }
        } catch (error) {
            console.error('Error loading ROM:', error);
            alert('Error loading ROM file');
            this.emulatorStatusElement.textContent = 'Load Error';
        }
    }

    private start(): void {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }
        
        this.nes.start();
        this.emulatorStatusElement.textContent = 'Running';
        this.pauseButton.textContent = 'Pause';
        this.runEmulator();
    }

    private pause(): void {
        this.nes.pause();
        
        if (this.nes.isPaused()) {
            this.emulatorStatusElement.textContent = 'Paused';
            this.pauseButton.textContent = 'Resume';
            if (this.animationFrameId) {
                cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }
        } else {
            this.emulatorStatusElement.textContent = 'Running';
            this.pauseButton.textContent = 'Pause';
            this.runEmulator();
        }
    }

    private reset(): void {
        this.nes.reset();
        this.emulatorStatusElement.textContent = 'Reset';
        this.updateStatus();
        
        if (this.nes.hasCartridge()) {
            this.start();
        }
    }

    private runEmulator(): void {
        if (!this.nes.isRunning()) {
            return;
        }
        
        // Run one frame
        this.nes.runFrame();
        
        // Update display
        this.render();
        this.updateStatus();
        
        // Schedule next frame
        this.animationFrameId = requestAnimationFrame(() => this.runEmulator());
    }

    private render(): void {
        const screenData = this.nes.getScreenData();
        this.imageData.data.set(screenData);
        this.ctx.putImageData(this.imageData, 0, 0);
    }

    private updateStatus(): void {
        const cpuState = this.nes.getCPUState();
        
        this.cpuPcElement.textContent = `$${cpuState.PC.toString(16).padStart(4, '0').toUpperCase()}`;
        this.cpuAElement.textContent = `$${cpuState.A.toString(16).padStart(2, '0').toUpperCase()}`;
        this.cpuXElement.textContent = `$${cpuState.X.toString(16).padStart(2, '0').toUpperCase()}`;
        this.cpuYElement.textContent = `$${cpuState.Y.toString(16).padStart(2, '0').toUpperCase()}`;
        this.cpuSpElement.textContent = `$${cpuState.SP.toString(16).padStart(2, '0').toUpperCase()}`;
        
        // Convert flags to binary string
        const flagsString = cpuState.flags.toString(2).padStart(8, '0');
        this.cpuFlagsElement.textContent = flagsString;
    }

    // Debug functions
    public step(): void {
        if (this.nes.hasCartridge()) {
            this.nes.step();
            this.render();
            this.updateStatus();
        }
    }

    public getEmulator(): NES {
        return this.nes;
    }
}

// Global instance for debugging
let emulatorUI: NESEmulatorUI;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    emulatorUI = new NESEmulatorUI();
    
    // Expose to global scope for debugging
    (window as any).emulator = emulatorUI.getEmulator();
    (window as any).emulatorUI = emulatorUI;
    
    console.log('🎮 NES Emulator initialized!');
    console.log('Load a .nes ROM file to start playing.');
    console.log('Use arrow keys to move, Z for A button, X for B button, Enter for Start, Space for Select.');
});

export { NESEmulatorUI };