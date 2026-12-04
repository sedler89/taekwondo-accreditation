
import React from "react";
import Cropper from "react-easy-crop";

type Area = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Props = {
  image: string;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  allowZoomOut?: boolean; // разрешить отдалять (для логотипов клубов)
};

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

async function cropImage(imageUrl: string, area: Area, allowZoomOut?: boolean): Promise<File> {
  const image = await createImage(imageUrl);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) throw new Error("Не удалось обработать фотографию");

  const outputSize = 800;
  canvas.width = outputSize;
  canvas.height = outputSize;

  if (allowZoomOut) {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, outputSize, outputSize);
  } else {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, outputSize, outputSize);
  }

  // Вычисляем пересечение кроп-области с реальным изображением
  const srcX = Math.max(0, area.x);
  const srcY = Math.max(0, area.y);
  const srcRight = Math.min(image.naturalWidth, area.x + area.width);
  const srcBottom = Math.min(image.naturalHeight, area.y + area.height);
  const srcW = srcRight - srcX;
  const srcH = srcBottom - srcY;

  if (srcW <= 0 || srcH <= 0) {
    // Изображение вообще не попадает в кадр — пустой результат
    return finalize(canvas, allowZoomOut);
  }

  // Пропорционально пересчитываем куда на canvas рисовать
  const scaleX = outputSize / area.width;
  const scaleY = outputSize / area.height;

  const dstX = (srcX - area.x) * scaleX;
  const dstY = (srcY - area.y) * scaleY;
  const dstW = srcW * scaleX;
  const dstH = srcH * scaleY;

  context.drawImage(image, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);

  return finalize(canvas, allowZoomOut);
}

async function finalize(canvas: HTMLCanvasElement, allowZoomOut?: boolean): Promise<File> {
  if (allowZoomOut) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => { if (result) resolve(result); else reject(new Error("Не удалось сохранить")); },
        "image/png"
      );
    });
    return new File([blob], "club-logo.png", { type: "image/png" });
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => { if (result) resolve(result); else reject(new Error("Не удалось сохранить фотографию")); },
      "image/jpeg",
      0.92
    );
  });

  return new File([blob], "athlete-photo.jpg", { type: "image/jpeg" });
}

export default function CropPhoto({
  image,
  onCancel,
  onConfirm,
  allowZoomOut,
}: Props) {
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(allowZoomOut ? 0.5 : 1);
  const [area, setArea] = React.useState<Area | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const [error, setError] = React.useState("");

  async function confirmCrop() {
    if (!area) return;

    setProcessing(true);
    setError("");

    try {
      const file = await cropImage(image, area, allowZoomOut);
      onConfirm(file);
    } catch {
      setError("Не удалось обработать фотографию. Попробуйте другое изображение.");
      setProcessing(false);
    }
  }

  return (
    <div className="crop-overlay">
      <section className="crop-modal">
        <div className="crop-heading">
          <div>
            <p className="eyebrow">{allowZoomOut ? "ЛОГОТИП КЛУБА" : "ФОТОГРАФИЯ СПОРТСМЕНА"}</p>
            <h2>Настройка {allowZoomOut ? "логотипа" : "фотографии"}</h2>
          </div>

          <button
            className="close-button"
            onClick={onCancel}
            disabled={processing}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>

        <p className="crop-description">
          {allowZoomOut
            ? "Отдаляйте и перемещайте логотип так, чтобы он полностью вписался в квадрат. Пустые участки будут прозрачными."
            : "Перемещайте фотографию и настройте масштаб так, чтобы спортсмен находился в центре кадра."}
        </p>

        <div className="crop-container">
          <Cropper
            image={image}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="rect"
            showGrid
            minZoom={allowZoomOut ? 0.1 : 1}
            maxZoom={4}
            zoomSpeed={0.15}
            restrictPosition={!allowZoomOut}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, croppedAreaPixels) => {
              setArea(croppedAreaPixels);
            }}
          />
        </div>

        <div className="zoom-control">
          <span>−</span>
          <input
            type="range"
            min={allowZoomOut ? 0.1 : 1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
          <span>＋</span>
          <strong>{Math.round(zoom * 100)}%</strong>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="form-actions">
          <button
            className="secondary-button"
            onClick={onCancel}
            disabled={processing}
          >
            Отмена
          </button>

          <button
            className="add-button"
            onClick={confirmCrop}
            disabled={!area || processing}
          >
            {processing ? "Обрабатываем..." : "Применить фотографию"}
          </button>
        </div>
      </section>
    </div>
  );
}
