import { useEffect, useRef, useState } from 'react';
import { type WorldData, loadWorldFromArrayBuffer } from './domain/World';
import { renderNormalMap } from './render/Mapping';
import { downloadWorld, searchWorlds, uploadWorld, type RemoteWorld } from './services/edenApi';
import { convertEdenToMinecraft } from './convert/EdenToMinecraft';

function App() {
  const [world, setWorld] = useState<WorldData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<RemoteWorld[]>([]);
  const [searching, setSearching] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const originalImageRef = useRef<ImageData | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const loaded = loadWorldFromArrayBuffer(buffer);
      setWorld(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load world');
    }
  };

  useEffect(() => {
    if (!world || !canvasRef.current) return;
    const image = renderNormalMap(world);
    originalImageRef.current = image;
    renderCanvas(image, zoom);
  }, [world, zoom]);

  const renderCanvas = (image: ImageData, zoomLevel: number) => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaledWidth = Math.round(image.width * zoomLevel);
    const scaledHeight = Math.round(image.height * zoomLevel);
    
    // Create temporary canvas to hold original image
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = image.width;
    tempCanvas.height = image.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;
    tempCtx.putImageData(image, 0, 0);
    
    // Set display canvas size and draw scaled
    canvas.width = scaledWidth;
    canvas.height = scaledHeight;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tempCanvas, 0, 0, scaledWidth, scaledHeight);
  };

  const handleZoomIn = () => {
    setZoom((z) => Math.min(z + 0.25, 5));
  };

  const handleZoomOut = () => {
    setZoom((z) => Math.max(z - 0.25, 0.5));
  };

  const handleZoomReset = () => {
    setZoom(1);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((z) => Math.max(0.5, Math.min(5, z + delta)));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.eden') || file.name.endsWith('.eden.zip')) {
        handleFile(file);
      } else {
        setError('Please drop a .eden file');
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const results = await searchWorlds(searchTerm.trim());
      setSearchResults(results);
      if (results.length === 0) {
        setError('No results');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleDownload = async (key: string) => {
    setDownloadingKey(key);
    setError(null);
    try {
      const buffer = await downloadWorld(key);
      const loaded = loadWorldFromArrayBuffer(buffer);
      setWorld(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleConvertToMinecraft = async () => {
    if (!world) return;
    setConverting(true);
    setError(null);
    try {
      const blob = await convertEdenToMinecraft(world);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${world.meta.name || 'EdenWorld'}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Conversion failed');
    } finally {
      setConverting(false);
    }
  };

  const handleDownloadWorld = async () => {
    if (!world) return;
    try {
      // Check if the world bytes are already gzipped
      const isGzipped = world.bytes.length >= 2 && world.bytes[0] === 0x1f && world.bytes[1] === 0x8b;
      
      let blob: Blob;
      if (isGzipped) {
        // Already gzipped, use as-is - create new Uint8Array to ensure proper ArrayBuffer
        const bytes = new Uint8Array(world.bytes);
        blob = new Blob([bytes], { type: 'application/octet-stream' });
      } else {
        // Compress with gzip
        const { gzip } = await import('pako');
        const compressed = gzip(world.bytes);
        const compressedArray = new Uint8Array(compressed);
        blob = new Blob([compressedArray], { type: 'application/octet-stream' });
      }
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${world.meta.name || 'EdenWorld'}.eden`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed');
    }
  };

  const handleUploadWorld = async () => {
    if (!world || !canvasRef.current) return;
    setUploading(true);
    setError(null);
    try {
      // Create preview image from the canvas
      const canvas = canvasRef.current;
      const previewBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to create preview image'));
        }, 'image/png');
      });

      // Upload world file and preview
      await uploadWorld(world.bytes, previewBlob, world.meta.name);
      alert(`World "${world.meta.name}" uploaded successfully!`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ padding: 16, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1>Eden World Manipulator (React)</h1>
      <p>Load a .eden file (gzipped or raw). A top-down map will render below.</p>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleUploadClick}
        style={{
          border: `2px dashed ${isDragging ? '#4CAF50' : '#ccc'}`,
          borderRadius: 8,
          padding: 32,
          textAlign: 'center',
          cursor: 'pointer',
          backgroundColor: isDragging ? '#f0f8f0' : '#fafafa',
          transition: 'all 0.2s',
          marginBottom: 16
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".eden,.eden.zip"
          onChange={handleFileInputChange}
          style={{ display: 'none' }}
        />
        <div>
          <div style={{ fontSize: 48, marginBottom: 8 }}>📁</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
            {isDragging ? 'Drop .eden file here' : 'Click to upload or drag and drop'}
          </div>
          <div style={{ fontSize: 12, color: '#666' }}>
            Supports .eden files (gzipped or raw)
          </div>
        </div>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <div style={{ marginTop: 16 }}>
        <h3>Search & download (remote)</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input
            type="text"
            value={searchTerm}
            placeholder="Search term"
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ flex: 1 }}
          />
          <button onClick={handleSearch} disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>
        <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #ddd', padding: 8 }}>
          {searchResults.length === 0 && <div style={{ color: '#666' }}>No results yet.</div>}
          {searchResults.map((item) => (
            <div
              key={item.key}
              style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{item.name}</div>
                {item.timestamp && (
                  <div style={{ fontSize: 12, color: '#666' }}>
                    {new Date(item.timestamp * 1000).toLocaleString()}
                  </div>
                )}
                <div style={{ fontSize: 12, color: '#888' }}>{item.key}</div>
              </div>
              <button onClick={() => handleDownload(item.key)} disabled={downloadingKey === item.key}>
                {downloadingKey === item.key ? 'Downloading...' : 'Load'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {world && (
        <div style={{ marginTop: 16 }}>
          <h3>World info</h3>
          <ul>
            <li>Name: {world.meta.name}</li>
            <li>Sky color: {world.meta.skyColor}</li>
            <li>
              Area: {world.meta.worldArea.width} x {world.meta.worldArea.height}{' '}
              chunks
            </li>
            <li>Chunks: {world.meta.chunks.length}</li>
          </ul>

          <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={handleDownloadWorld} disabled={!world}>
              Download World File
            </button>
            <button onClick={handleConvertToMinecraft} disabled={converting}>
              {converting ? 'Converting...' : 'Download as Minecraft World'}
            </button>
            <button onClick={handleUploadWorld} disabled={uploading || !world}>
              {uploading ? 'Uploading...' : 'Upload to Server'}
            </button>
          </div>
          <p style={{ fontSize: 12, color: '#666', marginTop: 8 }}>
            {converting && 'Converts to Minecraft 1.12 Anvil format. Extract the zip to your saves folder.'}
            {uploading && 'Uploading world file and preview image to the server...'}
            {!converting && !uploading && 'Convert to Minecraft or upload to the shared world server.'}
          </p>

          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>Map</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                <button onClick={handleZoomOut} disabled={zoom <= 0.5} style={{ padding: '4px 8px' }}>
                  −
                </button>
                <span style={{ minWidth: '60px', textAlign: 'center', fontSize: 14 }}>
                  {zoom.toFixed(2)}x
                </span>
                <button onClick={handleZoomIn} disabled={zoom >= 5} style={{ padding: '4px 8px' }}>
                  +
                </button>
                <button onClick={handleZoomReset} style={{ padding: '4px 8px', marginLeft: 8 }}>
                  Reset
                </button>
              </div>
            </div>
            <div style={{ overflow: 'auto', border: '1px solid #ccc', maxWidth: '100%' }}>
              <canvas
                ref={canvasRef}
                onWheel={handleWheel}
                style={{
                  display: 'block',
                  imageRendering: 'pixelated',
                  cursor: 'default'
                }}
              />
            </div>
            <p style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
              Use Ctrl/Cmd + mouse wheel to zoom
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

