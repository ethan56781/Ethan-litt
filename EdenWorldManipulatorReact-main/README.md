# Eden World Manipulator (React)

A web-based React application for viewing, manipulating, and converting Eden world files. This is a port of the original .NET Framework Windows Forms application to a modern React/TypeScript web application.

## Features

- **World File Loading**: Load `.eden` world files (supports both gzipped and raw formats)
- **Interactive Map View**: 
  - Top-down map visualization of the world
  - Zoom controls (0.5x to 5x) with mouse wheel support (Ctrl/Cmd + scroll)
  - Pixel-perfect rendering
- **Remote World Browser**: 
  - Search for worlds on the Eden server
  - Download and load worlds directly from the server
  - Upload your worlds to share with others
- **World Export**:
  - Download world files locally as `.eden` format
  - Convert to Minecraft 1.12 Anvil format (`.zip` file)
- **World Information**: Display world metadata including name, sky color, dimensions, and chunk count

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

## Development

Start the development server:

```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Usage

### Loading a World File

1. **Drag and Drop**: Drag a `.eden` file onto the upload area
2. **Click to Upload**: Click the upload area to open the file picker
3. **From Server**: Use the search feature to find and download worlds from the remote server

### Viewing the Map

- The map automatically renders when a world is loaded
- Use the **+** and **-** buttons to zoom in/out
- Use **Ctrl/Cmd + Mouse Wheel** to zoom
- Click **Reset** to return to 1x zoom

### Working with Worlds

- **Download World File**: Save the loaded world as a `.eden` file (automatically gzipped if needed)
- **Download as Minecraft World**: Convert the Eden world to Minecraft 1.12 Anvil format
- **Upload to Server**: Share your world on the Eden server (requires preview image)

### World Information

When a world is loaded, you'll see:
- World name
- Sky color
- World dimensions (in chunks)
- Total number of chunks

## Technical Details

### World Format

Eden world files (`.eden`) are binary files that can be:
- **Raw format**: Uncompressed binary data
- **Gzipped format**: Compressed with gzip (automatically detected and decompressed)

The format supports:
- Up to 256 blocks height (16 vertical chunks)
- Chunk-based world structure
- Block types with color/painting information
- World metadata (name, sky color, etc.)

### Architecture

- **React + TypeScript**: Modern web application framework
- **Vite**: Fast build tool and dev server
- **Canvas API**: For map rendering
- **pako**: Gzip compression/decompression
- **JSZip**: For creating Minecraft world archives

### File Structure

```
src/
  ├── domain/          # Core domain models (World, types)
  ├── render/          # Map rendering logic
  ├── convert/          # Minecraft conversion logic
  ├── services/        # API services (search, download, upload)
  └── App.tsx          # Main application component
```

### Proxy Configuration

The development server uses Vite proxies to avoid CORS issues:
- `/eden/*` → `http://app2.edengame.net/*` (search, upload)
- `/eden-files/*` → `http://files2.edengame.net/*` (download)

## Converting to Minecraft

The Minecraft conversion feature:
- Maps Eden block types to Minecraft 1.12 block IDs
- Creates proper Anvil region files (`.mca`)
- Generates valid `level.dat` files
- Supports worlds up to 256 blocks height
- Recenters the world around the origin

To use a converted world:
1. Click "Download as Minecraft World"
2. Extract the downloaded `.zip` file
3. Copy the extracted folder to your Minecraft `saves` directory
4. Open Minecraft 1.12.2 and select the world

## Browser Compatibility

- Modern browsers with ES6+ support
- Canvas API support required for map rendering
- File API support for upload/download

## License

This project is a port of the original Eden World Manipulator application.

## Credits

- Original .NET Framework application: Eden World Manipulator 2.0
- Minecraft conversion based on: EdenToMC C++ project

