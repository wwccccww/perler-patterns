import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { jsPDF } from "jspdf";
import {
  BadgeCheck,
  Download,
  FileDown,
  Grid2X2,
  ImagePlus,
  Info,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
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
    const hex = color.hex.slice(1);
    const value = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    const bestHex = best.hex.slice(1);
    const bestValue = [parseInt(bestHex.slice(0, 2), 16), parseInt(bestHex.slice(2, 4), 16), parseInt(bestHex.slice(4, 6), 16)];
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

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (sourceImage) generatePattern(sourceImage, backgroundRemoved);
  // Regenerate only after choosing a different physical color palette.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand]);

  const changePixel = (row: number, column: number) => {
    setPixels((previous) => previous.map((line, r) => line.map((value, c) => (r === row && c === column ? selected : value))));
  };

  const reset = () => {
    setPixels(samplePixels);
    setImageName("");
    setSourceImage(null);
    setBackgroundRemoved(false);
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
      const corners = [
        0, (size - 1) * 4, (size - 1) * size * 4, ((size * size) - 1) * 4,
      ].map((at) => [raw[at], raw[at + 1], raw[at + 2]]);
      const background = corners[0].map((_, channel) => Math.round(corners.reduce((sum, color) => sum + color[channel], 0) / corners.length));
      const generated = Array.from({ length: size }, (_, row) =>
        Array.from({ length: size }, (_, column) => {
          const at = (row * size + column) * 4;
          if (raw[at + 3] < 80 || (removeBackground && distance([raw[at], raw[at + 1], raw[at + 2]], background) < 85)) return null;
          const bead = nearestPalette(raw[at], raw[at + 1], raw[at + 2], activePalette);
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
      generatePattern(image);
      setImageName(file.name);
      setSourceImage(image);
      setNotice("图案生成完成，可以继续调整");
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
    pixels.forEach((row, y) => row.forEach((colorIndex, x) => {
      if (colorIndex === null) return;
      ctx.fillStyle = palette[colorIndex]?.hex ?? "#F4F1E8";
      ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      ctx.strokeStyle = "rgba(255,255,255,.45)";
      ctx.strokeRect(x * cellSize, y * cellSize, cellSize, cellSize);
      if (numbers && cellSize >= 18) {
        const [r, g, b] = hexToRgb(palette[colorIndex].hex);
        ctx.fillStyle = r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#393532" : "#ffffff";
        ctx.font = `600 ${Math.max(8, cellSize * .38)}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(colorIndex + 1), x * cellSize + cellSize / 2, y * cellSize + cellSize / 2);
      }
    }));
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
        section.getContext("2d")?.drawImage(fullCanvas, startX * 24, startY * 24, width * 24, height * 24, 0, 0, width * 24, height * 24);
        pdf.setFontSize(16);
        pdf.text(`${imageName || "拼豆图案"} · 图纸 ${pageY * pageCountX + pageX + 1}/${pageCountX * pageCountY}`, 14, 15);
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
    <main>
      <header>
        <a className="brand" href="#"><span className="brand-mark">豆</span><span>豆绘 <i>Perler Studio</i></span></a>
        <nav><a className="active">图案生成</a><a>我的作品</a><a>灵感图库</a></nav>
        <div className="header-actions"><button className="help"><Info size={17} /> 使用指南</button><button className="avatar">林</button></div>
      </header>

      <section className="hero">
        <div><p className="eyebrow"><Sparkles size={15} /> MAKE IT YOURS</p><h1>把喜欢的瞬间，<em>拼</em>成一幅作品</h1><p>上传一张照片，几秒钟就能获得专属拼豆图案与材料清单。</p></div>
        <div className="hero-pebbles"><span>✦</span><span>●</span><span>✦</span></div>
      </section>

      <section className="studio">
        <aside className="control-panel">
          <div className="panel-title"><span>图案设置</span><button onClick={reset}><RotateCcw size={15} /> 重置</button></div>
          <label className="upload-zone" onClick={() => fileRef.current?.click()}>
            <input ref={fileRef} type="file" accept="image/*" onChange={(event) => handleUpload(event.target.files?.[0])} />
            <span className="upload-icon"><Upload size={22} /></span><b>{imageName || "上传一张照片"}</b><small>JPG、PNG 或 WEBP，最大 10 MB</small>
          </label>
          <div className="field"><label>成品尺寸</label><div className="chip-group">{[16, 24, 32, 48].map((value) => <button className={size === value ? "selected" : ""} onClick={() => setSize(value)} key={value}>{value} × {value}</button>)}</div></div>
          <div className="field"><div className="field-label"><label>颜色数量</label><b>{colorLimit} 色</b></div><input type="range" min="4" max="12" value={colorLimit} onChange={(event) => setColorLimit(Number(event.target.value))} /><div className="range-labels"><span>极简</span><span>丰富</span></div></div>
          <div className="field"><label>拼豆品牌色卡</label><select className="brand-select" value={brand} onChange={(event) => { setBrand(event.target.value as Brand); setSelected(0); if (!sourceImage) setNotice("已切换为新色卡"); }}>{Object.keys(palettes).map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="field"><label>图案风格</label><div className="style-card"><span className="style-icon"><WandSparkles size={19} /></span><span><b>自然还原</b><small>保留照片的光影与细节</small></span><span className="check">✓</span></div></div>
          <button className={backgroundRemoved ? "remove-bg active-remove" : "remove-bg"} onClick={removeBackground}><WandSparkles size={16} /> {backgroundRemoved ? "恢复原始背景" : "一键去背景"}</button>
          <button className="generate" onClick={() => fileRef.current?.click()}><ImagePlus size={18} /> {imageName ? "重新选择照片" : "开始生成图案"}</button>
        </aside>

        <section className="workspace">
          <div className="workspace-head"><div><p>正在编辑</p><h2>{imageName || "山野小屋 · 示例图案"}</h2></div><div className="zoom"><button><Minus size={15} /></button><span>100%</span><button><Plus size={15} /></button></div></div>
          <div className="canvas-wrap"><div className="grid-canvas" style={{ gridTemplateColumns: `repeat(${pixels[0].length}, 1fr)` }}>{pixels.map((row, r) => row.map((color, c) => <button aria-label={`第 ${r + 1} 行，第 ${c + 1} 列`} onClick={() => changePixel(r, c)} className={color === selected ? "pixel chosen" : "pixel"} style={{ background: color === null ? "transparent" : palette[color]?.hex }} key={`${r}-${c}`}>{showNumbers && color !== null && <span>{color + 1}</span>}</button>))}</div></div>
          <div className="canvas-note"><Grid2X2 size={15} /> 点击网格可替换单颗拼豆颜色 <span>·</span> {pixels.length} × {pixels[0].length} 网格 <button className={showNumbers ? "number-toggle active-numbers" : "number-toggle"} onClick={() => setShowNumbers(!showNumbers)}><Tags size={13} /> {showNumbers ? "隐藏编号" : "显示编号"}</button></div>
        </section>

        <aside className="palette-panel">
          <div className="palette-title"><span><Palette size={18} /> 拼豆色盘</span><small>{brand} · 点击选择颜色</small></div>
          <div className="swatches">{activePalette.map((color, index) => <button key={color.id} className={selected === index ? "swatch selected-swatch" : "swatch"} onClick={() => setSelected(index)}><i style={{ background: color.hex }} /><span><b className="color-number">{index + 1}</b>{color.name}<small>{color.id}</small></span><b>{counts.find(([i]) => i === index)?.[1] ?? 0}</b></button>)}</div>
          <div className="summary"><div><span>预计用量</span><b>{total.toLocaleString()} <small>颗</small></b></div><div><span>成品尺寸</span><b>约 {Math.round(pixels[0].length * 0.5)} × {Math.round(pixels.length * 0.5)} <small>cm</small></b></div></div>
          <button className="download" onClick={exportPattern}><Download size={18} /> 下载图纸 PNG</button>
          <button className="pdf-download" onClick={exportPdf}><FileDown size={18} /> 下载可打印 PDF</button>
          <p className="tip"><BadgeCheck size={15} /> PDF 含颜色编号、色号、用量与自动分页。去背景适用于背景与主体颜色差异明显的照片。</p>
        </aside>
      </section>
      {notice && <div className="toast">✓ {notice}</div>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
