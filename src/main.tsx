import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Download,
  Grid2X2,
  ImagePlus,
  Info,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  WandSparkles,
} from "lucide-react";
import "./styles.css";

type Bead = { name: string; hex: string; id: string };

const palette: Bead[] = [
  { name: "夜墨黑", hex: "#1B1D22", id: "01" },
  { name: "云雾白", hex: "#F4F1E8", id: "02" },
  { name: "樱桃红", hex: "#D84D4D", id: "03" },
  { name: "蜜桃粉", hex: "#F29B9C", id: "04" },
  { name: "焦糖棕", hex: "#9B654D", id: "05" },
  { name: "蜂蜜黄", hex: "#F2C84B", id: "06" },
  { name: "森林绿", hex: "#5B8D63", id: "07" },
  { name: "湖水蓝", hex: "#75B7BD", id: "08" },
  { name: "深海蓝", hex: "#3E5C85", id: "09" },
  { name: "薰衣草", hex: "#9B89C7", id: "10" },
  { name: "燕麦色", hex: "#D9C6A5", id: "11" },
  { name: "珊瑚橙", hex: "#E98658", id: "12" },
];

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
].map((row) => [...row].map(Number));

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

function App() {
  const [size, setSize] = useState(24);
  const [colorLimit, setColorLimit] = useState(12);
  const [selected, setSelected] = useState(0);
  const [pixels, setPixels] = useState<number[][]>(samplePixels);
  const [imageName, setImageName] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const activePalette = palette.slice(0, colorLimit);
  const counts = useMemo(() => {
    const result = new Map<number, number>();
    pixels.flat().forEach((index) => result.set(index, (result.get(index) ?? 0) + 1));
    return [...result.entries()].filter(([index]) => index !== 0).sort((a, b) => b[1] - a[1]);
  }, [pixels]);
  const total = pixels.flat().filter((p) => p !== 0).length;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const changePixel = (row: number, column: number) => {
    setPixels((previous) => previous.map((line, r) => line.map((value, c) => (r === row && c === column ? selected : value))));
  };

  const reset = () => {
    setPixels(samplePixels);
    setImageName("");
    setNotice("已恢复示例图案");
  };

  const handleUpload = (file?: File) => {
    if (!file) return;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(image, 0, 0, size, size);
      const raw = ctx.getImageData(0, 0, size, size).data;
      const generated = Array.from({ length: size }, (_, row) =>
        Array.from({ length: size }, (_, column) => {
          const at = (row * size + column) * 4;
          if (raw[at + 3] < 80) return 0;
          const bead = nearestPalette(raw[at], raw[at + 1], raw[at + 2], activePalette);
          return palette.findIndex((item) => item.id === bead.id);
        }),
      );
      setPixels(generated);
      setImageName(file.name);
      setNotice("图案生成完成，可以继续调整");
    };
    image.src = URL.createObjectURL(file);
  };

  const exportPattern = () => {
    const canvas = document.createElement("canvas");
    canvas.width = pixels[0].length * 20;
    canvas.height = pixels.length * 20;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    pixels.forEach((row, y) =>
      row.forEach((colorIndex, x) => {
        ctx.fillStyle = palette[colorIndex]?.hex ?? "#F4F1E8";
        ctx.fillRect(x * 20, y * 20, 20, 20);
        ctx.strokeStyle = "rgba(255,255,255,.32)";
        ctx.strokeRect(x * 20, y * 20, 20, 20);
      }),
    );
    const anchor = document.createElement("a");
    anchor.download = "my-perler-pattern.png";
    anchor.href = canvas.toDataURL("image/png");
    anchor.click();
    setNotice("PNG 图纸已下载");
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
          <div className="field"><label>图案风格</label><div className="style-card"><span className="style-icon"><WandSparkles size={19} /></span><span><b>自然还原</b><small>保留照片的光影与细节</small></span><span className="check">✓</span></div></div>
          <button className="generate" onClick={() => fileRef.current?.click()}><ImagePlus size={18} /> {imageName ? "重新选择照片" : "开始生成图案"}</button>
        </aside>

        <section className="workspace">
          <div className="workspace-head"><div><p>正在编辑</p><h2>{imageName || "山野小屋 · 示例图案"}</h2></div><div className="zoom"><button><Minus size={15} /></button><span>100%</span><button><Plus size={15} /></button></div></div>
          <div className="canvas-wrap"><div className="grid-canvas" style={{ gridTemplateColumns: `repeat(${pixels[0].length}, 1fr)` }}>{pixels.map((row, r) => row.map((color, c) => <button aria-label={`第 ${r + 1} 行，第 ${c + 1} 列`} onClick={() => changePixel(r, c)} className={color === selected ? "pixel chosen" : "pixel"} style={{ background: palette[color]?.hex }} key={`${r}-${c}`} />))}</div></div>
          <div className="canvas-note"><Grid2X2 size={15} /> 点击网格可替换单颗拼豆颜色 <span>·</span> {pixels.length} × {pixels[0].length} 网格</div>
        </section>

        <aside className="palette-panel">
          <div className="palette-title"><span><Palette size={18} /> 拼豆色盘</span><small>点击选择颜色</small></div>
          <div className="swatches">{activePalette.map((color, index) => <button key={color.id} className={selected === index ? "swatch selected-swatch" : "swatch"} onClick={() => setSelected(index)}><i style={{ background: color.hex }} /><span>{color.name}</span><b>{counts.find(([i]) => i === index)?.[1] ?? 0}</b></button>)}</div>
          <div className="summary"><div><span>预计用量</span><b>{total.toLocaleString()} <small>颗</small></b></div><div><span>成品尺寸</span><b>约 {Math.round(pixels[0].length * 0.5)} × {Math.round(pixels.length * 0.5)} <small>cm</small></b></div></div>
          <button className="download" onClick={exportPattern}><Download size={18} /> 下载图纸 PNG</button>
          <p className="tip"><Info size={15} /> 提示：可在右侧选色后，直接点击图案进行局部微调。</p>
        </aside>
      </section>
      {notice && <div className="toast">✓ {notice}</div>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
