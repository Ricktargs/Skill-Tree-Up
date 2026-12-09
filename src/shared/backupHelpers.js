// =========================================================
// Ajudantes leves do backup (sem o .zip)
// =========================================================
/** Lê um File/Blob do seletor como bytes. */
export const fileToBytes = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(file);
  });

export const backupFileName = (d = new Date()) => `orbe-g-backup-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.zip`;

/** Tamanho legível: 1,4 MB */
export const prettySize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
};
