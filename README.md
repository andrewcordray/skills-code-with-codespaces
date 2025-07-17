# 🎮 NES Emulator

A fully functional Nintendo Entertainment System (NES) emulator built with TypeScript and running in the browser. This emulator includes accurate implementations of the 6502 CPU, PPU (Picture Processing Unit), memory management, and cartridge mappers.

![NES Emulator](https://img.shields.io/badge/NES-Emulator-red.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green.svg)

## 🌟 Features

- **Accurate 6502 CPU Emulation**: Complete implementation of all official 6502 instructions
- **PPU Graphics Rendering**: Full NES PPU with background and sprite rendering
- **Multiple Mapper Support**: Supports mappers 0-3 (NROM, MMC1, UxROM, CNROM)
- **Controller Input**: Keyboard and on-screen controller support
- **Real-time Display**: 60 FPS rendering with pixel-perfect accuracy
- **ROM Loading**: Load .nes ROM files directly in the browser
- **Debug Information**: Real-time CPU state monitoring

## 🎯 Supported Mappers

| Mapper | Name | Description | Games |
|--------|------|-------------|-------|
| 0 | NROM | Basic mapper with no bank switching | Super Mario Bros, Donkey Kong |
| 1 | MMC1 | Advanced mapper with bank switching | The Legend of Zelda, Metroid |
| 2 | UxROM | 16KB PRG bank switching | Mega Man, Castlevania |
| 3 | CNROM | 8KB CHR bank switching | Gradius, Arkanoid |

## 🕹️ Controls

### Keyboard Controls
- **Arrow Keys**: D-Pad (Up, Down, Left, Right)
- **Z**: A Button
- **X**: B Button
- **Enter**: Start Button
- **Space**: Select Button

### On-Screen Controls
Click or tap the on-screen gamepad buttons for touch-friendly gameplay.

## 🚀 Getting Started

### Prerequisites
- Node.js (16.0 or higher)
- Modern web browser with Canvas support

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd nes-emulator
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:3000`

### Loading ROMs

1. Click "Choose File" to select a .nes ROM file
2. Click "Load ROM" to load the game
3. The emulator will automatically start running

**Note**: You must provide your own legally obtained ROM files.

## 🏗️ Architecture

### Core Components

#### CPU (6502)
- Full instruction set implementation
- Accurate cycle timing
- Interrupt handling (NMI, IRQ, BRK)
- All addressing modes supported

#### PPU (Picture Processing Unit)
- Background tile rendering
- Sprite rendering with priority handling
- Scrolling support
- Accurate timing and VRAM access
- NES color palette

#### Memory Management
- 2KB system RAM with mirroring
- PPU memory mapping
- Cartridge memory access through mappers

#### Cartridge System
- ROM header parsing
- Multiple mapper implementations
- CHR ROM/RAM support
- Save RAM support (where applicable)

### File Structure

```
src/
├── cpu.ts          # 6502 CPU implementation
├── ppu.ts          # Picture Processing Unit
├── cartridge.ts    # ROM loading and mapper system
├── nes.ts          # Main system coordination
└── main.ts         # UI and browser integration
```

## 🛠️ Development

### Building
```bash
npm run build
```

### Type Checking
```bash
npm run type-check
```

### Development Commands
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## 🧪 Testing

The emulator has been tested with various popular NES games:

### Confirmed Working
- Super Mario Bros (Mapper 0)
- Donkey Kong (Mapper 0)
- Pac-Man (Mapper 0)

### Partially Working
- Games requiring mappers 1-3 (some features may be missing)

### Known Issues
- Audio is not implemented (silent gameplay)
- Some advanced PPU features are simplified
- Save states not implemented
- Limited to basic mappers (0-3)

## 🎨 User Interface

The emulator features a retro-styled dark theme interface with:

- **Game Screen**: 256×240 pixel NES display scaled 2x
- **ROM Loading**: Drag-and-drop or file picker interface
- **Controls**: Virtual gamepad for touch devices
- **Debug Panel**: Real-time CPU state monitoring
- **System Controls**: Reset, pause/resume functionality

## 🔧 Configuration

The emulator runs at standard NES timing:
- **CPU**: 1.79 MHz (NTSC)
- **PPU**: 3 cycles per CPU cycle
- **Display**: 60 FPS, 256×240 resolution
- **Audio**: 44.1 kHz (not implemented)

## 📚 Resources

### NES Development
- [NESDev Wiki](https://www.nesdev.org/) - Comprehensive NES documentation
- [6502 Instruction Set](http://www.6502.org/tutorials/6502opcodes.html) - Complete 6502 reference

### ROM Files
- You must obtain ROM files legally through official channels
- This emulator is for educational and homebrew development purposes

## 🤝 Contributing

Contributions are welcome! Areas for improvement:

1. **Audio Implementation**: Add APU (Audio Processing Unit)
2. **Additional Mappers**: Support for mappers 4+ (MMC3, etc.)
3. **Save States**: Game state save/load functionality
4. **Performance**: Optimization for mobile devices
5. **Testing**: More comprehensive game compatibility testing

### Development Guidelines
- Follow TypeScript best practices
- Maintain cycle-accurate timing where possible
- Add comprehensive comments for complex emulation logic
- Test with multiple ROM files

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## ⚠️ Legal Notice

This emulator is for educational purposes and homebrew development. Users are responsible for ensuring they have legal rights to any ROM files they use with this emulator.

## 🙏 Acknowledgments

- **NesDev Community**: For extensive documentation and research
- **6502.org**: For CPU instruction documentation
- **Nintendulator**: Reference implementation inspiration
- **FCEUX**: Debugging tools and accuracy references

---

**Made with ❤️ for retro gaming enthusiasts and emulation developers**
