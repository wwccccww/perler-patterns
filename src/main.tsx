import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { jsPDF } from "jspdf";
import {
  Download,
  Eraser,
  FileDown,
  Minus,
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

const samplePixels = [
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

function nearestPalette(r: number, g: number, b: number, colors: Bead[]) {
  return colors.reduce((best, color) => {
    const value = hexToRgb(color.hex);
    const bestValue = hexToRgb(best.hex);
    return distance([r, g, b], value) < distance([r, g, b], bestValue) ? color : best;
  }, colors[0]);
}

function hexToRgb(hex: string) {
  const value = hex.slice(1);
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function App() {
  const [size, setSize] = useState(24);
  const [colorLimit, setColorLimit] = useState(12);
  const [selected, setSelected] = useState(0);
  const [pixels, setPixels] = useState<Cell[][]>(samplePixels);
  const [imageName, setImageName] = useState("");
  const [notice, setNotice] = useState("");
  const [brand, setBrand] = useState<Brand>("通用");
  const [showNumbers, setShowNumbers] = useState(false);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [backgroundRemoved, setBackgroundRemoved] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [eraser, setEraser] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const palette = palettes[brand];
  const activePalette = palette.slice(0, colorLimit);
  const counts = useMemo(() => {
    const result = new Map<number, number>();
    pixels.flat().forEach((index) => {
      if (index !== null) result.set(index, (result.get(index) ?? 0) + 1);
    });
    return [...result.entries()].sort((a, b) => b[1] - a[1]);
  }, [pixels]);
  const total = pixels.flat().filter((p) => p !== null).length;
  const currentColor = eraser ? null : selected;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!sourceImage) return;
    generatePattern(sourceImage, backgroundRemoved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, size, colorLimit]);

  useEffect(() => {
    const stop = () => setDragging(false);
    window.addEventListener("mouseup", stop);
    window.addEventListener("touchend", stop);
    return () => {
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("touchend", stop);
    };
  }, []);

  const paintCell = (row: number, column: number) => {
    setPixels((previous) =>
      previous.map((line, r) =>
        line.map((value, c) => (r === row && c === column ? currentColor : value)),
      ),
    );
  };

  const reset = () => {
    setPixels(samplePixels);
    setImageName("");
    setSourceImage(null);
    setBackgroundRemoved(false);
    setSize(24);
    setZoom(100);
    setEraser(false);
    setNotice("已恢复示例图案");
  };

  const generatePattern = (image: HTMLImageElement, removeBackground = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, size, size);
    const raw = ctx.getImageData(0, 0, size, size).data;
    const corners = [0, (size - 1) * 4, (size - 1) * size * 4, size * size * 4 - 4].map((at) => [
      raw[at],
      raw[at + 1],
      raw[at + 2],
    ]);
    const background = corners[0].map((_, channel) =>
      Math.round(corners.reduce((sum, color) => sum + color[channel], 0) / corners.length),
    );
    const limited = palette.slice(0, colorLimit);
    const generated = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, column) => {
        const at = (row * size + column) * 4;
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

  const handleUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setNotice("图片超过 10 MB，请选择更小的文件");
      return;
    }
    const image = new Image();
    image.onload = () => {
      generatePattern(image, false);
      setImageName(file.name);
      setSourceImage(image);
      setNotice("图案已生成，可直接拖动填色");
    };
    image.src = URL.createObjectURL(file);
  };

  const removeBackground = () => {
    if (!sourceImage) {
      setNotice("请先上传一张照片");
      return;
    }
    generatePattern(sourceImage, !backgroundRemoved);
    setNotice(backgroundRemoved ? "已恢复原始背景" : "已移除相近背景颜色");
  };

  const drawPattern = (cellSize: number, numbers = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = pixels[0].length * cellSize;
    canvas.height = pixels.length * cellSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    pixels.forEach((row, y) =>
      row.forEach((colorIndex, x) => {
        if (colorIndex === null) return;
        ctx.fillStyle = palette[colorIndex]?.hex ?? "#F4F1E8";
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        ctx.strokeStyle = "rgba(255,255,255,.45)";
        ctx.strokeRect(x * cellSize, y * cellSize, cellSize, cellSize);
        if (numbers && cellSize >= 18) {
          const [r, g, b] = hexToRgb(palette[colorIndex].hex);
          ctx.fillStyle = r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#393532" : "#ffffff";
          ctx.font = `600 ${Math.max(8, cellSize * 0.38)}px Arial`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(colorIndex + 1), x * cellSize + cellSize / 2, y * cellSize + cellSize / 2);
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
            <small>上传照片 → 调色 → 下载图纸</small>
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
            <button
              key={value}
              className={size === value ? "chip active" : "chip"}
              onClick={() => setSize(value)}
            >
              {value}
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
                if (!sourceImage) setNotice(`已切换到 ${item} 色卡`);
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
          <button
            className={backgroundRemoved ? "chip active" : "chip"}
            onClick={removeBackground}
            title="适合主体与背景色差明显的照片"
          >
            <WandSparkles size={14} /> {backgroundRemoved ? "恢复背景" : "去背景"}
          </button>
          <button className={showNumbers ? "chip active" : "chip"} onClick={() => setShowNumbers(!showNumbers)}>
            <Tags size={14} /> {showNumbers ? "隐藏编号" : "显示编号"}
          </button>
          <button
            className={eraser ? "chip active" : "chip"}
            onClick={() => setEraser(!eraser)}
          >
            <Eraser size={14} /> 橡皮
          </button>
        </div>
      </section>

      <main className="workspace">
        <section className="canvas-panel">
          <div className="canvas-meta">
            <div>
              <p>{imageName || "示例图案"}</p>
              <small>
                {pixels.length}×{pixels[0].length} · {total.toLocaleString()} 颗 · 约{" "}
                {Math.round(pixels[0].length * 0.5)}×{Math.round(pixels.length * 0.5)} cm
              </small>
            </div>
            <div className="zoom">
              <button onClick={() => setZoom((value) => Math.max(60, value - 10))} aria-label="缩小">
                <Minus size={14} />
              </button>
              <span>{zoom}%</span>
              <button onClick={() => setZoom((value) => Math.min(180, value + 10))} aria-label="放大">
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="canvas-stage">
            <div
              className="grid-canvas"
              style={{
                gridTemplateColumns: `repeat(${pixels[0].length}, 1fr)`,
                width: `min(72vh, ${4.2 * zoom}px)`,
              }}
              onMouseLeave={() => setDragging(false)}
            >
              {pixels.map((row, r) =>
                row.map((color, c) => (
                  <button
                    key={`${r}-${c}`}
                    aria-label={`第 ${r + 1} 行，第 ${c + 1} 列`}
                    className={color === selected && !eraser ? "pixel chosen" : "pixel"}
                    style={{ background: color === null ? "transparent" : palette[color]?.hex }}
                    onMouseDown={() => {
                      setDragging(true);
                      paintCell(r, c);
                    }}
                    onMouseEnter={() => {
                      if (dragging) paintCell(r, c);
                    }}
                    onTouchStart={(event) => {
                      event.preventDefault();
                      setDragging(true);
                      paintCell(r, c);
                    }}
                    onTouchMove={(event) => {
                      const touch = event.touches[0];
                      const target = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
                      const cell = target?.closest("[data-cell]") as HTMLElement | null;
                      if (!cell) return;
                      paintCell(Number(cell.dataset.row), Number(cell.dataset.col));
                    }}
                    data-cell
                    data-row={r}
                    data-col={c}
                  >
                    {showNumbers && color !== null ? color + 1 : null}
                  </button>
                )),
              )}
            </div>
          </div>
          <p className="hint">按住并拖动即可连续填色；选中颜色后点格子修改，橡皮可清空单格。</p>
        </section>

        <aside className="palette-panel">
          <div className="palette-head">
            <div>
              <strong>当前色盘</strong>
              <small>
                {brand} · {eraser ? "橡皮模式" : activePalette[selected]?.name}
              </small>
            </div>
            {!eraser && (
              <div className="current-swatch" style={{ background: activePalette[selected]?.hex }} />
            )}
          </div>

          <div className="swatches">
            {activePalette.map((color, index) => (
              <button
                key={color.id}
                className={selected === index && !eraser ? "swatch selected" : "swatch"}
                onClick={() => {
                  setSelected(index);
                  setEraser(false);
                }}
              >
                <i style={{ background: color.hex }} />
                <span>
                  <b>
                    {index + 1}. {color.name}
                  </b>
                  <small>{color.id}</small>
                </span>
                <em>{counts.find(([i]) => i === index)?.[1] ?? 0}</em>
              </button>
            ))}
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
        </aside>
      </main>

      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
