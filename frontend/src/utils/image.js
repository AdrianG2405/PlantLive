// Reduce la foto antes de subirla: las cámaras actuales superan el límite de 5 MB.
export const prepareImage = (file, { max = 1100, quality = .78 } = {}) => new Promise((resolve, reject) => {
  const image = new Image();
  const source = URL.createObjectURL(file);
  image.onload = () => {
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(source);
    canvas.toBlob((blob) => blob
      ? resolve({ blob, dataUrl: canvas.toDataURL("image/jpeg", quality) })
      : reject(new Error("No se pudo preparar la fotografía.")), "image/jpeg", quality);
  };
  image.onerror = () => {
    URL.revokeObjectURL(source);
    reject(new Error("No se pudo leer la fotografía. Prueba con una imagen JPG, PNG o WEBP."));
  };
  image.src = source;
});

export const toUploadFile = (blob, name) => new File([blob], name, { type: "image/jpeg" });
