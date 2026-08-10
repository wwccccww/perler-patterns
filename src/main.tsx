import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { jsPDF } from "jspdf";
import {
  Download,
  Eraser,
  FileDown,
  Hand,
  Minus,
  PaintBucket,
  Pencil,
  Plus,
  RotateCcw,
  Tags,
  Upload,
  WandSparkles,
} from "lucide-react";
import "./styles.css";

type Bead = { name: string; hex: string; id: string };
type Brand = "通用" | "Hama" | "Perler";
type Cell = number | null;
type Tool = "paint" | "erase" | "fill" | "pan";

const palettes: Record<Brand, Bead[]> = {
  通用: [
    { name: "夜墨黑", hex: "#1B1D22", id: "01" }, { name: "云雾白", hex: "#F4F1E8", id: "02" },
    { name: "樱桃红", hex: "#D84D4D", id: "03" }, { name: "蜜桃粉", hex: "#F29B9C", id: "04" },
    { name: "焦糖棕", hex: "#9B654D", id: "05" }, { name: "蜂蜜黄", hex: "#F2C84B", id: "06" },
    { name: "森林绿", hex: "#5B8D63", id: "07" }, { name: "湖水蓝", hex: "#75B7BD", id: "08" },
    { name: "深海蓝", hex: "#3E5C85", id: "09" }, { name: "薰衣草", hex: "#9B89C7", id: "10" },
    { name: "燕麦色", hex: "#D9C6A5", id: "11" }, { name: "珊瑚橙", hex: "#E98658", id: "12" },
  ],
  Hama: [
    { name: "黑色", hex: "#202124", id: "H-18" }, { name: "白色", hex: "#F5F4EC", id: "H-01" },
    { name: "红色", hex: "#CD4E51", id: "H-05" }, { name: "浅粉", hex: "#F5A1AA", id: "H-06" },
    { name: "棕色", hex: "#99634B", id: "H-12" }, { name: "黄色", hex: "#F3C94D", id: "H-03" },
    { name: "绿色", hex: "#559060", id: "H-10" }, { name: "浅蓝", hex: "#76BFC4", id: "H-09" },
    { name: "蓝色", hex: "#3B5B89", id: "H-08" }, { name: "紫色", hex: "#997FBE", id: "H-44" },
    { name: "米色", hex: "#D8BF97", id: "H-27" }, { name: "橙色", hex: "#E77A4A", id: "H-04" },
  ],
  Perler: [
    { name: "Black", hex: "#252427", id: "P-80-19018" }, { name: "White", hex: "#F8F6EE", id: "P-80-19001" },
    { name: "Red", hex: "#CF4A4C", id: "P-80-19005" }, { name: "Pastel Pink", hex: "#F4A5AA", id: "P-80-19022" },
    { name: "Brown", hex: "#936049", id: "P-80-19012" }, { name: "Yellow", hex: "#F5CA45", id: "P-80-19003" },
    { name: "Green", hex: "#568861", id: "P-80-19010" }, { name: "Light Blue", hex: "#76B8C9", id: "P-80-19009" },
    { name: "Dark Blue", hex: "#3C5980", id: "P-80-19008" }, { name: "Purple", hex: "#9275B3", id: "P-80-19025" },
    { name: "Tan", hex: "#D7BD91", id: "P-80-19035" }, { name: "Cheddar", hex: "#E8844D", id: "P-80-19116" },
  ],
};

const sampleSource = [
  "000000000000000000000000",
  "000000000000000000000000",
  "000000066660000000000000",
  "000000666666000000000000",
  "000066666666660000000000",
  "000666666666666000000000",
  "006666622226666600000000",
  "066666622226666660000000",
  "066666622226666660000000",
  "066666666666666660000000",
  "066666666666666660000000",
  "006666666666666600000000",
  "000666677766666000000000",
  "000066677776660000000000",
  "000000677766000000000000",
  "000000677766000000000000",
  "000000666666000000000000",
  "000006666666600000000000",
  "000066666666660000000000",
  "000000000000000000000000",
  "000000000000000000000000",
  "000000000000000000000000",
  "000000000000000000000000",
  "000000000000000000000000",
].map((row) => [...row].map(Number) as Cell[]);

function distance(a: number[], b: number[]) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function hexToRgb(hex: string) {
  const value = hex.slice(1);
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function nearestPalette(r: number, g: number, b: number, colors: Bead[]) {
  return colors.reduce((best, color) => {
    const value = hexToRgb(color.hex);
    const bestValue = hexToRgb(best.hex);
    return distance([r, g, b], value) < distance([r, g, b], bestValue) ? color : best;
  }, colors[0]);
}

function resizeGrid(source: Cell[][], nextSize: number): Cell[][] {
  const sourceSize = source.length;
  return Array.from({ length: nextSize }, (_, row) =>
    Array.from({ length: nextSize }, (_, column) => {
      const mappedRow = Math.min(sourceSize - 1, Math.floor((row / nextSize) * sourceSize));
      const mappedColumn = Math.min(sourceSize - 1, Math.floor((column / nextSize) * sourceSize));
      return source[mappedRow][mappedColumn];
    }),
  );
}

function floodFill(grid: Cell[][], row: number, column: number, next: Cell) {
  const height = grid.length;
  const width = grid[0].length;
  const target = grid[row][column];
  if (target === next) return grid;
  const clone = grid.map((line) => [...line]);
  const stack: Array<[number, number]> = [[row, column]];
  while (stack.length) {
    const [y, x] = stack.pop()!;
    if (y < 0 || x < 0 || y >= height || x >= width) continue;
    if (clone[y][x] !== target) continue;
    clone[y][x] = next;
    stack.push([y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]);
  }
  return clone;
}

function App() {
  const [size, setSize] = useState(24);
  const [colorLimit, setColorLimit] = useState(12);
  const [selected, setSelected] = useState(0);
  const [pixels, setPixels] = useState<Cell[][]>(() => resizeGrid(sampleSource, 24));
  const [imageName, setImageName] = useState("");
  const [notice, setNotice] = useState("");
  const [brand, setBrand] = useState<Brand>("通用");
  const [showNumbers, setShowNumbers] = useState(false);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [backgroundRemoved, setBackgroundRemoved] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [tool, setTool] = useState<Tool>("paint");
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [fitCell, setFitCell] = useState(28);
  const [spaceHeld, setSpaceHeld] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ mode: "paint" | "pan"; lastX: number; lastY: number; pointerId: number } | null>(null);
  const offsetRef = useRef({ x: 0, y: 0 });
  const selectedRef = useRef(selected);
  const toolRef = useRef(tool);
  const spaceRef = useRef(false);

  const palette = palettes[brand];
  const activePalette = palette.slice(0, colorLimit);
  const cellPx = Math.max(10, Math.round(fitCell * (zoom / 100)));
  const boardSize = size * cellPx;
  const panActive = tool === "pan" || spaceHeld;

  const counts = useMemo(() => {
    const result = new Map<number, number>();
    pixels.flat().forEach((index) => {
      if (index !== null) result.set(index, (result.get(index) ?? 0) + 1);
    });
    return [...result.entries()].sort((a, b) => b[1] - a[1]);
  }, [pixels]);
  const total = pixels.flat().filter((p) => p !== null).length;

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    spaceRef.current = spaceHeld;
  }, [spaceHeld]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const updateFit = () => {
      const rect = stage.getBoundingClientRect();
      const available = Math.max(220, Math.min(rect.width, rect.height) - 28);
      setFitCell(Math.max(16, Math.floor(available / size)));
    };
    updateFit();
    const observer = new ResizeObserver(updateFit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [size]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        setSpaceHeld(true);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const generatePattern = (image: HTMLImageElement, nextSize: number, removeBackground = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = nextSize;
    canvas.height = nextSize;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, nextSize, nextSize);
    const raw = ctx.getImageData(0, 0, nextSize, nextSize).data;
    const corners = [0, (nextSize - 1) * 4, (nextSize - 1) * nextSize * 4, nextSize * nextSize * 4 - 4].map((at) => [
      raw[at],
      raw[at + 1],
      raw[at + 2],
    ]);
    const background = corners[0].map((_, channel) =>
      Math.round(corners.reduce((sum, color) => sum + color[channel], 0) / corners.length),
    );
    const limited = palette.slice(0, colorLimit);
    const generated = Array.from({ length: nextSize }, (_, row) =>
      Array.from({ length: nextSize }, (_, column) => {
        const at = (row * nextSize + column) * 4;
        if (
          raw[at + 3] < 80 ||
          (removeBackground && distance([raw[at], raw[at + 1], raw[at + 2]], background) < 85)
        ) {
          return null;
        }
        const bead = nearestPalette(raw[at], raw[at + 1], raw[at + 2], limited);
        return palette.findIndex((item) => item.id === bead.id);
      }),
    );
    setPixels(generated);
    setBackgroundRemoved(removeBackground);
  };

  const applySize = (nextSize: number) => {
    if (nextSize === size) return;
    setSize(nextSize);
    applyOffset({ x: 0, y: 0 });
    setZoom(100);
    if (sourceImage) {
      generatePattern(sourceImage, nextSize, backgroundRemoved);
    } else {
      setPixels(resizeGrid(sampleSource, nextSize));
    }
    setNotice(`网格已切换为 ${nextSize}×${nextSize}`);
  };

  useEffect(() => {
    if (!sourceImage) return;
    generatePattern(sourceImage, size, backgroundRemoved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, colorLimit]);

  useEffect(() => {
    if (selected >= colorLimit) setSelected(colorLimit - 1);
  }, [colorLimit, selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = boardSize;
    canvas.height = boardSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, boardSize, boardSize);
    ctx.fillStyle = "#f7fafc";
    ctx.fillRect(0, 0, boardSize, boardSize);

    for (let row = 0; row < pixels.length; row += 1) {
      for (let column = 0; column < pixels[row].length; column += 1) {
        const colorIndex = pixels[row][column];
        const x = column * cellPx;
        const y = row * cellPx;
        if (colorIndex !== null) {
          ctx.fillStyle = palette[colorIndex]?.hex ?? "#F4F1E8";
          ctx.fillRect(x, y, cellPx, cellPx);
          if (showNumbers && cellPx >= 14) {
            const [r, g, b] = hexToRgb(palette[colorIndex].hex);
            ctx.fillStyle = r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#2f3438" : "#ffffff";
            ctx.font = `700 ${Math.max(8, cellPx * 0.4)}px IBM Plex Mono, monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(colorIndex + 1), x + cellPx / 2, y + cellPx / 2 + 0.5);
          }
        }
        ctx.strokeStyle = "rgba(31, 42, 55, 0.2)";
        ctx.strokeRect(x + 0.5, y + 0.5, cellPx - 1, cellPx - 1);
      }
    }
  }, [pixels, palette, cellPx, boardSize, showNumbers]);

  const pointToCell = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const column = Math.floor((x / rect.width) * size);
    const row = Math.floor((y / rect.height) * size);
    if (row < 0 || column < 0 || row >= size || column >= size) return null;
    return { row, column };
  };

  const paintAt = (row: number, column: number) => {
    const nextColor = toolRef.current === "erase" ? null : selectedRef.current;
    setPixels((previous) => {
      if (previous[row]?.[column] === nextColor) return previous;
      return previous.map((line, r) => line.map((value, c) => (r === row && c === column ? nextColor : value)));
    });
  };

  const applyOffset = (next: { x: number; y: number }) => {
    offsetRef.current = next;
    setOffset(next);
    const wrap = boardWrapRef.current;
    if (wrap) wrap.style.transform = `translate(${next.x}px, ${next.y}px)`;
  };

  const beginPan = (clientX: number, clientY: number, pointerId: number, target: HTMLElement) => {
    target.setPointerCapture(pointerId);
    dragRef.current = { mode: "pan", lastX: clientX, lastY: clientY, pointerId };
  };

  const onStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    beginPan(event.clientX, event.clientY, event.pointerId, event.currentTarget);
  };

  const onCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const shouldPan = panActive || event.button === 1 || event.button === 2 || event.altKey || event.shiftKey || spaceRef.current;
    if (shouldPan) {
      event.preventDefault();
      beginPan(event.clientX, event.clientY, event.pointerId, canvas);
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    const cell = pointToCell(event.clientX, event.clientY);
    if (!cell) return;
    if (tool === "fill") {
      setPixels((previous) => floodFill(previous, cell.row, cell.column, selected));
      return;
    }
    dragRef.current = { mode: "paint", lastX: event.clientX, lastY: event.clientY, pointerId: event.pointerId };
    paintAt(cell.row, cell.column);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.mode === "pan") {
      const dx = event.clientX - drag.lastX;
      const dy = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyOffset({ x: offsetRef.current.x + dx, y: offsetRef.current.y + dy });
      return;
    }
    const cell = pointToCell(event.clientX, event.clientY);
    if (cell) paintAt(cell.row, cell.column);
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (dragRef.current && dragRef.current.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setZoom((value) => {
      const next = event.deltaY > 0 ? value - 10 : value + 10;
      return Math.max(60, Math.min(300, next));
    });
  };

  const reset = () => {
    setSize(24);
    setPixels(resizeGrid(sampleSource, 24));
    setImageName("");
    setSourceImage(null);
    setBackgroundRemoved(false);
    setZoom(100);
    setTool("paint");
    applyOffset({ x: 0, y: 0 });
    setNotice("已恢复示例图案");
  };

  const handleUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setNotice("图片超过 10 MB，请选择更小的文件");
      return;
    }
    const image = new Image();
    image.onload = () => {
      generatePattern(image, size, false);
      setImageName(file.name);
      setSourceImage(image);
      applyOffset({ x: 0, y: 0 });
      setTool("paint");
      setNotice("图案已生成：底部选色填色；点「平移」或按住 Alt 拖动画布");
    };
    image.src = URL.createObjectURL(file);
  };

  const removeBackground = () => {
    if (!sourceImage) {
      setNotice("请先上传一张照片");
      return;
    }
    generatePattern(sourceImage, size, !backgroundRemoved);
    setNotice(backgroundRemoved ? "已恢复原始背景" : "已移除相近背景颜色");
  };

  const chooseColor = (index: number) => {
    setSelected(index);
    if (tool === "erase" || tool === "pan") setTool("paint");
  };

  const drawPattern = (exportCell: number, numbers = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = pixels[0].length * exportCell;
    canvas.height = pixels.length * exportCell;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    pixels.forEach((row, y) =>
      row.forEach((colorIndex, x) => {
        if (colorIndex === null) return;
        ctx.fillStyle = palette[colorIndex]?.hex ?? "#F4F1E8";
        ctx.fillRect(x * exportCell, y * exportCell, exportCell, exportCell);
        ctx.strokeStyle = "rgba(255,255,255,.45)";
        ctx.strokeRect(x * exportCell, y * exportCell, exportCell, exportCell);
        if (numbers && exportCell >= 18) {
          const [r, g, b] = hexToRgb(palette[colorIndex].hex);
          ctx.fillStyle = r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#393532" : "#ffffff";
          ctx.font = `600 ${Math.max(8, exportCell * 0.38)}px Arial`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(colorIndex + 1), x * exportCell + exportCell / 2, y * exportCell + exportCell / 2);
        }
      }),
    );
    return canvas;
  };

  const exportPattern = () => {
    const canvas = drawPattern(24, true);
    const anchor = document.createElement("a");
    anchor.download = "my-perler-pattern.png";
    anchor.href = canvas.toDataURL("image/png");
    anchor.click();
    setNotice("PNG 图纸已下载");
  };

  const exportPdf = () => {
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const chunk = 24;
    const fullCanvas = drawPattern(24, true);
    const pageCountX = Math.ceil(pixels[0].length / chunk);
    const pageCountY = Math.ceil(pixels.length / chunk);
    for (let pageY = 0; pageY < pageCountY; pageY += 1) {
      for (let pageX = 0; pageX < pageCountX; pageX += 1) {
        if (pageX !== 0 || pageY !== 0) pdf.addPage();
        const startX = pageX * chunk;
        const startY = pageY * chunk;
        const width = Math.min(chunk, pixels[0].length - startX);
        const height = Math.min(chunk, pixels.length - startY);
        const section = document.createElement("canvas");
        section.width = width * 24;
        section.height = height * 24;
        section
          .getContext("2d")
          ?.drawImage(fullCanvas, startX * 24, startY * 24, width * 24, height * 24, 0, 0, width * 24, height * 24);
        pdf.setFontSize(16);
        pdf.text(
          `${imageName || "拼豆图案"} · 图纸 ${pageY * pageCountX + pageX + 1}/${pageCountX * pageCountY}`,
          14,
          15,
        );
        pdf.setFontSize(9);
        pdf.text(`区域：行 ${startY + 1}–${startY + height}，列 ${startX + 1}–${startX + width} · ${brand} 色卡`, 14, 21);
        pdf.addImage(section.toDataURL("image/png"), "PNG", 14, 27, Math.min(155, width * 6), Math.min(155, height * 6));
        pdf.setFontSize(8);
        counts.forEach(([index, amount], position) => {
          const x = 180 + (position % 2) * 52;
          const y = 35 + Math.floor(position / 2) * 13;
          pdf.setFillColor(palette[index].hex);
          pdf.rect(x, y - 4, 7, 7, "F");
          pdf.setTextColor(45, 42, 40);
          pdf.text(`${index + 1}. ${palette[index].id}`, x + 9, y);
          pdf.text(`${amount} 颗`, x + 9, y + 4);
        });
      }
    }
    pdf.save("my-perler-pattern.pdf");
    setNotice("可打印的分页 PDF 已下载");
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">豆</span>
          <div>
            <strong>豆绘</strong>
            <small>上传照片 → 底部选色 → 画布填色</small>
          </div>
        </div>
        <div className="topbar-actions">
          <button className="ghost" onClick={reset}>
            <RotateCcw size={15} /> 重置
          </button>
          <button className="primary" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> {imageName ? "换图" : "上传照片"}
          </button>
          <button className="secondary" onClick={exportPattern}>
            <Download size={15} /> PNG
          </button>
          <button className="secondary" onClick={exportPdf}>
            <FileDown size={15} /> PDF
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => handleUpload(event.target.files?.[0])}
          />
        </div>
      </header>

      <section className="toolbar">
        <div className="tool-group">
          <span>网格</span>
          {[16, 24, 32, 48].map((value) => (
            <button key={value} className={size === value ? "chip active" : "chip"} onClick={() => applySize(value)}>
              {value}×{value}
            </button>
          ))}
        </div>

        <div className="tool-group">
          <span>色卡</span>
          {(Object.keys(palettes) as Brand[]).map((item) => (
            <button
              key={item}
              className={brand === item ? "chip active" : "chip"}
              onClick={() => {
                setBrand(item);
                setSelected(0);
                setNotice(`已切换到 ${item} 色卡`);
              }}
            >
              {item}
            </button>
          ))}
        </div>

        <label className="tool-group slider">
          <span>颜色 {colorLimit}</span>
          <input
            type="range"
            min={4}
            max={12}
            value={colorLimit}
            onChange={(event) => setColorLimit(Number(event.target.value))}
          />
        </label>

        <div className="tool-group">
          <button className={tool === "paint" ? "chip active" : "chip"} onClick={() => setTool("paint")}>
            <Pencil size={14} /> 画笔
          </button>
          <button className={tool === "fill" ? "chip active" : "chip"} onClick={() => setTool("fill")}>
            <PaintBucket size={14} /> 填充
          </button>
          <button className={tool === "erase" ? "chip active" : "chip"} onClick={() => setTool("erase")}>
            <Eraser size={14} /> 橡皮
          </button>
          <button className={tool === "pan" ? "chip active" : "chip"} onClick={() => setTool("pan")}>
            <Hand size={14} /> 平移
          </button>
          <button className={backgroundRemoved ? "chip active" : "chip"} onClick={removeBackground}>
            <WandSparkles size={14} /> {backgroundRemoved ? "恢复背景" : "去背景"}
          </button>
          <button className={showNumbers ? "chip active" : "chip"} onClick={() => setShowNumbers(!showNumbers)}>
            <Tags size={14} /> {showNumbers ? "隐藏编号" : "显示编号"}
          </button>
        </div>
      </section>

      <main className="workspace">
        <section className="canvas-panel">
          <div className="canvas-meta">
            <div>
              <p>{imageName || "示例图案"}</p>
              <small>
                {size}×{size} · 单格 {cellPx}px · {total.toLocaleString()} 颗
              </small>
            </div>
            <div className="zoom">
              <button onClick={() => setZoom((value) => Math.max(60, value - 10))} aria-label="缩小">
                <Minus size={14} />
              </button>
              <span>{zoom}%</span>
              <button onClick={() => setZoom((value) => Math.min(300, value + 10))} aria-label="放大">
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div
            className={`canvas-stage ${panActive ? "panning" : ""}`}
            ref={stageRef}
            onWheel={onWheel}
            onPointerDown={onStagePointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div
              ref={boardWrapRef}
              className="board-wrap"
              style={{ width: boardSize, height: boardSize, transform: `translate(${offset.x}px, ${offset.y}px)` }}
            >
              <canvas
                ref={canvasRef}
                className={`board ${panActive ? "pan-cursor" : "paint-cursor"}`}
                style={{ width: boardSize, height: boardSize }}
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onContextMenu={(event) => event.preventDefault()}
              />
            </div>
          </div>
          <p className="hint">
            切换网格会立刻重绘并铺满画布；滚轮缩放。点「平移」、按住 Alt/Shift，或右键拖动可移动画布；底部色盘选色后拖动填色。
          </p>
        </section>

        <aside className="side-panel">
          <div className="palette-head">
            <div>
              <strong>当前颜色</strong>
              <small>
                {brand} · {tool === "erase" ? "橡皮" : activePalette[selected]?.name}
              </small>
            </div>
            {tool !== "erase" && (
              <div className="current-swatch" style={{ background: activePalette[selected]?.hex }} />
            )}
          </div>
          <div className="summary">
            <div>
              <span>预计用量</span>
              <b>{total.toLocaleString()}</b>
            </div>
            <div>
              <span>颜色数</span>
              <b>{counts.length}</b>
            </div>
          </div>
          <div className="usage-list">
            {counts.map(([index, amount]) => (
              <button
                key={palette[index].id}
                className={selected === index ? "usage selected" : "usage"}
                onClick={() => chooseColor(index)}
              >
                <i style={{ background: palette[index].hex }} />
                <span>
                  {index + 1}. {palette[index].name}
                </span>
                <em>{amount}</em>
              </button>
            ))}
          </div>
        </aside>
      </main>

      <section className="color-bar">
        <div className="color-bar-label">
          <strong>整体色盘</strong>
          <small>点选颜色后，用画笔拖动或填充工具上色</small>
          <div className="selected-pill">
            <i style={{ background: activePalette[selected]?.hex }} />
            <span>
              {selected + 1}. {activePalette[selected]?.name}
            </span>
          </div>
        </div>
        <div className="color-bar-swatches">
          {activePalette.map((color, index) => (
            <button
              key={color.id}
              className={selected === index && tool !== "erase" ? "bar-swatch selected" : "bar-swatch"}
              onClick={() => chooseColor(index)}
              title={`${color.name} (${color.id})`}
            >
              <i style={{ background: color.hex }} />
              <span>{index + 1}</span>
              <small>{color.name}</small>
            </button>
          ))}
        </div>
      </section>

      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
